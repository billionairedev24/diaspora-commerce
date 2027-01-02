package orders

import (
	"context"
	"encoding/csv"
	"errors"
	"fmt"
	"io"
	"slices"
	"sort"
	"strconv"
	"strings"
)

// Charge is one successful payment in Stripe's export.
type Charge struct {
	IDs         []string // every Stripe id on the row (payment intent, charge, checkout session)
	Checkout    string   // v1's checkout session, from the payment's metadata
	OrderID     string   // v1's order, from the payment's metadata
	AmountCents int64
	Refunded    int64
	Created     string
}

// ReconcileLine is one Stripe payment and what the migration does with it.
type ReconcileLine struct {
	Stripe  string `json:"stripe"`
	Created string `json:"created"`
	Amount  string `json:"amount"`
	Order   string `json:"order"`
	Moves   bool   `json:"moves"`
	What    string `json:"what"`
}

// Reconciliation accounts for every successful Stripe payment against what would move.
type Reconciliation struct {
	Payments    int             `json:"payments"`
	Stripe      string          `json:"stripe"`
	Moving      string          `json:"moving"`
	Missing     string          `json:"missing"`
	Lines       []ReconcileLine `json:"lines"`       // what does not add up, first
	NotInStripe []string        `json:"notInStripe"` // orders that move but have no payment in the export
}

// paidStatus are the statuses Stripe's exports give a payment that took money.
var paidStatus = map[string]bool{"paid": true, "succeeded": true, "refunded": true, "partial_refund": true, "partially refunded": true}

// ReadStripeCSV reads the payments export of the Stripe dashboard, keeping the payments that took money.
func ReadStripeCSV(text string) ([]Charge, error) {
	r := csv.NewReader(strings.NewReader(strings.TrimPrefix(text, "\ufeff")))
	r.FieldsPerRecord = -1
	header, err := r.Read()
	if err != nil {
		return nil, fmt.Errorf("this is not a CSV file: %w", err)
	}
	column := map[string]int{}
	for i, h := range header {
		column[strings.ToLower(strings.TrimSpace(h))] = i
	}
	amountAt, hasAmount := column["amount"]
	statusAt, hasStatus := column["status"]
	if !hasAmount || !hasStatus {
		return nil, errors.New("the file needs Amount and Status columns: export Payments from the Stripe dashboard")
	}
	var out []Charge
	for {
		row, err := r.Read()
		if errors.Is(err, io.EOF) {
			return out, nil
		}
		if err != nil {
			return nil, fmt.Errorf("read the CSV: %w", err)
		}
		cell := func(i int) string {
			if i < len(row) {
				return strings.TrimSpace(row[i])
			}
			return ""
		}
		if !paidStatus[strings.ToLower(cell(statusAt))] {
			continue
		}
		c := Charge{AmountCents: parseCents(cell(amountAt))}
		if i, ok := column["amount refunded"]; ok {
			c.Refunded = parseCents(cell(i))
		}
		for name, i := range column {
			if strings.HasPrefix(name, "created") {
				c.Created = cell(i)
			}
		}
		for i := range row {
			v := cell(i)
			if strings.HasPrefix(v, "pi_") || strings.HasPrefix(v, "ch_") || strings.HasPrefix(v, "py_") || strings.HasPrefix(v, "cs_") {
				c.IDs = append(c.IDs, v)
			}
		}
		if i, ok := column["checkout_session_id (metadata)"]; ok {
			c.Checkout = cell(i)
		}
		if i, ok := column["order_id (metadata)"]; ok {
			c.OrderID = cell(i)
		}
		// The payment intent names the payment best; v1 stores it.
		sort.SliceStable(c.IDs, func(a, b int) bool { return strings.HasPrefix(c.IDs[a], "pi_") && !strings.HasPrefix(c.IDs[b], "pi_") })
		if len(c.IDs) > 0 {
			out = append(out, c)
		}
	}
}

func parseCents(s string) int64 {
	f, err := strconv.ParseFloat(strings.NewReplacer(",", "", "$", "").Replace(s), 64)
	if err != nil {
		return 0
	}
	if f < 0 {
		return int64(f*100 - 0.5)
	}
	return int64(f*100 + 0.5)
}

// Every payment and checkout v1 has, including those no order points at: a charge can be known to v1 only there.
const (
	allPaymentsSQL = `select coalesce(json_agg(json_build_object('intent', provider_payment_id, 'order', order_id,
'checkout', checkout_session_id, 'status', status)), '[]'::json) from payment.payments`
	sessionsSQL = `select coalesce(json_agg(json_build_object('id', id, 'intent', payment_intent_id, 'order', converted_order_id,
'status', status)), '[]'::json) from orders.checkout_sessions`
)

// v1Link is a v1 payment or checkout: what it says about which order a Stripe payment paid.
type v1Link struct {
	ID       string `json:"id"`
	Intent   string `json:"intent"`
	Order    string `json:"order"`
	Checkout string `json:"checkout"`
	Status   string `json:"status"`
}

// Complete is true when every Stripe payment is recorded by an order that moves.
func (r Reconciliation) Complete() bool { return r.Missing == money(0) }

// links reads what v1's payments and checkouts say about which order each Stripe payment paid.
func (m *importerImpl) links(ctx context.Context) (payments, sessions []v1Link, err error) {
	if err := m.d.V1.JSON(ctx, allPaymentsSQL, &payments); err != nil {
		return nil, nil, fmt.Errorf("v1 payments: %w", err)
	}
	if err := m.d.V1.JSON(ctx, sessionsSQL, &sessions); err != nil {
		return nil, nil, fmt.Errorf("v1 checkouts: %w", err)
	}
	return payments, sessions, nil
}

// Reconcile matches Stripe's successful payments to the v1 orders by payment, checkout and order id.
func (m *importerImpl) Reconcile(ctx context.Context, charges []Charge) (Reconciliation, error) {
	with := *m
	with.d.Charges = charges
	in, err := with.load(ctx)
	if err != nil {
		return Reconciliation{}, err
	}
	payments, sessions, err := m.links(ctx)
	if err != nil {
		return Reconciliation{}, err
	}
	return reconcile(convertAll(in, m.d.Sellers), payments, sessions, charges), nil
}

// orderFor is the v1 order a Stripe payment paid, among those known says exist.
func orderFor(c Charge, t trail, byIntent map[string]string, known func(string) bool) []string {
	candidates := t.orders
	for _, id := range c.IDs {
		candidates = append(candidates, byIntent[id])
	}
	return slices.DeleteFunc(slices.Clone(candidates), func(id string) bool { return !known(id) })
}

// intents maps each payment intent v1's orders name to its order.
func intents(rows []v1Order) map[string]string {
	out := map[string]string{}
	for _, r := range rows {
		for _, p := range r.Payments {
			if p.ProviderPaymentID != "" {
				out[p.ProviderPaymentID] = r.ID
			}
		}
	}
	return out
}

// chargesByOrder gives each order the first Stripe payment that names it; a second one is reported by reconcile.
func chargesByOrder(rows []v1Order, payments, sessions []v1Link, charges []Charge) map[string]Charge {
	exists := map[string]bool{}
	for _, r := range rows {
		exists[r.ID] = true
	}
	byIntent, out := intents(rows), map[string]Charge{}
	for _, c := range charges {
		for _, id := range orderFor(c, follow(c, payments, sessions), byIntent, func(id string) bool { return exists[id] }) {
			if _, taken := out[id]; !taken {
				out[id] = c
				break
			}
		}
	}
	return out
}

// trail is everything v1 says about one Stripe payment.
type trail struct {
	payment, checkout *v1Link
	orders            []string // order ids named, best first
}

func follow(c Charge, payments, sessions []v1Link) trail {
	var t trail
	has := func(id string) bool { return id != "" && slices.Contains(c.IDs, id) }
	for i := range payments {
		if has(payments[i].Intent) {
			t.payment = &payments[i]
		}
	}
	for i := range sessions {
		if (c.Checkout != "" && sessions[i].ID == c.Checkout) || has(sessions[i].Intent) {
			t.checkout = &sessions[i]
		}
	}
	if t.payment == nil && c.Checkout != "" {
		for i := range payments {
			if payments[i].Checkout == c.Checkout {
				t.payment = &payments[i]
			}
		}
	}
	if t.payment != nil {
		t.orders = append(t.orders, t.payment.Order)
	}
	t.orders = append(t.orders, c.OrderID)
	if t.checkout != nil {
		t.orders = append(t.orders, t.checkout.Order)
	}
	return t
}

func reconcile(results []result, payments, sessions []v1Link, charges []Charge) Reconciliation {
	byOrder := map[string]result{}
	rows := make([]v1Order, 0, len(results))
	for _, r := range results {
		byOrder[r.row.ID] = r
		rows = append(rows, r.row)
	}
	byIntent := intents(rows)
	var out Reconciliation
	var total, moving int64
	matched := map[string]bool{}
	for _, c := range charges {
		total += c.AmountCents
		line := ReconcileLine{Stripe: c.IDs[0], Created: c.Created, Amount: money(c.AmountCents)}
		t := follow(c, payments, sessions)
		candidates := orderFor(c, t, byIntent, func(id string) bool { _, ok := byOrder[id]; return ok })
		var r result
		found := false
		for _, id := range candidates {
			// The first order nothing else paid for, as the import chooses it.
			if x := byOrder[id]; !found || (matched[r.row.ID] && !matched[x.row.ID]) {
				r, found = x, true
			}
		}
		switch {
		case !found && t.payment != nil:
			line.What = "charged: v1 has the payment (" + t.payment.Status + ") but no order for it"
		case !found && t.checkout != nil:
			line.What = "charged: v1 only has a checkout (" + t.checkout.Status + ") that never became an order"
		case !found:
			line.What = "charged: nothing in v1 knows this payment"
		case r.order == nil:
			line.Order = r.row.OrderNumber
			line.What = "charged, but not moving: " + r.reason
		case matched[r.row.ID]:
			line.Order = r.row.OrderNumber
			line.What = "a SECOND charge for an order that already has one: check whether to refund it"
		default:
			matched[r.row.ID] = true
			line.Order, line.Moves = r.row.OrderNumber, true
			line.What = "moves"
			var refunded int64
			if r.order.Payment != nil {
				refunded = r.order.Payment.RefundedMinor
			}
			want := int64(r.row.TotalCents) - int64(r.row.StoreCreditAppliedCents)
			switch {
			case c.Refunded != refunded:
				line.What = "not recorded in full: Stripe refunded " + money(c.Refunded) + ", v1 records " + money(refunded)
			case c.AmountCents < want:
				moving += c.AmountCents
				line.What = "moves: Stripe's amount is recorded; the " + money(want-c.AmountCents) + " below v1's total is kept as a discount"
			case c.AmountCents > want:
				moving += c.AmountCents
				line.What = "moves: Stripe's amount is recorded, " + money(c.AmountCents-want) + " more than v1's total (overcharge)"
			default:
				moving += c.AmountCents
			}
		}
		out.Lines = append(out.Lines, line)
	}
	for _, r := range results {
		if r.order != nil && cardPart(r.order) > 0 && !matched[r.row.ID] {
			out.NotInStripe = append(out.NotInStripe, r.row.OrderNumber+" ("+money(int64(r.row.TotalCents))+")")
		}
	}
	sort.SliceStable(out.Lines, func(i, j int) bool { return out.Lines[i].What != "moves" && out.Lines[j].What == "moves" })
	out.Payments, out.Stripe, out.Moving, out.Missing = len(charges), money(total), money(moving), money(total-moving)
	return out
}

// cardPart is what the card paid of an order: nothing for one coupons or store credit covered.
func cardPart(o *order) int64 {
	if o.Payment == nil {
		return 0
	}
	return o.Payment.AmountMinor - o.Payment.CreditMinor
}
