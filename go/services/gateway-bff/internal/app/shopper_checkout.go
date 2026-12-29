package app

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"log/slog"
	"math"
	"net/http"
	"sort"
	"strconv"
	"strings"

	"github.com/billionairedev24/diaspora-commerce/go/services/gateway-bff/internal/domain"
	"github.com/billionairedev24/diaspora-commerce/go/services/gateway-bff/internal/port"
)

var weekdays = []string{"Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"}

// fcFor picks the AfroTransact fulfilment centre that serves a ZIP (the promise service's FC ids): north-east from
// Edison, south-east from Atlanta, everything else from Houston.
func fcFor(zip string) string {
	if zip == "" {
		return "fc_houston_tx"
	}
	switch zip[0] {
	case '0', '1':
		return "fc_edison_nj"
	case '2', '3':
		return "fc_atlanta_ga"
	}
	return "fc_houston_tx"
}

func hoursLabel(l port.PickupLocation) string {
	if len(l.Hours) == 0 {
		return "Hours not listed"
	}
	days := make([]string, 0, len(l.Hours))
	for _, h := range l.Hours {
		if h.Weekday >= 0 && h.Weekday < len(weekdays) {
			days = append(days, weekdays[h.Weekday])
		}
	}
	first := l.Hours[0]
	if len(days) > 2 {
		return fmt.Sprintf("%s–%s %s–%s", days[0], days[len(days)-1], first.Open, first.Close)
	}
	return fmt.Sprintf("%s %s–%s", strings.Join(days, ", "), first.Open, first.Close)
}

// pickupRadiusMiles is how far a pickup point may be from the delivery address to be offered (straight line).
const pickupRadiusMiles = 60.0

func pickupPoint(l port.PickupLocation, addr *port.IdentityAddress) domain.PickupPoint {
	setBy := "platform"
	if l.Kind == "SELLER" {
		setBy = "seller"
	}
	ready := "Ready the same day"
	if l.ReadyHours > 0 {
		ready = fmt.Sprintf("Ready about %d h after you order", l.ReadyHours)
	}
	p := domain.PickupPoint{ID: l.ID, Name: l.Name, Hours: hoursLabel(l), Ready: ready, SetBy: setBy, Kind: l.Kind,
		Address: strings.TrimSpace(fmt.Sprintf("%s, %s, %s %s", l.Address.Line1, l.Address.City, l.Address.State, l.Address.PostalCode))}
	if l.Position != nil && addr != nil && addr.Latitude != nil && addr.Longitude != nil {
		d := math.Round(domain.HaversineMiles(*addr.Latitude, *addr.Longitude, l.Position.Lat, l.Position.Lng)*10) / 10
		p.DistanceMiles = &d
	}
	return p
}

// platformPickupLocations lists AfroTransact counters and lockers near the destination ZIP. A 2-digit prefix covers the
// metro; when that returns nothing (e.g. seed not yet run), all platform points are loaded and filtered by distance.
func platformPickupLocations(ctx context.Context, d port.DeliveryFactsClient, zip string) ([]port.PickupLocation, error) {
	if d == nil {
		return nil, nil
	}
	if len(zip) >= 2 {
		pts, err := d.PickupLocations(ctx, "", zip[:2])
		if err != nil {
			return nil, fmt.Errorf("pickup locations near zip: %w", err)
		}
		if len(pts) > 0 {
			return pts, nil
		}
	}
	pts, err := d.PickupLocations(ctx, "", "")
	if err != nil {
		return nil, fmt.Errorf("pickup locations: %w", err)
	}
	return pts, nil
}

// nearby: within pickupRadiusMiles of the address when both are located, else same 5- or 3-digit ZIP prefix.
func nearby(p domain.PickupPoint, l port.PickupLocation, zip string) bool {
	if p.DistanceMiles != nil {
		return *p.DistanceMiles <= pickupRadiusMiles
	}
	locZip := strings.TrimSpace(l.Address.PostalCode)
	if len(zip) >= 5 && len(locZip) >= 5 && strings.HasPrefix(locZip, zip[:5]) {
		return true
	}
	return len(zip) >= 3 && len(locZip) >= 3 && strings.HasPrefix(locZip, zip[:3])
}

// maxPickupPoints is how many pickup points one package lists (nearest first).
const maxPickupPoints = 5

// pickupPointsFor lists the active pickup points a package can be collected from, nearest first: AfroTransact
// counters and lockers (staff-configured, kind PLATFORM_COUNTER / LOCKER) for platform-fulfilled packages
// (AfroTransact Retail and Fulfilled by AfroTransact); the seller's own locations (kind SELLER: its store address or
// another place it set up in Seller Center) for the seller's packages.
func pickupPointsFor(p domain.CheckoutPackage, platform, own []port.PickupLocation, addr *port.IdentityAddress, zip string) []domain.PickupPoint {
	src, isFC := own, p.Fulfilment == domain.FulfilledByAfroTransact
	if isFC {
		src = platform
	}
	points := []domain.PickupPoint{}
	for _, l := range src {
		if !l.Active || (isFC && l.Kind == "SELLER") || (!isFC && (l.Kind != "SELLER" || l.OwnerOrg != p.Seller.ID)) {
			continue
		}
		if pt := pickupPoint(l, addr); nearby(pt, l, zip) {
			points = append(points, pt)
		}
	}
	sort.SliceStable(points, func(i, j int) bool {
		a, b := points[i].DistanceMiles, points[j].DistanceMiles
		return a != nil && (b == nil || *a < *b)
	})
	if len(points) > maxPickupPoints {
		points = points[:maxPickupPoints]
	}
	return points
}

// addPickupOption offers pickup (no shipping charge) on a package with pickup points: "Pickup at an AfroTransact point" for
// platform-fulfilled packages, "Collect from the store" for a seller's own.
func addPickupOption(p *domain.CheckoutPackage, points []domain.PickupPoint) {
	if len(points) == 0 {
		return
	}
	p.PickupPoints = points
	if !hasOption(*p, domain.OptionPickup) {
		label := domain.LabelStorePickup
		if p.Fulfilment == domain.FulfilledByAfroTransact {
			label = domain.LabelPickupPoint
		}
		p.DeliveryOptions = append(p.DeliveryOptions, domain.DeliveryOption{Key: domain.OptionPickup, Label: label, ETA: points[0].Ready, Free: true})
	}
}

func hasOption(p domain.CheckoutPackage, key string) bool {
	for _, o := range p.DeliveryOptions {
		if o.Key == key {
			return true
		}
	}
	return false
}

// Summary is the checkout page: the selected cart (checkout service) plus, per package, pickup points
// (carrier-gateway), AfroTransact Delivery where a delivery zone of the package's origin covers the address (geo),
// and promise dates for every option (promise). Each fact is best effort: without it the cart's estimate stays.
func (s *checkoutPaymentServiceImpl) summary(ctx context.Context, c *domain.Caller, addressID string,
	packageDelivery map[string]string, couponCode string) (domain.CheckoutSummary, error) {
	return s.summaryWithQuote(ctx, c, addressID, packageDelivery, couponCode, "")
}

func (s *checkoutPaymentServiceImpl) summaryWithQuote(ctx context.Context, c *domain.Caller, addressID string,
	packageDelivery map[string]string, couponCode, quoteID string) (domain.CheckoutSummary, error) {
	ctx = withAddressMemo(ctx)
	sum, err := s.d.Checkout.Summary(ctx, c, addressID)
	if err != nil {
		return sum, fmt.Errorf("checkout summary: %w", err)
	}
	var usableQuote *domain.QuoteRequest
	if qid := strings.TrimSpace(quoteID); qid != "" && s.d.Quotes != nil && c.Authenticated() {
		if q, qerr := s.d.Quotes.Get(ctx, c.BearerToken, qid); qerr == nil {
			if q.Usable {
				usableQuote = &q
			}
			if !allQuoteLinesInPackages(q.Lines, sum.Packages) {
				sum.Packages = s.quotedPackages(ctx, q)
				sum.Currency = firstNonEmpty(q.Currency, sum.Currency, domain.Currency)
				recalcPackageSummaryTotals(&sum)
			}
		}
	}
	sum.PublishableKey = s.d.PublishableKey
	sum.CanPlaceOrder, sum.BlockedLines, sum.TaxLines = true, []domain.CheckoutBlockedLine{}, []domain.CheckoutTaxLine{}
	if len(sum.Packages) == 0 {
		// Nothing is selected (the cart may still hold items, all unticked): say so instead of leaving the default
		// "enter your ZIP code", which would ask for a place nobody needs yet.
		s.taxUnavailable(ctx, &sum, taxReasonNoItems, reasonNoItems, nil)
		return sum, nil
	}
	var addr *port.IdentityAddress
	if addrs, err := addressesOf(ctx, s.d.Identity, c.BearerToken); err == nil {
		for i := range addrs {
			a := &addrs[i]
			if (addressID != "" && a.ID == addressID) || (addressID == "" && a.IsDefault) || (addr == nil && addressID == "") {
				addr = a
			}
		}
	}
	if s.d.ShippingSettings != nil {
		s.d.ShippingSettings.Ensure(ctx)
	}
	if usableQuote == nil {
		s.priceLocalDelivery(ctx, &sum, addr)
	}
	selfShip := s.selfShippingCharges(ctx, &sum)
	if s.d.Delivery == nil || addr == nil || len(addr.PostalCode) < 5 {
		for i := range sum.Packages {
			if len(sum.Packages[i].Preorder) == 0 {
				sum.Packages[i].PickupUnavailableReason = domain.PickupWhyNeedsAddress
				addSellerShipsOption(&sum.Packages[i], selfShip)
			}
		}
		// No delivery facts to add (no pickup points or dates), but the tax estimate is still made (or its absence
		// explained): this branch used to return before priceTax, leaving the tax row without an answer.
		applyCheckoutShipping(&sum, packageDelivery)
		s.priceMembership(ctx, c, &sum, packageDelivery)
		s.priceCoupon(ctx, c, &sum, packageDelivery, couponCode)
		s.priceTax(ctx, &sum, addr, packageDelivery)
		markDeliveryUnavailable(&sum)
		if usableQuote == nil {
			s.blockUndeliverable(&sum, packageDelivery)
		} else {
			applyQuotedShippingSummary(&sum, *usableQuote, packageDelivery)
		}
		recalcCheckoutTotal(&sum)
		s.issueTaxQuote(c, &sum, addr, packageDelivery)
		return sum, nil
	}
	zip := addr.PostalCode[:5]
	log := s.d.log()

	outside := usableQuote == nil && outsideDeliveryArea(ctx, s.d.Delivery, addr, log)
	anyServed := false
	platformPoints, platformErr := platformPickupLocations(ctx, s.d.Delivery, zip)
	if platformErr != nil {
		log.WarnContext(ctx, "pickup locations unavailable", "error", platformErr)
	}

	for i := range sum.Packages {
		p := &sum.Packages[i]
		if len(p.Preorder) > 0 {
			continue // a pre-order is its own package: the window's date and its own fee (see packageShippingFee)
		}
		isFC := p.Fulfilment == domain.FulfilledByAfroTransact
		var own []port.PickupLocation
		lookupFailed := isFC && platformErr != nil
		if !isFC {
			if own, err = s.d.Delivery.PickupLocations(ctx, p.Seller.ID, ""); err != nil {
				log.WarnContext(ctx, "seller pickup locations unavailable", "error", err)
				lookupFailed = true
			}
		}
		points := pickupPointsFor(*p, platformPoints, own, addr, zip)
		addPickupOption(p, points)
		addSellerShipsOption(p, selfShip)
		p.PickupUnavailableReason = pickupReason(*p, own, addr, zip, lookupFailed)
		if len(points) == 0 && !isFC && len(p.Preorder) == 0 {
			// Why a seller's package shows no pickup: the seller has not turned on "customers can pick up here" in Seller
			// Center (no active SELLER place), or the place is farther than pickupRadiusMiles / has no position and
			// another ZIP area. Logged so support can answer "where is my pickup option?" without guessing.
			log.InfoContext(ctx, "no store pickup offered for the package", "seller", p.Seller.ID, "sellerPickupPlaces", len(own), "zip", zip,
				"reason", p.PickupUnavailableReason)
		}
		p.NoFulfilment = usableQuote == nil && p.Fulfilment == domain.ShipsFromSeller && len(p.DeliveryOptions) == 0 &&
			p.PickupUnavailableReason != "" && p.PickupUnavailableReason != domain.PickupWhyLookupFailed &&
			p.PickupUnavailableReason != domain.PickupWhyNeedsAddress
		if outside && p.Fulfilment != domain.ShipsFromSeller {
			if s.withinStateReach(ctx, p, addr) {
				anyServed = true
				continue
			}
			p.DeliveryOptions = quoteRequiredOptions(*p)
			p.LocalDelivery = nil
			continue
		}
		anyServed = true
	}
	if anyServed {
		s.dateCheckoutPackages(ctx, sum.Packages, zip)
	}
	if s.merch != nil {
		if rail, err := s.merch.CheckoutCrossSell(ctx, c); err == nil && rail != nil {
			sum.CrossSell = rail
		} else if err != nil {
			s.d.log().InfoContext(ctx, "checkout cross-sell unavailable", "error", err)
		}
	}
	applyCheckoutShipping(&sum, packageDelivery)
	s.priceMembership(ctx, c, &sum, packageDelivery)
	s.priceCoupon(ctx, c, &sum, packageDelivery, couponCode)
	s.priceTax(ctx, &sum, addr, packageDelivery)
	markDeliveryUnavailable(&sum)
	if usableQuote == nil {
		s.blockUndeliverable(&sum, packageDelivery)
	} else {
		applyQuotedShippingSummary(&sum, *usableQuote, packageDelivery)
	}
	recalcCheckoutTotal(&sum)
	s.issueTaxQuote(c, &sum, addr, packageDelivery)
	return sum, nil
}

// deliveryUnavailableReason says why a package cannot be delivered, "" when it can. A seller's own package (the "Pick up"
// offer) has no delivery option at all; an AfroTransact package fails on the address (quote required, or a store that can't
// serve it). Pre-orders are priced elsewhere and say nothing.
func deliveryUnavailableReason(p domain.CheckoutPackage) string {
	if len(p.Preorder) > 0 {
		return ""
	}
	delivers := false
	for _, o := range p.DeliveryOptions {
		if o.Key != domain.OptionPickup && o.Key != domain.OptionQuoteRequired {
			delivers = true
		}
	}
	switch {
	case hasOption(p, domain.OptionQuoteRequired), p.LocalDelivery != nil && !p.LocalDelivery.Available:
		return domain.DeliveryWhyAddress
	case !delivers && p.Fulfilment == domain.ShipsFromSeller:
		return domain.DeliveryWhySellerPickupOnly
	}
	return ""
}

func markDeliveryUnavailable(sum *domain.CheckoutSummary) {
	for i := range sum.Packages {
		sum.Packages[i].DeliveryUnavailableReason = deliveryUnavailableReason(sum.Packages[i])
	}
}

// selfShippingCharges is the flat per-order charge of each seller in the cart that ships itself, read from orders. It is empty
// (so nothing is offered) unless the staff switch is on, which it is not by default (docs/engineering/delivery-fulfilment.md),
// and when orders cannot answer: the option is never guessed.
func (s *checkoutPaymentServiceImpl) selfShippingCharges(ctx context.Context, sum *domain.CheckoutSummary) map[string]int64 {
	settings, ok := s.shippingSettings()
	if s.d.SelfShipping == nil || !ok || !settings.SellerSelfShippingEnabled {
		return nil
	}
	var orgs []string
	for _, p := range sum.Packages {
		if p.Fulfilment == domain.ShipsFromSeller && len(p.Preorder) == 0 && p.Seller.ID != "" {
			orgs = append(orgs, p.Seller.ID)
		}
	}
	if len(orgs) == 0 {
		return nil
	}
	out, err := s.d.SelfShipping.Offered(ctx, firstNonEmpty(sum.Currency, domain.Currency), orgs)
	if err != nil {
		s.d.log().WarnContext(ctx, "self-shipping charges unavailable; not offering the seller's own shipping", "error", err)
		return nil
	}
	return out
}

// addSellerShipsOption adds "Shipped by the seller" to a seller's own package at the seller's one flat charge (never per item),
// only for a seller that opted in while the staff switch is on. It is the seller's shipping and never says AfroTransact delivers.
func addSellerShipsOption(p *domain.CheckoutPackage, charges map[string]int64) {
	charge, ok := charges[p.Seller.ID]
	if !ok || p.Fulfilment != domain.ShipsFromSeller || len(p.Preorder) > 0 || hasOption(*p, domain.OptionSellerShips) {
		return
	}
	p.DeliveryOptions = append(p.DeliveryOptions, domain.DeliveryOption{Key: domain.OptionSellerShips, Label: domain.LabelSellerShips,
		FeeMinor: charge, Free: charge == 0})
}

// outsideDeliveryArea is true when the address is outside every active DELIVERY zone (geo), so the shopper must ask for a
// quote (listing rules D21: inside any zone the flat fee applies; there is no separate mile limit). When zones can't be
// read, or the address has no position, the shopper is not turned away: the flat fee applies.
func outsideDeliveryArea(ctx context.Context, d port.DeliveryFactsClient, addr *port.IdentityAddress, log *slog.Logger) bool {
	if d == nil || addr == nil || addr.Latitude == nil || addr.Longitude == nil {
		return false
	}
	zones, err := d.ZonesCovering(ctx, *addr.Latitude, *addr.Longitude, "DELIVERY")
	if err != nil {
		log.WarnContext(ctx, "delivery zones unavailable; treating the address as inside the delivery area", "error", err)
		return false
	}
	return len(zones) == 0
}

// stateReachMiles is the state-wide distance staff set for the address's state (Markets and locations), 0 when there is none or it can't be read.
func (s *checkoutPaymentServiceImpl) stateReachMiles(ctx context.Context, addr *port.IdentityAddress) float64 {
	reader, ok := s.d.Delivery.(port.StateReachReader)
	if !ok || addr == nil || strings.TrimSpace(addr.State) == "" {
		return 0
	}
	limit, err := reader.StateReach(ctx, firstNonEmpty(addr.Country, "US"), addr.State)
	if err != nil || limit <= 0 {
		return 0
	}
	return limit
}

// withinStateReach is true when the shopper's state has a state-wide distance and the address is no farther than that from where the
// package starts: the seller's pickup address for AfroTransact Delivery (its default is the business address). Anything it can't
// establish (no distance set, no position, the location can't be read) says false, so the delivery zones alone decide.
func (s *checkoutPaymentServiceImpl) withinStateReach(ctx context.Context, p *domain.CheckoutPackage, addr *port.IdentityAddress) bool {
	reader, ok := s.d.Delivery.(port.StateReachReader)
	if !ok || addr == nil || addr.Latitude == nil || addr.Longitude == nil || strings.TrimSpace(addr.State) == "" ||
		p.Fulfilment != domain.AfroTransactDelivery || s.d.LocalDelivery == nil || s.d.Offers == nil || len(p.Lines) == 0 {
		return false
	}
	log := s.d.log()
	limit, err := reader.StateReach(ctx, firstNonEmpty(addr.Country, "US"), addr.State)
	if err != nil || limit <= 0 {
		if err != nil {
			log.WarnContext(ctx, "state-wide distance unavailable", "error", err)
		}
		return false
	}
	o, err := s.d.Offers.Offer(ctx, p.Lines[0].OfferID)
	if err != nil || o.Offer.ShipFromLocationID == "" {
		return false
	}
	loc, err := s.d.LocalDelivery.Location(ctx, o.Offer.ShipFromLocationID)
	if err != nil || !loc.PickupEnabled || loc.Position == nil {
		return false
	}
	return domain.HaversineMiles(loc.Position.Lat, loc.Position.Lng, *addr.Latitude, *addr.Longitude) <= limit
}

// quoteRequiredOptions is what a package outside every delivery zone offers: the single delivery option
// quote_required (disabled for payment; the storefront shows a button to ask for a quote), plus free pickup when a point is
// near, so the shopper always has a way forward.
func quoteRequiredOptions(p domain.CheckoutPackage) []domain.DeliveryOption {
	out := []domain.DeliveryOption{{Key: domain.OptionQuoteRequired, Label: domain.LabelQuoteRequired}}
	for _, o := range p.DeliveryOptions {
		if o.Key == domain.OptionPickup {
			out = append(out, o)
		}
	}
	return out
}

// Plain words for what stops the order (the storefront shows them next to the button).
const (
	quoteRequiredMessage = "Part of your order is too far for standard delivery. Ask us for a quote, choose pickup, or choose another address."
	feeUnknownMessage    = "We can't confirm the delivery fee right now. Please try again in a moment."
	noFulfilmentMessage  = "Some items can't be bought right now: the seller offers neither pickup near you nor delivery. Remove them or choose another address."
)

// blockUndeliverable stops the order while a package's chosen option is quote_required or its fee is unknown, and says why
// in plain words. It never lifts a block another rule (a blocked line) set.
func (s *checkoutPaymentServiceImpl) blockUndeliverable(sum *domain.CheckoutSummary, packageDelivery map[string]string) {
	for _, p := range sum.Packages {
		if len(p.Preorder) > 0 {
			continue
		}
		if p.NoFulfilment {
			sum.CanPlaceOrder, sum.DeliveryBlockedReason = false, noFulfilmentMessage
			return
		}
		o, ok := chosenOption(p, packageDelivery)
		switch {
		case ok && o.Key == domain.OptionQuoteRequired:
			sum.CanPlaceOrder, sum.DeliveryBlockedReason = false, quoteRequiredMessage
			return
		case ok && o.FeeUnknown:
			sum.CanPlaceOrder, sum.DeliveryBlockedReason = false, feeUnknownMessage
		}
	}
}

// ---------------------------------------------------------------- AfroTransact Delivery from the seller's store (S255)

// localTrip is one pickup location of a package and the offers it carries.
type localTrip struct {
	locationID string
	city       string
}

// priceLocalDelivery prices every AFROTRANSACT_DELIVERY package (AfroTransact collects from the seller's store and
// delivers) for the chosen address the way orders prices it when the order is placed: the charge is the staff flat fee
// (listing rules D16, free above the optional threshold), the same record orders reads. The road distance store →
// address (geo) and payments' delivery pricing only decide whether the store can be served (its radius) and keep the
// route; a package beyond the radius is flagged (remove it, change the address or collect from the store). When a fact
// can't be read the package keeps the flat-fee option (orders re-checks at placement, QUOTE_UNAVAILABLE).
func (s *checkoutPaymentServiceImpl) priceLocalDelivery(ctx context.Context, sum *domain.CheckoutSummary, addr *port.IdentityAddress) {
	changed := false
	for i := range sum.Packages {
		p := &sum.Packages[i]
		if p.Fulfilment != domain.AfroTransactDelivery {
			continue
		}
		changed = true
		p.LocalDelivery = s.quotePackage(ctx, p, addr)
		ld := p.LocalDelivery
		opt := domain.DeliveryOption{Key: domain.OptionDelivery, Label: domain.LabelStoreDelivery}
		if len(p.DeliveryOptions) > 0 {
			opt = p.DeliveryOptions[0]
		}
		switch {
		case !ld.Available:
			opt.FeeMinor, opt.Free = 0, false
			opt.Label = domain.LabelStoreDelivery + " · not available to this address"
		case ld.ChargeMinor != nil:
			opt.FeeMinor, opt.Free, opt.FeeUnknown = *ld.ChargeMinor, *ld.ChargeMinor == 0, false
			opt.Label = domain.LabelStoreDelivery
		default:
			// The quote could not be read: the flat fee still applies (orders charges it), so price it from the settings.
			if fee, ok := s.flatDeliveryFee(p); ok {
				opt.FeeMinor, opt.Free, opt.FeeUnknown = fee, fee == 0, false
				opt.Label = domain.LabelStoreDelivery
			} else {
				opt.FeeMinor, opt.Free, opt.FeeUnknown, opt.Label = 0, false, true, domain.LabelFeeUnknown
			}
		}
		p.DeliveryOptions = []domain.DeliveryOption{opt}
	}
	if !changed {
		return
	}
	sum.ShippingMinor = 0
	for _, p := range sum.Packages {
		if len(p.DeliveryOptions) > 0 {
			sum.ShippingMinor += p.DeliveryOptions[0].FeeMinor
		}
	}
	sum.TotalMinor = sum.SubtotalMinor + sum.ShippingMinor + sum.TaxMinor
}

// dateCheckoutPackages dates every package's options for the chosen address with the shared arrival service: the real window
// from the promise service (the seller's handling time and ship-from ZIP, or AfroTransact's fulfilment centre), per option.
// An option with no real basis keeps no date (the shopper still gets delivery at the flat fee, and pickup with the point's own
// ready time): the promise service only dates an option, it never removes one.
func (s *checkoutPaymentServiceImpl) dateCheckoutPackages(ctx context.Context, pkgs []domain.CheckoutPackage, zip string) {
	cps := make([]domain.CartPackage, len(pkgs))
	for i := range pkgs {
		cps[i] = pkgs[i].CartPackage
	}
	windows := datePackages(ctx, s.d.Arrival, s.d.Offers, zip, cps, func(p domain.CartPackage) []string {
		keys := make([]string, 0, len(p.DeliveryOptions))
		for _, o := range p.DeliveryOptions {
			keys = append(keys, o.Key)
		}
		return keys
	}, s.d.Clock.now(), s.d.log())
	for i := range pkgs {
		p := &pkgs[i]
		if len(p.Preorder) > 0 {
			continue
		}
		var first *domain.Arrival
		for k := range p.DeliveryOptions {
			o := p.DeliveryOptions[k]
			if o.Key == domain.OptionQuoteRequired {
				continue
			}
			a, ok := windows[p.PackageID+"|"+o.Key]
			if !ok {
				a = domain.NoArrival(domain.ArrivalNoService)
			}
			if o.Key == domain.OptionPickup && !a.Known() {
				continue // the pickup point's own ready time stays
			}
			p.DeliveryOptions[k] = o.WithArrival(a)
			if o.Key != domain.OptionPickup && first == nil {
				first = &a
			}
		}
		if first != nil {
			p.Delivery = p.Delivery.WithArrival(*first)
		}
	}
}

// shippingSettings is the staff shipping settings in force; false when none was ever read.
func (s *checkoutPaymentServiceImpl) shippingSettings() (domain.ShippingSettings, bool) {
	if setter, ok := s.d.Estimator.(domain.ShippingSettingsSetter); ok {
		return setter.ShippingSettings()
	}
	return domain.ShippingSettings{}, false
}

// flatDeliveryFee is the delivery charge of the whole package's items under the staff settings.
func (s *checkoutPaymentServiceImpl) flatDeliveryFee(p *domain.CheckoutPackage) (int64, bool) {
	cfg, ok := s.shippingSettings()
	if !ok {
		return 0, false
	}
	return cfg.DeliveryFee(p.SubtotalMinor), true
}

// applyCheckoutShipping sets shippingMinor from the shopper's per-package delivery choices (or each package's first
// option when a choice is omitted) and each pre-order package's own window fee.
func applyCheckoutShipping(sum *domain.CheckoutSummary, packageDelivery map[string]string) {
	sum.ShippingMinor = 0
	for _, p := range sum.Packages {
		sum.ShippingMinor += packageShippingFee(p, packageDelivery)
	}
}

// packageShippingFee is what orders charges the package: a pre-order package pays the fee of its own window or run (the
// door or pickup fee it was set with, never the flat fee), every other package the fee of its chosen option.
func packageShippingFee(p domain.CheckoutPackage, packageDelivery map[string]string) int64 {
	if fee, ok := preorderFee(p); ok {
		return fee
	}
	key := packageDelivery[p.PackageID]
	if key == "" && len(p.DeliveryOptions) > 0 {
		key = p.DeliveryOptions[0].Key
	}
	for _, o := range p.DeliveryOptions {
		if o.Key == key {
			return o.FeeMinor
		}
	}
	if len(p.DeliveryOptions) > 0 {
		return p.DeliveryOptions[0].FeeMinor
	}
	return 0
}

// preorderFee is the delivery fee of a pre-order package's chosen fulfilment (the cart service's preorder block).
func preorderFee(p domain.CheckoutPackage) (int64, bool) {
	if len(p.Preorder) == 0 {
		return 0, false
	}
	var block struct {
		FeeMinor int64 `json:"feeMinor"`
	}
	if err := json.Unmarshal(p.Preorder, &block); err != nil || block.FeeMinor < 0 {
		return 0, false
	}
	return block.FeeMinor, true
}

func localUnavailable(ld *domain.CheckoutLocalDelivery, reason, message string) *domain.CheckoutLocalDelivery {
	ld.Available, ld.ChargeMinor, ld.UnavailableReason, ld.Message = reason == domain.LocalQuoteUnavailable, nil, &reason, &message
	return ld
}

func miles(m float64) string { return strconv.FormatFloat(float64(int(m*10+0.5))/10, 'f', -1, 64) }

func (s *checkoutPaymentServiceImpl) quotePackage(ctx context.Context, p *domain.CheckoutPackage, addr *port.IdentityAddress) *domain.CheckoutLocalDelivery {
	ld := &domain.CheckoutLocalDelivery{FromCity: p.Seller.City, OfferIDs: []string{}}
	for _, l := range p.Lines {
		ld.OfferIDs = append(ld.OfferIDs, l.OfferID)
	}
	log := s.d.log()
	if addr == nil {
		return localUnavailable(ld, domain.LocalQuoteUnavailable, "Choose a delivery address to see the delivery charge.")
	}
	if s.d.LocalDelivery == nil || s.d.Offers == nil {
		return localUnavailable(ld, domain.LocalQuoteUnavailable, "We'll price the delivery when you place your order.")
	}
	// The package's pickup locations (normally one per seller; orders splits a package per location).
	trips := []localTrip{}
	seen := map[string]bool{}
	tripOffers := map[string]string{} // offer id → its pickup location
	for _, l := range p.Lines {
		o, err := s.d.Offers.Offer(ctx, l.OfferID)
		if err != nil {
			log.WarnContext(ctx, "offer unavailable; delivery priced at order time", "error", err)
			return localUnavailable(ld, domain.LocalQuoteUnavailable, "We'll price the delivery when you place your order.")
		}
		id := o.Offer.ShipFromLocationID
		if id == "" {
			return localUnavailable(ld, domain.LocalPickupUnavailable, p.Seller.Name+"'s store isn't set up for AfroTransact Delivery right now.")
		}
		tripOffers[l.OfferID] = id
		if ld.FromCity == "" {
			ld.FromCity = o.Offer.Seller.City
		}
		if !seen[id] {
			seen[id] = true
			trips = append(trips, localTrip{locationID: id, city: o.Offer.Seller.City})
		}
	}
	to := port.GeoPlace{Address: &port.GeoAddressPart{Line1: addr.Line1, Line2: addr.Line2, City: addr.City, State: addr.State, PostalCode: addr.PostalCode,
		Country: firstNonEmpty(addr.Country, "US")}}
	if addr.Latitude != nil && addr.Longitude != nil {
		to = port.GeoPlace{Lat: addr.Latitude, Lng: addr.Longitude}
	}
	cfg, haveFee := s.shippingSettings()
	var charge int64
	var road, minutes float64
	for _, t := range trips {
		loc, err := s.d.LocalDelivery.Location(ctx, t.locationID)
		switch {
		case errors.Is(err, port.ErrNotFound):
			return localUnavailable(ld, domain.LocalPickupUnavailable, p.Seller.Name+"'s store isn't set up for AfroTransact Delivery right now.")
		case err != nil:
			log.WarnContext(ctx, "pickup location unavailable; delivery priced at order time", "error", err)
			return localUnavailable(ld, domain.LocalQuoteUnavailable, "We'll price the delivery when you place your order.")
		case !loc.PickupEnabled || loc.Position == nil || !strings.EqualFold(loc.Position.Precision, "ADDRESS") && !strings.EqualFold(loc.Position.Precision, "POINT") ||
			(loc.OrgID != "" && p.Seller.ID != "" && loc.OrgID != p.Seller.ID):
			return localUnavailable(ld, domain.LocalPickupUnavailable, p.Seller.Name+"'s store isn't set up for AfroTransact Delivery right now.")
		}
		if city := strings.TrimSuffix(loc.City+", "+loc.State, ", "); city != "" {
			ld.FromCity = city
		}
		lat, lng := loc.Position.Lat, loc.Position.Lng
		d, err := s.d.LocalDelivery.Distance(ctx, port.GeoPlace{Lat: &lat, Lng: &lng}, to)
		if err != nil {
			if up, ok := port.AsUpstreamProblem(err); ok && (up.Status == http.StatusNotFound || up.Status == http.StatusUnprocessableEntity) {
				return localUnavailable(ld, domain.LocalAddressNotLocated, "We couldn't locate this address for AfroTransact Delivery. Check the address or choose another one.")
			}
			log.WarnContext(ctx, "road distance unavailable; delivery priced at order time", "error", err)
			return localUnavailable(ld, domain.LocalQuoteUnavailable, "We'll price the delivery when you place your order.")
		}
		q, err := s.d.LocalDelivery.Quote(ctx, p.Seller.ID, d.RoadMiles, 1)
		if err != nil {
			log.WarnContext(ctx, "delivery pricing unavailable; delivery priced at order time", "error", err)
			return localUnavailable(ld, domain.LocalQuoteUnavailable, "We'll price the delivery when you place your order.")
		}
		ld.MaxRadiusMiles = q.MaxRadiusMiles
		// The distance staff set for the shopper's state ("How far we go", Markets and locations) is the one that counts: the quote's own
		// limit is the general tariff cap. A trip inside the state's distance is served, and the shopper is told the larger of the two.
		reach := s.stateReachMiles(ctx, addr)
		if !q.Available && strings.EqualFold(q.UnavailableReason, "BEYOND_MAX_RADIUS") && reach > 0 && addr.Latitude != nil && addr.Longitude != nil &&
			domain.HaversineMiles(lat, lng, *addr.Latitude, *addr.Longitude) <= reach {
			q.Available = true
		}
		if reach > 0 && (q.MaxRadiusMiles == nil || reach > *q.MaxRadiusMiles) {
			r := reach
			q.MaxRadiusMiles, ld.MaxRadiusMiles = &r, &r
		}
		if !q.Available {
			if strings.EqualFold(q.UnavailableReason, "BEYOND_MAX_RADIUS") {
				where := strings.TrimSuffix(addr.City+", "+addr.State, ", ")
				msg := fmt.Sprintf("%s is %s miles from %s: too far for AfroTransact Delivery", p.Seller.Name, miles(d.RoadMiles), where)
				if q.MaxRadiusMiles != nil {
					msg += fmt.Sprintf(" (up to %s miles)", miles(*q.MaxRadiusMiles))
				}
				ld.RoadMiles, ld.DurationMinutes = &d.RoadMiles, &d.DurationMinutes
				return localUnavailable(ld, domain.LocalOutOfRange, msg+". Remove it or choose another address.")
			}
			return localUnavailable(ld, domain.LocalUnavailable, "AfroTransact Delivery from sellers' stores isn't offered right now.")
		}
		// Listing rules D16: the same flat fee as every other delivery, on the items collected at this store (orders splits
		// a package per pickup location and charges each); the distance tariff's customer charge is not used.
		tripItems := int64(0)
		for _, l := range p.Lines {
			if l.OfferID != "" && tripOffers[l.OfferID] == t.locationID {
				tripItems += l.LineTotalMinor
			}
		}
		if haveFee {
			charge += cfg.DeliveryFee(tripItems)
		}
		road, minutes = max(road, d.RoadMiles), max(minutes, d.DurationMinutes)
	}
	ld.Available, ld.RoadMiles, ld.DurationMinutes = true, &road, &minutes
	if haveFee {
		ld.ChargeMinor = &charge
	}
	return ld
}

func firstQuoteSelection(sels []port.UpDeliverySelection) string {
	for _, s := range sels {
		if s.QuoteID != "" {
			return s.QuoteID
		}
	}
	return ""
}

func allQuoteLinesInPackages(qLines []domain.QuoteRequestLine, pkgs []domain.CheckoutPackage) bool {
	if len(qLines) == 0 {
		return false
	}
	qtyByAtin := map[string]int{}
	for _, p := range pkgs {
		for _, l := range p.Lines {
			qtyByAtin[l.LineID] += l.Quantity
		}
	}
	for _, ql := range qLines {
		if qtyByAtin[ql.VariantAtin] < ql.Quantity {
			return false
		}
	}
	return true
}

func (s *checkoutPaymentServiceImpl) quotedPackages(ctx context.Context, q domain.QuoteRequest) []domain.CheckoutPackage {
	packMeta := map[string]domain.QuoteRequestPackage{}
	for _, p := range q.Packages {
		packMeta[p.PackageID] = p
	}
	byPack := map[string][]domain.QuoteRequestLine{}
	var order []string
	for _, l := range q.Lines {
		if _, ok := byPack[l.PackageID]; !ok {
			order = append(order, l.PackageID)
		}
		byPack[l.PackageID] = append(byPack[l.PackageID], l)
	}
	var shipCharge int64
	if q.AmountMinor != nil {
		shipCharge = *q.AmountMinor
	}
	out := make([]domain.CheckoutPackage, 0, len(order))
	for idx, pid := range order {
		qlines := byPack[pid]
		meta := packMeta[pid]
		sellerOrg, _, _ := strings.Cut(pid, ":")
		fulfilment := normFulfilment(meta.Fulfilment)
		sellerName := "Marketplace seller"
		if meta.SellerName != nil && strings.TrimSpace(*meta.SellerName) != "" {
			sellerName = strings.TrimSpace(*meta.SellerName)
		}
		kind := domain.SellerKindSeller
		if strings.EqualFold(sellerName, "AfroTransact Retail") {
			kind = domain.SellerKindPlatform
		}
		var sub int64
		var count int
		lines := make([]domain.CartLine, 0, len(qlines))
		for _, ql := range qlines {
			line := domain.CartLine{
				LineID:         ql.VariantAtin,
				VariantATIN:    ql.VariantAtin,
				ATIN:           ql.VariantAtin,
				OfferID:        ql.VariantAtin,
				Title:          ql.VariantAtin,
				PriceMinor:     ql.UnitPriceMinor,
				LineTotalMinor: ql.UnitPriceMinor * int64(ql.Quantity),
				Quantity:       ql.Quantity,
				MaxQuantity:    max(1, ql.Quantity),
				AvailableQty:   max(1, ql.Quantity),
				StockStatus:    domain.InStock,
				Selected:       true,
			}
			if ql.Title != nil && *ql.Title != "" {
				line.Title = *ql.Title
			}
			if s.d.Catalog != nil {
				if v, err := s.d.Catalog.Variant(ctx, ql.VariantAtin); err == nil {
					line.ATIN = firstNonEmpty(v.Product.ATIN, ql.VariantAtin)
					line.Title = firstNonEmpty(line.Title, v.Product.Title)
					line.Department = departmentFor(ctx, s.d.Catalog, v.Product.CategoryID)
					line.Unit = firstNonEmpty(optionsLabel(v.Variant.Options), attr(v.Product.Attributes, "unit", "size", "netContent", "packSize"))
					line.ProductType = strings.TrimSpace(v.Product.ProductType)
					line.Perishable = perishableProduct(v.Product)
					line.SellerBehaviour = v.Product.SellerBehaviourFor(sellerOrg)
					line.ImageURL = strPtr(catalogImageURL(v.Product))
				} else {
					line.FactsMissing = true
				}
			}
			if s.d.Offers != nil {
				if bb, err := s.d.Offers.BuyBox(ctx, ql.VariantAtin); err == nil && bb.BuyBox != nil {
					line.OfferID = bb.BuyBox.OfferID
					if bb.BuyBox.Seller.Name != "" {
						sellerName = bb.BuyBox.Seller.Name
					}
					if bb.BuyBox.Seller.Kind != "" {
						kind = normSellerKind(bb.BuyBox.Seller.Kind)
					}
				}
			}
			sub += line.LineTotalMinor
			count += line.Quantity
			lines = append(lines, line)
		}
		fee := int64(0)
		if idx == 0 {
			fee = shipCharge
		}
		pkg := domain.CheckoutPackage{
			CartPackage: domain.CartPackage{
				PackageID:     pid,
				Seller:        domain.Seller{ID: firstNonEmpty(sellerOrg, "seller"), Name: sellerName, Kind: kind},
				Fulfilment:    fulfilment,
				Heading:       "Sold by " + sellerName,
				ShipsFrom:     sellerName,
				SellerOrgRaw:  sellerOrg,
				Lines:         lines,
				ItemCount:     count,
				SubtotalMinor: sub,
				Delivery:      s.d.Estimator.Promise(fulfilment),
				DeliveryOptions: []domain.DeliveryOption{{
					Key:      domain.OptionDelivery,
					Label:    "Arranged delivery (" + q.Reference + ")",
					FeeMinor: fee,
					Free:     fee == 0,
				}},
			},
			PickupPoints: []domain.PickupPoint{},
		}
		out = append(out, pkg)
	}
	return out
}

func recalcPackageSummaryTotals(sum *domain.CheckoutSummary) {
	sum.SubtotalMinor, sum.ShippingMinor = 0, 0
	sellers := map[string]bool{}
	for _, p := range sum.Packages {
		sum.SubtotalMinor += p.SubtotalMinor
		if len(p.DeliveryOptions) > 0 {
			sum.ShippingMinor += p.DeliveryOptions[0].FeeMinor
		}
		sellers[p.Seller.ID] = true
	}
	sum.SellerCount = len(sellers)
	sum.TotalMinor = sum.SubtotalMinor + sum.ShippingMinor + sum.TaxMinor
}

func applyQuotedShippingSummary(sum *domain.CheckoutSummary, q domain.QuoteRequest, packageDelivery map[string]string) {
	if q.AmountMinor == nil {
		return
	}
	amount := *q.AmountMinor
	chargedFirst := false
	sum.ShippingMinor = 0
	for i := range sum.Packages {
		p := &sum.Packages[i]
		if len(p.Preorder) > 0 {
			continue
		}
		p.DeliveryUnavailableReason = ""
		opt, ok := chosenOption(*p, packageDelivery)
		if ok && opt.Key == domain.OptionPickup {
			continue
		}
		fee := int64(0)
		if !chargedFirst {
			fee = amount
			chargedFirst = true
		}
		if len(p.DeliveryOptions) == 0 || (len(p.DeliveryOptions) == 1 && p.DeliveryOptions[0].Key == domain.OptionQuoteRequired) {
			p.DeliveryOptions = []domain.DeliveryOption{{
				Key:      domain.OptionDelivery,
				Label:    "Arranged delivery (" + q.Reference + ")",
				FeeMinor: fee,
				Free:     fee == 0,
			}}
		}
		sum.ShippingMinor += fee
	}
	sum.DeliveryBlockedReason = ""
	sum.CanPlaceOrder = len(sum.BlockedLines) == 0
}
