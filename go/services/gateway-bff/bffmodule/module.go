// Package bffmodule is the gateway-bff service as a module: New(Deps) builds it, cmd/gateway-bff and afrotransact-go host it.
package bffmodule

import (
	"context"
	"fmt"
	"net/http"
	"strconv"
	"time"

	"github.com/prometheus/client_golang/prometheus"
	"github.com/prometheus/client_golang/prometheus/collectors"
	"github.com/redis/go-redis/v9"
	"go.opentelemetry.io/contrib/instrumentation/net/http/otelhttp"

	"github.com/billionairedev24/diaspora-commerce/go/pkg/httpserver"
	"github.com/billionairedev24/diaspora-commerce/go/pkg/module"
	"github.com/billionairedev24/diaspora-commerce/go/pkg/picturerules"
	gatewaybff "github.com/billionairedev24/diaspora-commerce/go/services/gateway-bff"
	"github.com/billionairedev24/diaspora-commerce/go/services/gateway-bff/internal/adapter/diversionmetrics"
	"github.com/billionairedev24/diaspora-commerce/go/services/gateway-bff/internal/adapter/homemetrics"
	"github.com/billionairedev24/diaspora-commerce/go/services/gateway-bff/internal/adapter/httpapi"
	"github.com/billionairedev24/diaspora-commerce/go/services/gateway-bff/internal/adapter/httpclient"
	"github.com/billionairedev24/diaspora-commerce/go/services/gateway-bff/internal/adapter/memcache"
	"github.com/billionairedev24/diaspora-commerce/go/services/gateway-bff/internal/adapter/taxmetrics"
	"github.com/billionairedev24/diaspora-commerce/go/services/gateway-bff/internal/adapter/upstreams"
	"github.com/billionairedev24/diaspora-commerce/go/services/gateway-bff/internal/adapter/valkey"
	"github.com/billionairedev24/diaspora-commerce/go/services/gateway-bff/internal/app"
	"github.com/billionairedev24/diaspora-commerce/go/services/gateway-bff/internal/config"
	"github.com/billionairedev24/diaspora-commerce/go/services/gateway-bff/internal/domain"
	"github.com/billionairedev24/diaspora-commerce/go/services/gateway-bff/internal/port"
)

// Name is the module name (config prefix, metrics label module="gateway-bff").
const Name = "gateway-bff"

// Deps and Module are the shared module contract (go/pkg/module).
type (
	// Deps is what the host hands the module (go/pkg/module).
	Deps = module.Deps
	// Module is the running module (go/pkg/module).
	Module = module.Module
)

// New builds the service without touching process-wide state (see go/pkg/module).
func New(host Deps) (Module, error) {
	ctx := context.Background()
	var closers module.Closers
	m, err := build(host, &closers)
	if err != nil {
		_ = closers.Close(ctx)
		return Module{}, err
	}
	m.Close = closers.Close
	return m, nil
}

func build(host Deps, closers *module.Closers) (Module, error) {
	loader := host.Loader(gatewaybff.Files)
	var cfg config.Config
	if err := loader.Load(&cfg); err != nil {
		return Module{}, fmt.Errorf("load config: %w", err)
	}
	cfg.ApplyUpstreamEnv(host.Lookup)
	cfg.Resolve()
	if err := cfg.Validate(loader.Env()); err != nil {
		return Module{}, fmt.Errorf("config: %w", err)
	}
	log := host.Log(Name, loader.Env())

	// State: Valkey (sessions, OIDC requests, selection, rate limits) and an in-process cache for public reads.
	ropts, err := redis.ParseURL(cfg.RedisURL)
	if err != nil {
		return Module{}, fmt.Errorf("redis url: %w", err)
	}
	rdb := redis.NewClient(ropts)
	closers.AddFunc(func() { _ = rdb.Close() })
	store, err := valkey.New(rdb, cfg.Session.SigningKey)
	if err != nil {
		return Module{}, fmt.Errorf("session store: %w", err)
	}
	cache := memcache.New(cfg.Cache.MaxEntries, nil)

	// Upstreams: one resilient client each (timeout, GET retries, breaker, metrics, OTel propagation).
	reg := prometheus.NewRegistry()
	reg.MustRegister(collectors.NewGoCollector(), collectors.NewProcessCollector(collectors.ProcessCollectorOpts{}))
	metrics := httpclient.NewMetrics(reg)
	client := func(name string, u config.Upstream) httpclient.Client {
		if u.Disabled {
			// Switched off on purpose here (<NAME>_DISABLED=true): no calls, empty reads, MODULE_DISABLED for the rest.
			log.Info("upstream module switched off in this environment", "upstream", name)
			return httpclient.NewDisabled(name, disabledReads[name])
		}
		return httpclient.New(httpclient.Options{Name: name, BaseURL: u.URL, Timeout: u.Timeout, SlowTimeout: u.SlowTimeout, Retries: u.Retries,
			BreakerFailures: u.Breaker.Failures, BreakerCooldown: u.Breaker.Cooldown, Metrics: metrics})
	}
	up := cfg.Upstreams
	// The platform picture rules (profile and knobs owned by catalog), read with a 30 second cache; the storefront eligibility rule,
	// Seller Center's messages and the staff page all read this one source. Before catalog answers, the environment's profile.
	app.UsePictureRules(picturerules.NewClient(up.Catalog.URL, &http.Client{Timeout: 3 * time.Second}, picturerules.DefaultTTL,
		picturerules.FromEnv(loader.Env(), cfg.PictureRules.Profile)))
	// One client (and circuit breaker) per upstream, shared by the storefront and seller routes.
	catalogClient, inventoryClient, identityClient := client("catalog", up.Catalog), client("inventory", up.Inventory), client("identity", up.Identity)
	paymentsClient, ordersClient, offersClient := client("payments", up.Payments), client("orders", up.Orders), client("offers", up.Offers)
	storefrontOffers := upstreams.NewStorefrontOffers(offersClient, cache, cfg.Cache.CatalogTTL)
	search := upstreams.NewSearch(client("search", up.Search))
	catalog := upstreams.NewCatalog(catalogClient, cache, cfg.Cache.CatalogTTL, cfg.Cache.ReferenceTTL)
	inventory := upstreams.NewInventory(inventoryClient)
	cart := upstreams.NewCart(client("cart", up.Cart))
	deliveryRunsClient := client("delivery-runs", up.DeliveryRuns)
	geo := upstreams.NewGeo(client("geo", up.Geo), cache, cfg.Cache.ReferenceTTL)
	identity := upstreams.NewIdentity(identityClient, cache, upstreams.IdentityOptions{
		ClientID: cfg.OIDC.ClientID, ClientSecret: cfg.OIDC.ClientSecret, ProvidersTTL: cfg.Cache.DefaultTTL})
	content := upstreams.NewContent(client("content", up.Content), cache, cfg.Cache.DefaultTTL)
	clientCreds := upstreams.IdentityOptions{ClientID: cfg.OIDC.ClientID, ClientSecret: cfg.OIDC.ClientSecret}
	serviceTokens := upstreams.NewServiceTokens(identityClient, clientCreds)
	mediaClient := client("media", up.Media)
	media := upstreams.NewMedia(mediaClient)
	proofLinks := upstreams.NewProofLinks(mediaClient, serviceTokens)
	payments := upstreams.NewPayments(paymentsClient)
	// promise is optional: a deployment without it (upstreams.promise.disabled) keeps the estimated delivery dates.
	promise := upstreams.NewNoPromise()
	if !up.Promise.Disabled {
		promise = upstreams.NewPromise(client("promise", up.Promise))
	}
	// One place dates every package (cart, checkout, product page, rails): real windows from the promise service for the
	// seller's handling time, the ship-from ZIP and the shopper's ZIP, or no date at all.
	arrival := app.NewArrivalService(promise, log)
	orders := upstreams.NewOrders(ordersClient)
	notifications := upstreams.NewNotifications(client("notifications", up.Notifications))
	sellerCases := upstreams.NewSellerCases(client("tax-returns", up.TaxReturns), client("trust-ops", up.TrustOps))
	// diversion_text_rejected_total{field}: seller text refused for steering customers away from AfroTransact.
	onDiversion := diversionmetrics.New(reg)
	sellerDeps := app.SellerDeps{
		Cases: sellerCases, Content: content,
		Orgs: upstreams.NewOrgAccess(identityClient), Sellers: upstreams.NewSellerService(client("seller", up.Seller)), Addresses: identity,
		Catalog: upstreams.NewSellerCatalog(catalogClient, cache, cfg.Cache.ReferenceTTL),
		Stock:   upstreams.NewStock(inventoryClient), Offers: upstreams.NewOffers(offersClient), OfferListings: storefrontOffers,
		InventoryAPI: upstreams.NewStaffUpstream(inventoryClient), RunPickups: upstreams.NewStaffUpstream(deliveryRunsClient),
		Media: media, ProofLinks: proofLinks, Orders: upstreams.NewSellerOrders(ordersClient),
		Carrier: upstreams.NewCarrier(client("carrier-gateway", up.Carrier)), Payouts: upstreams.NewPayouts(paymentsClient), TaxStatements: upstreams.NewTaxStatements(client("tax-returns", up.TaxReturns)),
		Fees:     upstreams.NewFees(paymentsClient, serviceTokens),
		Bookings: upstreams.NewBookings(client("bookings", up.Bookings), nil),
		Reviews:  upstreams.NewReviews(catalogClient),
		Cache:    cache, MatrixTTL: cfg.Cache.DefaultTTL, Log: log, PublishableKey: cfg.Stripe.PublishableKey,

		// S307/S308: product edits, form drafts and bulk uploads at catalog; the AI listing writer at ai-gateway.
		Listing: upstreams.NewSellerListing(catalogClient), StockImports: upstreams.NewSellerStockImport(inventoryClient), SizeCharts: upstreams.NewSizeCharts(catalogClient), ProductTax: upstreams.NewSellerTax(catalogClient),
		ScopeCatalog: upstreams.NewStaffUpstream(catalogClient), ScopeSeller: upstreams.NewStaffUpstream(client("seller", up.Seller)), Writer: upstreams.NewListingWriter(client("ai-gateway", up.AIGateway)), Counter: store,
		ListingCache: app.NewListingCache(time.Now),
	}
	verifier := upstreams.NewTokenVerifier(cfg.OIDC.Issuer, cfg.OIDC.Audience, cfg.OIDC.ClientID,
		&http.Client{Timeout: up.Identity.Timeout, Transport: otelhttp.NewTransport(http.DefaultTransport)})

	// Use cases.
	tz, err := time.LoadLocation(cfg.Commerce.TimeZone)
	if err != nil {
		tz = time.UTC
	}
	sellerDeps.Location = tz
	estimator := domain.NewEstimator(domain.DeliveryPolicy{SellerShippingMinor: cfg.Commerce.SellerShippingMinor,
		FreeShippingThresholdMinor: cfg.Commerce.FreeShippingThresholdMinor, Location: tz})
	var bg module.Background
	// ADR 0005 §3: the carrier estimate in the cart and checkout follows the staff-managed carrier rule (read from
	// delivery-runs every 30 s; the flat configured fee applies until a rule is read).
	if setter, ok := estimator.(domain.CarrierRuleSetter); ok {
		bg.GoQuiet(app.NewCarrierRuleSync(upstreams.NewPublicDeliveryFees(deliveryRunsClient), setter, domain.Currency, 30*time.Second, log).Run)
	}
	// Listing rules D16: the delivery fee the shopper sees is orders' staff-set shipping settings, the record orders
	// charges by (read every 15 s; the last known value stays when orders cannot be read, and with none the fee is shown
	// as unknown and checkout is blocked, never $0).
	var shippingSync app.ShippingSettingsSync
	if setter, ok := estimator.(domain.ShippingSettingsSetter); ok {
		shippingSync = app.NewShippingSettingsSync(upstreams.NewShippingSettings(ordersClient), setter, domain.Currency, 15*time.Second, log)
		bg.GoQuiet(shippingSync.Run)
	}
	sellers := app.SellerDirectory{RetailOrgID: cfg.Commerce.RetailOrgID, Names: cfg.Commerce.SellerNames}
	// Sign-out policy per audience: read from identity (service token, scope sessions:policy.read), cached for 60 s,
	// the stricter of the last value and the built-in defaults while identity cannot be read.
	sessionPolicies := app.NewSessionPolicies(upstreams.NewSessionPolicy(identityClient, serviceTokens), app.SessionPoliciesOptions{Log: log})
	sessions := app.NewSessionService(store, identity, verifier, app.SessionOptions{SigningKey: cfg.Session.SigningKey,
		IdleTTL: cfg.Session.IdleTTL, VerifyBearer: cfg.OIDC.VerifyBearer, Log: log,
		Policies: sessionPolicies, AppOrigins: cfg.AppOrigins()})
	// An approval identity missed is repaired on the way (healOrg) and the session's tokens rotated.
	sellerDeps.Sessions = sessions
	location := app.NewLocationService(geo, content, sessions, app.LocationOptions{DefaultZIP: cfg.Commerce.DefaultZip,
		DefaultCity: cfg.Commerce.DefaultCity, DefaultState: cfg.Commerce.DefaultState,
		DetectOverrideZIP: cfg.Commerce.DetectOverrideZIP, TrustEdgeGeo: cfg.Commerce.TrustEdgeGeo,
		Country: cfg.Market, // market codes are ISO countries (us): address suggestions are restricted to it
		Log:     log})
	zipLookup := func(ctx context.Context, zip string) (string, string, error) {
		a, err := geo.Zip(ctx, zip)
		if err != nil {
			return a.City, a.State, fmt.Errorf("look up zip: %w", err)
		}
		return a.City, a.State, nil
	}
	// The shopper's place in one priority order (saved address, chosen place, detected place, default) for the cart, the
	// product page and the checkout (tax estimate and delivery windows).
	places := app.NewPlaceResolver(app.PlaceDeps{Identity: identity, Location: location, ZipLookup: zipLookup, Log: log})
	var storePickup port.DeliveryFactsClient
	if !up.Carrier.Disabled {
		storePickup = upstreams.NewDeliveryFacts(nil, client("carrier-gateway", up.Carrier), client("geo", up.Geo), serviceTokens)
	}
	localDelivery := upstreams.NewLocalDelivery(client("seller", up.Seller), client("geo", up.Geo), paymentsClient, serviceTokens)
	selfShipping := upstreams.NewSelfShipping(ordersClient)
	// Browsing pages share stock answers for a few seconds; the cart and checkout ask inventory themselves.
	pageStock := app.SharePageStock(inventory)
	pageOffers := app.SharePageOffers(storefrontOffers)
	carts := app.NewCartService(app.CartDeps{Cart: cart, Catalog: catalog, Inventory: inventory, Offers: storefrontOffers, Selection: store,
		Sessions: sessions, Estimator: estimator, Log: log, Location: location, Market: cfg.Market, ShippingSettings: shippingSync,
		Places: places, Arrival: arrival, GeoZip: geo.Zip, Delivery: storePickup, LocalDelivery: localDelivery,
		GeoReach: geo.(port.ReachAreasClient), Content: content, SelfShipping: selfShipping})
	maintenance := app.NewMaintenanceService(valkey.NewMaintenance(rdb), nil, log)
	services := httpapi.Services{
		Sessions: sessions, Maintenance: maintenance,
		Auth: app.NewAuthService(sessions, store, store, identity, verifier, cart, payments, app.AuthOptions{
			IdentityPublicURL: cfg.OIDC.PublicURL, ClientID: cfg.OIDC.ClientID, RedirectURI: cfg.OIDC.RedirectURI,
			RedirectURIs: cfg.RedirectURIs(), AppOrigins: cfg.AppOrigins(), BFFPath: cfg.Web.BFFPath,
			Scopes: cfg.OIDC.Scopes, WebOrigin: cfg.Web.PublicOrigin, Applications: sellerDeps.Sellers, OrgSync: sellerDeps.Orgs, Log: log}),
		Native: app.NewNativeAuthService(upstreams.NewNativeSignIn(identityClient, serviceTokens), app.NativeAuthOptions{}),
		Site: app.NewSiteService(app.SiteDeps{Content: content, Identity: identity, Search: app.ShareHomeSearches(search), Catalog: catalog, Inventory: pageStock,
			Offers: pageOffers, Orders: orders, Services: upstreams.NewCustomerBookings(client("bookings", up.Bookings)), Arrival: arrival,
			Location: location, Estimator: estimator, Sellers: sellers, Market: cfg.Market, Log: log,
			Membership: upstreams.NewMembership(paymentsClient), Tokens: serviceTokens,
			GeoReach: geo.(port.ReachAreasClient), Delivery: storePickup,
			Env: loader.Env(), HomeContent: upstreams.NewContentHome(client("content", up.Content)), Memory: valkey.NewHomeMemory(rdb), Metrics: homemetrics.New(reg), Cart: cart}),
		Location: location,
		Search: app.NewSearchService(search, pageOffers, location, estimator, cfg.Market, nil,
			app.WithServices(upstreams.NewCustomerBookings(client("bookings", up.Bookings)))),
		Products: app.NewProductService(app.ProductDeps{Catalog: catalog, Inventory: pageStock, Places: places, Arrival: arrival, Offers: pageOffers,
			Notifications: notifications, Tokens: serviceTokens, Limiter: store, Location: location, Estimator: estimator, Sellers: sellers, Log: log,
			GeoZip: geo.Zip, Delivery: storePickup, LocalDelivery: localDelivery, GeoReach: geo.(port.ReachAreasClient),
			Content: content, SelfShipping: selfShipping, Market: cfg.Market,
			AlertLimits: app.StockAlertLimits{PerIPPerHour: cfg.RateLimit.StockAlertPerIPPerHour, PerEmailPerHour: cfg.RateLimit.StockAlertPerEmailPerHour,
				PerATINPerHour: cfg.RateLimit.StockAlertPerATINPerHour}}),
		Cart:     carts,
		Account:  app.NewAccountService(identity, geo, payments, orders),
		Checkout: app.NewCheckoutService(carts, identity, payments, orders),
		Careers:  app.NewCareersService(media, serviceTokens),
		// Pre-orders (delivery-runs public routes; resolution and open list cached for 30 s).
		Preorders: app.NewPreorderService(upstreams.NewPreorders(deliveryRunsClient, cache, 30*time.Second), location, cfg.Market,
			app.WithPreorderCatalog(catalog)),
		RunAlerts: app.NewRunAlertService(upstreams.NewRunAlerts(deliveryRunsClient), location, cfg.Market),
		// Seller Center & Provider Hub
		SellerShell:        app.NewSellerShellService(sellerDeps),
		SellerDashboard:    app.NewSellerDashboardService(sellerDeps),
		SellerOrders:       app.NewSellerOrdersService(sellerDeps),
		SellerCatalog:      app.NewSellerCatalogService(sellerDeps),
		SellerListing:      app.NewSellerListingService(sellerDeps),
		SellerSizeCharts:   app.NewSellerSizeChartService(sellerDeps),
		SellerProductTax:   app.NewSellerProductTaxService(sellerDeps),
		SellerScope:        app.NewSellerScopeService(sellerDeps),
		SellerMatch:        app.NewSellerMatchService(sellerDeps),
		SellerSelling:      app.NewSellerSellingService(sellerDeps),
		SellerMoney:        app.NewSellerMoneyService(sellerDeps),
		SellerFees:         app.NewSellerFeesService(sellerDeps),
		SellerTeam:         app.NewSellerTeamService(sellerDeps),
		ProviderHub:        app.NewProviderHubService(sellerDeps),
		SellerShipFrom:     app.NewSellerShipFromService(sellerDeps),
		SellerRunPickups:   app.NewSellerRunPickupsService(sellerDeps),
		SellerBusinessPage: app.NewSellerBusinessPageService(sellerDeps),
		SellerOffers:       app.NewSellerOffersService(sellerDeps),
		SellerCoupons:      app.NewSellerCouponsService(sellerDeps),
		SellerCases:        app.NewSellerCasesService(sellerDeps),
		SellerReviews:      app.NewSellerReviewsService(sellerDeps, onDiversion),
		SellerTax:          app.NewSellerTaxService(sellerDeps),
	}
	// Lola in Seller Center: looks things up through the seller services above, as the signed-in seller.
	services.SellerAssistant = app.NewSellerAssistantService(sellerDeps, app.AssistantDeps{Model: upstreams.NewAssistantModel(client("ai-gateway", up.AIGateway)),
		Counter: store, Orders: services.SellerOrders, Catalog: services.SellerCatalog, Fees: services.SellerFees, Money: services.SellerMoney, Coupons: services.SellerCoupons, Cases: sellerCases,
		Shell: services.SellerShell, Dashboard: services.SellerDashboard})
	// Storefront account, checkout payment, services & bookings, Lola (cmd/gateway-bff/shopper.go).
	services.Shopper = shopperServices(cfg, client, shopperClients{payments: paymentsClient, orders: ordersClient, identity: identityClient,
		identityAPI: identity, catalog: catalog, serviceTokens: serviceTokens, offers: storefrontOffers, proofLinks: proofLinks, media: media, receipts: store, limiter: store, estimator: estimator, shippingSync: shippingSync,
		taxMetrics: taxmetrics.New(reg), zipLookup: zipLookup, places: places, arrival: arrival}, services, log)
	// A seller's branded storefront /b/{slug}: public read, and the Settings > Store page editor with its draft preview.
	storePolicy := domain.StorePolicy{MediaPrefixes: cfg.StoreMediaPrefixes(loader.Env()), OnDiversionReject: onDiversion}
	if len(storePolicy.MediaPrefixes) == 0 {
		log.Warn("storefront media: no allowed prefixes, set MEDIA_PUBLIC_URL; every storefront image will be refused")
	} else {
		log.Info("storefront media: allowed image prefixes", "prefixes", storePolicy.MediaPrefixes, "source", "MEDIA_PUBLIC_URL + STORE_MEDIA_PREFIXES")
	}
	storefronts := app.NewStorefrontService(upstreams.NewStorefronts(client("seller", up.Seller)), services.Search, storePickup, storePolicy, nil,
		app.WithSellerRatings(upstreams.NewReviews(client("catalog", up.Catalog))), app.WithProviders(upstreams.NewCustomerBookings(client("bookings", up.Bookings))))
	services.Shopper.Storefronts = storefronts
	services.SellerStorePage = app.NewSellerStorePageService(sellerDeps, storefronts, storePolicy)
	// Staff console (bffmodule/staff.go).
	var exportDeps app.ExportDeps
	if services.Staff, exportDeps, services.SellerExportFiles, err = staffServices(cfg, client, staffClients{identity: identityClient, catalog: catalogClient,
		inventory: inventoryClient, payments: paymentsClient, orders: ordersClient, deliveryRuns: deliveryRunsClient, offers: offersClient,
		proofLinks: proofLinks}, rdb, cache, store, maintenance, services.Site, loader.Env(), log); err != nil {
		return Module{}, err
	}
	// Seller Center exports share the staff console's job store, renderer and file directory.
	services.SellerExports = app.NewSellerExportsService(sellerDeps, exportDeps)
	// Bulk product uploads (S308): catalog parses and imports; the BFF links reports under the same app path.
	services.SellerImports = app.NewSellerImportService(sellerDeps, exportDeps.BasePath)
	services.SellerStockImports = app.NewSellerStockImportService(sellerDeps, exportDeps.BasePath)

	openapi, err := gatewaybff.Files.ReadFile("api/openapi.yaml")
	if err != nil {
		return Module{}, fmt.Errorf("read openapi: %w", err)
	}
	srv := httpserver.New(httpserver.Options{
		Name: "Gateway BFF API", Addr: ":" + strconv.Itoa(cfg.Port), OpenAPI: openapi, DocsOn: cfg.DocsEnabled,
		Checks: []httpserver.ReadinessCheck{valkeyCheck{store: store}}, Logger: log, Registry: reg,
	})
	mediaFrom, mediaTo := cfg.MediaRewrite()
	// Staff console › Inventory › New product: the same product builder as Seller Center, for staff holding catalog:retail,
	// always as AfroTransact Retail (/v1/staff/own/seller/…; only the builder's routes are mounted, see
	// httpapi.retailBuilderRoute). Catalog and media check the staff token again.
	if cfg.Commerce.RetailOrgID != "" {
		retailDeps := sellerDeps
		retailDeps.RetailStaffOrg = cfg.Commerce.RetailOrgID
		retailDeps.ListingCache = app.NewListingCache(time.Now)
		retail := httpapi.Services{Sessions: services.Sessions, Maintenance: services.Maintenance,
			SellerShell: app.NewSellerShellService(retailDeps), SellerCatalog: app.NewSellerCatalogService(retailDeps),
			SellerListing: app.NewSellerListingService(retailDeps), SellerSizeCharts: app.NewSellerSizeChartService(retailDeps),
			SellerProductTax: app.NewSellerProductTaxService(retailDeps), SellerScope: app.NewSellerScopeService(retailDeps),
			// Bulk upload, image checks, selling status and ship-from addresses (read) are builder routes too.
			SellerImports: app.NewSellerImportService(retailDeps, exportDeps.BasePath), SellerMatch: app.NewSellerMatchService(retailDeps),
			SellerSelling: app.NewSellerSellingService(retailDeps), SellerRunPickups: app.NewSellerRunPickupsService(retailDeps)}
		services.RetailBuilder = &retail
	}
	httpapi.New(services, store, httpapi.SecurityOptions{
		MediaRewriteFrom: mediaFrom, MediaRewriteTo: mediaTo,
		AllowedOrigins: cfg.Web.Origins, LocalDev: loader.Env() == "local", CookieName: cfg.Session.CookieName, CookieSecure: cfg.Session.CookieSecure,
		CookieDomain: cfg.Session.CookieDomain, ClientIPHeader: cfg.RateLimit.ClientIPHeader, ProxyToken: cfg.RateLimit.ProxyToken, MaxBodyBytes: int64(cfg.RateLimit.MaxBodyBytes),
		AuthPerMinute: cfg.RateLimit.AuthPerMinute, LookupPerMinute: cfg.RateLimit.LookupPerMinute,
	}, log).Register(srv.Mux())
	sellerSpec, err := gatewaybff.Files.ReadFile("api/openapi-seller.yaml")
	if err != nil {
		return Module{}, fmt.Errorf("read seller openapi: %w", err)
	}
	srv.Mux().HandleFunc("GET /openapi-seller.yaml", func(w http.ResponseWriter, _ *http.Request) {
		w.Header().Set("Content-Type", "application/yaml")
		_, _ = w.Write(sellerSpec)
	})
	staffSpec, err := gatewaybff.Files.ReadFile("api/openapi-staff.yaml")
	if err != nil {
		return Module{}, fmt.Errorf("read staff openapi: %w", err)
	}
	if err := serveStaffSpec(srv.Mux()); err != nil {
		return Module{}, err
	}
	closers.Add(bg.Wait)
	m := module.FromServer(Name, srv, log, loader.Env(), module.Telemetry{OTLPEndpoint: cfg.Telemetry.OTLPEndpoint, SampleRatio: cfg.Telemetry.SampleRatio}, openapi, sellerSpec, staffSpec)
	m.Start = bg.Start
	return m, nil
}

// valkeyCheck is the readiness probe: sessions live in Valkey, so the BFF is not ready without it. Upstreams are
// deliberately not checked — each degrades on its own behind its circuit breaker.
type valkeyCheck struct{ store valkey.Store }

func (valkeyCheck) Name() string { return "valkey" }

func (v valkeyCheck) Check(ctx context.Context) error {
	if err := v.store.Ping(ctx); err != nil {
		return fmt.Errorf("ping: %w", err)
	}
	return nil
}

// disabledReads are the storefront reads of an optional module that answer "nothing" when the module is switched off,
// in the shape the storefront expects (contracts/openapi/gateway-bff.yaml): the feature then simply shows nothing.
var disabledReads = map[string]map[string]string{
	"delivery-runs": {
		"/v1/public/preorders/open":    `{"windows":[]}`,
		"/v1/public/preorders/resolve": `{}`,
		"/v1/public/advertorials":      `{"items":[]}`,
	},
}
