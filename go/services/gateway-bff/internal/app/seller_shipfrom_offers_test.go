package app

import (
	"context"
	"testing"

	"github.com/billionairedev24/diaspora-commerce/go/services/gateway-bff/internal/domain"
	"github.com/billionairedev24/diaspora-commerce/go/services/gateway-bff/internal/port"
)

type movedOffers struct {
	port.OffersClient
	items   []port.SellerOfferUp
	updated map[string]map[string]any
}

func (m *movedOffers) List(context.Context, string, int, int) (port.OfferPage, error) {
	return port.OfferPage{Items: m.items, Total: int64(len(m.items))}, nil
}

func (m *movedOffers) Update(_ context.Context, _, id string, body map[string]any) (port.SellerOfferUp, error) {
	m.updated[id] = body
	return port.SellerOfferUp{ID: id}, nil
}

func offerFrom(id, fulfilment, loc, status string) port.SellerOfferUp {
	o := port.SellerOfferUp{ID: id, Fulfilment: fulfilment, Status: status}
	o.ShipFrom = &struct {
		City       string `json:"city"`
		Region     string `json:"region"`
		PostalCode string `json:"postalCode"`
		LocationID string `json:"locationId"`
	}{LocationID: loc}
	return o
}

// Switching "AfroTransact driver" on at a location moves the live "Seller ships" products of that location to AfroTransact Delivery
// (and nothing else): other locations, other fulfilment modes and withdrawn offers are left alone.
func TestEnablingTheDriverMovesThatLocationsSellerShipsOffers(t *testing.T) {
	fake := &movedOffers{updated: map[string]map[string]any{}, items: []port.SellerOfferUp{
		offerFrom("o-here", domain.ShipsFromSeller, "loc-1", "ACTIVE"),
		offerFrom("o-other-place", domain.ShipsFromSeller, "loc-2", "ACTIVE"),
		offerFrom("o-already", domain.AfroTransactDelivery, "loc-1", "ACTIVE"),
		offerFrom("o-withdrawn", domain.ShipsFromSeller, "loc-1", "WITHDRAWN"),
	}}
	s := &sellerShipFromImpl{r: newResolver(SellerDeps{Offers: fake})}
	s.moveOffersToAfroTransactDelivery(context.Background(), &domain.Caller{BearerToken: "t"}, "loc-1")
	if len(fake.updated) != 1 {
		t.Fatalf("only the one offer moves, got %v", fake.updated)
	}
	body := fake.updated["o-here"]
	if body["fulfilment"] != domain.AfroTransactDelivery {
		t.Fatalf("body = %v", body)
	}
	if ship, _ := body["shipFrom"].(map[string]any); ship["locationId"] != "loc-1" {
		t.Fatalf("ships from the same location: %v", body)
	}
}
