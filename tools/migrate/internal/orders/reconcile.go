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

// Reconcile matches Stripe's successful payments to the v1 orders by payment, checkout and order id.
func (m *importerImpl) Reconcile(ctx context.Context, charges []Charge) (Reconciliation, error) {
	in, err := m.load(ctx)
	if err != nil {
		return Reconciliation{}, err
	}
	var payments, sessions []v1Link
	if err := m.d.V1.JSON(ctx, allPaymentsSQL, &payments); err != nil {
		return Reconciliation{}, fmt.Errorf("v1 payments: %w", err)
	}
	if err := m.d.V1.JSON(ctx, sessionsSQL, &sessions); err != nil {
		return Reconciliation{}, fmt.Errorf("v1 checkouts: %w", err)
	}
	return reconcile(convertAll(in, m.d.Sellers), payments, sessions, charges), nil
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
	byIntent := map[string]string{}
	for _, r := range results {
		byOrder[r.row.ID] = r
		for _, p := range r.row.Payments {
			if p.ProviderPaymentID != "" {
				byIntent[p.ProviderPaymentID] = r.row.ID
			}
		}
	}
	var out Reconciliation
	var total, moving int64
	matched := map[string]bool{}
	for _, c := range charges {
		total += c.AmountCents
		line := ReconcileLine{Stripe: c.IDs[0], Created: c.Created, Amount: money(c.AmountCents)}
		t := follow(c, payments, sessions)
		candidates := t.orders
		for _, id := range c.IDs {
			candidates = append(candidates, byIntent[id])
		}
		var r result
		found := false
		for _, id := range candidates {
			if x, ok := byOrder[id]; ok {
				// An order that moves beats one that does not.
				if !found || (r.order == nil && x.order != nil) {
					r, found = x, true
				}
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
			moving += c.AmountCents
			line.What = "moves"
			if want := cardPart(r.row, r.order); want != c.AmountCents {
				line.What = "moves, but v1's order total is " + money(want)
			}
		}
		out.Lines = append(out.Lines, line)
	}
	for _, r := range results {
		if r.order != nil && cardPart(r.row, r.order) > 0 && !matched[r.row.ID] {
			out.NotInStripe = append(out.NotInStripe, r.row.OrderNumber+" ("+money(int64(r.row.TotalCents))+")")
		}
	}
	sort.SliceStable(out.Lines, func(i, j int) bool { return out.Lines[i].What != "moves" && out.Lines[j].What == "moves" })
	out.Payments, out.Stripe, out.Moving, out.Missing = len(charges), money(total), money(moving), money(total-moving)
	return out
}

// cardPart is what the card paid of an order: nothing for one coupons or store credit covered.
func cardPart(row v1Order, o *order) int64 {
	switch {
	case o.Payment != nil:
		return o.Payment.AmountMinor - o.Payment.CreditMinor
	case row.CouponCents > 0:
		return 0
	default:
		return int64(row.TotalCents) - int64(row.StoreCreditAppliedCents)
	}
}
