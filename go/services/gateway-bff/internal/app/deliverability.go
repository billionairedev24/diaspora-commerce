package app

import (
	"context"
	"fmt"
	"log/slog"
	"net/http"
	"strings"

	"github.com/billionairedev24/diaspora-commerce/go/services/gateway-bff/internal/domain"
	"github.com/billionairedev24/diaspora-commerce/go/services/gateway-bff/internal/port"
)

// deliverabilityDeps are optional collaborators needed to determine whether offers or cart lines can be delivered
// to the shopper's resolved destination (saved address -> chosen ZIP -> detected ZIP -> default ZIP).
type deliverabilityDeps struct {
	Location      LocationService
	Places        PlaceResolver
	GeoZip        func(ctx context.Context, zip string) (port.GeoAddress, error)
	Delivery      port.DeliveryFactsClient
	LocalDelivery port.LocalDeliveryClient
	GeoReach      port.ReachAreasClient
	Content       port.ContentClient
	SelfShipping  port.SelfShippingClient
	Estimator     domain.Estimator
	Market        string
	Log           *slog.Logger
}

type deliveryTarget struct {
	Key                string
	Fulfilment         string
	SellerOrgID        string
	ShipFromLocationID string
	Preorder           bool
}

type destinationGeo struct {
	ZIP           string
	City          string
	State         string
	Country       string
	Label         string
	Lat, Lon      *float64
	MarketAllowed bool
	Known         bool
}

type deliverabilityVerdict struct {
	Deliverable  *bool
	Issue        string
	CoverageHint string
}

type deliverabilityEvaluator struct {
	d deliverabilityDeps
}

func newDeliverabilityEvaluator(d deliverabilityDeps) *deliverabilityEvaluator {
	return &deliverabilityEvaluator{d: d}
}

func (e *deliverabilityEvaluator) enabled() bool {
	return e != nil && (e.d.Location != nil || e.d.Places != nil)
}

func (e *deliverabilityEvaluator) marketCountry(ctx context.Context, country string) (domain.MarketCountry, bool) {
	if e.d.Content == nil {
		return domain.MarketCountry{}, false
	}
	code := strings.ToUpper(strings.TrimSpace(firstNonEmpty(country, e.d.Market, "US")))
	if len(code) != 2 {
		code = "US"
	}
	mc, err := e.d.Content.MarketCountry(ctx, code)
	if err != nil {
		return domain.MarketCountry{}, false
	}
	return mc, true
}

func (e *deliverabilityEvaluator) resolveDestination(ctx context.Context, c *domain.Caller) destinationGeo {
	if !e.enabled() {
		return destinationGeo{Known: false}
	}
	if e.d.Places != nil {
		if addr, _ := e.d.Places.SavedAddress(ctx, c); addr != nil && strings.TrimSpace(addr.PostalCode) != "" {
			zip := firstFive(addr.PostalCode)
			country := firstNonEmpty(strings.ToUpper(strings.TrimSpace(addr.Country)), strings.ToUpper(strings.TrimSpace(e.d.Market)), "US")
			state := strings.ToUpper(strings.TrimSpace(addr.State))
			city := strings.TrimSpace(addr.City)
			lat, lon := addr.Latitude, addr.Longitude
			if (lat == nil || lon == nil) && e.d.GeoZip != nil && zip != "" {
				if ga, err := e.d.GeoZip(ctx, zip); err == nil && (ga.Lat != 0 || ga.Lon != 0) {
					latVal, lonVal := ga.Lat, ga.Lon
					lat, lon = &latVal, &lonVal
				}
			}
			marketAllowed := true
			if mc, ok := e.marketCountry(ctx, country); ok {
				marketAllowed = marketPlaceLive(mc, state, city)
			} else if e.d.Location != nil {
				loc := e.d.Location.Current(ctx, c)
				if firstFive(loc.ZIP) == zip && !loc.Serviceable {
					marketAllowed = false
				}
			}
			label := strings.TrimSpace(strings.TrimSuffix(city+", "+state, ", "))
			if label == "" {
				label = zip
			}
			return destinationGeo{
				ZIP: zip, City: city, State: state, Country: country, Label: label,
				Lat: lat, Lon: lon, MarketAllowed: marketAllowed, Known: true,
			}
		}
	}
	if e.d.Location == nil {
		return destinationGeo{Known: false}
	}
	loc := e.d.Location.Current(ctx, c)
	zip := firstFive(loc.ZIP)
	city := strings.TrimSpace(loc.City)
	state := strings.ToUpper(strings.TrimSpace(loc.State))
	country := firstNonEmpty(strings.ToUpper(strings.TrimSpace(e.d.Market)), "US")
	if len(country) != 2 {
		country = "US"
	}
	var lat, lon *float64
	if e.d.GeoZip != nil && zip != "" {
		if ga, err := e.d.GeoZip(ctx, zip); err == nil && (ga.Lat != 0 || ga.Lon != 0) {
			latVal, lonVal := ga.Lat, ga.Lon
			lat, lon = &latVal, &lonVal
		}
	}
	label := strings.TrimSpace(strings.TrimSuffix(city+", "+state, ", "))
	if label == "" {
		label = firstNonEmpty(loc.Label, zip)
	}
	return destinationGeo{
		ZIP: zip, City: city, State: state, Country: country, Label: label,
		Lat: lat, Lon: lon, MarketAllowed: loc.Serviceable, Known: true,
	}
}

func (e *deliverabilityEvaluator) coverageHint(ctx context.Context, country string) string {
	var areas []domain.DeliveryCoverageArea
	if e.d.GeoReach != nil {
		if raw, err := e.d.GeoReach.ReachAreas(ctx); err == nil {
			for _, a := range raw {
				areas = append(areas, domain.DeliveryCoverageArea{
					Kind: a.Kind, Name: a.Name, RadiusMiles: a.RadiusMiles, State: a.State, Country: a.Country,
				})
			}
		}
	}
	mc, hasMC := e.marketCountry(ctx, country)
	if hasMC {
		areas, _ = filterCoverageByMarket(areas, nil, mc)
	}
	cityAreas := make([]string, 0, len(areas))
	for _, a := range areas {
		if strings.EqualFold(a.Kind, "CITY") && a.Name != "" {
			if a.RadiusMiles > 0 {
				cityAreas = append(cityAreas, fmt.Sprintf("within %.0f miles of %s", a.RadiusMiles, a.Name))
			} else {
				cityAreas = append(cityAreas, "in the "+a.Name+" area")
			}
		}
	}
	if len(cityAreas) == 1 {
		return cityAreas[0]
	}
	if len(cityAreas) > 1 {
		return strings.Join(cityAreas, ", ")
	}
	regionNames := make(map[string]string)
	if hasMC && strings.EqualFold(mc.Status, "LIVE") {
		for _, r := range mc.Regions {
			if strings.EqualFold(r.Status, "LIVE") && r.Code != "" && r.Name != "" {
				regionNames[strings.ToUpper(strings.TrimSpace(r.Code))] = r.Name
			}
		}
	}
	stateLabels := make([]string, 0, len(areas))
	for _, a := range areas {
		if !strings.EqualFold(a.Kind, "STATE") {
			continue
		}
		stCode := strings.ToUpper(strings.TrimSpace(firstNonEmpty(a.State, a.Name)))
		name := firstNonEmpty(regionNames[stCode], a.Name, stCode)
		if name == "" {
			continue
		}
		if a.RadiusMiles > 0 && len(areas) == 1 {
			return fmt.Sprintf("in %s (within %.0f miles of participating stores)", name, a.RadiusMiles)
		}
		stateLabels = append(stateLabels, name)
	}
	if len(stateLabels) == 1 {
		return "in " + stateLabels[0]
	}
	if len(stateLabels) > 1 {
		return "in " + strings.Join(stateLabels, ", ")
	}
	if len(regionNames) > 0 {
		var liveStates []string
		for _, r := range mc.Regions {
			if strings.EqualFold(r.Status, "LIVE") && r.Name != "" {
				liveStates = append(liveStates, r.Name)
			}
		}
		if len(liveStates) == 1 {
			return "in " + liveStates[0]
		}
		if len(liveStates) > 1 {
			return "in " + strings.Join(liveStates, ", ")
		}
	}
	return "in our active delivery areas"
}

func (e *deliverabilityEvaluator) shippingFlags() (carrierEnabled, selfShipEnabled, loaded bool) {
	if setter, ok := e.d.Estimator.(domain.ShippingSettingsSetter); ok {
		if ss, ok := setter.ShippingSettings(); ok {
			return ss.SellerCarrierShippingEnabled, ss.SellerSelfShippingEnabled, true
		}
	}
	return false, false, false
}

func (e *deliverabilityEvaluator) stateReach(ctx context.Context, country, state string) float64 {
	reader, ok := e.d.Delivery.(port.StateReachReader)
	if !ok || strings.TrimSpace(state) == "" {
		return 0
	}
	limit, err := reader.StateReach(ctx, firstNonEmpty(country, "US"), state)
	if err != nil || limit <= 0 {
		return 0
	}
	return limit
}

// sellerPickupNear reports whether the seller has an active place of their own where customers collect, near the
// destination (the same places and distance checkout offers). When geo cannot be asked, the item is not blocked: checkout
// shows what is really on offer.
func (e *deliverabilityEvaluator) sellerPickupNear(ctx context.Context, sellerOrgID string, dest destinationGeo) bool {
	if e.d.Delivery == nil || sellerOrgID == "" {
		return false
	}
	places, err := e.d.Delivery.PickupLocations(ctx, sellerOrgID, "")
	if err != nil {
		if e.d.Log != nil {
			e.d.Log.WarnContext(ctx, "seller pickup places unavailable; not blocking the item", "error", err)
		}
		return true
	}
	at := &port.IdentityAddress{Latitude: dest.Lat, Longitude: dest.Lon}
	for _, l := range places {
		if l.Active && l.Kind == "SELLER" && l.OwnerOrg == sellerOrgID && nearby(pickupPoint(l, at), l, dest.ZIP) {
			return true
		}
	}
	return false
}

// evaluate computes per-target deliverability for the shopper's destination. Zero external routing calls are made; only
// cached/fast geo lookups and active market/shipping settings are inspected.
func (e *deliverabilityEvaluator) evaluate(ctx context.Context, c *domain.Caller, targets []deliveryTarget) (destinationGeo, string, map[string]deliverabilityVerdict) {
	out := make(map[string]deliverabilityVerdict, len(targets))
	dest := e.resolveDestination(ctx, c)
	if !dest.Known || len(targets) == 0 {
		return dest, "", out
	}
	hint := e.coverageHint(ctx, dest.Country)
	carrierEnabled, selfShipEnabled, settingsLoaded := e.shippingFlags()

	var (
		zonesLoaded  bool
		insideZone   bool
		reachLoaded  bool
		reachMiles   float64
		selfShipOrgs map[string]int64
	)

	// Preload self-shipping offers in one batch if any SELLER target exists and self-shipping is enabled.
	if selfShipEnabled && e.d.SelfShipping != nil {
		var orgs []string
		for _, t := range targets {
			if t.Fulfilment == domain.ShipsFromSeller && t.SellerOrgID != "" {
				orgs = append(orgs, t.SellerOrgID)
			}
		}
		if len(orgs) > 0 {
			if m, err := e.d.SelfShipping.Offered(ctx, domain.Currency, orgs); err == nil {
				selfShipOrgs = m
			}
		}
	}

	where := firstNonEmpty(dest.ZIP, dest.Label, "your address")
	notDeliverableMsg := func(prefix string) string {
		if prefix == "" {
			prefix = fmt.Sprintf("Not available for delivery to %s.", where)
		}
		if hint != "" {
			return fmt.Sprintf("%s AfroTransact currently delivers %s.", prefix, hint)
		}
		return prefix
	}

	for _, t := range targets {
		if t.Preorder {
			ok := true
			out[t.Key] = deliverabilityVerdict{Deliverable: &ok, CoverageHint: hint}
			continue
		}
		if !dest.MarketAllowed {
			no := false
			out[t.Key] = deliverabilityVerdict{Deliverable: &no, Issue: notDeliverableMsg(""), CoverageHint: hint}
			continue
		}
		switch normFulfilment(t.Fulfilment) {
		case domain.AfroTransactDelivery:
			if e.d.LocalDelivery != nil && t.ShipFromLocationID != "" {
				loc, err := e.d.LocalDelivery.Location(ctx, t.ShipFromLocationID)
				if err == nil {
					if !loc.PickupEnabled || loc.Position == nil {
						no := false
						out[t.Key] = deliverabilityVerdict{Deliverable: &no, Issue: notDeliverableMsg(""), CoverageHint: hint}
						continue
					}
					if dest.Lat != nil && dest.Lon != nil {
						if !reachLoaded {
							reachMiles = e.stateReach(ctx, dest.Country, dest.State)
							reachLoaded = true
						}
						if reachMiles > 0 {
							dist := domain.HaversineMiles(loc.Position.Lat, loc.Position.Lng, *dest.Lat, *dest.Lon)
							if dist > reachMiles {
								no := false
								prefix := fmt.Sprintf("Not available for delivery to %s (%.0f miles away; max %.0f miles).", where, dist, reachMiles)
								out[t.Key] = deliverabilityVerdict{Deliverable: &no, Issue: notDeliverableMsg(prefix), CoverageHint: hint}
								continue
							}
						}
					}
				}
			}
			ok := true
			out[t.Key] = deliverabilityVerdict{Deliverable: &ok, CoverageHint: hint}
		case domain.ShipsFromSeller:
			if e.d.SelfShipping != nil && e.d.Delivery != nil && settingsLoaded && !carrierEnabled {
				if !selfShipEnabled || selfShipOrgs[t.SellerOrgID] == 0 {
					// Confirm key exists (0 charge is still free self-shipping if key is present).
					if _, offered := selfShipOrgs[t.SellerOrgID]; !selfShipEnabled || !offered {
						// Nothing ships it, but the shopper can still collect it from the seller's own place nearby.
						if e.sellerPickupNear(ctx, t.SellerOrgID, dest) {
							ok := true
							out[t.Key] = deliverabilityVerdict{Deliverable: &ok, CoverageHint: hint}
							continue
						}
						no := false
						out[t.Key] = deliverabilityVerdict{
							Deliverable:  &no,
							Issue:        fmt.Sprintf("Not available for standard shipping to %s.", where),
							CoverageHint: hint,
						}
						continue
					}
				}
			}
			ok := true
			out[t.Key] = deliverabilityVerdict{Deliverable: &ok, CoverageHint: hint}
		default: // FulfilledByAfroTransact
			if !carrierEnabled && e.d.Delivery != nil && dest.Lat != nil && dest.Lon != nil {
				if !zonesLoaded {
					zones, err := e.d.Delivery.ZonesCovering(ctx, *dest.Lat, *dest.Lon, "DELIVERY")
					insideZone = err != nil || len(zones) > 0
					zonesLoaded = true
				}
				if !insideZone {
					no := false
					out[t.Key] = deliverabilityVerdict{Deliverable: &no, Issue: notDeliverableMsg(""), CoverageHint: hint}
					continue
				}
			}
			ok := true
			out[t.Key] = deliverabilityVerdict{Deliverable: &ok, CoverageHint: hint}
		}
	}
	return dest, hint, out
}

func marketPlaceLive(mc domain.MarketCountry, stateCode, cityName string) bool {
	if !strings.EqualFold(strings.TrimSpace(mc.Status), "LIVE") {
		return false
	}
	stTarget := strings.ToUpper(strings.TrimSpace(stateCode))
	cityTarget := strings.ToLower(strings.TrimSpace(cityName))
	for _, r := range mc.Regions {
		if !strings.EqualFold(strings.TrimSpace(r.Status), "LIVE") {
			continue
		}
		if strings.ToUpper(strings.TrimSpace(r.Code)) != stTarget {
			continue
		}
		if cityTarget != "" {
			for _, c := range r.Cities {
				if strings.ToLower(strings.TrimSpace(c.Name)) == cityTarget {
					return strings.EqualFold(strings.TrimSpace(c.Status), "LIVE")
				}
			}
		}
		return r.EveryCity
	}
	return false
}

// deliveryUnavailableProblem returns the 422 problem returned when attempting to add an unshippable item to cart.
func deliveryUnavailableProblem(detail string) *domain.Problem {
	return domain.NewProblem(http.StatusUnprocessableEntity, domain.CodeDeliveryUnavailable, "Not available for delivery",
		firstNonEmpty(detail, "This item cannot be delivered to your address."))
}
