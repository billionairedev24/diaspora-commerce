package app

import (
	"context"
	"net/http"
	"strings"
	"testing"

	"github.com/billionairedev24/diaspora-commerce/go/services/gateway-bff/internal/domain"
	"github.com/billionairedev24/diaspora-commerce/go/services/gateway-bff/internal/port"
)

type stubDeliverabilityLocation struct {
	LocationService
	loc domain.DeliveryLocation
}

func (s stubDeliverabilityLocation) Current(context.Context, *domain.Caller) domain.DeliveryLocation {
	return s.loc
}

type stubDeliveryZones struct {
	port.DeliveryFactsClient
	zones []port.DeliveryZone
	reach float64
}

func (z stubDeliveryZones) ZonesCovering(context.Context, float64, float64, string) ([]port.DeliveryZone, error) {
	return z.zones, nil
}
func (z stubDeliveryZones) StateReach(context.Context, string, string) (float64, error) {
	return z.reach, nil
}

type stubLocalDeliveryClient struct {
	port.LocalDeliveryClient
	locs map[string]port.PickupLocationFacts
}

func (l stubLocalDeliveryClient) Location(_ context.Context, id string) (port.PickupLocationFacts, error) {
	if f, ok := l.locs[id]; ok {
		return f, nil
	}
	return port.PickupLocationFacts{}, port.ErrNotFound
}

type stubDeliverabilityContent struct {
	port.ContentClient
	mc domain.MarketCountry
}

func (c stubDeliverabilityContent) MarketCountry(context.Context, string) (domain.MarketCountry, error) {
	return c.mc, nil
}

func TestDeliverabilityOutsideMarketAndWithinStateReach(t *testing.T) {
	mc := domain.MarketCountry{
		Code: "US", Status: "LIVE",
		Regions: []domain.MarketRegion{{Code: "TX", Name: "Texas", Status: "LIVE", EveryCity: true}},
	}
	eval := newDeliverabilityEvaluator(deliverabilityDeps{
		Location: stubDeliverabilityLocation{loc: domain.DeliveryLocation{ZIP: "90210", City: "Beverly Hills", State: "CA", Serviceable: false}},
		GeoZip: func(context.Context, string) (port.GeoAddress, error) {
			return port.GeoAddress{PostalCode: "90210", City: "Beverly Hills", State: "CA", Lat: 34.09, Lon: -118.41}, nil
		},
		Delivery: stubDeliveryZones{zones: nil, reach: 50},
		GeoReach: fakeReachClient{areas: []port.GeoReachArea{{Kind: "CITY", Name: "Austin, TX", RadiusMiles: 50, State: "TX", Country: "US"}}},
		Content:  stubDeliverabilityContent{mc: mc},
		Market:   "us",
	})
	dest, hint, verdicts := eval.evaluate(context.Background(), &domain.Caller{}, []deliveryTarget{
		{Key: "offer-1", Fulfilment: domain.FulfilledByAfroTransact},
	})
	if dest.ZIP != "90210" || hint != "within 50 miles of Austin, TX" {
		t.Fatalf("dest/hint = %+v, %q", dest, hint)
	}
	v := verdicts["offer-1"]
	if v.Deliverable == nil || *v.Deliverable {
		t.Fatalf("expected undeliverable for CA ZIP, got %+v", v)
	}
	if !strings.Contains(v.Issue, "90210") || !strings.Contains(v.Issue, "within 50 miles of Austin, TX") {
		t.Fatalf("expected dynamic Austin 50mi copy with ZIP, got %q", v.Issue)
	}

	// STATE-level reach (e.g. TX 50mi) must use full state name and never format "within 50 miles of TX".
	eval.d.GeoReach = fakeReachClient{areas: []port.GeoReachArea{{Kind: "STATE", Name: "TX", RadiusMiles: 50, State: "TX", Country: "US"}}}
	_, stateHint, verdicts := eval.evaluate(context.Background(), &domain.Caller{}, []deliveryTarget{
		{Key: "offer-state", Fulfilment: domain.FulfilledByAfroTransact},
	})
	if stateHint != "in Texas (within 50 miles of participating stores)" {
		t.Fatalf("stateHint = %q", stateHint)
	}
	if strings.Contains(verdicts["offer-state"].Issue, "miles of TX") {
		t.Fatalf("unexpected TX phrasing: %q", verdicts["offer-state"].Issue)
	}
	eval.d.GeoReach = fakeReachClient{areas: []port.GeoReachArea{{Kind: "CITY", Name: "Austin, TX", RadiusMiles: 50, State: "TX", Country: "US"}}}

	// Inside TX but beyond 50-mile local seller radius (Dallas vs Austin = ~182 miles).
	eval.d.Location = stubDeliverabilityLocation{loc: domain.DeliveryLocation{ZIP: "75201", City: "Dallas", State: "TX", Serviceable: true}}
	eval.d.GeoZip = func(context.Context, string) (port.GeoAddress, error) {
		return port.GeoAddress{PostalCode: "75201", City: "Dallas", State: "TX", Lat: 32.78, Lon: -96.80}, nil
	}
	eval.d.LocalDelivery = stubLocalDeliveryClient{locs: map[string]port.PickupLocationFacts{
		"loc-austin": {ID: "loc-austin", PickupEnabled: true, Position: &port.ShipFromPosition{Lat: 30.27, Lng: -97.74}},
	}}
	_, _, verdicts = eval.evaluate(context.Background(), &domain.Caller{}, []deliveryTarget{
		{Key: "offer-local", Fulfilment: domain.AfroTransactDelivery, ShipFromLocationID: "loc-austin"},
	})
	if v = verdicts["offer-local"]; v.Deliverable == nil || *v.Deliverable {
		t.Fatalf("expected Dallas outside 50mi Austin seller reach, got %+v", v)
	}
	if !strings.Contains(v.Issue, "75201") {
		t.Fatalf("expected ZIP 75201 in issue, got %q", v.Issue)
	}

	// Inside Austin 50 miles -> deliverable!
	eval.d.Location = stubDeliverabilityLocation{loc: domain.DeliveryLocation{ZIP: "78701", City: "Austin", State: "TX", Serviceable: true}}
	eval.d.GeoZip = func(context.Context, string) (port.GeoAddress, error) {
		return port.GeoAddress{PostalCode: "78701", City: "Austin", State: "TX", Lat: 30.27, Lon: -97.74}, nil
	}
	_, _, verdicts = eval.evaluate(context.Background(), &domain.Caller{}, []deliveryTarget{
		{Key: "offer-local", Fulfilment: domain.AfroTransactDelivery, ShipFromLocationID: "loc-austin"},
	})
	if v = verdicts["offer-local"]; v.Deliverable == nil || !*v.Deliverable {
		t.Fatalf("expected Austin inside reach to be deliverable, got %+v", v)
	}
}

func TestCartAddBlocksUndeliverableItem(t *testing.T) {
	cat := variantCatalog{}
	eval := newDeliverabilityEvaluator(deliverabilityDeps{
		Location: stubDeliverabilityLocation{loc: domain.DeliveryLocation{ZIP: "90210", City: "Beverly Hills", State: "CA", Serviceable: false}},
		GeoReach: fakeReachClient{areas: []port.GeoReachArea{{Kind: "CITY", Name: "Austin, TX", RadiusMiles: 50, State: "TX", Country: "US"}}},
	})
	svc := &cartServiceImpl{
		d: CartDeps{
			Catalog:   cat,
			Location:  eval.d.Location,
			Estimator: domain.NewEstimator(domain.DeliveryPolicy{SellerShippingMinor: 599}),
		},
		deliverability: eval,
	}
	_, err := svc.Add(context.Background(), &domain.Caller{Subject: "cust-1"}, "ATV1", 1)
	pr, ok := domain.AsProblem(err)
	if !ok || pr.Status != http.StatusUnprocessableEntity || pr.Code != domain.CodeDeliveryUnavailable {
		t.Fatalf("expected 422 DELIVERY_UNAVAILABLE, got %v", err)
	}
}
