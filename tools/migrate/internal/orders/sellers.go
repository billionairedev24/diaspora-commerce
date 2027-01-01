package orders

import (
	"context"
	"fmt"
	"regexp"
	"strings"

	"github.com/billionairedev24/diaspora-commerce/tools/migrate/internal/carrier"
	"github.com/billionairedev24/diaspora-commerce/tools/migrate/internal/db"
	"github.com/billionairedev24/diaspora-commerce/tools/migrate/internal/sellers"
)

// HouseStore is v1's at.inventory.house-store-id: AfroTransact's own stock, which becomes v2's first-party retail.
const HouseStore = "00000000-0000-0000-0000-00000000a710"

// RetailOrg is v2's AfroTransact Retail organisation, the seller of the house store's orders.
const RetailOrg = "org_afrotransact_retail"

// Seller is the v2 seller a v1 store's orders move to (one entry of sellers.json).
type Seller struct {
	OrgID            string `json:"orgId"`
	Name             string `json:"name"`
	Fulfilment       string `json:"fulfilment"`     // SELLER_FULFILLED (when empty) or RETAIL_1P
	Ship             string `json:"ship,omitempty"` // v2 delivery method of v1 "ship" orders; default by fulfilment
	PickupLocationID string `json:"pickupLocationId"`
}

// Sellers is v1 store id to v2 seller.
type Sellers map[string]Seller

// Org is one v2 seller organisation.
type Org struct {
	ID   string `json:"id"`
	Name string `json:"name"`
}

// Suggestion is one v1 store with the suggested v2 seller and pickup point, and why, for a person to confirm.
type Suggestion struct {
	StoreID       string                `json:"storeId"`
	StoreName     string                `json:"storeName"`
	SellerID      string                `json:"sellerId"` // the v1 seller behind the store, "" for none
	Shipments     int                   `json:"shipments"`
	House         bool                  `json:"house"`
	Seller        Seller                `json:"seller"`
	V1Pickup      string                `json:"v1Pickup"`      // v1's pickup point for this store (name, street, city, ZIP), "" when it had none
	PickupWarning string                `json:"pickupWarning"` // why the suggested pickup point needs a look, "" when it is at v1's address
	Orgs          []Org                 `json:"orgs"`          // all v2 seller orgs, for a dropdown
	Points        []carrier.PickupPoint `json:"points"`        // the active pickup points, the likely ones first
}

const storesSQL = `select coalesce(json_agg(row_to_json(t)), '[]'::json) from (select so.store_id::text as id,
max(st.name) as name, max(st.seller_id::text) as seller_id,
count(*) as shipments from orders.sub_orders so left join seller.stores st
on st.id = so.store_id group by so.store_id order by count(*) desc) t`

const v1PointsSQL = `select coalesce(json_object_agg(store_id, loc), '{}'::json) from (select distinct on (store_id)
store_id::text, pickup_location_json::json as loc from orders.sub_orders where delivery_method = 'pickup'
and pickup_location_json ~ '^\s*\{' order by store_id, created_at desc) t`

const orgsSQL = `select coalesce(json_agg(json_build_object('id', id, 'name', display_name) order by display_name), '[]'::json)
from organisation where kind = 'SELLER'`

// v1Store is one v1 store that has orders.
type v1Store struct {
	ID        string `json:"id"`
	Name      string `json:"name"`
	Shipments int    `json:"shipments"`
	SellerID  string `json:"seller_id"`
}

// Suggest lists every v1 store that has orders with the v2 seller and pickup point it most likely is. seller is v2's seller
// schema (organisations), nil to suggest no organisation; points come from carrier-gateway.
func Suggest(ctx context.Context, v1 db.Conn, seller db.Conn, points []carrier.PickupPoint) ([]Suggestion, error) {
	var stores []v1Store
	if err := v1.JSON(ctx, storesSQL, &stores); err != nil {
		return nil, fmt.Errorf("v1 stores: %w", err)
	}
	var orgs []Org
	if seller != nil {
		if err := seller.JSON(ctx, orgsSQL, &orgs); err != nil {
			return nil, fmt.Errorf("v2 organisations: %w", err)
		}
	}
	v1Points := map[string]map[string]any{}
	if err := v1.JSON(ctx, v1PointsSQL, &v1Points); err != nil {
		return nil, fmt.Errorf("v1 pickup points: %w", err)
	}
	return suggest(stores, orgs, v1Points, points), nil
}

var notAlnum = regexp.MustCompile(`[^a-z0-9]+`)

// normLine is a street line for comparing: lower case, letters and digits, single spaces.
func normLine(s string) string {
	return strings.Join(strings.Fields(notAlnum.ReplaceAllString(strings.ToLower(s), " ")), " ")
}

func zip5(s string) string { return cut(s, 5) }

// suggest matches each store to an organisation (the house store to AfroTransact Retail, others by name) and a pickup point:
// the one at v1's pickup address (same street line and 5-digit ZIP), else the seller's only point (with a warning that it
// is elsewhere), else none (with a warning to create it in v2).
func suggest(stores []v1Store, orgs []Org, v1Points map[string]map[string]any, all []carrier.PickupPoint) []Suggestion {
	var points []carrier.PickupPoint
	for _, pt := range all {
		if pt.Active {
			points = append(points, pt)
		}
	}
	out := make([]Suggestion, 0, len(stores))
	for _, st := range stores {
		house := st.ID == HouseStore
		var guess *Org
		if st.Name != "" {
			for i := range orgs {
				if strings.Contains(strings.ToLower(orgs[i].Name), strings.ToLower(st.Name)) {
					guess = &orgs[i]
					break
				}
			}
		}
		// The organisation the Sellers step made from this store's v1 seller beats a guess by name.
		for i := range orgs {
			if st.SellerID != "" && orgs[i].ID == sellers.OrgID(st.SellerID) {
				guess = &orgs[i]
			}
		}
		s := Suggestion{StoreID: st.ID, SellerID: st.SellerID, StoreName: st.Name, Shipments: st.Shipments, House: house, Orgs: orgs}
		switch {
		case house:
			s.Seller = Seller{OrgID: RetailOrg, Name: "AfroTransact", Fulfilment: "RETAIL_1P"}
		case guess != nil:
			s.Seller = Seller{OrgID: guess.ID, Name: guess.Name, Fulfilment: "SELLER_FULFILLED"}
		default:
			s.Seller = Seller{Name: st.Name, Fulfilment: "SELLER_FULFILLED"}
		}
		v1p := v1Points[st.ID]
		var samePlace, own []carrier.PickupPoint
		for _, pt := range points {
			if len(v1p) > 0 && normLine(pt.Address.Line1) == normLine(text(v1p, "line1")) &&
				zip5(pt.Address.PostalCode) == zip5(text(v1p, "postal_code")) {
				samePlace = append(samePlace, pt)
			}
			if pt.OwnerOrg == s.Seller.OrgID {
				own = append(own, pt)
			}
		}
		var pick *carrier.PickupPoint
		atV1 := false
		if len(samePlace) == 1 {
			pick, atV1 = &samePlace[0], true
		} else if len(own) == 1 && !house {
			pick = &own[0]
			atV1 = len(samePlace) > 1 && containsPoint(samePlace, pick.ID)
		}
		if pick != nil {
			s.Seller.PickupLocationID = pick.ID
		}
		if len(v1p) > 0 {
			s.V1Pickup = joinSet(text(v1p, "name"), text(v1p, "line1"), text(v1p, "city"), text(v1p, "postal_code"))
			switch {
			case atV1:
			case pick != nil:
				s.PickupWarning = fmt.Sprintf("v2's only pickup point for this seller is elsewhere (%s): check it is the same place",
					joinSet(pick.Name, pick.Address.Line1, pick.Address.City))
			default:
				s.PickupWarning = "no v2 pickup point at this address: create it in v2, then set pickupLocationId"
			}
		}
		s.Points = likelyFirst(points, samePlace, own)
		out = append(out, s)
	}
	return out
}

func containsPoint(points []carrier.PickupPoint, id string) bool {
	for _, pt := range points {
		if pt.ID == id {
			return true
		}
	}
	return false
}

// likelyFirst is every point once: those at v1's address, then the seller's own, then the rest.
func likelyFirst(all []carrier.PickupPoint, groups ...[]carrier.PickupPoint) []carrier.PickupPoint {
	seen := map[string]bool{}
	out := make([]carrier.PickupPoint, 0, len(all))
	for _, g := range append(groups, all) {
		for _, pt := range g {
			if !seen[pt.ID] {
				seen[pt.ID] = true
				out = append(out, pt)
			}
		}
	}
	return out
}
