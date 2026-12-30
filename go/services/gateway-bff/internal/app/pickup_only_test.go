package app

import (
	"context"
	"testing"

	"github.com/billionairedev24/diaspora-commerce/go/services/gateway-bff/internal/port"
)

type stubSellerPlaces struct {
	port.DeliveryFactsClient
	places []port.PickupLocation
}

func (s stubSellerPlaces) PickupLocations(context.Context, string, string) ([]port.PickupLocation, error) {
	return s.places, nil
}

// A seller who only offers pickup: the item can be bought near the store, and not from the other side of the country.
func TestSellerPickupKeepsAnItemBuyable(t *testing.T) {
	store := port.PickupLocation{ID: "p1", Kind: "SELLER", OwnerOrg: "org_ope", Active: true,
		Position: &port.GeoPoint{Lat: 30.63, Lng: -97.67}}
	store.Address.PostalCode = "78626"
	at := func(lat, lon float64, zip string) destinationGeo {
		return destinationGeo{ZIP: zip, Lat: &lat, Lon: &lon}
	}
	eval := newDeliverabilityEvaluator(deliverabilityDeps{Delivery: stubSellerPlaces{places: []port.PickupLocation{store}}})
	if !eval.sellerPickupNear(context.Background(), "org_ope", at(30.51, -97.68, "78664")) {
		t.Fatal("a shopper near the store can collect")
	}
	if eval.sellerPickupNear(context.Background(), "org_ope", at(40.69, -73.99, "11201")) {
		t.Fatal("a shopper far away cannot")
	}
	if eval.sellerPickupNear(context.Background(), "org_other", at(30.51, -97.68, "78664")) {
		t.Fatal("another seller's place does not count")
	}
}
