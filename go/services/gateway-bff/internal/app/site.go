package app

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"log/slog"
	"net/http"
	"net/mail"
	"sort"
	"strings"
	"sync"
	"time"

	"github.com/billionairedev24/diaspora-commerce/go/services/gateway-bff/internal/domain"
	"github.com/billionairedev24/diaspora-commerce/go/services/gateway-bff/internal/port"
)

// SiteService serves content-backed screens: site config, the home page (placements with product rails resolved
// through search and catalog), newsletter sign-up and careers.
type SiteService interface {
	SiteConfig(ctx context.Context) (domain.SiteConfig, error)
	Home(ctx context.Context, c *domain.Caller) (domain.Home, error)
	// HomeFor composes the home in the mode the settings give (off: the legacy composition; shadow: legacy returned, the
	// dynamic one compared; on: the dynamic home, version 2).
	HomeFor(ctx context.Context, req HomeRequest) (domain.Home, error)
	// Navigation, Departments, Communities, Community and SitemapSources read the one signals snapshot (S419, S420).
	Navigation(ctx context.Context, locale string) (domain.SiteNavigation, error)
	Departments(ctx context.Context, locale string, includeEmpty bool) ([]domain.SiteDepartment, time.Time, error)
	Communities(ctx context.Context, locale string) ([]domain.SiteCommunity, time.Time, error)
	// Community resolves a /communities/{slug} route; port.ErrNotFound when it is not visible.
	Community(ctx context.Context, slug, locale string) (domain.SiteCommunity, bool, error)
	SitemapSources(ctx context.Context) (domain.SitemapSources, error)
	// RecordModuleEvent counts an impression or click on an organic home module (aggregate, no identity).
	RecordModuleEvent(ctx context.Context, ev domain.HomeModuleEvent) error
	// RecordHomeOrder counts a placed order against the home module last clicked (aggregate metric only, no identity). The
	// caller reads the at_hm cookie only with Analytics consent.
	RecordHomeOrder(ctx context.Context, orderNumber string, in domain.HomeOrderAttribution)
	// PreviewHome is the staff preview: the home for an as-of instant, ZIP, signed-in state and catalogue, with the decisions.
	PreviewHome(ctx context.Context, req HomeRequest) (domain.Home, []domain.ModuleDecision, error)
	// RecentlyViewed resolves browser-remembered ATINs (most recent first) into eligible product cards; the storefront
	// hides the rail when the result is empty.
	RecentlyViewed(ctx context.Context, atins []string) ([]domain.ProductSummary, error)
	// RecentlyViewedRail is RecentlyViewed plus the tile that fills the row when the rail is short (never more products:
	// a "Recently viewed" rail only holds what the shopper opened).
	RecentlyViewedRail(ctx context.Context, c *domain.Caller, atins []string) ([]domain.ProductSummary, *domain.RailFill, error)
	CheckoutCrossSell(ctx context.Context, c *domain.Caller) (*domain.Rail, error)
	// RecordAdEvent counts an impression or click ("impression" | "click") on a paid home module's placement.
	RecordAdEvent(ctx context.Context, placementID, kind string) error
	Subscribe(ctx context.Context, email string) (string, error)
	Jobs(ctx context.Context) ([]domain.Job, error)
	Apply(ctx context.Context, jobID string, a domain.JobApplication) (domain.ApplicationReceipt, error)
	// LegalIndex lists the current version of every published legal document (the legal center index).
	LegalIndex(ctx context.Context) (domain.LegalIndex, error)
	// LegalDocument serves a legal page (current version, or `version`); unknown documents/versions are 404.
	LegalDocument(ctx context.Context, key, version, locale string) (domain.LegalPage, error)
	// CookiePolicy is the cookie banner configuration and the cookie table.
	CookiePolicy(ctx context.Context) (domain.CookiePolicy, error)
	// HelpArticles is a page of published help articles (the hub excluded), filtered by topic and text.
	HelpArticles(ctx context.Context, q domain.HelpQuery) (domain.HelpArticlePage, error)
	// HelpArticle is one published help page (domain.HelpHub is the help center hub); unknown pages are 404.
	HelpArticle(ctx context.Context, slug string) (domain.HelpArticle, error)
	// DeliveryCoverage returns live active driver coverage areas, active platform pickup locations, and current ZIP status.
	DeliveryCoverage(ctx context.Context, c *domain.Caller) domain.DeliveryCoverage
	// RecordConsent stores the caller's cookie choice under the BFF-chosen subject; secGPC is the Sec-GPC header.
	RecordConsent(ctx context.Context, c *domain.Caller, in domain.ConsentChoice, secGPC bool) (domain.ConsentRecord, error)
	// SubmitPrivacyRequest validates and forwards a privacy request (the signed-in account is attached).
	SubmitPrivacyRequest(ctx context.Context, c *domain.Caller, in domain.PrivacyRequest) (domain.PrivacyRequestReceipt, error)
}

// SiteDeps are the SiteService's collaborators.
type SiteDeps struct {
	Content   port.ContentClient
	Identity  port.IdentityClient
	Search    port.SearchClient
	Catalog   port.CatalogClient
	Inventory port.InventoryClient
	// Offers (optional) adds offer counts, lowest prices and the buy box winner to rail cards.
	Offers port.StorefrontOffersClient
	// Orders (optional) feeds the signed-in "Based on your orders" rail.
	Orders port.OrdersClient
	// Services (optional) tells the "Services near you" module whether providers list for the shopper's ZIP.
	Services port.CustomerBookingsClient
	// Arrival (optional) feeds the deliverable-fast rule: the real delivery window to the shopper's ZIP; without it nothing
	// qualifies and no card carries a date.
	Arrival   ArrivalService
	Location  LocationService
	Estimator domain.Estimator
	Sellers   SellerDirectory
	Market    string
	Clock     Clock
	Log       *slog.Logger
	// Dynamic home (S416 onward). All optional: without HomeContent the settings are the defaults, without Memory
	// novelty is per request only, without Metrics nothing is counted.
	Env         string // APP_ENV: the default of home.dynamic (on in local, dev, uat and trial; off in prod)
	HomeContent port.ContentHomeClient
	Memory      port.HomeMemory
	Metrics     port.HomeMetrics
	// Wishlist (optional hook, S425): saved products lift a little in discovery modules. Nothing implements it yet.
	Wishlist port.WishlistSignals
	// Cart (optional): a signed-in shopper's cart products are left out of discovery modules. Read per request, never stored.
	Cart port.CartClient
	// Membership & Tokens (optional): controls whether AfroTransact+ membership is live (Settings > Membership).
	Membership port.MembershipClient
	Tokens     port.ServiceTokens
	// GeoReach & Delivery (optional): feed active driver zones and pickup hubs for /v1/delivery-coverage.
	GeoReach port.ReachAreasClient
	Delivery port.DeliveryFactsClient
}

type coverageSnapshot struct {
	areas        []domain.DeliveryCoverageArea
	pickupPoints []domain.DeliveryPickupPoint
}

type siteServiceImpl struct {
	d               SiteDeps
	settingsCache   *ttlCache[domain.HomeSettings]
	registryCache   *ttlCache[[]domain.CommunityEntry]
	snapCache       *ttlCache[homeSnapshot]
	poolCache       *ttlCache[[]domain.ProductSummary]
	nearCache       *ttlCache[[]port.UpBkListing]
	membershipCache *ttlCache[bool]
	coverageCache   *ttlCache[coverageSnapshot]
	prevMu          sync.Mutex
	prevShown       map[string]bool
	attrMu          sync.Mutex
	attrSeen        map[string]bool
	attrOrder       []string
}

var _ SiteService = (*siteServiceImpl)(nil)

// NewSiteService returns the SiteService.
func NewSiteService(d SiteDeps) SiteService {
	if d.Log == nil {
		d.Log = slog.Default()
	}
	fresh, stale := time.Minute, 5*time.Minute
	return &siteServiceImpl{d: d, prevShown: map[string]bool{},
		settingsCache: newTTLCache[domain.HomeSettings](fresh, stale), registryCache: newTTLCache[[]domain.CommunityEntry](fresh, stale),
		snapCache: newTTLCache[homeSnapshot](fresh, stale), poolCache: newTTLCache[[]domain.ProductSummary](fresh, stale),
		nearCache:       newTTLCache[[]port.UpBkListing](fresh, stale),
		membershipCache: newTTLCache[bool](10*time.Second, 30*time.Second),
		coverageCache:   newTTLCache[coverageSnapshot](fresh, stale)}
}

func (s *siteServiceImpl) membershipEnabled(ctx context.Context) bool {
	if s.d.Membership == nil {
		return true
	}
	v, _, err := s.membershipCache.get("enabled", s.d.Clock.now(), func() (bool, error) {
		bearer := ""
		callCtx := port.WithServiceBearer(ctx)
		if s.d.Tokens != nil {
			t, terr := s.d.Tokens.Token(ctx, GuestMembershipOfferScope)
			if terr != nil {
				return false, fmt.Errorf("service token: %w", terr)
			}
			bearer = t
		}
		tiers, derr := s.d.Membership.Tiers(callCtx, bearer)
		if derr != nil {
			return false, fmt.Errorf("membership tiers: %w", derr)
		}
		return len(tiers) > 0, nil
	})
	if err != nil {
		s.d.Log.InfoContext(ctx, "membership status check failed; hiding membership surfaces", "error", err)
		return false
	}
	return v
}

// DeliveryCoverage returns live active AfroTransact driver zones, active platform pickup counters/lockers, and the
// caller's current deliver-to status (best effort per upstream).
func (s *siteServiceImpl) DeliveryCoverage(ctx context.Context, c *domain.Caller) domain.DeliveryCoverage {
	loc := s.d.Location.Current(ctx, c)
	snap, _, err := s.coverageCache.get("coverage", s.d.Clock.now(), func() (coverageSnapshot, error) {
		out := coverageSnapshot{
			areas:        []domain.DeliveryCoverageArea{},
			pickupPoints: []domain.DeliveryPickupPoint{},
		}
		if s.d.GeoReach != nil {
			if areas, aerr := s.d.GeoReach.ReachAreas(ctx); aerr == nil {
				for _, a := range areas {
					out.areas = append(out.areas, domain.DeliveryCoverageArea{
						Kind: a.Kind, Name: a.Name, RadiusMiles: a.RadiusMiles, State: a.State, Country: a.Country,
					})
				}
			} else {
				s.d.Log.WarnContext(ctx, "reach areas lookup failed", "error", aerr)
			}
		}
		if s.d.Delivery != nil {
			if pts, perr := s.d.Delivery.PickupLocations(ctx, "", ""); perr == nil {
				for _, p := range pts {
					// Platform counters and lockers only: never expose individual seller shops on the shipping coverage page.
					if !p.Active || strings.EqualFold(p.Kind, "SELLER") {
						continue
					}
					street := strings.TrimSpace(p.Address.Line1)
					if l2 := strings.TrimSpace(p.Address.Line2); l2 != "" {
						street += ", " + l2
					}
					locPart := strings.TrimSpace(p.Address.City)
					if p.Address.State != "" {
						if locPart != "" {
							locPart += ", "
						}
						locPart += p.Address.State
					}
					if p.Address.PostalCode != "" {
						locPart += " " + p.Address.PostalCode
					}
					addr := strings.TrimSpace(street)
					if locPart = strings.TrimSpace(locPart); locPart != "" {
						if addr != "" {
							addr += ", "
						}
						addr += locPart
					}
					out.pickupPoints = append(out.pickupPoints, domain.DeliveryPickupPoint{
						ID: p.ID, Name: p.Name, Kind: p.Kind, Address: addr,
						City: p.Address.City, State: p.Address.State, PostalCode: p.Address.PostalCode, ReadyHours: p.ReadyHours,
					})
				}
			} else {
				s.d.Log.WarnContext(ctx, "pickup locations lookup failed", "error", perr)
			}
		}
		return out, nil
	})
	if err != nil {
		snap = coverageSnapshot{areas: []domain.DeliveryCoverageArea{}, pickupPoints: []domain.DeliveryPickupPoint{}}
	}
	areas, pickupPoints := snap.areas, snap.pickupPoints
	if s.d.Content != nil {
		countryCode := strings.ToUpper(strings.TrimSpace(s.d.Market))
		if len(countryCode) != 2 {
			countryCode = "US"
		}
		if mc, merr := s.d.Content.MarketCountry(ctx, countryCode); merr == nil {
			areas, pickupPoints = filterCoverageByMarket(areas, pickupPoints, mc)
		}
	}
	carrierEnabled := false
	if setter, ok := s.d.Estimator.(domain.ShippingSettingsSetter); ok {
		if ss, loaded := setter.ShippingSettings(); loaded {
			carrierEnabled = ss.SellerSelfShippingEnabled || ss.SellerCarrierShippingEnabled
		}
	}
	carriers := []string{}
	if carrierEnabled {
		carriers = []string{"Tracked national parcel carriers"}
	}
	return domain.DeliveryCoverage{
		Location:               loc,
		Areas:                  orEmptySlice(areas),
		PickupPoints:           orEmptySlice(pickupPoints),
		CarrierNames:           carriers,
		CarrierShippingEnabled: carrierEnabled,
	}
}

// filterCoverageByMarket restricts live Geo driver zones and platform pickup points to regions and cities that are
// currently LIVE in Content Markets & locations, so switched-off/legacy states (e.g. NY when only TX is live) never show.
func filterCoverageByMarket(areas []domain.DeliveryCoverageArea, pickups []domain.DeliveryPickupPoint, mc domain.MarketCountry) ([]domain.DeliveryCoverageArea, []domain.DeliveryPickupPoint) {
	if strings.ToUpper(strings.TrimSpace(mc.Status)) != "LIVE" {
		return []domain.DeliveryCoverageArea{}, []domain.DeliveryPickupPoint{}
	}
	type regionRule struct {
		everyCity  bool
		cityStatus map[string]string
	}
	liveRegions := make(map[string]regionRule, len(mc.Regions))
	for _, r := range mc.Regions {
		if strings.ToUpper(strings.TrimSpace(r.Status)) != "LIVE" {
			continue
		}
		code := strings.ToUpper(strings.TrimSpace(r.Code))
		if code == "" {
			continue
		}
		cities := make(map[string]string, len(r.Cities))
		for _, c := range r.Cities {
			if name := strings.ToLower(strings.TrimSpace(c.Name)); name != "" {
				cities[name] = strings.ToUpper(strings.TrimSpace(c.Status))
			}
		}
		liveRegions[code] = regionRule{everyCity: r.EveryCity, cityStatus: cities}
	}
	isCityLive := func(stateCode, cityName string) bool {
		rule, ok := liveRegions[strings.ToUpper(strings.TrimSpace(stateCode))]
		if !ok {
			return false
		}
		if name := strings.ToLower(strings.TrimSpace(cityName)); name != "" {
			if st, listed := rule.cityStatus[name]; listed {
				return st == "LIVE"
			}
		}
		return rule.everyCity
	}
	filteredAreas := make([]domain.DeliveryCoverageArea, 0, len(areas))
	for _, a := range areas {
		st := strings.ToUpper(strings.TrimSpace(a.State))
		rule, ok := liveRegions[st]
		if !ok {
			continue
		}
		if a.Kind == "STATE" {
			if rule.everyCity {
				filteredAreas = append(filteredAreas, a)
			}
			continue
		}
		cityPart, _, _ := strings.Cut(a.Name, ",")
		if isCityLive(st, cityPart) {
			filteredAreas = append(filteredAreas, a)
		}
	}
	filteredPickups := make([]domain.DeliveryPickupPoint, 0, len(pickups))
	for _, p := range pickups {
		if isCityLive(p.State, p.City) {
			filteredPickups = append(filteredPickups, p)
		}
	}
	return filteredAreas, filteredPickups
}

func orEmptySlice[T any](s []T) []T {
	if s == nil {
		return []T{}
	}
	return s
}

// SiteConfig maps content's public site configuration onto the contract and merges identity's enabled social
// providers (content only holds their display order).
func (s *siteServiceImpl) SiteConfig(ctx context.Context) (domain.SiteConfig, error) {
	cfg, err := s.d.Content.SiteConfig(ctx)
	if err != nil {
		return domain.SiteConfig{}, mapErr("content", err)
	}
	enabled := map[string]bool{}
	if providers, err := s.d.Identity.Providers(ctx); err == nil {
		for _, p := range providers {
			enabled[strings.ToLower(p.ID)] = true
		}
	} else {
		s.d.Log.InfoContext(ctx, "identity providers unavailable; social sign-in shown as disabled", "error", err)
	}
	membershipOn := s.membershipEnabled(ctx)
	body, err := json.Marshal(siteConfigBody(cfg, enabled, membershipOn))
	if err != nil {
		return domain.SiteConfig{}, fmt.Errorf("encode site config: %w", err)
	}
	sum := sha256.Sum256(body)
	return domain.SiteConfig{Body: body, ETag: fmt.Sprintf(`"%d-%s"`, cfg.Revision, hex.EncodeToString(sum[:8])), CacheControl: cfg.CacheControl}, nil
}

var socialNetworks = map[string]bool{"tiktok": true, "instagram": true, "facebook": true, "x": true, "youtube": true, "linkedin": true, "whatsapp": true}

func siteConfigBody(c port.ContentSiteConfig, enabled map[string]bool, membershipEnabled bool) map[string]any {
	str := func(k string) string {
		v, _ := c.Contacts[k].(string)
		return v
	}
	socials := []map[string]string{}
	for _, so := range c.Socials {
		if socialNetworks[strings.ToLower(so.Network)] && strings.HasPrefix(so.URL, "https://") {
			socials = append(socials, map[string]string{"network": strings.ToLower(so.Network), "url": so.URL, "label": firstNonEmpty(so.Label, so.Network)})
		}
	}
	legal := []map[string]string{}
	// Content's public config already decides which documents are shown; its draft flag (legal review pending) is
	// not part of the storefront contract, so every listed document is linked.
	for _, l := range c.Legal {
		legal = append(legal, map[string]string{"key": l.Key, "title": l.Title, "version": l.Version, "effective": l.Effective, "href": l.Href})
	}
	idps := c.IdentityProviders
	sort.SliceStable(idps, func(i, j int) bool { return idps[i].Order < idps[j].Order })
	providers := []map[string]any{}
	for _, p := range idps {
		id := strings.ToLower(p.ID)
		if socialProviders[id] {
			providers = append(providers, map[string]any{"id": id, "name": firstNonEmpty(p.Name, p.ID), "enabled": enabled[id]})
		}
	}
	locales := []map[string]string{}
	for _, l := range c.Locales {
		dir := l.Dir
		if dir != "rtl" {
			dir = "ltr"
		}
		locales = append(locales, map[string]string{"code": l.Code, "name": l.Name, "dir": dir})
	}
	return map[string]any{
		"revision": c.Revision,
		"socials":  socials,
		"contacts": map[string]string{"phone": str("phone"), "phoneE164": str("phoneE164"), "supportEmail": str("supportEmail"),
			"privacyEmail": str("privacyEmail"), "accessibilityEmail": str("accessibilityEmail"),
			"legalEmail": str("legalEmail"), "pressEmail": str("pressEmail"), "partnersEmail": str("partnersEmail"), "address": str("address")},
		"legal":             legal,
		"identityProviders": providers,
		"locales":           locales,
		"market": map[string]string{"code": firstNonEmpty(c.Market.Code, "us"), "currency": firstNonEmpty(c.Market.Currency, domain.Currency),
			"country": firstNonEmpty(c.Market.Country, "US")},
		"appLinks":          map[string]*string{"ios": strPtr(c.AppLinks.IOS), "android": strPtr(c.AppLinks.Android)},
		"paymentMethods":    orEmpty(c.PaymentMethods),
		"smsProgramName":    c.SMSProgramName,
		"membershipEnabled": membershipEnabled,
	}
}

// defaultPlacements keep the home page useful while content is unavailable: product rails only.
func defaultPlacements() domain.Placements {
	return domain.Placements{Rails: []domain.RailPlacement{
		{ID: "deliverable-fast", Title: "Get it by {day}", Href: "/s?fulfilment=afrotransact", Source: domain.RailSource{Kind: "deliverable-fast", Limit: 24}},
		{ID: "near-you", Title: "Shipping from near {city}", Href: "/s", Source: domain.RailSource{Kind: "near-you", Limit: 24}},
		{ID: "fastest", Title: "Fast delivery to {city}", Href: "/s?fulfilment=afrotransact", Source: domain.RailSource{Kind: "fulfilled-fastest", Limit: 24}},
		{ID: "popular", Title: "Top rated", Href: "/s", Source: domain.RailSource{Kind: "search", Sort: domain.SortRating, Limit: 24}},
	}}
}

func (s *siteServiceImpl) Home(ctx context.Context, c *domain.Caller) (domain.Home, error) {
	loc := s.d.Location.Current(ctx, c)
	pl, err := s.d.Content.Placements(ctx, s.d.Market, loc.ZIP)
	if err != nil {
		s.d.Log.InfoContext(ctx, "placements unavailable; serving default rails", "error", err)
		pl = defaultPlacements()
	}
	now := s.d.Clock.now()
	sc := newScope(loc, c, now)
	tiles := pl.Tiles
	for i := range tiles {
		if len(tiles[i].Cells) > 4 {
			tiles[i].Cells = tiles[i].Cells[:4]
		}
	}
	tiles = s.resolveTiles(ctx, tiles, sc)
	// A product is on the page once: tiles first, then the body in the order staff set it.
	used := map[string]bool{}
	for _, t := range tiles {
		for _, cell := range t.Cells {
			if cell.ATIN != "" {
				used[cell.ATIN] = true
			}
		}
	}
	blocks := s.composeBody(ctx, c, loc, pl, sc, now, used)
	s.fillRails(ctx, blocks, pl, sc, used, false)
	home := domain.Home{Announcements: orEmpty(pl.Announcements), Hero: activeHero(pl.Hero, now), Tiles: orEmpty(tiles),
		Blocks: orEmpty(blocks), Banners: []domain.Banner{}, Rails: []domain.Rail{}, DeliverTo: loc}
	for _, b := range blocks {
		if b.Rail != nil && (b.Type == domain.BlockRail || b.Type == domain.BlockBasedOnOrders) {
			home.Rails = append(home.Rails, *b.Rail)
		}
	}
	home.Banners = append(home.Banners, pl.Banners...)
	return home, nil
}

// CheckoutCrossSell resolves the checkout_cross_sell slot (at most one rail) for the shopper's deliver-to ZIP.
func (s *siteServiceImpl) CheckoutCrossSell(ctx context.Context, c *domain.Caller) (*domain.Rail, error) {
	loc := s.d.Location.Current(ctx, c)
	pl, err := s.d.Content.Placements(ctx, s.d.Market, loc.ZIP)
	if err != nil {
		return nil, fmt.Errorf("load placements: %w", err)
	}
	if len(pl.CheckoutCrossSell) == 0 {
		return nil, nil
	}
	r := pl.CheckoutCrossSell[0]
	now := s.d.Clock.now()
	items, err := s.railItems(ctx, r.Source, newScope(loc, c, now))
	if err != nil || len(items) == 0 {
		return nil, err
	}
	return &domain.Rail{ID: r.ID, Title: s.railTitle(r.Title, loc, items), Href: r.Href, Items: items}, nil
}

func orEmpty[T any](v []T) []T {
	if v == nil {
		return []T{}
	}
	return v
}

// railItems is the single way products reach a rail, a tile or a cross-sell: whatever the source kind (search,
// department, brand, atins, near-you, community, ...), only eligible cards (in stock, a real photo) come out.
func (s *siteServiceImpl) railItems(ctx context.Context, src domain.RailSource, sc shopperScope) ([]domain.ProductSummary, error) {
	items, err := s.resolveRail(ctx, src, sc)
	return eligibleOnly(items), err
}

func (s *siteServiceImpl) resolveRail(ctx context.Context, src domain.RailSource, sc shopperScope) ([]domain.ProductSummary, error) {
	limit := src.Limit
	if limit <= 0 || limit > 24 {
		limit = 12
	}
	now := s.d.Clock.now()
	if src.Kind == "atins" {
		return eligibleOnly(s.byATIN(ctx, src.ATINs, limit)), nil
	}
	// Collect a pool larger than the rail so ranking by the shopper's place has something to choose from.
	p := port.SearchParams{Q: src.Query, Market: s.d.Market, Department: src.Department, Sort: src.Sort, Size: 48, InStock: true, NoTrack: true}
	switch src.Kind {
	case "fulfilled-fastest":
		p.Fulfilment = domain.FulfilledByAfroTransact
	case "department-bestsellers", "near-you":
		if p.Sort == "" {
			p.Sort = domain.SortRating
		}
	case "community":
		p.Community = src.Community
	}
	if p.Sort == "" || p.Sort == domain.SortFastest {
		p.Sort = domain.SortRelevance
	}
	// Content rails may say "rice OR gari OR fufu flour"; search requires every word, so run one query per term.
	terms := strings.Split(p.Q, " OR ")
	pool := []domain.ProductSummary{}
	seen := map[string]bool{}
	var firstErr error
	for _, term := range terms {
		q := p
		q.Q = strings.TrimSpace(term)
		res, err := s.d.Search.Search(ctx, q)
		if err != nil {
			firstErr = err
			continue
		}
		for _, h := range res.Hits {
			if seen[h.ATIN] || len(pool) >= localPool {
				continue
			}
			seen[h.ATIN] = true
			if card := summaryFromHit(h, s.d.Estimator); eligibleCard(card) {
				pool = append(pool, card)
			}
		}
	}
	if len(pool) == 0 && firstErr != nil {
		return nil, fmt.Errorf("rail search: %w", firstErr)
	}
	out := eligibleOnly(withOffers(ctx, s.d.Offers, pool))
	switch src.Kind {
	case "near-you":
		out = nearShopper(out, sc.loc)
	case "deliverable-fast":
		out = s.withinDays(ctx, out, sc.loc.ZIP, src.MaxDays, now)
	}
	out = rankForShopper(out, sc)
	if len(out) > limit {
		out = out[:limit]
	}
	return out, nil
}

// byATIN builds cards for explicitly placed products from catalog + inventory (unknown products are skipped).
func (s *siteServiceImpl) byATIN(ctx context.Context, atins []string, limit int) []domain.ProductSummary {
	if len(atins) > limit {
		atins = atins[:limit]
	}
	found := make([]*port.CatalogProduct, len(atins))
	var wg sync.WaitGroup
	for i, a := range atins {
		wg.Go(func() {
			p, _, err := resolveProduct(ctx, s.d.Catalog, a)
			if err == nil && len(p.Variants) > 0 && taxResolved(p) {
				found[i] = &p
			}
		})
	}
	wg.Wait()
	// Stock of the whole row is one question to inventory, not one per product.
	skus := []string{}
	for _, p := range found {
		if p != nil {
			skus = append(skus, p.Variants[0].ATIN)
		}
	}
	if len(skus) == 0 {
		return []domain.ProductSummary{}
	}
	avail, err := s.d.Inventory.Available(ctx, skus)
	if err != nil {
		// A card that cannot say whether it can be bought is left out.
		s.d.Log.WarnContext(ctx, "stock unavailable; products left out of a row", "error", err, "products", len(skus))
		return []domain.ProductSummary{}
	}
	out := make([]*domain.ProductSummary, len(atins))
	for i, fp := range found {
		if fp == nil {
			continue
		}
		p := *fp
		wg.Go(func() {
			v := p.Variants[0]
			seller, fulfilment := s.d.Sellers.Describe(p.OwnerKind, p.SellerOrgID)
			qty := max(0, avail[v.ATIN])
			status := domain.StockStatusFor(qty)
			var img *string
			if len(p.Images) > 0 {
				img = strPtr(p.Images[0].URL)
			}
			minPrice := v.PriceMinor
			for _, x := range p.Variants {
				minPrice = min(minPrice, x.PriceMinor)
			}
			out[i] = &domain.ProductSummary{ATIN: p.ATIN, Title: p.Title, Brand: attr(p.Attributes, "brand"),
				Community: attr(p.Attributes, "community", "communities"), Department: departmentFor(ctx, s.d.Catalog, p.CategoryID),
				Unit: firstNonEmpty(attr(p.Attributes, "unit", "size", "netContent"), optionsLabel(v.Options)), Rating: 0, ReviewCount: 0,
				ImageURL: img, OfferID: v.ATIN, PriceMinor: v.PriceMinor, ListPriceMinor: nil, Currency: firstNonEmpty(strings.ToUpper(v.Currency), domain.Currency),
				SellerName: seller.Name, SellerKind: seller.Kind, SellerCity: "", Fulfilment: fulfilment, AvailableQty: qty,
				InStock: qty > 0, LowStock: status == domain.LowStock, StockStatus: status, Delivery: s.d.Estimator.Promise(fulfilment),
				OfferCount: 1, MinOfferPriceMinor: minPrice, Sponsor: nil}
		})
	}
	wg.Wait()
	// A variant ATIN resolves to its product: the first (most recent) hit wins, a product is never listed twice.
	res := []domain.ProductSummary{}
	listed := map[string]bool{}
	for _, p := range out {
		if p != nil && !listed[p.ATIN] {
			listed[p.ATIN] = true
			res = append(res, *p)
		}
	}
	return withOffers(ctx, s.d.Offers, res)
}

func validEmail(e string) bool {
	a, err := mail.ParseAddress(strings.TrimSpace(e))
	return err == nil && a.Address == strings.TrimSpace(e) && strings.Contains(e, ".")
}

func (s *siteServiceImpl) Subscribe(ctx context.Context, email string) (string, error) {
	if !validEmail(email) {
		return "", domain.ValidationProblem(map[string]string{"email": "Enter a valid email address"})
	}
	status, err := s.d.Content.Subscribe(ctx, strings.ToLower(strings.TrimSpace(email)))
	if err != nil {
		return "", mapErr("content", err)
	}
	if status != "subscribed" { // content may also say "unsubscribed" (re-subscribing needs confirmation again)
		status = "pending_confirmation"
	}
	return status, nil
}

func (s *siteServiceImpl) Jobs(ctx context.Context) ([]domain.Job, error) {
	jobs, err := s.d.Content.Jobs(ctx)
	if err != nil {
		return nil, mapErr("content", err)
	}
	for i := range jobs {
		jobs[i].Responsibilities = orEmpty(jobs[i].Responsibilities)
		jobs[i].Requirements = orEmpty(jobs[i].Requirements)
	}
	return orEmpty(jobs), nil
}

var workAuth = map[string]bool{"Yes": true, "Yes, with sponsorship": true, "No": true}

// ValidateApplication applies the contract's JobApplication rules.
func ValidateApplication(a domain.JobApplication) map[string]string {
	errs := map[string]string{}
	if len(strings.TrimSpace(a.Name)) < 3 {
		errs["name"] = "Enter your full name"
	}
	if !validEmail(a.Email) {
		errs["email"] = "Enter a valid email address"
	}
	if l := strings.TrimSpace(a.LinkedIn); l != "" && !strings.HasPrefix(l, "https://linkedin.com/") && !strings.HasPrefix(l, "https://www.linkedin.com/") {
		errs["linkedin"] = "Enter a LinkedIn URL (https://linkedin.com/…)"
	}
	if !workAuth[a.WorkAuthorization] {
		errs["workAuthorization"] = "Choose an option"
	}
	if strings.TrimSpace(a.ResumeAssetID) == "" {
		errs["resumeAssetId"] = "Upload your résumé"
	}
	if a.ResumeFileName != "" && !strings.HasSuffix(strings.ToLower(a.ResumeFileName), ".pdf") {
		errs["resumeFileName"] = "Upload your résumé as a PDF"
	}
	if !a.Consent {
		errs["consent"] = "Please confirm"
	}
	return errs
}

func (s *siteServiceImpl) Apply(ctx context.Context, jobID string, a domain.JobApplication) (domain.ApplicationReceipt, error) {
	if errs := ValidateApplication(a); len(errs) > 0 {
		return domain.ApplicationReceipt{}, domain.ValidationProblem(errs)
	}
	r, err := s.d.Content.Apply(ctx, jobID, a)
	if err != nil {
		if errors.Is(err, port.ErrNotFound) {
			return r, domain.NewProblem(http.StatusNotFound, domain.CodeJobNotFound, "Role not found", "This role is no longer open.").WithCause(err)
		}
		return r, mapErr("content", err)
	}
	return r, nil
}
