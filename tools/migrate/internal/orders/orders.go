// Package orders copies v1 orders (with their shipments, lines, payment and refunds) into v2's orders and payments, after
// the users import.
//
// Every v1 id is kept (order, shipment = v1 sub-order, line, payment, refund), so a re-run inserts nothing twice and v1 and
// v2 rows can be read side by side. Customers keep their Keycloak id, which is already their v2 identity.
//
// What moves: orders that were paid (a succeeded or authorised v1 payment) by a customer the users import brought across,
// of a mapped store. Each order keeps its frozen delivery address, totals and v1 number (v1's long ORD-<timestamp>-<hex>
// numbers lose the ORD- prefix to fit v2's 20 characters). Lines keep v1's snapshot (title, image, price); the variant
// becomes LEGACY-<v1 variant id>. v2 requires an order's tax and discount to be the sum of its lines', and v1 kept them per
// order, so v1's exact totals are split over the lines in proportion to their value, the last cents placed so the parts
// add up exactly: nothing is recalculated. A pickup order keeps
// the matched v2 pickup point (Seller.PickupLocationID), or a marker. The order's
// status is derived from its shipments as v2 does. Payments come across captured (or authorised, listed as open) with
// their refunds; failed attempts and abandoned checkouts are counted, not copied. Anything that cannot move is skipped
// with its reason, never guessed.
package orders

import (
	"context"
	"errors"
	"fmt"
	"regexp"
	"sort"
	"strconv"
	"strings"

	"github.com/billionairedev24/diaspora-commerce/tools/migrate/internal/db"
	"github.com/billionairedev24/diaspora-commerce/tools/migrate/internal/plan"
	"github.com/billionairedev24/diaspora-commerce/tools/migrate/internal/sellers"
)

// Step is this step's name in a preview or verification.
const Step = "orders"

// Deps is what the importer reads and writes.
type Deps struct {
	V1                         db.Conn // v1 app DB: schema-qualified orders.*, payment.*, seller.*
	Orders, Payments, Identity db.Conn // v2 schemas, unqualified tables
	Sellers                    Sellers
	FeeScheduleID              string // "" = the schedule in effect now
	// Charges are Stripe's successful payments. Where one paid an order, its amount is what the card paid, whatever v1 says.
	Charges []Charge
	// Keycloak finds, by email, the v2 account of a buyer the Users step left alone because v2 already had that email.
	Keycloak db.Conn
}

// Importer previews, verifies and undoes the orders import. Applying is running the preview's batches.
type Importer interface {
	// Preview converts every v1 order and returns what moves, what is skipped and why, and the SQL for v2 orders then
	// v2 payments.
	Preview(ctx context.Context) (plan.Preview, error)
	// Verify reads the imported orders and payments back from v2 and compares them with v1, money to the cent.
	Verify(ctx context.Context) (plan.Verification, error)
	// Reconcile accounts for Stripe's successful payments: which move, and why each other one does not.
	Reconcile(ctx context.Context, charges []Charge) (Reconciliation, error)
	// Undo removes orders/shipments/lines/payments/refunds whose id is a v1 id; needs only V1, Orders, Payments.
	Undo(ctx context.Context) (string, error)
}

type importerImpl struct{ d Deps }

var _ Importer = (*importerImpl)(nil)

// New is the orders importer over d.
func New(d Deps) Importer { return &importerImpl{d: d} }

// customer is one v2 identity user an order can belong to.
type customer struct {
	ID    string `json:"id"`
	Email string `json:"email"`
}

// loaded is the v1 orders with what v2 already holds, read once; everything after it is pure.
type loaded struct {
	rows      []v1Order
	customers map[string]string // v2 user id -> email
	taken     map[string]bool   // v2 order numbers used by orders that are not v1's
	charges   map[string]Charge // v1 order id -> the Stripe payment that paid it
	aliases   map[string]string // v1 buyer id -> the v2 account that has the same email under another id
}

// result is one v1 order converted: the v2 order, or why it cannot move.
type result struct {
	row    v1Order
	order  *order
	reason string
}

func (m *importerImpl) need(names ...string) error {
	conns := map[string]db.Conn{"v1": m.d.V1, "orders": m.d.Orders, "payments": m.d.Payments, "identity": m.d.Identity}
	var missing []string
	for _, n := range names {
		if conns[n] == nil {
			missing = append(missing, n)
		}
	}
	if len(missing) > 0 {
		return fmt.Errorf("orders import: connect the %s database first", strings.Join(missing, ", "))
	}
	return nil
}

func (m *importerImpl) load(ctx context.Context) (loaded, error) {
	if err := m.need("v1", "orders", "identity"); err != nil {
		return loaded{}, err
	}
	var in loaded
	if err := m.d.V1.JSON(ctx, exportSQL, &in.rows); err != nil {
		return loaded{}, fmt.Errorf("v1 orders: %w", err)
	}
	buyers := map[string]bool{}
	var buyerIDs, mine, numbers []string
	seenNumber := map[string]bool{}
	for _, r := range in.rows {
		mine = append(mine, r.ID)
		if r.BuyerID != "" && !buyers[r.BuyerID] {
			buyers[r.BuyerID] = true
			buyerIDs = append(buyerIDs, r.BuyerID)
		}
		if n, ok := v2Number(r.OrderNumber); ok && !seenNumber[n] {
			seenNumber[n] = true
			numbers = append(numbers, n)
		}
	}
	var users []customer
	if err := m.d.Identity.JSON(ctx, fmt.Sprintf("select coalesce(json_agg(json_build_object('id', id::text, 'email', email)), '[]'::json) "+
		"from user_account where id::text = any(array[%s])", db.List(buyerIDs)), &users); err != nil {
		return loaded{}, fmt.Errorf("v2 customers: %w", err)
	}
	in.customers = make(map[string]string, len(users))
	for _, u := range users {
		in.customers[u.ID] = u.Email
	}
	if err := m.matchByEmail(ctx, buyerIDs, &in); err != nil {
		return loaded{}, err
	}
	var taken []string
	if err := m.d.Orders.JSON(ctx, fmt.Sprintf("select coalesce(json_agg(number), '[]'::json) from customer_order where number = any(array[%s]) "+
		"and id::text <> all(array[%s])", db.List(numbers), db.List(mine)), &taken); err != nil {
		return loaded{}, fmt.Errorf("v2 order numbers: %w", err)
	}
	in.taken = make(map[string]bool, len(taken))
	for _, n := range taken {
		in.taken[n] = true
	}
	if len(m.d.Charges) > 0 {
		payments, sessions, err := m.links(ctx)
		if err != nil {
			return loaded{}, err
		}
		in.charges = chargesByOrder(in.rows, payments, sessions, m.d.Charges)
	}
	return in, nil
}

// matchByEmail attributes the orders of a buyer who is not in v2 under their v1 id to the v2 account with their email.
func (m *importerImpl) matchByEmail(ctx context.Context, buyers []string, in *loaded) error {
	var missing []string
	for _, id := range buyers {
		if _, ok := in.customers[id]; !ok {
			missing = append(missing, id)
		}
	}
	found, err := sellers.ByEmail(ctx, m.d.Keycloak, m.d.Identity, missing)
	if err != nil {
		return fmt.Errorf("v2 customers by email: %w", err)
	}
	in.aliases = map[string]string{}
	for v1ID, account := range found {
		in.aliases[v1ID], in.customers[account.ID] = account.ID, account.Email
	}
	return nil
}

// convertAll converts every v1 order in order. A number one order of this import takes is taken for the next, so two
// v1 numbers that shorten to the same v2 number do not both move.
func convertAll(in loaded, sellers Sellers) []result {
	customers := make(map[string]bool, len(in.customers))
	for id := range in.customers {
		customers[id] = true
	}
	taken := make(map[string]bool, len(in.taken))
	for n := range in.taken {
		taken[n] = true
	}
	out := make([]result, 0, len(in.rows))
	for _, r := range in.rows {
		var paidBy []Charge
		if c, ok := in.charges[r.ID]; ok {
			paidBy = []Charge{c}
		}
		row, alias := r, in.aliases[r.BuyerID]
		if alias != "" {
			row.BuyerID = alias
		}
		o, why := convert(row, sellers, customers, taken, paidBy...)
		if o != nil && alias != "" {
			o.Notes = append(o.Notes, "attributed to "+in.customers[alias]+"'s existing v2 account (same email)")
		}
		if o != nil {
			taken[o.Number] = true
		}
		out = append(out, result{row: r, order: o, reason: why})
	}
	return out
}

func moved(results []result) []*order {
	var out []*order
	for _, r := range results {
		if r.order != nil {
			out = append(out, r.order)
		}
	}
	return out
}

func (m *importerImpl) Preview(ctx context.Context) (plan.Preview, error) {
	in, err := m.load(ctx)
	if err != nil {
		return plan.Preview{}, err
	}
	results := convertAll(in, m.d.Sellers)
	fee := m.d.FeeScheduleID
	if fee == "" && len(moved(results)) > 0 {
		if err := m.need("payments"); err != nil {
			return plan.Preview{}, err
		}
		if err := m.d.Payments.JSON(ctx, "select to_json((select id::text from fee_schedule where effective_from <= now() "+
			"order by effective_from desc limit 1))", &fee); err != nil {
			return plan.Preview{}, fmt.Errorf("v2 fee schedule: %w", err)
		}
		if fee == "" {
			return plan.Preview{}, errors.New("no fee schedule in v2 payments: set the fee schedule id")
		}
	}
	return buildPreview(in, results, m.d.Sellers, fee), nil
}

// usersFirst says plainly when orders wait only because their buyers have not been imported: an order needs its
// customer in v2, so the Users step comes first.
func usersFirst(in loaded) []string {
	waiting := 0
	for _, o := range in.rows {
		if _, ok := in.customers[o.BuyerID]; !ok && o.BuyerID != "" && in.aliases[o.BuyerID] == "" {
			waiting++
		}
	}
	if waiting == 0 {
		return nil
	}
	return []string{fmt.Sprintf("Run the Users step first: the buyers of %d of %d v1 orders are not in v2 yet. "+
		"Nothing is lost; preview again after it and those orders can move.", waiting, len(in.rows))}
}

// buildPreview is the summary, one row per v1 order, and the two batches (v2 orders, then v2 payments).
func buildPreview(in loaded, results []result, sellers Sellers, fee string) plan.Preview {
	orders := moved(results)
	byStatus := map[string]int{}
	var shipments, lines, refunds, noted int
	var total, captured, refunded int64
	for _, o := range orders {
		byStatus[o.Status]++
		shipments += len(o.Shipments)
		lines += len(o.Lines)
		total += o.TotalMinor
		if o.Payment != nil {
			captured += o.Payment.CapturedMinor
			refunded += o.Payment.RefundedMinor
			refunds += len(o.Payment.Refunds)
		}
		if len(o.Notes) > 0 {
			noted++
		}
	}
	statuses := make([]string, 0, len(byStatus))
	for s := range byStatus {
		statuses = append(statuses, s)
	}
	sort.Strings(statuses)
	breakdown := make([]string, 0, len(statuses))
	for _, s := range statuses {
		breakdown = append(breakdown, fmt.Sprintf("%s %d", s, byStatus[s]))
	}
	if len(breakdown) == 0 {
		breakdown = []string{"none"}
	}
	paid := 0
	for _, o := range orders {
		if o.Payment != nil {
			paid++
		}
	}
	attempts := 0
	for _, r := range in.rows {
		attempts += len(r.Payments)
	}
	skipped := len(results) - len(orders)
	p := plan.Preview{
		Step: Step,
		Summary: []plan.Stat{
			{Label: "v1 orders", Value: strconv.Itoa(len(in.rows))},
			{Label: "orders to import", Value: fmt.Sprintf("%d (%s)", len(orders), strings.Join(breakdown, ", ")), Tone: "ok"},
			{Label: "shipments", Value: strconv.Itoa(shipments)},
			{Label: "lines", Value: strconv.Itoa(lines)},
			{Label: "money", Value: fmt.Sprintf("USD %s in totals, %s captured, %s refunded", decimal(total), decimal(captured), decimal(refunded))},
			{Label: "payments", Value: fmt.Sprintf("%d of %d v1 payment rows (the rest are failed or abandoned attempts)", paid, attempts)},
			{Label: "refunds", Value: strconv.Itoa(refunds)},
			{Label: "skipped", Value: strconv.Itoa(skipped), Tone: tone(skipped, "warn")},
			{Label: "to read before cut-over", Value: fmt.Sprintf("%d orders", noted), Tone: tone(noted, "warn")},
		},
		Columns: []string{"Number", "Customer", "Status", "Total", "Seller(s)", "Lines"},
		Notes:   append(usersFirst(in), skipReasons(results)...),
		Batches: []plan.Batch{
			{Target: "orders", Statements: orderStatements(orders)},
			{Target: "payments", Statements: paymentStatements(orders, fee)},
		},
	}
	for _, r := range results {
		p.Rows = append(p.Rows, previewRow(r, in.customers, sellers))
	}
	return p
}

func tone(n int, bad string) string {
	if n > 0 {
		return bad
	}
	return "ok"
}

// previewRow is one v1 order in the table: names over ids, v2's number and status when it moves, v1's when skipped.
func previewRow(r result, emails map[string]string, sellers Sellers) plan.Row {
	who := r.row.BuyerID
	if e := emails[who]; e != "" {
		who = e
	} else if who == "" {
		who = or(r.row.GuestEmail, "guest")
	}
	var names []string
	seen := map[string]bool{}
	items := 0
	for _, s := range r.row.Shipments {
		items += len(s.Items)
		n := or(sellers[s.StoreID].Name, s.StoreName, s.StoreID)
		if !seen[n] {
			seen[n] = true
			names = append(names, n)
		}
	}
	if o := r.order; o != nil {
		row := plan.Row{Cells: []string{o.Number, who, o.Status, money(o.TotalMinor), strings.Join(names, ", "),
			strconv.Itoa(len(o.Lines))}, Outcome: plan.Moves}
		if len(o.Notes) > 0 {
			row.Outcome, row.Reason = plan.Note, strings.Join(o.Notes, "; ")
		}
		return row
	}
	return plan.Row{Cells: []string{r.row.OrderNumber, who, "v1 " + r.row.Status, money(int64(r.row.TotalCents)),
		strings.Join(names, ", "), strconv.Itoa(items)}, Outcome: plan.Skipped, Reason: r.reason}
}

var (
	anID     = regexp.MustCompile(`[0-9a-f]{8}-[0-9a-f-]{27}`)
	v1Status = regexp.MustCompile(`\(v1 status [a-z_]+\)`)
)

// skipReasons is each reason orders are skipped for, with how many, most common first.
func skipReasons(results []result) []string {
	counts := map[string]int{}
	var keys []string
	for _, r := range results {
		if r.order != nil {
			continue
		}
		key := v1Status.ReplaceAllString(anID.ReplaceAllString(r.reason, "<id>"), "")
		if counts[key] == 0 {
			keys = append(keys, key)
		}
		counts[key]++
	}
	sort.SliceStable(keys, func(a, b int) bool { return counts[keys[a]] > counts[keys[b]] })
	out := make([]string, 0, len(keys))
	for _, k := range keys {
		out = append(out, fmt.Sprintf("%d skipped: %s", counts[k], k))
	}
	return out
}

const verifyOrdersSQL = `
select coalesce(json_object_agg(o.id::text, json_build_object('total', o.total_minor, 'status', o.status, 'customer', o.customer_id,
  'shipments', (select count(*) from shipment s where s.order_id = o.id),
  'lines', (select count(*) from order_line l where l.order_id = o.id),
  'items', (select coalesce(sum(l.quantity * l.unit_price_minor), 0) from order_line l where l.order_id = o.id),
  'tax', o.tax_minor, 'line_tax', (select coalesce(sum(l.tax_minor), 0) from order_line l where l.order_id = o.id),
  'discount', o.discount_minor, 'line_discount', (select coalesce(sum(l.discount_minor), 0) from order_line l where l.order_id = o.id),
  'shipping', o.shipping_minor, 'shipment_shipping', (select coalesce(sum(s.shipping_minor), 0) from shipment s where s.order_id = o.id),
  'pickup_without_point', (select count(*) from shipment s where s.order_id = o.id and s.delivery_method = 'PICKUP'
                           and coalesce(s.pickup_location_id, '') = ''))), '{}'::json)
from customer_order o where o.id = any(array[%s]::uuid[])
`

const verifyPaymentsSQL = `
select coalesce(json_object_agg(p.id::text, json_build_object('amount', p.amount_minor, 'captured', p.captured_minor, 'credit', p.credit_minor,
  'refunded', p.refunded_minor, 'refunds', (select count(*) from payment_refund r where r.payment_id = p.id))), '{}'::json)
from payment p where p.id = any(array[%s]::uuid[])
`

// v2Order is an imported order read back, with the sums v2's own invariants compare it to.
type v2Order struct {
	Total            int64  `json:"total"`
	Status           string `json:"status"`
	Customer         string `json:"customer"`
	Shipments        int64  `json:"shipments"`
	Lines            int64  `json:"lines"`
	Items            int64  `json:"items"`
	Tax              int64  `json:"tax"`
	LineTax          int64  `json:"line_tax"`
	Discount         int64  `json:"discount"`
	LineDiscount     int64  `json:"line_discount"`
	Shipping         int64  `json:"shipping"`
	ShipmentShipping int64  `json:"shipment_shipping"`
	PickupNoPoint    int64  `json:"pickup_without_point"`
}

// v2Payment is an imported payment read back.
type v2Payment struct {
	Amount   int64 `json:"amount"`
	Captured int64 `json:"captured"`
	Credit   int64 `json:"credit"`
	Refunded int64 `json:"refunded"`
	Refunds  int64 `json:"refunds"`
}

func (m *importerImpl) Verify(ctx context.Context) (plan.Verification, error) {
	if err := m.need("payments"); err != nil {
		return plan.Verification{}, err
	}
	in, err := m.load(ctx)
	if err != nil {
		return plan.Verification{}, err
	}
	orders := moved(convertAll(in, m.d.Sellers))
	var oids, pids []string
	for _, o := range orders {
		oids = append(oids, o.ID)
		if o.Payment != nil {
			pids = append(pids, o.Payment.ID)
		}
	}
	got := map[string]v2Order{}
	if err := m.d.Orders.JSON(ctx, fmt.Sprintf(verifyOrdersSQL, db.List(oids)), &got); err != nil {
		return plan.Verification{}, fmt.Errorf("v2 orders: %w", err)
	}
	pays := map[string]v2Payment{}
	if err := m.d.Payments.JSON(ctx, fmt.Sprintf(verifyPaymentsSQL, db.List(pids)), &pays); err != nil {
		return plan.Verification{}, fmt.Errorf("v2 payments: %w", err)
	}
	return compare(orders, got, pays), nil
}

// compare is v1 against what v2 holds: each order's total, customer, shipments, lines and items; v2's own invariants (tax,
// discount and shipping are the sums of the lines and shipments, a pickup names its point); each payment's amount,
// captured, credit, refunded and refund count; and the totals overall.
func compare(orders []*order, got map[string]v2Order, pays map[string]v2Payment) plan.Verification {
	var problems []string
	var v1Total, v2Total int64
	wantPayments := 0
	for _, o := range orders {
		v1Total += o.TotalMinor
		if o.Payment != nil {
			wantPayments++
		}
		g, ok := got[o.ID]
		if !ok {
			problems = append(problems, fmt.Sprintf("%s %s: not in v2 orders", o.Number, o.ID))
			continue
		}
		differ := func(what string, v2, v1 any) {
			if v2 != v1 {
				problems = append(problems, fmt.Sprintf("%s: %s is %v in v2, %v in v1", o.Number, what, v2, v1))
			}
		}
		differ("total", g.Total, o.TotalMinor)
		differ("customer", g.Customer, o.CustomerID)
		differ("shipments", g.Shipments, int64(len(o.Shipments)))
		differ("lines", g.Lines, int64(len(o.Lines)))
		differ("items", g.Items, o.ItemsMinor)
		for _, c := range []struct {
			whole        string
			value, parts int64
		}{{"tax", g.Tax, g.LineTax}, {"discount", g.Discount, g.LineDiscount}, {"shipping", g.Shipping, g.ShipmentShipping}} {
			if c.value != c.parts {
				problems = append(problems, fmt.Sprintf("%s: order %s %d is not the sum of its lines/shipments %d (v2 cannot load it)",
					o.Number, c.whole, c.value, c.parts))
			}
		}
		if g.PickupNoPoint > 0 {
			problems = append(problems, fmt.Sprintf("%s: a pickup shipment has no pickup point (v2 cannot load it)", o.Number))
		}
		if o.Payment == nil {
			continue
		}
		p, ok := pays[o.Payment.ID]
		if !ok {
			problems = append(problems, fmt.Sprintf("%s: payment %s not in v2 payments", o.Number, o.Payment.ID))
			continue
		}
		differ("payment amount", p.Amount, o.Payment.AmountMinor)
		differ("payment captured", p.Captured, o.Payment.CapturedMinor)
		differ("payment credit", p.Credit, o.Payment.CreditMinor)
		differ("payment refunded", p.Refunded, o.Payment.RefundedMinor)
		differ("payment refunds", p.Refunds, int64(len(o.Payment.Refunds)))
	}
	for _, g := range got {
		v2Total += g.Total
	}
	if v1Total != v2Total {
		problems = append(problems, fmt.Sprintf("totals differ: v1 %s, v2 %s", decimal(v1Total), decimal(v2Total)))
	}
	return plan.Verification{
		Step: Step,
		Summary: []plan.Stat{
			{Label: "orders in v2", Value: fmt.Sprintf("%d of %d", len(got), len(orders)), Tone: tone(len(orders)-len(got), "bad")},
			{Label: "payments in v2", Value: fmt.Sprintf("%d of %d", len(pays), wantPayments), Tone: tone(wantPayments-len(pays), "bad")},
			{Label: "totals", Value: fmt.Sprintf("v1 %s, v2 %s", decimal(v1Total), decimal(v2Total)), Tone: tone(boolInt(v1Total != v2Total), "bad")},
		},
		Problems: problems,
	}
}

func boolInt(b bool) int {
	if b {
		return 1
	}
	return 0
}

// v1IDs is every v1 order with its payment ids.
type v1IDs struct {
	Order    string   `json:"o"`
	Payments []string `json:"p"`
}

func (m *importerImpl) Undo(ctx context.Context) (string, error) {
	if err := m.need("v1", "orders", "payments"); err != nil {
		return "", err
	}
	var rows []v1IDs
	if err := m.d.V1.JSON(ctx, "select coalesce(json_agg(json_build_object('o', o.id::text, 'p', (select coalesce(json_agg(p.id::text), '[]'::json) "+
		"from payment.payments p where p.order_id = o.id))), '[]'::json) from orders.orders o", &rows); err != nil {
		return "", fmt.Errorf("v1 order ids: %w", err)
	}
	oids, pids := undoIDs(rows)
	paymentsSQL, ordersSQL := undoStatements(oids, pids)
	if err := m.d.Payments.Tx(ctx, paymentsSQL); err != nil {
		return "", fmt.Errorf("remove imported payments: %w", err)
	}
	if err := m.d.Orders.Tx(ctx, ordersSQL); err != nil {
		return "", fmt.Errorf("remove imported orders (the payments are already removed): %w", err)
	}
	return fmt.Sprintf("removed from v2 every order and payment whose id is a v1 id (%d v1 orders, %d v1 payments)", len(oids), len(pids)), nil
}

func undoIDs(rows []v1IDs) (oids, pids []string) {
	for _, r := range rows {
		oids = append(oids, r.Order)
		pids = append(pids, r.Payments...)
	}
	return oids, pids
}

// undoStatements removes, by v1 id only, the payments with their refunds, and the orders with their shipments and lines.
func undoStatements(oids, pids []string) (payments, orders []string) {
	p, o := db.List(pids), db.List(oids)
	payments = []string{
		fmt.Sprintf("delete from payment_refund where payment_id = any(array[%s]::uuid[]);", p),
		fmt.Sprintf("delete from payment where id = any(array[%s]::uuid[]);", p),
	}
	orders = []string{
		fmt.Sprintf("delete from order_coupon where order_id = any(array[%s]::uuid[]);", o),
		fmt.Sprintf("delete from order_line where order_id = any(array[%s]::uuid[]);", o),
		fmt.Sprintf("delete from shipment where order_id = any(array[%s]::uuid[]);", o),
		fmt.Sprintf("delete from customer_order where id = any(array[%s]::uuid[]);", o),
	}
	return payments, orders
}
