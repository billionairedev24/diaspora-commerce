package orders

import (
	"encoding/json"
	"strings"
	"testing"

	"github.com/billionairedev24/diaspora-commerce/tools/migrate/internal/carrier"
	"github.com/billionairedev24/diaspora-commerce/tools/migrate/internal/plan"
)

const (
	store = "cf16a2cb-0000-4000-8000-000000000001"
	buyer = "6a9d85b6-0000-4000-8000-000000000001"
)

var testSellers = Sellers{
	store:      {OrgID: "org_manupa", Name: "Manupa Stores", PickupLocationID: "pp-manupa"},
	HouseStore: {OrgID: RetailOrg, Name: "AfroTransact", Fulfilment: "RETAIL_1P"},
}

func str(s string) *string { return &s }

// fixture is a delivered, paid, one-line order of Manupa Stores with a failed attempt before the paying one and a
// partial refund.
func fixture() v1Order {
	reason := "damaged"
	return v1Order{
		ID: "0e000000-0000-4000-8000-000000000001", BuyerID: buyer, OrderNumber: "QFJB771", Status: "confirmed",
		SubtotalCents: 2000, TaxCents: 165, ShippingCostCents: 599, TotalCents: 2564, Currency: "usd", DiscountCents: 200,
		RecipientName: "Ada Obi", ShipLine1: "1500 Marilla St", ShipCity: str("Dallas"), ShipStateRegion: "tx",
		ShipPostalCode: str("75201"), ShipCountryCode: "US", ShipPhone: "+12145550123",
		PlacedAt: "2026-06-01T10:00:00+00:00", CreatedAt: "2026-06-01T10:00:00+00:00", UpdatedAt: "2026-06-02T10:00:00+00:00",
		Shipments: []v1Shipment{{
			ID: "5b000000-0000-4000-8000-000000000001", StoreID: store, ShippingCostCents: 599, FulfillmentStatus: "delivered",
			DeliveryMethod: "ship", TrackingNumber: "TRK1", DeliveredAt: "2026-06-03T10:00:00+00:00", CreatedAt: "2026-06-01T10:00:00+00:00",
			Items: []v1Item{{ID: "1e000000-0000-4000-8000-000000000001", VariantID: "va000000-0000-4000-8000-000000000001",
				ProductTitle: "Jollof Seasoning", VariantName: "Large", ImageURL: "https://img/x.jpg", Quantity: 2, UnitPriceCents: 1000}},
		}},
		Payments: []v1Payment{
			{ID: "9a000000-0000-4000-8000-000000000001", ProviderPaymentID: "pi_failed", Status: "requires_payment_method",
				AmountCents: 2564, CreatedAt: "2026-06-01T09:59:00+00:00"},
			{ID: "9a000000-0000-4000-8000-000000000002", ProviderPaymentID: "pi_123", Status: "succeeded", AmountCents: 2564,
				CreatedAt: "2026-06-01T10:00:00+00:00", CompletedAt: "2026-06-01T10:00:05+00:00",
				Refunds: []v1Refund{{ID: "4f000000-0000-4000-8000-000000000001", AmountCents: 500, StripeRefundID: "re_1",
					Status: "succeeded", Reason: &reason, CreatedAt: "2026-06-04T10:00:00+00:00", SucceededAt: "2026-06-04T10:01:00+00:00"}}},
		},
	}
}

func run(t *testing.T, row v1Order) *order {
	t.Helper()
	o, why := convertWith(row)
	if o == nil {
		t.Fatalf("skipped: %s", why)
	}
	return o
}

func convertWith(row v1Order, taken ...string) (*order, string) {
	used := map[string]bool{}
	for _, n := range taken {
		used[n] = true
	}
	return convert(row, testSellers, map[string]bool{buyer: true}, used)
}

func TestADeliveredPaidOrderMovesWhole(t *testing.T) {
	o := run(t, fixture())
	if o.Number != "QFJB771" || o.Status != "COMPLETED" || o.Currency != "USD" || o.TotalMinor != 2564 || o.DiscountMinor != 200 {
		t.Fatalf("order %+v", o)
	}
	if o.ShipTo == nil || o.ShipTo.State == nil || *o.ShipTo.State != "TX" {
		t.Fatalf("ship to %+v", o.ShipTo)
	}
	if len(o.Shipments) != 1 || len(o.Lines) != 1 {
		t.Fatalf("%d shipments, %d lines", len(o.Shipments), len(o.Lines))
	}
	s, ln := o.Shipments[0], o.Lines[0]
	if s.SellerOrgID != "org_manupa" || s.FulfilmentType != "SELLER_FULFILLED" || s.DeliveryMethod != "SELLER_SHIPS" || s.Status != "DELIVERED" {
		t.Fatalf("shipment %+v", s)
	}
	if ln.VariantATIN != "LEGACY-va000000-0000-4000-8000-000000000001" || ln.Title != "Jollof Seasoning, Large" || ln.Quantity != 2 || ln.UnitPriceMinor != 1000 {
		t.Fatalf("line %+v", ln)
	}
	p := o.Payment
	if !strings.HasSuffix(p.ID, "2") || p.Intent != "pi_123" || p.Status != "CAPTURED" || p.CapturedMinor != 2564 || p.RefundedMinor != 500 {
		t.Fatalf("payment %+v", p)
	}
	if len(o.Notes) != 0 {
		t.Fatalf("notes %v", o.Notes)
	}
}

func TestOrderTaxAndDiscountAreSplitOverTheLinesAndAddUpExactly(t *testing.T) {
	row := fixture()
	row.SubtotalCents, row.TaxCents, row.DiscountCents, row.TotalCents = 3000, 248, 101, 3746
	row.Payments[1].AmountCents = 3746
	row.Shipments[0].Items = append(row.Shipments[0].Items, v1Item{ID: "1e000000-0000-4000-8000-000000000002", ProductTitle: "Shea",
		Quantity: 1, UnitPriceCents: 1000})
	o := run(t, row)
	var tax, discount int64
	for _, ln := range o.Lines {
		tax += ln.TaxMinor
		discount += ln.DiscountMinor
	}
	// 248 by value 2000:1000, the odd cent to the larger fraction
	if o.Lines[0].TaxMinor != 165 || o.Lines[1].TaxMinor != 83 {
		t.Fatalf("tax %d, %d", o.Lines[0].TaxMinor, o.Lines[1].TaxMinor)
	}
	if discount != 101 || tax != 248 || o.TaxMinor != 248 {
		t.Fatalf("discount %d, tax %d, order tax %d", discount, tax, o.TaxMinor)
	}
	if o.Lines[1].VariantATIN != "LEGACY-1e000000-0000-4000-8000-000000000002" || o.Lines[1].ImageURL != "" {
		t.Fatalf("line without variant %+v", o.Lines[1])
	}
	sql := strings.Join(orderStatements([]*order{o}), "\n")
	for _, want := range []string{", 248, 101, 3746,", "null, 'Jollof Seasoning, Large', 'https://img/x.jpg', 2, 1000, 165, 67,",
		"null, 'Shea', null, 1, 1000, 83, 34,"} {
		if !strings.Contains(sql, want) {
			t.Errorf("SQL lacks %q:\n%s", want, sql)
		}
	}
}

func TestAShipmentDiscountStaysOnItsOwnLines(t *testing.T) {
	row := fixture()
	row.Shipments[0].DiscountCents = 200
	if d := run(t, row).Lines[0].DiscountMinor; d != 200 {
		t.Fatalf("discount %d", d)
	}
}

func TestShipmentDiscountsStayOnTheirShipmentWhenTheyAddUp(t *testing.T) {
	row := fixture()
	second := row.Shipments[0]
	second.ID, second.DiscountCents, second.ShippingCostCents = "5b000000-0000-4000-8000-000000000002", 0, 0
	second.Items = []v1Item{{ID: "1e000000-0000-4000-8000-000000000009", ProductTitle: "Shea", Quantity: 1, UnitPriceCents: 2000}}
	row.Shipments[0].DiscountCents = 200
	row.Shipments = append(row.Shipments, second)
	row.SubtotalCents, row.TotalCents = 4000, 4564
	row.Payments[1].AmountCents = 4564
	o := run(t, row)
	if o.Lines[0].DiscountMinor != 200 || o.Lines[1].DiscountMinor != 0 {
		t.Fatalf("discounts %d, %d", o.Lines[0].DiscountMinor, o.Lines[1].DiscountMinor)
	}
	// the same order without per-shipment discounts spreads it over both by value
	row.Shipments[0].DiscountCents = 0
	o = run(t, row)
	if o.Lines[0].DiscountMinor != 100 || o.Lines[1].DiscountMinor != 100 {
		t.Fatalf("order-wide discounts %d, %d", o.Lines[0].DiscountMinor, o.Lines[1].DiscountMinor)
	}
}

func TestSplit(t *testing.T) {
	cases := []struct {
		total   int64
		weights []int64
		want    []int64
	}{
		{100, []int64{1, 1, 1}, []int64{34, 33, 33}},
		{7, []int64{5, 0, 5}, []int64{4, 0, 3}},
		{0, []int64{3, 4}, []int64{0, 0}},
		{1, []int64{0, 0}, []int64{1, 0}},
		{248, []int64{2000, 1000}, []int64{165, 83}},
		{101, []int64{2000, 1000}, []int64{67, 34}},
		{-7, []int64{5, 5}, []int64{-4, -3}},
		{5, nil, nil},
	}
	for _, c := range cases {
		got := split(c.total, c.weights)
		var sum int64
		for _, p := range got {
			sum += p
		}
		if len(c.weights) > 0 && sum != c.total {
			t.Errorf("split(%d, %v) = %v sums to %d", c.total, c.weights, got, sum)
		}
		if len(got) != len(c.want) {
			t.Errorf("split(%d, %v) = %v, want %v", c.total, c.weights, got, c.want)
			continue
		}
		for i := range got {
			if got[i] != c.want[i] {
				t.Errorf("split(%d, %v) = %v, want %v", c.total, c.weights, got, c.want)
				break
			}
		}
	}
}

func TestStoreCreditStaysOnThePayment(t *testing.T) {
	row := fixture()
	row.StoreCreditAppliedCents = 1000
	row.Payments[1].AmountCents = 1564
	o := run(t, row)
	p := o.Payment
	if p.AmountMinor != 2564 || p.CreditMinor != 1000 || p.CapturedMinor != 2564 {
		t.Fatalf("payment %+v", p)
	}
	if !strings.Contains(strings.Join(paymentStatements([]*order{o}, "fee-1"), "\n"), ", 1000) on conflict") {
		t.Fatal("credit_minor not written")
	}
	if len(o.Notes) != 1 || !strings.Contains(o.Notes[0], "paid 15.64 by card and 10.00 with v1 store credit") {
		t.Fatalf("notes %v", o.Notes)
	}
}

func TestV2Number(t *testing.T) {
	cases := []struct {
		v1, want string
		ok       bool
	}{
		{"ORD-1782427962304-3D515D", "1782427962304-3D515D", true},
		{"ORD-17824279623040000-3D515DXX", "", false},
		{" QFJB771 ", "QFJB771", true},
		{"ORD-1", "ORD-1", true},
		{"", "", false},
	}
	for _, c := range cases {
		got, ok := v2Number(c.v1)
		if ok != c.ok || (ok && got != c.want) {
			t.Errorf("v2Number(%q) = %q, %v; want %q, %v", c.v1, got, ok, c.want, c.ok)
		}
	}
	row := fixture()
	row.OrderNumber = "ORD-1782427962304-3D515D"
	o := run(t, row)
	if o.Number != "1782427962304-3D515D" || len(o.Notes) != 1 || !strings.Contains(o.Notes[0], "(v1 ORD-1782427962304-3D515D)") {
		t.Fatalf("number %s, notes %v", o.Number, o.Notes)
	}
	if !strings.Contains(strings.Join(paymentStatements([]*order{o}, "fee-1"), ""), `"v1OrderNumber":"ORD-1782427962304-3D515D"`) {
		t.Fatal("payment metadata lacks the v1 number")
	}
}

func TestStatusFollowsTheShipments(t *testing.T) {
	pend := fixture()
	pend.Shipments[0].FulfillmentStatus, pend.Shipments[0].DeliveredAt = "pending", ""
	if o := run(t, pend); o.Status != "PLACED" || !strings.Contains(strings.Join(o.Notes, ";"), "still open in v1 (PLACED)") {
		t.Fatalf("status %s, notes %v", o.Status, o.Notes)
	}

	pickup := fixture()
	pickup.Shipments[0].FulfillmentStatus, pickup.Shipments[0].DeliveryMethod = "picked_up", "pickup"
	s := run(t, pickup).Shipments[0]
	if s.Status != "DELIVERED" || s.DeliveryMethod != "PICKUP" || s.PickupLocationID != "pp-manupa" {
		t.Fatalf("pickup shipment %+v", s)
	}
	if !strings.Contains(strings.Join(orderStatements([]*order{run(t, pickup)}), ""), "'PICKUP', 'pp-manupa', '{}'::jsonb") {
		t.Fatal("pickup point not written")
	}

	house := fixture()
	house.Shipments[0].StoreID, house.Shipments[0].FulfillmentStatus = HouseStore, "out_for_delivery"
	o := run(t, house)
	if s := o.Shipments[0]; s.FulfilmentType != "RETAIL_1P" || s.DeliveryMethod != "AFROTRANSACT_DELIVERY" || o.Status != "IN_PROGRESS" {
		t.Fatalf("house shipment %+v, order %s", s, o.Status)
	}
}

func TestShipmentAndOrderStatus(t *testing.T) {
	shipments := []struct {
		in   v1Shipment
		want string
		ok   bool
	}{
		{v1Shipment{FulfillmentStatus: "picked_up", DeliveryMethod: "ship"}, "PICKED_UP", true},
		{v1Shipment{FulfillmentStatus: "picked_up", DeliveryMethod: "Pickup"}, "DELIVERED", true},
		{v1Shipment{FulfillmentStatus: "refunded"}, "CANCELLED", true},
		{v1Shipment{FulfillmentStatus: "refunded", DeliveredAt: "2026-06-03"}, "DELIVERED", true},
		{v1Shipment{FulfillmentStatus: "partially_refunded", DeliveredAt: "2026-06-03"}, "DELIVERED", true},
		{v1Shipment{FulfillmentStatus: "partially_refunded"}, "", false},
		{v1Shipment{FulfillmentStatus: "on_hold", FulfillmentStatusBeforeHold: "Packed"}, "PACKED", true},
		{v1Shipment{FulfillmentStatus: " Shipped "}, "IN_TRANSIT", true},
		{v1Shipment{FulfillmentStatus: "teleported"}, "", false},
	}
	for _, c := range shipments {
		got, ok := v2ShipmentStatus(c.in)
		if got != c.want || ok != c.ok {
			t.Errorf("v2ShipmentStatus(%+v) = %q, %v; want %q, %v", c.in, got, ok, c.want, c.ok)
		}
	}
	orders := []struct {
		states []string
		want   string
	}{
		{[]string{"CANCELLED", "CANCELLED"}, "CANCELLED"},
		{[]string{"DELIVERED", "CANCELLED"}, "COMPLETED"},
		{[]string{"RETURNED"}, "COMPLETED"},
		{[]string{"PLACED", "CANCELLED"}, "PLACED"},
		{[]string{"CONFIRMED"}, "PLACED"},
		{[]string{"DELIVERED", "PLACED"}, "IN_PROGRESS"},
		{[]string{"PACKED"}, "IN_PROGRESS"},
	}
	for _, c := range orders {
		var ss []shipment
		for _, st := range c.states {
			ss = append(ss, shipment{Status: st})
		}
		if got := orderStatus(ss); got != c.want {
			t.Errorf("orderStatus(%v) = %s, want %s", c.states, got, c.want)
		}
	}
}

func TestAnOrderCouponsOrCreditPaidForMovesWithoutACard(t *testing.T) {
	credit := fixture()
	credit.Payments, credit.StoreCreditAppliedCents = nil, 2564
	o := run(t, credit)
	if p := o.Payment; p.AmountMinor != 2564 || p.CreditMinor != 2564 || p.Status != "CAPTURED" || p.Intent != "" || cardPart(o) != 0 {
		t.Fatalf("payment %+v", p)
	}
	free := fixture()
	free.Payments, free.CouponCode, free.CouponCents, free.TotalCents = nil, "SORRY", 2564, 2564
	if o = run(t, free); o.Payment != nil || o.TotalMinor != 0 || o.DiscountMinor != 2764 {
		t.Fatalf("total %d discount %d payment %+v", o.TotalMinor, o.DiscountMinor, o.Payment)
	}
	part := fixture()
	part.Payments[1].AmountCents, part.Payments[1].Refunds, part.CouponCents = 1564, nil, 1000
	if o = run(t, part); o.TotalMinor != 1564 || o.DiscountMinor != 1200 || cardPart(o) != 1564 {
		t.Fatalf("total %d discount %d", o.TotalMinor, o.DiscountMinor)
	}
}

func TestAnOrderV1TookAlwaysMoves(t *testing.T) {
	unpaid := fixture()
	unpaid.Payments = unpaid.Payments[:1]
	if o := run(t, unpaid); o.Payment != nil || o.TotalMinor != 2564 || o.Status != "COMPLETED" {
		t.Fatalf("%+v", o)
	}
	pickup := fixture()
	pickup.Shipments[0].StoreID, pickup.Shipments[0].DeliveryMethod = HouseStore, "pickup"
	o := run(t, pickup)
	if o.Shipments[0].PickupLocationID != v1Pickup || !strings.Contains(strings.Join(o.Notes, " "), "no v2 pickup point matched") {
		t.Fatalf("%+v %v", o.Shipments[0], o.Notes)
	}
	row := fixture()
	row.BuyerID = "v1-id"
	got := convertAll(loaded{rows: []v1Order{row}, customers: map[string]string{buyer: "a@example.com"},
		aliases: map[string]string{"v1-id": buyer}}, testSellers)
	if got[0].order == nil || got[0].order.CustomerID != buyer {
		t.Fatalf("%+v", got[0])
	}
}

func TestWhatCannotMoveIsSkippedWithItsReason(t *testing.T) {
	with := func(change func(*v1Order)) v1Order {
		row := fixture()
		change(&row)
		return row
	}
	cases := []struct {
		want string
		row  v1Order
	}{
		{"never paid", with(func(r *v1Order) { r.Status, r.Payments = "abandoned", r.Payments[:1] })},
		{"not in v2", with(func(r *v1Order) { r.BuyerID = "someone-else" })},
		{"guest order (email on file)", with(func(r *v1Order) { r.BuyerID, r.GuestEmail = "", "g@example.com" })},
		{"has no v2 organisation", with(func(r *v1Order) { r.Shipments[0].StoreID = "unknown" })},
		{"has no v2 equivalent", with(func(r *v1Order) { r.Shipments[0].FulfillmentStatus = "teleported" })},
		{"totals do not add up", with(func(r *v1Order) { r.TotalCents = 9999 })},
		{"does not fit v2's 20 characters", with(func(r *v1Order) { r.OrderNumber = "ORD-17824279623040000-3D515DXX" })},
		{"shipping 599 is not the sum", with(func(r *v1Order) { r.Shipments[0].ShippingCostCents = 0 })},
		{"card payment 20.00 + store credit 0.00 != order total 25.64", with(func(r *v1Order) { r.Payments[1].AmountCents = 2000 })},
		{"refunds 3000 exceed the captured 2564", with(func(r *v1Order) { r.Payments[1].Refunds[0].AmountCents = 3000 })},
		{"cannot move", with(func(r *v1Order) { r.Shipments[0].Items[0].Quantity = 0 })},
		{"no shipment or line", with(func(r *v1Order) { r.Shipments[0].Items = nil })},
		{"is not a v2 value", with(func(r *v1Order) { r.Shipments[0].StoreID = "odd" })},
	}
	sellers := Sellers{"odd": {OrgID: "org_odd", Fulfilment: "WHOLESALE"}}
	for k, v := range testSellers {
		sellers[k] = v
	}
	for _, c := range cases {
		o, why := convert(c.row, sellers, map[string]bool{buyer: true}, map[string]bool{})
		if o != nil || !strings.Contains(why, c.want) {
			t.Errorf("%s: got order %v, reason %q", c.want, o != nil, why)
		}
	}
	if _, why := convertWith(fixture(), "QFJB771"); !strings.Contains(why, "already used") {
		t.Errorf("taken number: %q", why)
	}
}

func TestRefundsAndAuthorisedPayments(t *testing.T) {
	row := fixture()
	row.Payments[1].Refunds = append(row.Payments[1].Refunds, v1Refund{ID: "4f000000-0000-4000-8000-000000000002", AmountCents: 100,
		Status: "succeeded"}, v1Refund{ID: "4f000000-0000-4000-8000-000000000003", AmountCents: 50, StripeRefundID: "re_3", Status: "pending"})
	o := run(t, row)
	if len(o.Payment.Refunds) != 2 || o.Payment.RefundedMinor != 500 || o.Payment.Refunds[1].Status != "PENDING" {
		t.Fatalf("payment %+v", o.Payment)
	}
	if len(o.Notes) != 1 || !strings.Contains(o.Notes[0], "refund 4f000000-0000-4000-8000-000000000002 not copied") {
		t.Fatalf("notes %v", o.Notes)
	}
	sql := strings.Join(paymentStatements([]*order{o}, "fee-1"), "\n")
	if !strings.Contains(sql, "'re_1', 'USD', 500, 'SUCCEEDED', 'damaged', '[]'::jsonb") || !strings.Contains(sql, "'re_3', 'USD', 50, 'PENDING', null,") {
		t.Fatalf("refund SQL:\n%s", sql)
	}

	auth := fixture()
	auth.Payments[1].Status, auth.Payments[1].Refunds, auth.Payments[1].ProviderPaymentID = "requires_capture", nil, "ch_123"
	o = run(t, auth)
	if o.Payment.Status != "AUTHORIZED" || o.Payment.CapturedMinor != 0 || o.Payment.Intent != "" {
		t.Fatalf("payment %+v", o.Payment)
	}
	if !strings.Contains(strings.Join(o.Notes, ";"), "authorised but never captured") {
		t.Fatalf("notes %v", o.Notes)
	}
}

func TestStatementsShape(t *testing.T) {
	row := fixture()
	row.Shipments[0].FulfillmentStatus = "cancelled"
	row.Payments[1].Refunds = nil
	row.ShipLine1 = ""
	o := run(t, row)
	orders := strings.Join(orderStatements([]*order{o}), "\n")
	for _, want := range []string{
		"'COMPLETED'", // placeholder, replaced below
	} {
		_ = want
	}
	for _, want := range []string{"'CANCELLED', 2000, 599, 165, 200, 2564, null, '9a000000-0000-4000-8000-000000000002', 'Cancelled in AfroTransact v1',",
		"on conflict (id) do nothing;", "'TRK1', '2026-06-03T10:00:00+00:00'::timestamptz"} {
		if !strings.Contains(orders, want) {
			t.Errorf("order SQL lacks %q:\n%s", want, orders)
		}
	}
	if strings.Contains(orders, "begin") || strings.Contains(orders, "commit") {
		t.Error("statements must not begin or commit")
	}
	payments := strings.Join(paymentStatements([]*order{o}, "fee-1"), "\n")
	if !strings.Contains(payments, `'fee-1'::uuid`) || !strings.Contains(payments, `'{"importedFrom":"afrotransact-v1","v1OrderNumber":"QFJB771"}'::jsonb`) {
		t.Fatalf("payment SQL:\n%s", payments)
	}

	full := run(t, fixture())
	var got shipTo
	if err := json.Unmarshal([]byte(strings.TrimSuffix(strings.TrimPrefix(dbJSON(full.ShipTo), "'"), "'::jsonb")), &got); err != nil {
		t.Fatal(err)
	}
	if got.FullName == nil || *got.FullName != "Ada Obi" || got.Country != "US" || got.Line2 != nil || *got.City != "Dallas" {
		t.Fatalf("ship to %+v", got)
	}
}

func dbJSON(v any) string {
	stmts := orderStatements([]*order{{ShipTo: v.(*shipTo)}})
	s := stmts[0]
	i := strings.Index(s, "'{")
	j := strings.Index(s, "}'::jsonb")
	return s[i : j+len("}'::jsonb")]
}

func TestPreviewRowsAndBatches(t *testing.T) {
	guest := fixture()
	guest.ID, guest.BuyerID, guest.GuestEmail, guest.OrderNumber = "0e000000-0000-4000-8000-000000000002", "", "g@example.com", "GUEST1"
	renamed := fixture()
	renamed.ID, renamed.OrderNumber = "0e000000-0000-4000-8000-000000000003", "ORD-1782427962304-3D515D"
	for i := range renamed.Payments {
		renamed.Payments[i].ID = renamed.Payments[i].ID[:len(renamed.Payments[i].ID)-1] + "9"
	}
	renamed.Payments[1].Refunds = nil
	in := loaded{rows: []v1Order{fixture(), guest, renamed}, customers: map[string]string{buyer: "ada@example.com"}, taken: map[string]bool{}}
	p := buildPreview(in, convertAll(in, testSellers), testSellers, "fee-1")
	if len(p.Batches) != 2 || p.Batches[0].Target != "orders" || p.Batches[1].Target != "payments" {
		t.Fatalf("batches %+v", p.Batches)
	}
	if len(p.Rows) != 3 || p.Count(plan.Moves) != 1 || p.Count(plan.Skipped) != 1 || p.Count(plan.Note) != 1 {
		t.Fatalf("rows %+v", p.Rows)
	}
	if c := p.Rows[0].Cells; strings.Join(c, "|") != "QFJB771|ada@example.com|COMPLETED|$25.64|Manupa Stores|1" {
		t.Errorf("row 1 %v", c)
	}
	if r := p.Rows[1]; r.Cells[1] != "g@example.com" || !strings.Contains(r.Reason, "guest order") {
		t.Errorf("row 2 %+v", r)
	}
	if r := p.Rows[2]; r.Cells[0] != "1782427962304-3D515D" || !strings.Contains(r.Reason, "v1 ORD-1782427962304-3D515D") {
		t.Errorf("row 3 %+v", r)
	}
	if p.Summary[1].Value != "2 (COMPLETED 2)" || p.Summary[4].Value != "USD 51.28 in totals, 51.28 captured, 5.00 refunded" ||
		p.Summary[5].Value != "2 of 6 v1 payment rows (the rest are failed or abandoned attempts)" {
		t.Errorf("summary %+v", p.Summary)
	}
	if len(p.Notes) != 1 || p.Notes[0] != "1 skipped: guest order (email on file): v2 orders need a customer account" {
		t.Errorf("notes %v", p.Notes)
	}
	// 2 orders: order + shipment + line each; 2 payments + 1 refund
	if len(p.Batches[0].Statements) != 6 || len(p.Batches[1].Statements) != 3 {
		t.Errorf("statements %d, %d", len(p.Batches[0].Statements), len(p.Batches[1].Statements))
	}
}

func TestTwoV1NumbersThatShortenAlikeDoNotBothMove(t *testing.T) {
	a, b := fixture(), fixture()
	b.ID = "0e000000-0000-4000-8000-000000000002"
	in := loaded{rows: []v1Order{a, b}, customers: map[string]string{buyer: ""}, taken: map[string]bool{}}
	res := convertAll(in, testSellers)
	if res[0].order == nil || res[1].order != nil || !strings.Contains(res[1].reason, "already used") {
		t.Fatalf("results %+v", res)
	}
}

func TestCompare(t *testing.T) {
	o := run(t, fixture())
	good := v2Order{Total: 2564, Status: "COMPLETED", Customer: buyer, Shipments: 1, Lines: 1, Items: 2000, Tax: 165, LineTax: 165,
		Discount: 200, LineDiscount: 200, Shipping: 599, ShipmentShipping: 599}
	pay := v2Payment{Amount: 2564, Captured: 2564, Refunded: 500, Refunds: 1}
	if v := compare([]*order{o}, map[string]v2Order{o.ID: good}, map[string]v2Payment{o.Payment.ID: pay}); !v.OK() {
		t.Fatalf("problems %v", v.Problems)
	}
	bad := good
	bad.LineTax, bad.PickupNoPoint, bad.Total = 160, 1, 2500
	badPay := pay
	badPay.Credit = 10
	v := compare([]*order{o}, map[string]v2Order{o.ID: bad}, map[string]v2Payment{o.Payment.ID: badPay})
	text := strings.Join(v.Problems, "\n")
	for _, want := range []string{"total is 2500 in v2, 2564 in v1", "order tax 165 is not the sum of its lines/shipments 160",
		"has no pickup point", "payment credit is 10 in v2, 0 in v1", "totals differ"} {
		if !strings.Contains(text, want) {
			t.Errorf("problems lack %q:\n%s", want, text)
		}
	}
	if v := compare([]*order{o}, map[string]v2Order{}, map[string]v2Payment{}); len(v.Problems) != 2 || !strings.Contains(v.Problems[0], "not in v2 orders") {
		t.Errorf("missing: %v", v.Problems)
	}
}

func TestUndoStatementsUseOnlyV1IDs(t *testing.T) {
	oids, pids := undoIDs([]v1IDs{{Order: "o1", Payments: []string{"p1", "p2"}}, {Order: "o2"}})
	payments, orders := undoStatements(oids, pids)
	if payments[1] != "delete from payment where id = any(array['p1','p2']::uuid[]);" ||
		orders[2] != "delete from customer_order where id = any(array['o1','o2']::uuid[]);" || len(orders) != 3 {
		t.Fatalf("%v %v", payments, orders)
	}
	if p, _ := undoStatements(nil, nil); p[0] != "delete from payment_refund where payment_id = any(array[null]::uuid[]);" {
		t.Fatalf("empty: %v", p)
	}
}

func TestCentsReadsNullAndDecimals(t *testing.T) {
	var row struct {
		A, B, C, D cents
	}
	if err := json.Unmarshal([]byte(`{"A": null, "B": 2564, "C": 12.0, "D": "7"}`), &row); err != nil {
		t.Fatal(err)
	}
	if row.A != 0 || row.B != 2564 || row.C != 12 || row.D != 7 {
		t.Fatalf("%+v", row)
	}
}

func point(id, owner, line1, zip string) carrier.PickupPoint {
	return carrier.PickupPoint{ID: id, OwnerOrg: owner, Name: id, Active: true,
		Address: carrier.Address{Line1: line1, City: "Houston", PostalCode: zip}}
}

func TestSuggestPickupPoint(t *testing.T) {
	stores := []v1Store{
		{ID: HouseStore, Name: "AfroTransact", Shipments: 27},
		{ID: "s-manupa", Name: "Manupa", Shipments: 21},
		{ID: "s-same", Name: "Lagos", Shipments: 3},
		{ID: "s-unknown", Name: "Nowhere", Shipments: 1},
	}
	orgs := []Org{{ID: "org_manupa", Name: "Manupa Stores"}, {ID: "org_lagos", Name: "Lagos Larder"}}
	v1Points := map[string]map[string]any{
		HouseStore: {"name": "Afrotransact WH-1", "line1": "109 West 7th Street", "city": "Georgetown", "postal_code": "78626"},
		"s-manupa": {"name": "Manupa", "line1": "742 Evergreen Terrace", "city": "Round Rock", "postal_code": "78664"},
		"s-same":   {"name": "Lagos", "line1": "12 Main St.", "city": "Houston", "postal_code": "77001-1234"},
	}
	inactive := point("pp-old", "org_lagos", "1 Old Rd", "77001")
	inactive.Active = false
	points := []carrier.PickupPoint{
		point("pp-manupa", "org_manupa", "109 Main St", "77002"),
		point("pp-lagos", "org_lagos", "12 MAIN ST", "77001"),
		point("pp-retail", RetailOrg, "1 Hub Way", "77003"),
		inactive,
	}
	got := suggest(stores, orgs, v1Points, points)
	if len(got) != 4 {
		t.Fatalf("%d suggestions", len(got))
	}
	house := got[0]
	if !house.House || house.Seller.OrgID != RetailOrg || house.Seller.Fulfilment != "RETAIL_1P" || house.Seller.PickupLocationID != "" ||
		!strings.Contains(house.PickupWarning, "create it in v2") || house.V1Pickup != "Afrotransact WH-1, 109 West 7th Street, Georgetown, 78626" {
		t.Errorf("house %+v", house)
	}
	manupa := got[1]
	if manupa.Seller.OrgID != "org_manupa" || manupa.Seller.Name != "Manupa Stores" || manupa.Seller.PickupLocationID != "pp-manupa" ||
		manupa.PickupWarning != "v2's only pickup point for this seller is elsewhere (pp-manupa, 109 Main St, Houston): check it is the same place" {
		t.Errorf("manupa %+v", manupa)
	}
	same := got[2]
	if same.Seller.PickupLocationID != "pp-lagos" || same.PickupWarning != "" || same.Points[0].ID != "pp-lagos" || len(same.Points) != 3 {
		t.Errorf("same place %+v", same)
	}
	unknown := got[3]
	if unknown.Seller.OrgID != "" || unknown.Seller.Name != "Nowhere" || unknown.V1Pickup != "" || unknown.PickupWarning != "" {
		t.Errorf("unknown %+v", unknown)
	}
	if normLine(" 12  Main St. ") != "12 main st" {
		t.Error(normLine(" 12  Main St. "))
	}
}
