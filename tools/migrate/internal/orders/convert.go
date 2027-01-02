package orders

import (
	"fmt"
	"slices"
	"sort"
	"strings"
)

// shipmentStatus is v1 fulfillment_status to v2 ShipmentStatus. "picked_up" and the refund states depend on the shipment
// and are decided in v2ShipmentStatus.
var shipmentStatus = map[string]string{
	"pending": "PLACED", "awaiting_payment": "PLACED", "placed": "PLACED",
	"confirmed": "CONFIRMED", "paid": "CONFIRMED", "accepted": "CONFIRMED",
	"processing": "PACKED", "packed": "PACKED",
	"ready_for_pickup": "READY", "ready": "READY",
	"dispatched": "IN_TRANSIT", "shipped": "IN_TRANSIT", "in_transit": "IN_TRANSIT",
	"out_for_delivery": "OUT_FOR_DELIVERY",
	"delivered":        "DELIVERED", "completed": "DELIVERED",
	"delivery_exception": "DELIVERY_FAILED", "exception": "DELIVERY_FAILED", "failed": "DELIVERY_FAILED",
	"cancelled": "CANCELLED", "canceled": "CANCELLED",
	"returned": "RETURNED",
}

var (
	finalStatus    = map[string]bool{"DELIVERED": true, "RETURNED": true, "CANCELLED": true}
	notMovedStatus = map[string]bool{"PLACED": true, "CONFIRMED": true, "CANCELLED": true}
	refundStatus   = map[string]string{"succeeded": "SUCCEEDED", "pending": "PENDING", "processing": "PENDING", "failed": "FAILED", "canceled": "FAILED"}
	fulfilments    = map[string]bool{"SELLER_FULFILLED": true, "RETAIL_1P": true}
	deliveries     = map[string]bool{"CARRIER": true, "AFROTRANSACT_DELIVERY": true, "SELLER_SHIPS": true, "SELLER_SELF_SHIPS": true, "PICKUP": true}
)

// numberMax is the length of v2's order number column.
const numberMax = 20

// line is one v2 order_line.
type line struct {
	ID, ShipmentID     string
	LineNo             int
	VariantATIN, Title string
	ImageURL           string // "" is null
	Quantity           int64
	UnitPriceMinor     int64
	SellerOrgID        string
	SellerName         string
	TaxMinor           int64
	DiscountMinor      int64
}

// shipment is one v2 shipment: a v1 sub-order, one seller's part of the order.
type shipment struct {
	ID               string
	Seq              int
	SellerOrgID      string
	SellerName       string
	FulfilmentType   string
	DeliveryMethod   string
	Status           string
	ShippingMinor    int64
	TrackingNumber   string // "" is null
	DeliveredAt      string // "" is null
	StatusChangedAt  string
	CreatedAt        string
	PickupLocationID string // "" is null
}

// refund is one v2 payment_refund.
type refund struct {
	ID, StripeRefundID string
	AmountMinor        int64
	Status             string
	Reason             *string
	CreatedAt          string
	SettledAt          string // "" is null
}

// payment is one v2 payment: the whole order (amount), the part paid with v1 store credit beside it.
type payment struct {
	ID            string
	Intent        string // "" is null; only a Stripe PaymentIntent id (pi_...)
	Status        string
	AmountMinor   int64
	CapturedMinor int64
	RefundedMinor int64
	CreditMinor   int64
	CreatedAt     string
	AuthorizedAt  string // "" is null
	Refunds       []refund
}

// shipTo is the order's frozen delivery address, as v2's ship_to json (field order kept for a readable script).
type shipTo struct {
	FullName     *string  `json:"fullName"`
	Phone        *string  `json:"phone"`
	Line1        string   `json:"line1"`
	Line2        *string  `json:"line2"`
	City         *string  `json:"city"`
	State        *string  `json:"state"`
	PostalCode   *string  `json:"postalCode"`
	Country      string   `json:"country"`
	AddressID    *string  `json:"addressId"`
	Instructions *string  `json:"instructions"`
	Lat          *float64 `json:"lat"`
	Lng          *float64 `json:"lng"`
}

// order is one v1 order as v2 will hold it.
type order struct {
	ID, Number, V1Number, CustomerID string
	Currency, Status                 string
	ItemsMinor                       int64
	ShippingMinor                    int64
	TaxMinor                         int64
	DiscountMinor                    int64
	TotalMinor                       int64
	ShipTo                           *shipTo // nil for a pickup-only order
	PlacedAt, CreatedAt, UpdatedAt   string
	Shipments                        []shipment
	Lines                            []line
	Payment                          *payment
	Notes                            []string
}

// split shares total over weights in proportion, each part whole cents, the cents left over to the largest fractions (the
// first of equal ones), so the parts always add up to total. With no weight at all the first part takes everything.
func split(total int64, weights []int64) []int64 {
	if len(weights) == 0 {
		return nil
	}
	if total < 0 {
		parts := split(-total, weights)
		for i := range parts {
			parts[i] = -parts[i]
		}
		return parts
	}
	var base int64
	for _, w := range weights {
		base += w
	}
	parts := make([]int64, len(weights))
	if base <= 0 {
		parts[0] = total
		return parts
	}
	rest := make([]int64, len(weights)) // each part's fraction, in 1/base cents
	var sum int64
	for i, w := range weights {
		parts[i] = total * w / base
		rest[i] = total*w - parts[i]*base
		sum += parts[i]
	}
	order := make([]int, len(weights))
	for i := range order {
		order[i] = i
	}
	sort.SliceStable(order, func(a, b int) bool { return rest[order[a]] > rest[order[b]] })
	for k := int64(0); k < total-sum && int(k) < len(order); k++ {
		parts[order[k]]++
	}
	return parts
}

// v2Number is v1's order number as v2 keeps it: v1's long ORD-<timestamp>-<hex> numbers lose the ORD- prefix to fit v2's
// 20 characters. ok is false when it still does not fit (or is empty).
func v2Number(v1 string) (string, bool) {
	n := strings.TrimSpace(v1)
	if len(n) > numberMax && strings.HasPrefix(n, "ORD-") {
		n = n[4:]
	}
	return n, len(n) > 0 && len(n) <= numberMax
}

// v2ShipmentStatus is a v1 sub-order's status in v2; ok is false when v2 has no equivalent.
func v2ShipmentStatus(s v1Shipment) (string, bool) {
	raw := strings.ToLower(strings.TrimSpace(s.FulfillmentStatus))
	if (raw == "on_hold" || raw == "held") && s.FulfillmentStatusBeforeHold != "" {
		raw = strings.ToLower(strings.TrimSpace(s.FulfillmentStatusBeforeHold))
	}
	pickup := strings.EqualFold(s.DeliveryMethod, "pickup")
	switch raw {
	case "picked_up":
		if pickup {
			return "DELIVERED", true // a customer collecting a pickup order is its delivery
		}
		return "PICKED_UP", true
	case "refunded", "partially_refunded": // a money state: the parcel either arrived or never left
		if s.DeliveredAt != "" {
			return "DELIVERED", true
		}
		if raw == "refunded" {
			return "CANCELLED", true
		}
		return "", false
	}
	st, ok := shipmentStatus[raw]
	return st, ok
}

// orderStatus is the order's status as v2 derives it from its shipments: every one cancelled is CANCELLED, every one final
// is COMPLETED, none moved yet is PLACED, anything else IN_PROGRESS.
func orderStatus(shipments []shipment) string {
	all := func(in map[string]bool) bool {
		for _, s := range shipments {
			if !in[s.Status] {
				return false
			}
		}
		return true
	}
	if all(map[string]bool{"CANCELLED": true}) {
		return "CANCELLED"
	}
	if all(finalStatus) {
		return "COMPLETED"
	}
	if all(notMovedStatus) {
		return "PLACED"
	}
	return "IN_PROGRESS"
}

// pickPayment is the payment that paid the order: the latest succeeded one, else the latest authorised one.
func pickPayment(payments []v1Payment) *v1Payment {
	for _, wanted := range []string{"succeeded", "authorized", "requires_capture"} {
		for i := len(payments) - 1; i >= 0; i-- {
			if strings.ToLower(payments[i].Status) == wanted {
				return &payments[i]
			}
		}
	}
	return nil
}

// cut is s cut to n characters.
func cut(s string, n int) string {
	r := []rune(s)
	if len(r) <= n {
		return s
	}
	return string(r[:n])
}

func or(values ...string) string {
	for _, v := range values {
		if v != "" {
			return v
		}
	}
	return ""
}

func ptr(s string) *string {
	if s == "" {
		return nil
	}
	return &s
}

// v1Pickup stands for a v1 pickup point nobody matched to a v2 one.
const v1Pickup = "v1-pickup"

// acceptedByV1 are the v1 statuses of an order v1 accepted (not an abandoned or failed checkout).
var acceptedByV1 = map[string]bool{"completed": true, "confirmed": true, "processing": true, "shipped": true, "delivered": true}

// intent is the charge's payment intent, "" when the export names none.
func (c Charge) intent() string {
	for _, id := range c.IDs {
		if strings.HasPrefix(id, "pi_") {
			return id
		}
	}
	return ""
}

// stripePayment is the v1 payment row behind a Stripe payment, or one made for it when v1 has none: Stripe took the money,
// so it counts as succeeded whatever v1 says.
func stripePayment(row v1Order, picked *v1Payment, c Charge) *v1Payment {
	out := v1Payment{ID: row.ID, CreatedAt: row.CreatedAt}
	if picked != nil {
		out = *picked
	}
	for _, p := range row.Payments {
		if slices.Contains(c.IDs, p.ProviderPaymentID) {
			out = p
		}
	}
	out.Status = "succeeded"
	return &out
}

// convert turns one v1 order into the v2 order, or says in reason why it cannot move. customers is the v2 identity ids;
// taken is the v2 order numbers already used by other orders.
// paidBy is the Stripe payment that paid the order, when the export was given.
func convert(row v1Order, sellers Sellers, customers, taken map[string]bool, paidBy ...Charge) (*order, string) {
	if row.BuyerID == "" {
		if row.GuestEmail != "" {
			return nil, "guest order (email on file): v2 orders need a customer account"
		}
		return nil, "guest order (no email): v2 orders need a customer account"
	}
	customer := row.BuyerID
	paid := pickPayment(row.Payments)
	var card int64
	if paid != nil {
		card = int64(paid.AmountCents)
	}
	var intent string
	if len(paidBy) > 0 {
		paid, intent, card = stripePayment(row, paid, paidBy[0]), paidBy[0].intent(), paidBy[0].AmountCents
	}
	// off is what came off the order beside its total: a coupon v1 recorded apart, counted only when it explains the gap to
	// the cent, or whatever Stripe did not take. over is what Stripe took beyond the total.
	off, over := int64(0), int64(0)
	switch gap := int64(row.TotalCents) - int64(row.StoreCreditAppliedCents) - card; {
	case gap > 0 && (len(paidBy) > 0 || gap == int64(row.CouponCents)):
		off = gap
	case gap < 0 && len(paidBy) > 0:
		over = -gap
	}
	// No card payment is needed when store credit or coupons paid for everything and v1 took the order.
	covered := paid == nil && acceptedByV1[strings.ToLower(row.Status)] &&
		int64(row.TotalCents)-off == int64(row.StoreCreditAppliedCents)
	// v1 took the order but shows no money for it: the order still moves, with no payment recorded.
	noMoney := paid == nil && !covered
	if noMoney && !acceptedByV1[strings.ToLower(row.Status)] {
		return nil, fmt.Sprintf("never paid (v1 status %s): an abandoned checkout, not an order", row.Status)
	}
	if !customers[customer] {
		return nil, fmt.Sprintf("customer %s is not in v2 (not imported by the users import)", customer)
	}
	number, ok := v2Number(row.OrderNumber)
	if !ok {
		return nil, fmt.Sprintf("number %q does not fit v2's %d characters", row.OrderNumber, numberMax)
	}
	if taken[number] {
		return nil, fmt.Sprintf("number %s is already used by another v2 order", number)
	}
	items, shipping, tax := int64(row.SubtotalCents), int64(row.ShippingCostCents), int64(row.TaxCents)
	discount := int64(row.DiscountCents) + int64(row.ShippingDiscountCents)
	total := int64(row.TotalCents)
	if total != items+shipping+tax-discount {
		return nil, fmt.Sprintf("totals do not add up (%d + %d + %d - %d != %d): read it by hand", items, shipping, tax, discount, total)
	}
	row.DiscountCents += cents(off)
	discount, total = discount+off, total-off
	var shipments []shipment
	var unplaced []string
	var lines []line
	for i, s := range row.Shipments {
		seller, mapped := sellers[s.StoreID]
		if !mapped || seller.OrgID == "" {
			return nil, fmt.Sprintf("v1 store %s has no v2 organisation in sellers.json", s.StoreID)
		}
		status, ok := v2ShipmentStatus(s)
		if !ok {
			return nil, fmt.Sprintf("shipment %s: v1 status %q has no v2 equivalent", s.ID, s.FulfillmentStatus)
		}
		fulfilment := or(seller.Fulfilment, "SELLER_FULFILLED")
		pickup := strings.EqualFold(s.DeliveryMethod, "pickup")
		method := "PICKUP"
		if !pickup {
			method = seller.Ship
			if method == "" && fulfilment == "RETAIL_1P" {
				method = "AFROTRANSACT_DELIVERY"
			} else if method == "" {
				method = "SELLER_SHIPS"
			}
		}
		if !fulfilments[fulfilment] || !deliveries[method] {
			return nil, fmt.Sprintf("sellers.json for store %s: fulfilment %q / ship %q is not a v2 value", s.StoreID, fulfilment, method)
		}
		name := cut(or(seller.Name, seller.OrgID), 200)
		point := ""
		if pickup {
			if point = seller.PickupLocationID; point == "" {
				where := or(joinSet(text(s.PickupLocation, "name"), text(s.PickupLocation, "line1"), text(s.PickupLocation, "city")), "pickup point")
				// v2 cannot load a pickup shipment without a point, so it carries a marker naming where it came from.
				point, unplaced = v1Pickup, append(unplaced, where)
			}
		}
		shipments = append(shipments, shipment{
			ID: s.ID, Seq: i + 1, SellerOrgID: seller.OrgID, SellerName: name, FulfilmentType: fulfilment,
			DeliveryMethod: method, Status: status, ShippingMinor: max(0, int64(s.ShippingCostCents)),
			TrackingNumber: cut(s.TrackingNumber, 80), DeliveredAt: s.DeliveredAt,
			StatusChangedAt: or(s.DeliveredAt, s.TrackingUpdatedAt, s.CreatedAt, row.CreatedAt),
			CreatedAt:       or(s.CreatedAt, row.CreatedAt), PickupLocationID: point,
		})
		for _, it := range s.Items {
			qty, price := int64(it.Quantity), int64(it.UnitPriceCents)
			if qty <= 0 || price < 0 {
				return nil, fmt.Sprintf("line %s: quantity %d / price %d cannot move", it.ID, qty, price)
			}
			title := or(strings.TrimSpace(it.ProductTitle), "Item")
			variant := strings.TrimSpace(it.VariantName)
			if lv := strings.ToLower(variant); variant != "" && lv != "default" && lv != "default title" && lv != strings.ToLower(title) {
				title = title + ", " + variant
			}
			lines = append(lines, line{
				ID: it.ID, ShipmentID: s.ID, LineNo: len(lines) + 1, VariantATIN: "LEGACY-" + or(it.VariantID, it.ID),
				Title: cut(title, 300), ImageURL: cut(it.ImageURL, 1000), Quantity: qty, UnitPriceMinor: price,
				SellerOrgID: seller.OrgID, SellerName: name,
			})
		}
	}
	if len(shipments) == 0 || len(lines) == 0 {
		return nil, "no shipment or line in v1"
	}
	var shipmentShipping int64
	for _, s := range shipments {
		shipmentShipping += s.ShippingMinor
	}
	if shipmentShipping != shipping {
		return nil, fmt.Sprintf("shipping %d is not the sum of its shipments' %d: read it by hand", shipping, shipmentShipping)
	}
	spreadTaxAndDiscount(row, lines)

	credit := int64(row.StoreCreditAppliedCents)
	// v2 keeps the whole order on the payment (amount) and the part paid with credit beside it; the card paid the rest.
	if !noMoney && card+credit != total+over {
		return nil, fmt.Sprintf("card payment %s + store credit %s != order total %s (coupons v1 recorded: %s): read it by hand",
			decimal(card), decimal(credit), decimal(total), decimal(int64(row.CouponCents)))
	}
	if covered && credit > 0 {
		// Credit paid it all: v2 keeps a payment with no card, under the order's own id.
		paid = &v1Payment{ID: row.ID, Status: "succeeded", CreatedAt: row.CreatedAt}
	}
	if paid == nil {
		paid = &v1Payment{}
	}
	var captured int64
	if strings.ToLower(paid.Status) == "succeeded" {
		captured = total + over
	}
	var refunds []refund
	var notes []string
	var refunded int64
	for _, r := range paid.Refunds {
		st, known := refundStatus[strings.ToLower(r.Status)]
		if r.StripeRefundID == "" || !known || r.AmountCents <= 0 {
			notes = append(notes, fmt.Sprintf("refund %s not copied (no Stripe refund id, status %q or amount %d)", r.ID, r.Status, r.AmountCents))
			continue
		}
		refunds = append(refunds, refund{ID: r.ID, StripeRefundID: cut(r.StripeRefundID, 80), AmountMinor: int64(r.AmountCents),
			Status: st, Reason: r.Reason, CreatedAt: r.CreatedAt, SettledAt: r.SucceededAt})
		if st == "SUCCEEDED" {
			refunded += int64(r.AmountCents)
		}
	}
	if refunded > captured {
		return nil, fmt.Sprintf("refunds %d exceed the captured %d: read it by hand", refunded, captured)
	}
	pay := &payment{ID: paid.ID, Status: "AUTHORIZED", AmountMinor: total + over, CapturedMinor: captured, RefundedMinor: refunded,
		CreditMinor: credit, CreatedAt: or(paid.CreatedAt, row.CreatedAt), AuthorizedAt: or(paid.CompletedAt, paid.CreatedAt),
		Refunds: refunds}
	if strings.HasPrefix(paid.ProviderPaymentID, "pi_") {
		pay.Intent = paid.ProviderPaymentID
	}
	if intent != "" {
		pay.Intent = intent
	}
	switch {
	case noMoney:
		pay = nil
		notes = append(notes, fmt.Sprintf("v1 says %s with no card payment (total %s, coupon %s): moved with no money recorded",
			row.Status, decimal(total), or(row.CouponCode, "none named")))
	case total == 0:
		pay = nil
		notes = append(notes, "free after coupon "+or(row.CouponCode, "discount")+": moved with no payment")
	case captured != 0:
		pay.Status = "CAPTURED"
	default:
		notes = append(notes, "payment authorised but never captured in v1: finish or cancel it in v1 before cut-over")
	}
	if off != 0 {
		notes = append(notes, fmt.Sprintf("%s below v1's total kept as a discount (coupon %s)", decimal(off), or(row.CouponCode, "not named by v1")))
	}
	if over != 0 {
		notes = append(notes, fmt.Sprintf("Stripe took %s more than the order total: recorded on the payment (overcharge)", decimal(over)))
	}
	if credit != 0 {
		notes = append(notes, fmt.Sprintf("paid %s by card and %s with v1 store credit (kept as credit on the payment)", decimal(card), decimal(credit)))
	}
	if len(unplaced) > 0 {
		notes = append(notes, "no v2 pickup point matched, marked "+v1Pickup+" (v1: "+strings.Join(unplaced, "; ")+")")
	}
	if number != row.OrderNumber {
		notes = append(notes, fmt.Sprintf("number %s in v2 (v1 %s)", number, row.OrderNumber))
	}
	status := orderStatus(shipments)
	if status == "PLACED" || status == "IN_PROGRESS" {
		notes = append(notes, fmt.Sprintf("still open in v1 (%s): finish it in v1 before cut-over, or by hand in v2", status))
	}
	return &order{
		ID: row.ID, Number: number, V1Number: row.OrderNumber, CustomerID: customer,
		Currency: cut(strings.ToUpper(strings.TrimSpace(or(row.Currency, "USD"))), 3), Status: status,
		ItemsMinor: items, ShippingMinor: shipping, TaxMinor: tax, DiscountMinor: discount, TotalMinor: total,
		ShipTo: v2ShipTo(row), PlacedAt: or(row.PlacedAt, row.CreatedAt), CreatedAt: row.CreatedAt,
		UpdatedAt: or(row.UpdatedAt, row.CreatedAt), Shipments: shipments, Lines: lines, Payment: pay, Notes: notes,
	}, ""
}

// spreadTaxAndDiscount puts v1's order tax and discounts on the lines, as v2 keeps them (the order is their sum), in
// proportion to each line's value. A v1 per-shipment discount stays on that shipment's lines when the shipments' discounts
// add up to the order's; otherwise the discount is order-wide. The shipping discount is always order-wide.
func spreadTaxAndDiscount(row v1Order, lines []line) {
	values := make([]int64, len(lines))
	for i, ln := range lines {
		values[i] = ln.Quantity * ln.UnitPriceMinor
	}
	for i, t := range split(int64(row.TaxCents), values) {
		lines[i].TaxMinor = t
	}
	orderDiscount := int64(row.DiscountCents)
	var perShipment int64
	for _, s := range row.Shipments {
		perShipment += int64(s.DiscountCents)
	}
	if orderDiscount != 0 && perShipment == orderDiscount {
		for _, s := range row.Shipments {
			var idx []int
			var w []int64
			for i, ln := range lines {
				if ln.ShipmentID == s.ID {
					idx = append(idx, i)
					w = append(w, values[i])
				}
			}
			for k, part := range split(int64(s.DiscountCents), w) {
				lines[idx[k]].DiscountMinor += part
			}
		}
	} else {
		for i, part := range split(orderDiscount, values) {
			lines[i].DiscountMinor += part
		}
	}
	for i, part := range split(int64(row.ShippingDiscountCents), values) {
		lines[i].DiscountMinor += part
	}
}

// v2ShipTo is the order's frozen delivery address; nil when v1 has none (a pickup-only order).
func v2ShipTo(row v1Order) *shipTo {
	if row.ShipLine1 == "" {
		return nil
	}
	return &shipTo{
		FullName: ptr(strings.TrimSpace(row.RecipientName)), Phone: ptr(row.ShipPhone), Line1: row.ShipLine1,
		Line2: ptr(row.ShipLine2), City: row.ShipCity, State: ptr(strings.ToUpper(strings.TrimSpace(row.ShipStateRegion))),
		PostalCode: row.ShipPostalCode, Country: strings.ToUpper(strings.TrimSpace(or(row.ShipCountryCode, "US"))),
	}
}

// decimal is minor units as a plain amount: 4188 is "41.88".
func decimal(minor int64) string {
	sign := ""
	if minor < 0 {
		sign, minor = "-", -minor
	}
	return fmt.Sprintf("%s%d.%02d", sign, minor/100, minor%100)
}

// money is minor units in dollars: 4188 is "$41.88".
func money(minor int64) string {
	if minor < 0 {
		return "-$" + decimal(-minor)
	}
	return "$" + decimal(minor)
}
