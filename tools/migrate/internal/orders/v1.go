package orders

import (
	"bytes"
	"encoding/json"
	"fmt"
	"strconv"
	"strings"
)

// exportSQL reads every v1 order with its shipments (v1 sub-orders), lines, payment attempts and refunds, oldest first, as
// one JSON array. It reads the v1 application database, whose tables are schema-qualified.
const exportSQL = `
select coalesce(json_agg(row_to_json(t) order by t.created_at), '[]'::json) from (
  select o.id, o.buyer_id, o.order_number, o.status, o.subtotal_cents, o.tax_cents, o.shipping_cost_cents, o.total_cents,
         o.currency, o.discount_cents, o.shipping_discount_cents, o.store_credit_applied_cents, o.guest_email,
         o.recipient_name, o.ship_line1, o.ship_line2, o.ship_city, o.ship_state_region, o.ship_postal_code,
         o.ship_country_code, o.ship_phone, o.placed_at, o.created_at, o.updated_at, o.coupon_code,
         (select coalesce(sum(cu.discount_cents), 0) from orders.coupon_usages cu
           where cu.order_id::text = o.id::text) as coupon_cents,
         (select coalesce(json_agg(row_to_json(s) order by s.created_at, s.id), '[]'::json) from (
            select so.id, so.store_id, (select st.name from seller.stores st where st.id = so.store_id) as store_name,
                   so.subtotal_cents, so.shipping_cost_cents, so.discount_cents, so.fulfillment_status,
                   case when so.pickup_location_json ~ '^\s*\{' then so.pickup_location_json::json end as pickup_location,
                   so.fulfillment_status_before_hold, so.delivery_method, so.tracking_number, so.tracking_updated_at,
                   so.delivered_at, so.created_at,
                   (select coalesce(json_agg(row_to_json(i) order by i.id), '[]'::json) from (
                      select it.id, it.variant_id, it.product_id, it.product_title, it.variant_name, it.image_url,
                             it.quantity, it.unit_price_cents
                      from orders.order_items it where it.sub_order_id = so.id) i) as items
            from orders.sub_orders so where so.order_id = o.id) s) as shipments,
         (select coalesce(json_agg(row_to_json(p) order by p.created_at, p.id), '[]'::json) from (
            select pa.id, pa.provider_payment_id, pa.status, pa.amount_cents, pa.currency, pa.created_at, pa.completed_at,
                   (select coalesce(json_agg(row_to_json(r) order by r.created_at, r.id), '[]'::json) from (
                      select rf.id, rf.amount_cents, rf.currency, rf.stripe_refund_id, rf.status, rf.reason, rf.created_at,
                             rf.succeeded_at
                      from payment.refunds rf where rf.payment_id = pa.id) r) as refunds
            from payment.payments pa where pa.order_id = o.id) p) as payments
  from orders.orders o
) t
`

// cents is a v1 money or count column: null reads as 0, a decimal is cut to its whole part.
type cents int64

func (c *cents) UnmarshalJSON(b []byte) error {
	s := strings.Trim(string(bytes.TrimSpace(b)), `"`)
	if s == "null" || s == "" {
		*c = 0
		return nil
	}
	if n, err := strconv.ParseInt(s, 10, 64); err == nil {
		*c = cents(n)
		return nil
	}
	f, err := strconv.ParseFloat(s, 64)
	if err != nil {
		return fmt.Errorf("not a number: %s", s)
	}
	*c = cents(int64(f))
	return nil
}

// v1Order is one row of exportSQL. A null text column reads as "", except where v1's null and empty differ in v2.
type v1Order struct {
	ID                      string       `json:"id"`
	BuyerID                 string       `json:"buyer_id"`
	OrderNumber             string       `json:"order_number"`
	Status                  string       `json:"status"`
	SubtotalCents           cents        `json:"subtotal_cents"`
	TaxCents                cents        `json:"tax_cents"`
	ShippingCostCents       cents        `json:"shipping_cost_cents"`
	TotalCents              cents        `json:"total_cents"`
	Currency                string       `json:"currency"`
	DiscountCents           cents        `json:"discount_cents"`
	ShippingDiscountCents   cents        `json:"shipping_discount_cents"`
	StoreCreditAppliedCents cents        `json:"store_credit_applied_cents"`
	CouponCode              string       `json:"coupon_code"`
	CouponCents             cents        `json:"coupon_cents"` // what v1's coupon_usages says coupons took off
	GuestEmail              string       `json:"guest_email"`
	RecipientName           string       `json:"recipient_name"`
	ShipLine1               string       `json:"ship_line1"`
	ShipLine2               string       `json:"ship_line2"`
	ShipCity                *string      `json:"ship_city"`
	ShipStateRegion         string       `json:"ship_state_region"`
	ShipPostalCode          *string      `json:"ship_postal_code"`
	ShipCountryCode         string       `json:"ship_country_code"`
	ShipPhone               string       `json:"ship_phone"`
	PlacedAt                string       `json:"placed_at"`
	CreatedAt               string       `json:"created_at"`
	UpdatedAt               string       `json:"updated_at"`
	Shipments               []v1Shipment `json:"shipments"`
	Payments                []v1Payment  `json:"payments"`
}

// v1Shipment is a v1 sub-order: one store's part of an order.
type v1Shipment struct {
	ID                          string         `json:"id"`
	StoreID                     string         `json:"store_id"`
	StoreName                   string         `json:"store_name"`
	SubtotalCents               cents          `json:"subtotal_cents"`
	ShippingCostCents           cents          `json:"shipping_cost_cents"`
	DiscountCents               cents          `json:"discount_cents"`
	FulfillmentStatus           string         `json:"fulfillment_status"`
	PickupLocation              map[string]any `json:"pickup_location"`
	FulfillmentStatusBeforeHold string         `json:"fulfillment_status_before_hold"`
	DeliveryMethod              string         `json:"delivery_method"`
	TrackingNumber              string         `json:"tracking_number"`
	TrackingUpdatedAt           string         `json:"tracking_updated_at"`
	DeliveredAt                 string         `json:"delivered_at"`
	CreatedAt                   string         `json:"created_at"`
	Items                       []v1Item       `json:"items"`
}

// v1Item is one v1 order line, with the snapshot (title, image, price) it was sold at.
type v1Item struct {
	ID             string `json:"id"`
	VariantID      string `json:"variant_id"`
	ProductID      string `json:"product_id"`
	ProductTitle   string `json:"product_title"`
	VariantName    string `json:"variant_name"`
	ImageURL       string `json:"image_url"`
	Quantity       cents  `json:"quantity"`
	UnitPriceCents cents  `json:"unit_price_cents"`
}

// v1Payment is one v1 payment attempt (failed and abandoned ones included).
type v1Payment struct {
	ID                string     `json:"id"`
	ProviderPaymentID string     `json:"provider_payment_id"`
	Status            string     `json:"status"`
	AmountCents       cents      `json:"amount_cents"`
	Currency          string     `json:"currency"`
	CreatedAt         string     `json:"created_at"`
	CompletedAt       string     `json:"completed_at"`
	Refunds           []v1Refund `json:"refunds"`
}

// v1Refund is one v1 refund of a payment.
type v1Refund struct {
	ID             string  `json:"id"`
	AmountCents    cents   `json:"amount_cents"`
	Currency       string  `json:"currency"`
	StripeRefundID string  `json:"stripe_refund_id"`
	Status         string  `json:"status"`
	Reason         *string `json:"reason"`
	CreatedAt      string  `json:"created_at"`
	SucceededAt    string  `json:"succeeded_at"`
}

// text is a v1 JSON value (a pickup location's field) as text: "" for missing or null.
func text(m map[string]any, key string) string {
	switch v := m[key].(type) {
	case nil:
		return ""
	case string:
		return v
	case float64:
		return strconv.FormatFloat(v, 'f', -1, 64)
	default:
		b, err := json.Marshal(v)
		if err != nil {
			return ""
		}
		return string(b)
	}
}

// joinSet joins the non-empty values with ", ".
func joinSet(values ...string) string {
	var out []string
	for _, v := range values {
		if v != "" {
			out = append(out, v)
		}
	}
	return strings.Join(out, ", ")
}
