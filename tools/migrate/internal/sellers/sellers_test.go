package sellers

import (
	"strings"
	"testing"
)

const id = "0a1b2c3d-0000-4000-8000-000000000001"

func TestAnApprovedSellerKeepsStripeStoreAndOwner(t *testing.T) {
	v := v1Seller{ID: id, OwnerID: "u1", BusinessName: "Ada Foods LLC", Status: "approved", StripeAccount: "acct_1", Charges: true,
		Payouts: true, Line1: "1 Main", City: "Houston", State: "TX", Zip: "77002", Stores: []v1Store{{ID: id, Name: "Ada's", Slug: "Ada's Kitchen!", SameAsBusiness: true}}}
	s := convert(v, map[string]string{"u1": "ada@example.com"}, map[string]string{})
	if s.reason != "" || s.status != "APPROVED" || s.org != "org_v1_0a1b2c3d000040008000000000000001" || s.slug != "ada-s-kitchen" || len(s.addresses) != 1 {
		t.Fatalf("%+v", s)
	}
	sellerSQL, identitySQL, paymentSQL := statements([]seller{s})
	all := strings.Join(sellerSQL, "\n")
	for _, want := range []string{"insert into organisation", "'seller.owner'", "'acct_1'", "'COMPLIANT'", "insert into ship_from_address"} {
		if !strings.Contains(all, want) {
			t.Errorf("missing %s", want)
		}
	}
	if strings.Contains(all, "insert into application") || len(identitySQL) != 2 || len(paymentSQL) != 1 {
		t.Error("unexpected statements")
	}
}

func TestAnUnfinishedSellerBecomesADraftAndAMissingOwnerWaits(t *testing.T) {
	v := v1Seller{ID: id, OwnerID: "u2", Status: "in_progress"}
	s := convert(v, map[string]string{"u2": "b@example.com"}, map[string]string{})
	if s.status != "DRAFT" || s.name != "Unnamed business" {
		t.Fatalf("%+v", s)
	}
	if sql, _, _ := statements([]seller{s}); !strings.Contains(strings.Join(sql, "\n"), "'DRAFT', 'BUSINESS', '{}'::jsonb") {
		t.Error("no draft application")
	}
	if s := convert(v, map[string]string{}, map[string]string{}); !strings.Contains(s.reason, "Users step") {
		t.Errorf("reason = %q", s.reason)
	}
}

func TestSuspendedUntilReinstated(t *testing.T) {
	v := v1Seller{Status: "approved", SuspendedAt: "2026-05-01T00:00:00Z"}
	if status(v) != "SUSPENDED" {
		t.Error("suspended")
	}
	v.ReinstatedAt = "2026-06-01T00:00:00Z"
	if status(v) != "APPROVED" {
		t.Error("reinstated")
	}
}

func TestTheShipFromAddressComesFromWhereverV1HasAWholeOne(t *testing.T) {
	v := v1Seller{ID: id, OwnerID: "u1", Status: "approved", BusinessName: "Ada", Stores: []v1Store{{ID: id, Name: "Ada",
		SameAsBusiness: true, PickupLine1: "9 Oak", PickupCity: "Katy", PickupState: "TX", PickupZip: "77450"}}}
	s := convert(v, map[string]string{"u1": "a@example.com"}, map[string]string{})
	if len(s.addresses) != 1 || s.addresses[0].line1 != "9 Oak" || s.addresses[0].country != "US" {
		t.Fatalf("%+v %v", s.addresses, s.notes)
	}
}
