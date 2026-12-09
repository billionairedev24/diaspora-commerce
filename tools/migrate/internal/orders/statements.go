package orders

import (
	"fmt"

	"github.com/billionairedev24/diaspora-commerce/tools/migrate/internal/db"
)

// Every insert keeps the v1 id and does nothing when the row is already there, so a second run writes nothing twice.

// orderStatements writes the orders, their shipments and lines into v2's orders schema.
func orderStatements(orders []*order) []string {
	var out []string
	for _, o := range orders {
		var shipTo any
		if o.ShipTo != nil {
			shipTo = o.ShipTo
		}
		paymentID, cancelReason := "", ""
		if o.Payment != nil {
			paymentID = o.Payment.ID
		}
		if o.Status == "CANCELLED" {
			cancelReason = "Cancelled in AfroTransact v1"
		}
		out = append(out, fmt.Sprintf(
			"insert into customer_order (id, number, customer_id, currency, status, items_minor, shipping_minor, tax_minor, "+
				"discount_minor, total_minor, ship_to, payment_id, cancel_reason, placed_at, created_at, updated_at, version) values "+
				"(%s::uuid, %s, %s, %s, %s, %d, %d, %d, %d, %d, %s, %s, %s, %s::timestamptz, %s::timestamptz, %s::timestamptz, 0) "+
				"on conflict (id) do nothing;",
			db.Str(o.ID), db.Str(o.Number), db.Str(o.CustomerID), db.Str(o.Currency), db.Str(o.Status), o.ItemsMinor, o.ShippingMinor,
			o.TaxMinor, o.DiscountMinor, o.TotalMinor, db.JSONB(shipTo), db.StrOrNull(paymentID), db.StrOrNull(cancelReason),
			db.StrOrNull(o.PlacedAt), db.StrOrNull(o.CreatedAt), db.StrOrNull(o.UpdatedAt)))
		for _, s := range o.Shipments {
			out = append(out, fmt.Sprintf(
				"insert into shipment (id, order_id, seq, seller_org_id, seller_name, fulfilment_type, delivery_method, "+
					"pickup_location_id, preferences, status, shipping_minor, tracking_number, delivered_at, status_changed_at, "+
					"created_at, updated_at, version) values (%s::uuid, %s::uuid, %d, %s, %s, %s, %s, %s, '{}'::jsonb, %s, %d, %s, "+
					"%s::timestamptz, %s::timestamptz, %s::timestamptz, %s::timestamptz, 0) on conflict (id) do nothing;",
				db.Str(s.ID), db.Str(o.ID), s.Seq, db.Str(s.SellerOrgID), db.Str(s.SellerName), db.Str(s.FulfilmentType),
				db.Str(s.DeliveryMethod), db.StrOrNull(s.PickupLocationID), db.Str(s.Status), s.ShippingMinor,
				db.StrOrNull(s.TrackingNumber), db.StrOrNull(s.DeliveredAt), db.StrOrNull(s.StatusChangedAt),
				db.StrOrNull(s.CreatedAt), db.StrOrNull(o.UpdatedAt)))
		}
		for _, ln := range o.Lines {
			out = append(out, fmt.Sprintf(
				"insert into order_line (id, shipment_id, order_id, line_no, variant_atin, product_atin, title, image_url, "+
					"quantity, unit_price_minor, tax_minor, discount_minor, seller_org_id, seller_name) values (%s::uuid, %s::uuid, "+
					"%s::uuid, %d, %s, null, %s, %s, %d, %d, %d, %d, %s, %s) on conflict (id) do nothing;",
				db.Str(ln.ID), db.Str(ln.ShipmentID), db.Str(o.ID), ln.LineNo, db.Str(ln.VariantATIN), db.Str(ln.Title),
				db.StrOrNull(ln.ImageURL), ln.Quantity, ln.UnitPriceMinor, ln.TaxMinor, ln.DiscountMinor, db.Str(ln.SellerOrgID),
				db.Str(ln.SellerName)))
		}
	}
	return out
}

// paymentStatements writes each order's payment and its refunds into v2's payments schema, under the fee schedule.
func paymentStatements(orders []*order, feeSchedule string) []string {
	var out []string
	for _, o := range orders {
		p := o.Payment
		if p == nil {
			continue
		}
		meta := map[string]string{"importedFrom": "afrotransact-v1", "v1OrderNumber": o.V1Number}
		out = append(out, fmt.Sprintf(
			"insert into payment (id, order_id, customer_id, currency, amount_minor, status, stripe_payment_intent_id, "+
				"fee_schedule_id, placed_at, captured_minor, refunded_minor, authorized_at, metadata, created_at, updated_at, "+
				"version, multicapture, shopper_id, credit_minor) values (%s::uuid, %s, %s, %s, %d, %s, %s, %s::uuid, %s::timestamptz, "+
				"%d, %d, %s::timestamptz, %s, %s::timestamptz, %s::timestamptz, 0, false, %s, %d) on conflict (id) do nothing;",
			db.Str(p.ID), db.Str(o.ID), db.Str(o.CustomerID), db.Str(o.Currency), p.AmountMinor, db.Str(p.Status),
			db.StrOrNull(p.Intent), db.StrOrNull(feeSchedule), db.StrOrNull(o.PlacedAt), p.CapturedMinor, p.RefundedMinor,
			db.StrOrNull(p.AuthorizedAt), db.JSONB(meta), db.StrOrNull(p.CreatedAt), db.StrOrNull(o.UpdatedAt),
			db.Str(o.CustomerID), p.CreditMinor))
		for _, r := range p.Refunds {
			out = append(out, fmt.Sprintf(
				"insert into payment_refund (id, payment_id, order_id, stripe_refund_id, currency, amount_minor, status, reason, "+
					"lines, created_at, settled_at) values (%s::uuid, %s::uuid, %s, %s, %s, %d, %s, %s, '[]'::jsonb, "+
					"%s::timestamptz, %s::timestamptz) on conflict (id) do nothing;",
				db.Str(r.ID), db.Str(p.ID), db.Str(o.ID), db.Str(r.StripeRefundID), db.Str(o.Currency), r.AmountMinor,
				db.Str(r.Status), db.Lit(r.Reason), db.StrOrNull(r.CreatedAt), db.StrOrNull(r.SettledAt)))
		}
	}
	return out
}
