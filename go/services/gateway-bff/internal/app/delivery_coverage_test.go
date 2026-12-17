package app

import (
	"context"
	"testing"

	"github.com/billionairedev24/diaspora-commerce/go/services/gateway-bff/internal/domain"
	"github.com/billionairedev24/diaspora-commerce/go/services/gateway-bff/internal/port"
)

type fakeReachClient struct {
	areas []port.GeoReachArea
}

func (f fakeReachClient) ReachAreas(context.Context) ([]port.GeoReachArea, error) {
	return f.areas, nil
}

type fakeDeliveryFactsClient struct {
	port.DeliveryFactsClient
	pickups []port.PickupLocation
}

func (f fakeDeliveryFactsClient) PickupLocations(context.Context, string, string) ([]port.PickupLocation, error) {
	return f.pickups, nil
}

type fakeMarketsContent struct {
	port.ContentClient
	country domain.MarketCountry
}

func (f fakeMarketsContent) MarketCountry(context.Context, string) (domain.MarketCountry, error) {
	return f.country, nil
}

func pickupWithCity(id, kind, name, city, state, zip string) port.PickupLocation {
	l := pickupLoc(id, kind, "afrotransact", zip, nil, true)
	l.Name, l.ReadyHours = name, 2
	l.Address.City, l.Address.State = city, state
	return l
}

func TestDeliveryCoverageFiltersSellerStoresMarketRegionsAndGatesCarrierShipping(t *testing.T) {
	est := domain.NewEstimator(domain.DeliveryPolicy{})
	setter := est.(domain.ShippingSettingsSetter)

	svc := NewSiteService(SiteDeps{
		Location:  zipLocation{},
		Estimator: est,
		Market:    "us",
		Content: fakeMarketsContent{country: domain.MarketCountry{
			Code:   "US",
			Status: "LIVE",
			Regions: []domain.MarketRegion{
				{Code: "TX", Name: "Texas", Status: "LIVE", EveryCity: true, Cities: []domain.MarketCity{{Name: "Lubbock", Status: "OFF"}}},
				{Code: "NY", Name: "New York", Status: "OFF", EveryCity: false},
			},
		}},
		GeoReach: fakeReachClient{areas: []port.GeoReachArea{
			{Kind: "CITY", Name: "Austin, TX", RadiusMiles: 50, State: "TX", Country: "US"},
			{Kind: "CITY", Name: "Lubbock, TX", RadiusMiles: 25, State: "TX", Country: "US"},
			{Kind: "CITY", Name: "New York, NY", RadiusMiles: 40, State: "NY", Country: "US"},
			{Kind: "ZONE", Name: "Legacy Edison Hub", RadiusMiles: 30, State: "NJ", Country: "US"},
			{Kind: "STATE", Name: "TX", RadiusMiles: 50, State: "TX", Country: "US"},
			{Kind: "STATE", Name: "NY", RadiusMiles: 50, State: "NY", Country: "US"},
		}},
		Delivery: fakeDeliveryFactsClient{pickups: []port.PickupLocation{
			pickupLoc("seller-shop", "SELLER", "org_seller", "78701", nil, true),
			pickupWithCity("aus-counter", "PLATFORM_COUNTER", "Austin Will Call", "Austin", "TX", "78701"),
			pickupWithCity("aus-locker", "LOCKER", "Round Rock Locker", "Round Rock", "TX", "78664"),
			pickupWithCity("ny-locker", "LOCKER", "NY Locker", "New York", "NY", "10001"),
			pickupLoc("inactive-locker", "LOCKER", "afrotransact", "78703", nil, false),
		}},
	})

	// Default / disabled: only TX live areas, no NY/NJ/OFF cities, no seller stores, carrierShippingEnabled=false.
	got := svc.DeliveryCoverage(context.Background(), &domain.Caller{})
	if got.CarrierShippingEnabled {
		t.Fatalf("expected CarrierShippingEnabled false by default, got true")
	}
	if len(got.CarrierNames) != 0 {
		t.Fatalf("expected no carrier names when disabled, got %v", got.CarrierNames)
	}
	if len(got.Areas) != 2 || got.Areas[0].Name != "Austin, TX" || got.Areas[1].Name != "TX" {
		t.Fatalf("expected only Austin TX and TX state areas, got %+v", got.Areas)
	}
	if len(got.PickupPoints) != 2 || got.PickupPoints[0].ID != "aus-counter" || got.PickupPoints[1].ID != "aus-locker" {
		t.Fatalf("expected only active TX platform pickup points, got %+v", got.PickupPoints)
	}

	// Enabled via SellerSelfShippingEnabled: carrierShippingEnabled=true and carrierNames populated.
	setter.SetShippingSettings(&domain.ShippingSettings{SellerSelfShippingEnabled: true})
	gotEnabled := svc.DeliveryCoverage(context.Background(), &domain.Caller{})
	if !gotEnabled.CarrierShippingEnabled {
		t.Fatalf("expected CarrierShippingEnabled true when SellerSelfShippingEnabled is on")
	}
	if len(gotEnabled.CarrierNames) == 0 {
		t.Fatalf("expected non-empty carrierNames when carrier shipping is enabled")
	}
}
