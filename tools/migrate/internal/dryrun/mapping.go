package dryrun

// Field says where one v2 column's value comes from. From names columns of the table's v1 source; Note says anything else
// (another v1 table, a rule, a fixed value).
type Field struct {
	From []string
	Note string
}

// Table pairs one v2 table with the v1 table its rows come from.
type Table struct {
	Schema, Name string // v2
	Source       string // v1 table ("" = built by the migration itself)
	Keycloak     bool   // the source is Keycloak's
	Fields       map[string]Field
}

func from(cols ...string) Field { return Field{From: cols} }
func note(text string) Field    { return Field{Note: text} }
func both(text string, cols ...string) Field {
	return Field{From: cols, Note: text}
}

// Tables is every v2 table the migration writes, in the order it writes them. A test checks that every column an importer
// inserts is described here.
var Tables = []Table{
	{Schema: "identity", Name: "user_account", Source: "user_entity", Keycloak: true, Fields: map[string]Field{
		"id": from("id"), "first_name": from("first_name"), "last_name": from("last_name"), "email": from("email"),
		"email_verified": from("email_verified"), "enabled": from("enabled"), "created_at": from("created_timestamp"),
		"phone_e164":    note("Keycloak user_attribute (phone), only a valid number"),
		"password_hash": note("Keycloak credential: the same hash, so the same password works"),
		"updated_at":    note("the time of the run"), "version": note("0"),
	}},
	{Schema: "identity", Name: "user_role", Fields: map[string]Field{
		"user_id": note("user_entity.id"), "role_key": note("Keycloak realm roles through roles.v1.json; everyone is a customer"),
		"granted_by": note("fixed: marks what the import created"),
	}},
	{Schema: "identity", Name: "org_membership", Fields: map[string]Field{
		"org_id": note("memberships file, if given"), "user_id": note("user_entity.id"), "role_key": note("memberships file"),
	}},
	{Schema: "identity", Name: "federated_identity", Source: "federated_identity", Keycloak: true, Fields: map[string]Field{
		"provider": from("identity_provider"), "subject": from("federated_user_id"), "user_id": from("user_id"),
		"email": from("federated_username"), "linked_at": note("the time of the run"),
	}},
	{Schema: "identity", Name: "customer_address", Source: "profile.addresses", Fields: map[string]Field{
		"id": from("id"), "user_id": both("the profile's Keycloak id", "user_id"), "label": from("label"),
		"full_name": note("the account's first and last name"), "phone": both("or the account's phone", "phone"),
		"line1": both("Google's form when confirmed", "line1"), "line2": from("line2"), "city": from("city"),
		"state": both("as a two-letter code", "state"), "postal_code": from("postal_code"), "country": from("country_code"),
		"latitude": from("lat"), "longitude": from("lng"), "verified": note("true when Google confirmed it"),
		"is_default": from("is_default"), "created_at": from("created_at"), "updated_at": from("updated_at"),
	}},
	{Schema: "seller", Name: "organisation", Source: "seller.sellers", Fields: map[string]Field{
		"id": both("org_v1_ + the v1 seller id", "id"), "kind": note("SELLER"), "legal_name": from("business_name"),
		"display_name": both("or the store's name", "dba_name", "business_name"), "country": from("business_country", "stripe_connect_country"),
		"offering": note("PRODUCTS"), "status": from("status", "approved_at", "suspended_at", "reinstated_at"),
		"created_at": from("created_at"), "updated_at": from("updated_at"), "version": note("0"),
	}},
	{Schema: "seller", Name: "org_member", Fields: map[string]Field{
		"org_id": note("the seller's organisation"), "user_id": note("seller.sellers.user_id"), "role_key": note("seller.owner"),
		"created_at": note("the seller's"), "updated_at": note("the seller's"),
	}},
	{Schema: "seller", Name: "connect_account", Fields: map[string]Field{
		"account_id": note("seller.sellers.stripe_account_id"), "org_id": note("the organisation"),
		"charges_enabled": note("seller.sellers.charges_enabled"), "payouts_enabled": note("seller.sellers.payouts_enabled"),
		"details_submitted": note("true when both are"), "status": note("COMPLIANT when both are, else VERIFYING"), "updated_at": note("the seller's"),
	}},
	{Schema: "seller", Name: "business_page", Fields: map[string]Field{
		"org_id": note("approved sellers"), "slug": note("the store's slug"), "created_at": note("the seller's"),
	}},
	{Schema: "seller", Name: "ship_from_address", Source: "seller.stores", Fields: map[string]Field{
		"id": from("id"), "org_id": both("the seller's organisation", "seller_id"), "label": from("name"), "name": note("the business name"),
		"company": note("the legal name"), "phone": note("seller.sellers.contact_phone"),
		"line1": both("or the business address", "ship_from_line1"), "line2": note("the business address's"),
		"city": from("ship_from_city"), "state": from("ship_from_state"), "postal_code": from("ship_from_zip"),
		"country": from("ship_from_country"), "latitude": from("latitude"), "longitude": from("longitude"),
		"is_default": note("the first store"), "created_at": note("the seller's"), "updated_at": note("the seller's"),
	}},
	{Schema: "identity", Name: "organization", Fields: map[string]Field{
		"id": note("the seller's organisation"), "kind": note("SELLER"), "name": note("the display name"),
		"status": note("from the seller's status"), "updated_at": note("the seller's"), "market": note("the country"),
	}},
	{Schema: "payments", Name: "connected_account", Fields: map[string]Field{
		"org_id": note("the organisation"), "stripe_account_id": note("seller.sellers.stripe_account_id"), "updated_at": note("the seller's"),
	}},
	{Schema: "orders", Name: "customer_order", Source: "orders.orders", Fields: map[string]Field{
		"id": from("id"), "number": both("ORD- is dropped only when the number is too long", "order_number"), "customer_id": from("buyer_id"),
		"currency": from("currency"), "status": both("worked out from the shipments", "status"),
		"items_minor": from("subtotal_cents"), "shipping_minor": from("shipping_cost_cents"), "tax_minor": from("tax_cents"),
		"discount_minor": from("discount_cents", "shipping_discount_cents"), "total_minor": from("total_cents"),
		"ship_to": from("recipient_name", "ship_line1", "ship_line2", "ship_city", "ship_state_region", "ship_postal_code",
			"ship_country_code", "ship_phone"),
		"payment_id": note("the payment that paid it (payment.payments)"), "cancel_reason": note("fixed text when cancelled"),
		"placed_at": from("placed_at"), "created_at": from("created_at"), "updated_at": from("updated_at"), "version": note("0"),
	}},
	{Schema: "orders", Name: "shipment", Source: "orders.sub_orders", Fields: map[string]Field{
		"id": from("id"), "order_id": from("order_id"), "seq": note("numbered within the order"),
		"seller_org_id": both("the v2 seller you match the store to", "store_id"), "seller_name": note("that seller's name"),
		"fulfilment_type": note("from the seller match"), "delivery_method": from("delivery_method"),
		"pickup_location_id": note("the v2 pickup point you match"), "preferences": note("empty"),
		"status":         from("fulfillment_status", "fulfillment_status_before_hold"),
		"shipping_minor": from("shipping_cost_cents"), "tracking_number": from("tracking_number"),
		"delivered_at": from("delivered_at"), "status_changed_at": from("tracking_updated_at", "delivered_at"),
		"created_at": from("created_at"), "updated_at": note("the order's"), "version": note("0"),
	}},
	{Schema: "orders", Name: "order_line", Source: "orders.order_items", Fields: map[string]Field{
		"id": from("id"), "shipment_id": from("sub_order_id"), "order_id": note("the shipment's order"),
		"line_no": note("numbered within the order"), "variant_atin": both("written LEGACY-<old id>: not in the new catalogue", "variant_id"),
		"product_atin": note("empty"), "title": from("product_title", "variant_name"), "image_url": from("image_url"),
		"quantity": from("quantity"), "unit_price_minor": from("unit_price_cents"),
		"tax_minor":      note("the order's tax split over the lines, to the cent"),
		"discount_minor": note("the order's discount split over the lines"),
		"seller_org_id":  note("the shipment's seller"), "seller_name": note("the shipment's seller"),
	}},
	{Schema: "payments", Name: "payment", Source: "payment.payments", Fields: map[string]Field{
		"id": from("id"), "order_id": from("order_id"), "customer_id": note("orders.orders.buyer_id"), "currency": from("currency"),
		"amount_minor": both("the order total when store credit paid part", "amount_cents"), "status": from("status"),
		"stripe_payment_intent_id": from("provider_payment_id"), "fee_schedule_id": note("v2's current fee schedule"),
		"placed_at": note("the order's"), "captured_minor": from("amount_cents", "status"),
		"refunded_minor": note("the sum of its refunds"), "authorized_at": from("completed_at"),
		"metadata": note("marks the row as imported, with the v1 order number"), "created_at": from("created_at"),
		"updated_at": note("the order's"), "version": note("0"), "multicapture": note("false"),
		"shopper_id": note("orders.orders.buyer_id"), "credit_minor": note("orders.orders.store_credit_applied_cents"),
	}},
	{Schema: "payments", Name: "payment_refund", Source: "payment.refunds", Fields: map[string]Field{
		"id": from("id"), "payment_id": from("payment_id"), "order_id": note("the payment's order"),
		"stripe_refund_id": from("stripe_refund_id"), "currency": from("currency"), "amount_minor": from("amount_cents"),
		"status": from("status"), "reason": from("reason"), "lines": note("empty"), "created_at": from("created_at"),
		"settled_at": from("succeeded_at"),
	}},
	{Schema: "offers", Name: "coupon", Source: "orders.coupons", Fields: map[string]Field{
		"id": from("id"), "code": from("code"), "description": both("what v1 said", "type", "value", "discount_target"),
		"type": from("type", "discount_target"), "value": from("value"), "currency": note("USD"),
		"max_discount_minor": from("max_discount_cents"), "scope": from("scope"), "scope_ref": note("empty"),
		"min_spend_minor": from("min_order_cents"), "total_limit": from("usage_limit"), "per_customer_limit": from("per_user_limit"),
		"clip_required": note("no"), "funding": from("seller_id"), "funded_by_org": from("seller_id"), "starts_at": from("starts_at"),
		"ends_at": from("expires_at"), "status": from("enabled", "expires_at", "bound_email"), "redeemed_count": from("usage_count"),
		"created_by": note("v1-migration"), "created_at": from("created_at"), "updated_at": from("updated_at"), "version": note("0"),
	}},
	{Schema: "offers", Name: "coupon_redemption", Source: "orders.coupon_usages", Fields: map[string]Field{
		"id": from("id"), "coupon_id": from("coupon_id"), "code": note("the coupon's"), "customer_id": from("user_id"),
		"order_id": from("order_id"), "idempotency_key": note("v1- + id"), "fingerprint": note("made from the id"),
		"currency": note("USD"), "discount_minor": from("discount_cents"), "shipping_discount_minor": from("discount_cents"),
		"funding": note("the coupon's"), "funded_by_org": note("the coupon's"), "lines": note("empty: v1 kept no split"),
		"status": note("REDEEMED"), "created_at": from("used_at"),
	}},
	{Schema: "orders", Name: "order_coupon", Fields: map[string]Field{
		"order_id": note("the order it was used on"), "code": note("the coupon's"), "redemption_id": note("the use's id"),
		"discount_minor": note("what came off the items"), "shipping_discount_minor": note("what came off shipping"),
		"funding": note("the coupon's"), "funded_by_org": note("the coupon's"), "status": note("REDEEMED"),
		"created_at": note("when it was used"),
	}},
	{Schema: "catalog", Name: "product_review", Source: "review.reviews", Fields: map[string]Field{
		"id": from("id"), "product_id": both("the re-uploaded v2 product you match", "product_id"), "atin": note("that product's"),
		"product_title": note("that product's"), "seller_org_id": note("the matched seller"), "customer_id": from("user_id"),
		"reviewer_name": note("first name and initial"), "order_id": note("the buyer's imported order with that product"),
		"order_number": note("that order's"), "rating": from("rating"), "title": from("title"), "body": from("body"),
		"status": note("PUBLISHED"), "created_at": from("created_at"), "updated_at": from("created_at"),
		"reply_text": from("seller_reply"), "reply_at": from("seller_reply_at"), "reply_by": note("the seller's name"),
		"version": note("0"), "photos": note("empty"), "flags": note("empty"), "published_at": from("created_at"),
	}},
	{Schema: "catalog", Name: "product_rating", Fields: map[string]Field{
		"product_id": note("rebuilt from the product's published reviews"), "atin": note("rebuilt"), "average": note("rebuilt"),
		"review_count": note("rebuilt"), "star1": note("rebuilt"), "star2": note("rebuilt"), "star3": note("rebuilt"),
		"star4": note("rebuilt"), "star5": note("rebuilt"), "updated_at": note("rebuilt"),
	}},
}

// readOnly are v1 tables the migration reads to fill other rows, without copying them row for row.
var readOnly = map[string]string{
	"profile.user_profiles": "read: whose address is whose",
	"catalog.products":      "read: to match reviews (products are re-uploaded)",
}

// leftBehind says why a v1 schema or table does not move.
var leftBehind = map[string]string{
	"catalog":                       "not migrated: products are re-uploaded",
	"ledger":                        "not migrated: keep v1 as the finance archive",
	"orders.carts":                  "not migrated: carts are temporary",
	"orders.cart_items":             "not migrated: carts are temporary",
	"orders.checkout_sessions":      "not migrated: temporary",
	"orders.abandoned_checkouts":    "not migrated: temporary",
	"seller.seller_subscriptions":   "read: the plan name is listed for you to assign",
	"seller.subscription_plans":     "read: plan names",
	"payment.saved_payment_methods": "NOT COPIED YET: saved cards",
	"payment.transfers":             "not copied: seller transfers",
}
