package app

import (
	"context"
	"net/url"
	"regexp"
	"slices"
	"sort"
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

// ledgerTypes says what each journal type is in plain words (payments' JournalType).
var ledgerTypes = map[string]string{
	"CAPTURE": "Customer paid for an order", "REFUND": "Refund to a customer", "REFUND_SETTLED": "Refund paid out by Stripe",
	"TRANSFER": "Paid out to a seller", "TRANSFER_REVERSAL": "Seller payout taken back", "DISPUTE_OPENED": "Chargeback opened",
	"DISPUTE_WON": "Chargeback won", "DISPUTE_LOST": "Chargeback lost", "PROVIDER_FEE": "Provider fee charged",
	"PROVIDER_FEE_COLLECTED": "Provider fee collected", "LABEL_CHARGE": "Shipping label bought for a seller", "LABEL_CREDIT": "Shipping label credited back",
	"LABEL_RECOVERY": "Label cost recovered", "PLAN_FEE_WITHHELD": "Seller plan fee taken from earnings", "PLAN_FEE_RELEASED": "Seller plan fee given back",
	"PLAN_FEE_SETTLED": "Seller plan fee settled", "SUPPLIER_PAYABLE": "Retail supplier invoice released", "SUPPLIER_PAYMENT": "Retail supplier paid",
	"ADJUSTMENT": "Correction by Finance", "CREDIT_GRANT": "Store credit given", "CREDIT_ADJUSTMENT": "Store credit corrected",
	"GIFT_CARD_SOLD": "Gift card sold", "GIFT_CARD_ISSUED": "Gift card issued", "GIFT_CARD_REDEEMED": "Gift card redeemed", "GIFT_CARD_VOIDED": "Gift card voided",
	"MEMBERSHIP_CHARGE": "Shopper membership paid", "MEMBERSHIP_REFUND": "Shopper membership refunded", "TRANSFER_RECOVERY_OPENED": "Seller payout could not be taken back",
}

// ledgerInflow are the journal types where a customer's money arrives: the "what customers paid" statement counts only these.
const ledgerInflow = "CAPTURE,MEMBERSHIP_CHARGE,GIFT_CARD_SOLD,FEE_TRUEUP"

// ledgerCaptureTypes are the journals whose Stripe fee is shared between the order's recipients (see ledgerCollected).
const ledgerCaptureTypes = "CAPTURE,FEE_TRUEUP"

// allocation says which line of the statement each account's credits fall under (credits of an inflow journal are where the money went).
type ledgerAllocation struct{ label, group string }

var ledgerAllocations = map[string]ledgerAllocation{
	"2000": {"Owed to sellers and providers", "others"}, "2100": {"Sales tax to remit", "others"}, "2650": {"Gift cards sold (not yet redeemed)", "others"},
	"2600": {"Customer credit", "others"}, "2200": {"Customer refunds owed", "others"},
	"4400": {"Own products sold (AfroTransact Retail)", "earned"}, "4000": {"Commission on sellers' orders", "earned"}, "4050": {"Service connection fees", "earned"},
	"4300": {"Provider late-cancellation fees", "earned"}, "4600": {"Seller plan fees", "earned"}, "4700": {"Shopper memberships", "earned"},
	"4100": {"Fulfilled by AfroTransact fees", "delivery"}, "4200": {"Shipping charged to customers", "delivery"},
	"4250": {"Local delivery fees (AfroTransact delivers)", "delivery"}, "4500": {"Shipping label handling", "delivery"},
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
	return s.summary(ctx, sc, from, to)
}

func (s *staffLedgerImpl) summary(ctx context.Context, sc staffCtx, from, to string) (map[string]any, error) {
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
	// What customers paid in the period (only the journals where their money arrives) and where every dollar of it went.
	qi := url.Values{"types": {ledgerInflow}}
	for k, v := range q {
		qi[k] = v
	}
	var inflow []any
	if err := sc.get(ctx, sc.up.Payments, "/v1/ledger/summary", qi, &inflow); err != nil {
		return nil, err
	}
	// Stripe's whole fee on the captures: the ledger books only AfroTransact's own share of it as a cost (5000); the sellers' and Retail's
	// shares are already taken out of their lines, so the full fee comes from the captures themselves.
	qc := url.Values{"types": {ledgerCaptureTypes}}
	for k, v := range q {
		qc[k] = v
	}
	var captureJournals []any
	if err := sc.get(ctx, sc.up.Payments, "/v1/ledger/summary", qc, &captureJournals); err != nil {
		return nil, err
	}
	var fees jobj
	if err := sc.get(ctx, sc.up.Payments, "/v1/ledger/capture-fees", q, &fees); err != nil {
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
	return jobj{"from": f, "to": t, "currency": currency, "collected": ledgerCollected(inflow, captureJournals, int64(numberOf(fees, "feeMinor")), currency), "moneyIn": sections["in"], "bySource": bySource, "heldForOthers": sections["held"],
		"costs": sections["cost"], "cash": sections["cash"],
		"note": "Money in is what AfroTransact earned in the period (by when each movement happened). Held for others is owed onward (sellers, tax, customer credit, gift cards) and is not revenue."}, nil
}

// ledgerCollected is the statement "what customers paid, and where it went".
//
// A capture books the money that reached Stripe (Dr 1000, after Stripe's fee) and only AfroTransact's own share of the fee as a cost
// (Dr 5000); the sellers' and AfroTransact Retail's shares are taken out of what they are credited. So what customers paid is
//
//	gross = received in Stripe (net of 1000) + Stripe's whole fee + store credit used
//
// where Stripe's whole fee = the fee booked as a cost on every inflow journal + the part taken out of sellers' and Retail's lines
// (the captures' fee minus the cost booked on the capture journals). Every line of the allocation is a credit of the same journals,
// and the part of the fee taken out of sellers' and Retail's lines is listed with them, so the two sides add up exactly and the
// difference shown is a check, not an estimate.
func ledgerCollected(inflow, captureJournals []any, captureFee int64, currency string) jobj {
	var received, costFee, credit, captureCost int64
	alloc := map[string]int64{}
	order := []string{}
	other := false
	for _, it := range inflow {
		o, _ := it.(map[string]any)
		if jstr(o, "currency") != currency {
			other = true
			continue
		}
		code := jstr(o, "code")
		deb, cred := int64(numberOf(o, "debitsMinor")), int64(numberOf(o, "creditsMinor"))
		switch code {
		case "1000":
			received += deb - cred
		case "5000":
			costFee += deb - cred
		case "2600":
			credit += deb
		}
		if _, ok := ledgerAllocations[code]; ok && cred-deb != 0 && code != "2600" && code != "2200" {
			if _, seen := alloc[code]; !seen {
				order = append(order, code)
			}
			alloc[code] += cred - deb
		}
	}
	for _, it := range captureJournals {
		o, _ := it.(map[string]any)
		if jstr(o, "currency") == currency && jstr(o, "code") == "5000" {
			captureCost += int64(numberOf(o, "debitsMinor")) - int64(numberOf(o, "creditsMinor"))
		}
	}
	sort.Strings(order)
	rows := []any{}
	var allocated int64
	for _, code := range order {
		a := ledgerAllocations[code]
		rows = append(rows, jobj{"code": code, "label": a.label, "group": a.group, "amountMinor": alloc[code]})
		allocated += alloc[code]
	}
	// The share of Stripe's fee that came out of the sellers' and Retail's lines (never negative: a negative value would mean the books
	// hold more fee than Stripe took, which the fee true-up corrects).
	netted := captureFee - captureCost
	if netted != 0 {
		rows = append(rows, jobj{"code": "fee", "label": "Stripe fees taken out of sellers' and Retail's share", "group": "fees", "amountMinor": netted})
		allocated += netted
	}
	fees := costFee + netted
	gross := received + fees + credit
	return jobj{"currency": currency, "grossMinor": gross, "receivedMinor": received, "feesMinor": fees, "creditUsedMinor": credit, "allocation": rows,
		"allocatedMinor": allocated, "differenceMinor": gross - allocated, "otherCurrencies": other}
}

func (s *staffLedgerImpl) Lines(ctx context.Context, c *domain.Caller, in url.Values) (map[string]any, error) {
	sc, err := s.need(ctx, c)
	if err != nil {
		return nil, err
	}
	return s.lines(ctx, sc, in)
}

func (s *staffLedgerImpl) lines(ctx context.Context, sc staffCtx, in url.Values) (map[string]any, error) {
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
		typeLabel := firstNonEmpty(ledgerTypes[jstr(l, "type")], domain.Humanize(jstr(l, "type")))
		desc := jstr(l, "description")
		if orderID != "" && orderNo != "" && orderNo != "Order" {
			// The order number, never the internal id the ledger wrote into its own description.
			desc = strings.ReplaceAll(desc, orderID, orderNo)
		}
		items = append(items, jobj{"journalId": jstr(l, "journalId"), "occurredAt": jstr(l, "occurredAt"), "type": typeLabel, "description": desc,
			"orderId": orderID, "orderNumber": orderNo, "orderHref": orderHref, "stripeRef": jstr(l, "stripeRef"), "stripeUrl": stripeURL,
			"accountCode": jstr(l, "accountCode"), "account": account, "debitMinor": debit, "creditMinor": credit, "currency": jstr(l, "currency"),
			"orgId": jstr(l, "orgId"), "seller": orgName(jstr(l, "orgId"))})
	}
	return jobj{"items": items, "total": int64(numberOf(raw, "total")), "page": page, "size": size, "from": f, "to": t}, nil
}

// scopedToOrg is true for the accounts whose key is a seller or provider organisation (payable, provider fees, chargeback reserve).
func scopedToOrg(code string) bool { return code == "2000" || code == "1200" || code == "2300" }

// ledgerOwner is who and what a Stripe object is about, read from the ledger entries booked against it.
type ledgerOwner struct {
	stores, orders []string
	orderIDs       []string
}

// ledgerOwners names the store(s) and order(s) behind each Stripe reference. A reference the ledger has never booked is absent from the
// answer (the caller says so in words); this never fails a request: when payments cannot be asked, nothing is named.
func ledgerOwners(ctx context.Context, sc staffCtx, refs []string) map[string]*ledgerOwner {
	out := map[string]*ledgerOwner{}
	clean := []string{}
	seen := map[string]bool{}
	for _, r := range refs {
		if r = strings.TrimSpace(r); stripeRefRE.MatchString(r) && !seen[r] {
			seen[r] = true
			clean = append(clean, r)
		}
	}
	type line struct{ ref, org, order string }
	var lines []line
	orgSeen, ordSeen := map[string]bool{}, map[string]bool{}
	var orgIDs, orderIDs []string
	for i := 0; i < len(clean); i += 40 {
		batch := clean[i:min(i+40, len(clean))]
		for page := 0; page < 10; page++ {
			var raw jobj
			q := url.Values{"stripeRef": {strings.Join(batch, ",")}, "from": {"2020-01-01"}, "to": {time.Now().UTC().Format("2006-01-02")}, "size": {"100"}, "page": {strconv.Itoa(page)}}
			if err := sc.get(ctx, sc.up.Payments, "/v1/ledger/lines", q, &raw); err != nil {
				return out
			}
			items := objs(raw, "items")
			for _, l := range items {
				org := jstr(l, "orgId")
				if org == "" && scopedToOrg(jstr(l, "accountCode")) {
					org = jstr(l, "accountKey")
				}
				ord := jstr(l, "orderId")
				lines = append(lines, line{jstr(l, "stripeRef"), org, ord})
				if org != "" && ledgerIDRE.MatchString(org) && !orgSeen[org] {
					orgSeen[org] = true
					orgIDs = append(orgIDs, org)
				}
				if ord != "" && ledgerIDRE.MatchString(ord) && !ordSeen[ord] {
					ordSeen[ord] = true
					orderIDs = append(orderIDs, ord)
				}
			}
			if len(items) < 100 || int64((page+1)*100) >= int64(numberOf(raw, "total")) {
				break
			}
		}
	}
	orgNames := sc.names.resolve(ctx, sc, nameOrg, orgIDs)
	orderNames := sc.names.resolve(ctx, sc, nameOrder, orderIDs)
	add := func(list []string, v string) []string {
		if v == "" || slices.Contains(list, v) {
			return list
		}
		return append(list, v)
	}
	for _, l := range lines {
		o := out[l.ref]
		if o == nil {
			o = &ledgerOwner{}
			out[l.ref] = o
		}
		if l.org != "" {
			o.stores = add(o.stores, firstNonEmpty(orgNames[l.org], "Unknown seller"))
		}
		if l.order != "" {
			o.orders = add(o.orders, firstNonEmpty(orderNames[l.order], "Order"))
			o.orderIDs = add(o.orderIDs, l.order)
		}
	}
	return out
}

// stripeRefRE is the shape of a Stripe id: a short lowercase prefix, an underscore and letters, digits or underscores.
var stripeRefRE = regexp.MustCompile(`^[a-z]{1,10}_[A-Za-z0-9_]{4,120}$`)
