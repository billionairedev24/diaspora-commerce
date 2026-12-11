package app

import (
	"context"
	"errors"
	"testing"

	"github.com/billionairedev24/diaspora-commerce/go/services/gateway-bff/internal/port"
)

type reachClient struct {
	port.DeliveryFactsClient
	miles float64
	err   error
}

func (r reachClient) StateReach(context.Context, string, string) (float64, error) {
	return r.miles, r.err
}

// The state-wide distance is measured from the seller's pickup address: inside it the shopper is served, beyond it (or when nothing
// can be established) the delivery zones alone decide.
func TestWithinStateReachIsMeasuredFromTheSellersAddress(t *testing.T) {
	offers := fakeOffers{byID: map[string]port.PublicOffer{"of-1": {OfferID: "of-1", ShipFromLocationID: "loc-1"}}}
	local := &fakeLocal{loc: port.PickupLocationFacts{ID: "loc-1", OrgID: "org_ama", Position: &port.ShipFromPosition{Lat: 29.76, Lng: -95.36, Precision: "ADDRESS"},
		PickupEnabled: true}}
	near, far := 29.9, 32.7 // about 10 and 210 miles north of the seller
	at := func(lat float64) *port.IdentityAddress {
		lng := -95.36
		return &port.IdentityAddress{State: "TX", Latitude: &lat, Longitude: &lng}
	}
	check := func(d port.DeliveryFactsClient, a *port.IdentityAddress) bool {
		s := &checkoutPaymentServiceImpl{d: ShopperDeps{Delivery: d, LocalDelivery: local, Offers: offers}}
		sum := localSummary()
		return s.withinStateReach(context.Background(), &sum.Packages[0], a)
	}
	if !check(reachClient{miles: 50}, at(near)) {
		t.Fatal("10 miles from the seller is inside a 50 mile state distance")
	}
	if check(reachClient{miles: 50}, at(far)) {
		t.Fatal("210 miles is beyond it")
	}
	if check(reachClient{}, at(near)) || check(reachClient{err: errors.New("geo down")}, at(near)) {
		t.Fatal("no distance set, or unreadable: the zones alone decide")
	}
	if check(reachClient{miles: 50}, &port.IdentityAddress{State: "TX"}) {
		t.Fatal("an address with no position can't be judged")
	}
}
