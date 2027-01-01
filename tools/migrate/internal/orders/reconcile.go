package orders

import (
	"context"
	"encoding/csv"
	"errors"
	"fmt"
	"io"
	"sort"
	"strconv"
	"strings"
)

// Charge is one successful payment in Stripe's export.
type Charge struct {
	IDs         []string // every Stripe id on the row (payment intent, charge, checkout session)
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

const sessionsSQL = `select coalesce(json_object_agg(payment_intent_id, status), '{}'::json) from orders.checkout_sessions
where payment_intent_id is not null`

// Reconcile matches Stripe's successful payments to the v1 orders by payment id.
func (m *importerImpl) Reconcile(ctx context.Context, charges []Charge) (Reconciliation, error) {
	in, err := m.load(ctx)
	if err != nil {
		return Reconciliation{}, err
	}
	sessions := map[string]string{}
	if err := m.d.V1.JSON(ctx, sessionsSQL, &sessions); err != nil {
		sessions = map[string]string{} // a v1 without that table: nothing more to say about unknown payments
	}
	return reconcile(convertAll(in, m.d.Sellers), sessions, charges), nil
}

func reconcile(results []result, sessions map[string]string, charges []Charge) Reconciliation {
	type hit struct {
		r       result
		payment v1Payment
	}
	byID := map[string]hit{}
	for _, r := range results {
		for _, p := range r.row.Payments {
			if p.ProviderPaymentID != "" {
				byID[p.ProviderPaymentID] = hit{r: r, payment: p}
			}
		}
	}
	var out Reconciliation
	var total, moving int64
	matched := map[string]bool{}
	for _, c := range charges {
		total += c.AmountCents
		line := ReconcileLine{Stripe: c.IDs[0], Created: c.Created, Amount: money(c.AmountCents)}
		var h hit
		found := false
		for _, id := range c.IDs {
			if x, ok := byID[id]; ok {
				h, found, line.Stripe = x, true, id
				break
			}
		}
		switch {
		case !found:
			line.What = "NO v1 PAYMENT has this id"
			for _, id := range c.IDs {
				if st, ok := sessions[id]; ok {
					line.What = "charged, but v1 only has a checkout (" + st + ") and no order"
				}
			}
		case h.r.order == nil:
			line.Order = h.r.row.OrderNumber
			line.What = "charged, but not moving: " + h.r.reason + " (v1 payment status " + h.payment.Status + ")"
		case matched[h.r.row.ID]:
			line.Order = h.r.row.OrderNumber
			line.What = "a SECOND charge for an order that already has one: check whether to refund it"
		default:
			matched[h.r.row.ID] = true
			line.Order, line.Moves = h.r.row.OrderNumber, true
			moving += c.AmountCents
			line.What = "moves"
			if want := int64(h.r.row.TotalCents) - int64(h.r.row.StoreCreditAppliedCents); want != c.AmountCents {
				line.What = "moves, but v1's order total is " + money(want)
			}
		}
		out.Lines = append(out.Lines, line)
	}
	for _, r := range results {
		if r.order != nil && !matched[r.row.ID] {
			out.NotInStripe = append(out.NotInStripe, r.row.OrderNumber+" ("+money(int64(r.row.TotalCents))+")")
		}
	}
	sort.SliceStable(out.Lines, func(i, j int) bool { return out.Lines[i].What != "moves" && out.Lines[j].What == "moves" })
	out.Payments, out.Stripe, out.Moving, out.Missing = len(charges), money(total), money(moving), money(total-moving)
	return out
}
