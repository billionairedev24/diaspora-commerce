package coupons

import (
	"strings"
	"testing"
	"time"
)

func TestCouponsKeepWhatTheyWereAndNeverPassToSomeoneElse(t *testing.T) {
	now := time.Date(2027, 1, 2, 0, 0, 0, 0, time.UTC)
	base := v1Coupon{ID: "0c000000-0000-4000-8000-000000000001", Code: "sorry-15", Type: "percentage", Value: 1500,
		Scope: "site_wide", Target: "items", Enabled: true, Limit: 1, ExpiresAt: "2026-06-01T00:00:00",
		Uses: []v1Use{{ID: "0d000000-0000-4000-8000-000000000001", UserID: "u", OrderID: "o", Cents: 317}}}
	c := convert(base, map[string]string{}, now)
	if c.code != "SORRY15" || c.kind != "PERCENT" || c.value != 15 || c.status != "EXPIRED" {
		t.Fatalf("%+v", c)
	}
	live := base
	live.ExpiresAt, live.Tied = "2027-06-01T00:00:00", true
	if got := convert(live, map[string]string{}, now); got.status != "PAUSED" {
		t.Fatalf("a coupon tied to a person must not be spendable: %+v", got)
	}
	free := base
	free.Type, free.Value, free.Target = "fixed_amount", 799, "shipping"
	f := convert(free, map[string]string{"SORRY15": "another"}, now)
	if f.kind != "FREE_SHIPPING" || f.value != 0 || !strings.HasPrefix(f.code, "V1") || len(f.code) != 20 {
		t.Fatalf("%+v", f)
	}
	used, left := redeem(&c, map[string]bool{"o": true}, map[string]string{"u": "v2-u"})
	if len(used) != 1 || len(left) != 0 || used[0].items != 317 || used[0].customer != "v2-u" {
		t.Fatalf("%+v %v", used, left)
	}
	offers, orders := statements([]*coupon{&c}, append(used, used[0]))
	if len(offers) != 3 || len(orders) != 1 || !strings.Contains(orders[0], ", 634, 0, ") {
		t.Fatalf("%v %v", offers, orders)
	}
	if _, left = redeem(&c, map[string]bool{}, nil); len(left) != 1 {
		t.Fatalf("%v", left)
	}
}
