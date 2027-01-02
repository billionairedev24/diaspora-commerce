package orders

import (
	"strings"
	"testing"
)

const stripeExport = "id,Created date (UTC),Amount,Amount Refunded,Status,PaymentIntent ID\n" +
	"ch_1,2026-03-01,\"1,000.00\",0.00,Paid,pi_1\n" +
	"ch_2,2026-03-02,20.50,0.00,Paid,pi_2\n" +
	"ch_3,2026-03-03,57.30,0.00,Failed,pi_3\n" +
	"ch_4,2026-03-04,5.00,0.00,Paid,pi_4\n"

func TestEveryStripePaymentIsAccountedFor(t *testing.T) {
	charges, err := ReadStripeCSV(stripeExport)
	if err != nil || len(charges) != 3 || charges[0].AmountCents != 100000 {
		t.Fatalf("%v %+v", err, charges)
	}
	results := []result{
		{row: v1Order{ID: "a", OrderNumber: "ORD-1", TotalCents: 100000, Payments: []v1Payment{{ProviderPaymentID: "pi_1", Status: "succeeded"}}}, order: &order{}},
		{row: v1Order{ID: "b", OrderNumber: "ORD-2", Payments: []v1Payment{{ProviderPaymentID: "pi_2", Status: "pending"}}}, reason: "never paid"},
		{row: v1Order{ID: "c", OrderNumber: "ORD-3", TotalCents: 100}, order: &order{Payment: &payment{AmountMinor: 100}}},
	}
	r := reconcile(results, nil, []v1Link{{ID: "cs", Intent: "pi_4", Status: "PENDING"}}, charges)
	if r.Stripe != money(102550) || r.Moving != money(100000) || r.Missing != money(2550) || len(r.NotInStripe) != 1 {
		t.Fatalf("%+v", r)
	}
	all := ""
	for _, l := range r.Lines {
		all += l.What + "\n"
	}
	for _, want := range []string{"charged, but not moving: never paid", "only has a checkout (PENDING)"} {
		if !strings.Contains(all, want) {
			t.Errorf("missing %q in %s", want, all)
		}
	}
}

// The dashboard's export carries v1's own checkout and order ids: either finds the order when the payment id does not.
func TestACheckoutOrOrderIDFindsTheOrder(t *testing.T) {
	charges, err := ReadStripeCSV("id,Amount,Status,PaymentIntent ID,checkout_session_id (metadata),order_id (metadata)\n" +
		"ch_1,10.00,Paid,pi_1,cs-1,\nch_2,20.00,Paid,pi_2,,b\nch_3,30.00,Paid,pi_3,cs-3,\n")
	if err != nil || charges[0].IDs[0] != "pi_1" {
		t.Fatalf("%v %+v", err, charges)
	}
	results := []result{{row: v1Order{ID: "a", OrderNumber: "ORD-A", TotalCents: 1000}, order: &order{}},
		{row: v1Order{ID: "b", OrderNumber: "ORD-B", TotalCents: 2000}, order: &order{}}}
	r := reconcile(results, []v1Link{{Checkout: "cs-1", Order: "a", Status: "succeeded"}, {Checkout: "cs-3", Status: "succeeded"}}, nil, charges)
	if r.Moving != money(3000) || r.Missing != money(3000) || !strings.Contains(r.Lines[0].What, "no order for it") {
		t.Fatalf("%+v", r)
	}
}

func TestStripesAmountIsWhatGetsRecorded(t *testing.T) {
	for _, paid := range []int64{1951, 3000} {
		row := fixture()
		row.Payments[1].Refunds = nil
		c := Charge{IDs: []string{"pi_123"}, AmountCents: paid}
		o, why := convert(row, testSellers, map[string]bool{buyer: true}, map[string]bool{}, c)
		if o == nil {
			t.Fatal(why)
		}
		if o.Payment.AmountMinor != paid || o.Payment.CapturedMinor != paid || cardPart(o) != paid {
			t.Fatalf("paid %d: %+v", paid, o.Payment)
		}
		got := reconcile([]result{{row: row, order: o}}, nil, nil, []Charge{c})
		if !got.Complete() || len(got.NotInStripe) != 0 {
			t.Fatalf("%+v", got)
		}
		if got = reconcile([]result{{row: row, order: o}}, nil, nil, []Charge{c, c}); got.Complete() {
			t.Fatalf("a second charge must not count as recorded: %+v", got)
		}
	}
}
