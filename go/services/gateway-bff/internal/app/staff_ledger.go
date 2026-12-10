package app

import (
	"context"
	"net/url"
	"regexp"
	"strconv"
	"strings"
	"time"

	"github.com/billionairedev24/diaspora-commerce/go/services/gateway-bff/internal/domain"
)

// StaffLedgerService is Finance > Ledger: where the money came in and went out, read from payments-service's double-entry ledger.
// Nothing is estimated or recomputed here: payments owns the postings and the BFF only groups the accounts by what finance asks
// about (own products, sellers' orders, delivery by AfroTransact, subscriptions and memberships, gift cards) and names them.
type StaffLedgerService interface {
	// Summary needs payments:read and View on Payouts & ledger: the period's money in, money held for others, costs and cash.
	Summary(ctx context.Context, c *domain.Caller, from, to string) (map[string]any, error)
	// Lines is the journal behind the summary: one line per movement, newest first, filterable by account, seller and order.
	Lines(ctx context.Context, c *domain.Caller, q url.Values) (map[string]any, error)
}

type staffLedgerImpl struct{ r *staffResolver }

var _ StaffLedgerService = (*staffLedgerImpl)(nil)

// NewStaffLedgerService returns the ledger use case.
func NewStaffLedgerService(d StaffDeps) StaffLedgerService {
	return &staffLedgerImpl{r: newStaffResolver(d)}
}

const permPaymentsRead = "payments:read"

// What a filter may contain: nothing that is not an account code, an organisation or order id, as the ledger writes them.
var (
	ledgerAccountRE = regexp.MustCompile(`^[0-9]{4}$`)
	ledgerIDRE      = regexp.MustCompile(`^[A-Za-z0-9_.:-]{1,80}$`)
	stripeURLPrefix = "https://dashboard.stripe.com/"
)

// ledgerAccount names one account of payments' chart for finance and says where it sits in the summary.
type ledgerAccount struct {
	title, section, source string
}

// ledgerAccounts maps the chart (payments Chart.java) to plain words. `source` groups money in by where it came from.
var ledgerAccounts = map[string]ledgerAccount{
	"1000": {"Stripe clearing (what Stripe holds for us)", "cash", ""},
	"1050": {"Operating bank account", "cash", ""},
	"1100": {"Chargebacks to recover", "cash", ""},
	"1200": {"Provider fees to collect", "cash", ""},
	"1400": {"Retail purchases released for payment", "cash", ""},
	"2000": {"Owed to sellers and providers", "held", ""},
	"2100": {"Sales tax collected, to remit", "held", ""},
	"2200": {"Customer refunds owed", "held", ""},
	"2300": {"Chargeback reserve held from sellers", "held", ""},
	"2400": {"Carrier labels owed to carriers", "held", ""},
	"2500": {"Owed to Retail suppliers", "held", ""},
	"2600": {"Customer credit (store value)", "held", ""},
	"2650": {"Gift cards sold, not yet redeemed", "held", ""},
	"4000": {"Commission on sellers' orders", "in", "sellers"},
	"4050": {"Service connection fees", "in", "sellers"},
	"4100": {"Fulfilled by AfroTransact fees", "in", "delivery"},
	"4200": {"Shipping charged to customers", "in", "delivery"},
	"4250": {"Local delivery fees (AfroTransact delivers)", "in", "delivery"},
	"4300": {"Provider late-cancellation fees", "in", "sellers"},
	"4400": {"Own products sold (AfroTransact Retail)", "in", "own"},
	"4500": {"Shipping label handling", "in", "delivery"},
	"4600": {"Seller plan fees", "in", "subscriptions"},
	"4700": {"Shopper memberships", "in", "subscriptions"},
	"5000": {"Stripe processing fees", "cost", ""},
	"5100": {"Chargeback losses", "cost", ""},
	"5200": {"Credit and gift cards granted (programme cost)", "cost", ""},
	"5300": {"Refunds not recovered from sellers", "cost", ""},
}

var ledgerSources = []struct{ key, label string }{
	{"own", "Own products (AfroTransact Retail)"},
	{"sellers", "Sellers' orders (commission and fees)"},
	{"delivery", "Delivery and shipping by AfroTransact"},
	{"subscriptions", "Subscriptions and memberships"},
}

func (s *staffLedgerImpl) need(ctx context.Context, c *domain.Caller) (staffCtx, error) {
	sc, err := s.r.resolve(ctx, c)
	if err != nil {
		return staffCtx{}, err
	}
	if !sc.access.Can(permPaymentsRead) {
		return staffCtx{}, needsPermission(permPaymentsRead)
	}
	if !sc.access.Allows("payouts", domain.LevelView) {
		return staffCtx{}, domain.NewProblem(403, domain.CodeForbidden, "Forbidden", "You do not have access to Payouts & ledger.")
	}
	return sc, nil
}

func ledgerRange(from, to string) (string, string, error) {
	errs := map[string]string{}
	parse := func(v, field string) string {
		v = strings.TrimSpace(v)
		if v == "" {
			return ""
		}
		if _, err := time.Parse("2006-01-02", v); err != nil {
			errs[field] = "Use a date like 2026-12-31"
		}
		return v
	}
	f, t := parse(from, "from"), parse(to, "to")
	if len(errs) == 0 && f != "" && t != "" && f > t {
		errs["to"] = "The end date must be after the start"
	}
	if len(errs) > 0 {
		return "", "", domain.ValidationProblem(errs)
	}
	return f, t, nil
}

type ledgerTotals struct{ debits, credits, net int64 }

func (s *staffLedgerImpl) Summary(ctx context.Context, c *domain.Caller, from, to string) (map[string]any, error) {
	sc, err := s.need(ctx, c)
	if err != nil {
		return nil, err
	}
	f, t, err := ledgerRange(from, to)
	if err != nil {
		return nil, err
	}
	q := url.Values{}
	if f != "" {
		q.Set("from", f)
	}
	if t != "" {
		q.Set("to", t)
	}
	var raw []any
	if err := sc.get(ctx, sc.up.Payments, "/v1/ledger/summary", q, &raw); err != nil {
		return nil, err
	}
	// One row per account code and currency (sub-accounts of a seller, a jurisdiction or a supplier are added up).
	type key struct{ code, currency string }
	acc := map[key]*ledgerTotals{}
	order := []key{}
	for _, it := range raw {
		o, _ := it.(map[string]any)
		k := key{jstr(o, "code"), jstr(o, "currency")}
		if acc[k] == nil {
			acc[k] = &ledgerTotals{}
			order = append(order, k)
		}
		acc[k].debits += int64(numberOf(o, "debitsMinor"))
		acc[k].credits += int64(numberOf(o, "creditsMinor"))
		acc[k].net += int64(numberOf(o, "balanceMinor"))
	}
	sections := map[string][]any{"in": {}, "held": {}, "cost": {}, "cash": {}}
	sources := map[string]map[string]int64{}
	currency := "USD"
	for _, k := range order {
		meta, ok := ledgerAccounts[k.code]
		if !ok {
			meta = ledgerAccount{"Account " + k.code, "cash", ""}
		}
		t := acc[k]
		currency = firstNonEmpty(k.currency, currency)
		row := jobj{"code": k.code, "title": meta.title, "currency": k.currency, "debitsMinor": t.debits, "creditsMinor": t.credits, "netMinor": t.net}
		sections[meta.section] = append(sections[meta.section], row)
		if meta.section == "in" {
			if sources[meta.source] == nil {
				sources[meta.source] = map[string]int64{}
			}
			sources[meta.source][k.currency] += t.net
		}
	}
	bySource := []any{}
	for _, src := range ledgerSources {
		for cur, minor := range sources[src.key] {
			bySource = append(bySource, jobj{"key": src.key, "label": src.label, "currency": cur, "netMinor": minor})
		}
	}
	return jobj{"from": f, "to": t, "currency": currency, "moneyIn": sections["in"], "bySource": bySource, "heldForOthers": sections["held"],
		"costs": sections["cost"], "cash": sections["cash"],
		"note": "Money in is what AfroTransact earned in the period (by when each movement happened). Held for others is owed onward (sellers, tax, customer credit, gift cards) and is not revenue."}, nil
}

func (s *staffLedgerImpl) Lines(ctx context.Context, c *domain.Caller, in url.Values) (map[string]any, error) {
	sc, err := s.need(ctx, c)
	if err != nil {
		return nil, err
	}
	f, t, err := ledgerRange(in.Get("from"), in.Get("to"))
	if err != nil {
		return nil, err
	}
	page, size, err := pageOf(in, 25)
	if err != nil {
		return nil, err
	}
	q := url.Values{"page": {strconv.Itoa(page)}, "size": {strconv.Itoa(size)}}
	account, orgID, orderID := strings.TrimSpace(in.Get("account")), strings.TrimSpace(in.Get("orgId")), strings.TrimSpace(in.Get("orderId"))
	errs := map[string]string{}
	if account != "" && !ledgerAccountRE.MatchString(account) {
		errs["account"] = "An account code has four digits, like 4000"
	}
	if orgID != "" && !ledgerIDRE.MatchString(orgID) {
		errs["orgId"] = "That is not a seller id"
	}
	if orderID != "" && !ledgerIDRE.MatchString(orderID) {
		errs["orderId"] = "That is not an order id"
	}
	if len(errs) > 0 {
		return nil, domain.ValidationProblem(errs)
	}
	for k, v := range map[string]string{"from": f, "to": t, "account": account, "orgId": orgID, "orderId": orderID} {
		if v != "" {
			q.Set(k, v)
		}
	}
	var raw jobj
	if err := sc.get(ctx, sc.up.Payments, "/v1/ledger/lines", q, &raw); err != nil {
		return nil, err
	}
	lines := objs(raw, "items")
	// Names, never bare ids: the store behind every seller figure and the order number behind every order.
	var orgIDs, orderIDs []string
	seenOrg, seenOrder := map[string]bool{}, map[string]bool{}
	addOrg := func(id string) {
		if id != "" && !seenOrg[id] && ledgerIDRE.MatchString(id) {
			seenOrg[id] = true
			orgIDs = append(orgIDs, id)
		}
	}
	for _, l := range lines {
		addOrg(jstr(l, "orgId"))
		if scopedToOrg(jstr(l, "accountCode")) {
			addOrg(jstr(l, "accountKey"))
		}
		if id := jstr(l, "orderId"); id != "" && !seenOrder[id] && ledgerIDRE.MatchString(id) {
			seenOrder[id] = true
			orderIDs = append(orderIDs, id)
		}
	}
	orgNames := sc.names.resolve(ctx, sc, nameOrg, orgIDs)
	orderNames := sc.names.resolve(ctx, sc, nameOrder, orderIDs)
	orgName := func(id string) string {
		if id == "" {
			return ""
		}
		if n := orgNames[id]; n != "" {
			return n
		}
		return "Unknown seller"
	}
	items := []any{}
	for _, l := range lines {
		meta, ok := ledgerAccounts[jstr(l, "accountCode")]
		title := meta.title
		if !ok {
			title = "Account " + jstr(l, "accountCode")
		}
		amount := int64(numberOf(l, "amountMinor"))
		debit, credit := int64(0), int64(0)
		if jstr(l, "side") == "D" {
			debit = amount
		} else {
			credit = amount
		}
		account := title
		if scopedToOrg(jstr(l, "accountCode")) && jstr(l, "accountKey") != "" {
			account = title + " · " + orgName(jstr(l, "accountKey"))
		}
		orderID := jstr(l, "orderId")
		orderNo, orderHref := "", ""
		if orderID != "" {
			orderNo = firstNonEmpty(orderNames[orderID], "Order")
			orderHref = "/orders?open=" + url.QueryEscape(orderID)
		}
		// The dashboard link is built by payments (test or live to match the key); only a Stripe address is ever passed on.
		stripeURL := jstr(l, "stripeUrl")
		if !strings.HasPrefix(stripeURL, stripeURLPrefix) {
			stripeURL = ""
		}
		items = append(items, jobj{"journalId": jstr(l, "journalId"), "occurredAt": jstr(l, "occurredAt"), "type": domain.Humanize(jstr(l, "type")), "description": jstr(l, "description"),
			"orderId": orderID, "orderNumber": orderNo, "orderHref": orderHref, "stripeRef": jstr(l, "stripeRef"), "stripeUrl": stripeURL,
			"accountCode": jstr(l, "accountCode"), "account": account, "debitMinor": debit, "creditMinor": credit, "currency": jstr(l, "currency"),
			"orgId": jstr(l, "orgId"), "seller": orgName(jstr(l, "orgId"))})
	}
	return jobj{"items": items, "total": int64(numberOf(raw, "total")), "page": page, "size": size, "from": f, "to": t}, nil
}

// scopedToOrg is true for the accounts whose key is a seller or provider organisation (payable, provider fees, chargeback reserve).
func scopedToOrg(code string) bool { return code == "2000" || code == "1200" || code == "2300" }
