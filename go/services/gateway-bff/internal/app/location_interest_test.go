package app

import (
	"context"
	"testing"

	"github.com/billionairedev24/diaspora-commerce/go/services/gateway-bff/internal/domain"
	"github.com/billionairedev24/diaspora-commerce/go/services/gateway-bff/internal/port"
)

type interestGeo struct {
	cityGeo
	got []port.InterestRequest
}

func (g *interestGeo) RecordInterest(_ context.Context, in port.InterestRequest) error {
	g.got = append(g.got, in)
	return nil
}

type reasonContent struct{ port.ContentClient }

func (reasonContent) Eligibility(context.Context, string, string, string, string) (domain.MarketEligibility, error) {
	return domain.MarketEligibility{DeliveryAllowed: false, Message: "AfroTransact doesn't deliver to Lubbock yet."}, nil
}

// A place AfroTransact does not serve says why in words, and "tell me when you're here" records the session's own place.
func TestNotServedPlaceSaysWhyAndTakesAnEmail(t *testing.T) {
	geo := &interestGeo{cityGeo: cityGeo{cities: map[string]port.GeoAddress{"79401": {City: "Lubbock", State: "TX"}}}}
	svc := NewLocationService(geo, reasonContent{}, nil, LocationOptions{DefaultZIP: "77042", DefaultCity: "Houston", DefaultState: "TX"})
	c := &domain.Caller{Session: &domain.Session{ZIP: "79401"}}

	loc := svc.Current(context.Background(), c)
	if loc.Serviceable || loc.Message != "AfroTransact doesn't deliver to Lubbock yet." {
		t.Fatalf("location = %+v", loc)
	}
	if err := svc.NotifyWhenAvailable(context.Background(), c, " ada@example.com ", "Ada", "checkout"); err != nil {
		t.Fatal(err)
	}
	if len(geo.got) != 1 || geo.got[0].Email != "ada@example.com" || geo.got[0].City != "Lubbock" || geo.got[0].Region != "TX" || geo.got[0].PostalCode != "79401" {
		t.Fatalf("recorded = %+v", geo.got)
	}
	for _, bad := range []string{"", "nope", "a@b", "a b@c.com"} {
		if err := svc.NotifyWhenAvailable(context.Background(), c, bad, "", ""); err == nil {
			t.Fatalf("%q must be refused", bad)
		}
	}
	if len(geo.got) != 1 {
		t.Fatal("a bad email was recorded")
	}
}
