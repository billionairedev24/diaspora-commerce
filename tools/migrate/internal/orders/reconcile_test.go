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
		{row: v1Order{ID: "c", OrderNumber: "ORD-3", TotalCents: 100}, order: &order{}},
	}
	r := reconcile(results, map[string]string{"pi_4": "PENDING"}, charges)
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
