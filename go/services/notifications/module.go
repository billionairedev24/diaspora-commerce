package notifications

import (
	"context"
	"errors"
	"fmt"
	"log/slog"
	"maps"
	"net/http"
	"strconv"
	"time"
	_ "time/tzdata" // recipient time zones for quiet hours, independent of the base image

	"github.com/prometheus/client_golang/prometheus"
	"github.com/prometheus/client_golang/prometheus/collectors"

	"github.com/billionairedev24/diaspora-commerce/go/pkg/auth"
	pkgconfig "github.com/billionairedev24/diaspora-commerce/go/pkg/config"
	"github.com/billionairedev24/diaspora-commerce/go/pkg/events"
	"github.com/billionairedev24/diaspora-commerce/go/pkg/httpserver"
	"github.com/billionairedev24/diaspora-commerce/go/pkg/module"
	"github.com/billionairedev24/diaspora-commerce/go/services/notifications/internal/adapter/contactcache"
	"github.com/billionairedev24/diaspora-commerce/go/services/notifications/internal/adapter/deliveryruns"
	"github.com/billionairedev24/diaspora-commerce/go/services/notifications/internal/adapter/httpapi"
	"github.com/billionairedev24/diaspora-commerce/go/services/notifications/internal/adapter/identity"
	"github.com/billionairedev24/diaspora-commerce/go/services/notifications/internal/adapter/jwtcontact"
	"github.com/billionairedev24/diaspora-commerce/go/services/notifications/internal/adapter/mediafetch"
	"github.com/billionairedev24/diaspora-commerce/go/services/notifications/internal/adapter/postgres"
	"github.com/billionairedev24/diaspora-commerce/go/services/notifications/internal/adapter/promos"
	"github.com/billionairedev24/diaspora-commerce/go/services/notifications/internal/adapter/sitecontent"
	"github.com/billionairedev24/diaspora-commerce/go/services/notifications/internal/adapter/webhooksig"
	"github.com/billionairedev24/diaspora-commerce/go/services/notifications/internal/app"
	"github.com/billionairedev24/diaspora-commerce/go/services/notifications/internal/config"
	"github.com/billionairedev24/diaspora-commerce/go/services/notifications/internal/domain"
	"github.com/billionairedev24/diaspora-commerce/go/services/notifications/internal/port"
)

// Name is the module name (config prefix, metrics label module="notifications").
const Name = "notifications"

// Deps is the shared module dependency contract (go/pkg/module).
type Deps = module.Deps

// Module is the shared module contract (go/pkg/module).
type Module = module.Module

// New builds the service without touching process-wide state (see go/pkg/module).
func New(host Deps) (Module, error) {
	ctx := context.Background()
	var closers module.Closers
	m, err := build(host, ctx, &closers)
	if err != nil {
		_ = closers.Close(ctx)
		return Module{}, err
	}
	m.Close = closers.Close
	return m, nil
}

func build(host Deps, ctx context.Context, closers *module.Closers) (Module, error) {
	loader := host.Loader(Files)
	var cfg config.Config
	if err := loader.Load(&cfg); err != nil {
		return Module{}, fmt.Errorf("load config: %w", err)
	}
	if err := pkgconfig.RequireAuthOutsideLocal(loader.Env(), cfg.Auth.Enabled); err != nil {
		return Module{}, fmt.Errorf("auth guard: %w", err)
	}
	cfg.Resolve()
	if err := cfg.Validate(loader.Env()); err != nil {
		return Module{}, fmt.Errorf("invalid %s configuration: %w", loader.Env(), err)
	}
	log := host.Log(Name, loader.Env())
	local := loader.Env() == pkgconfig.EnvLocal

	// ---- persistence ----
	pool, err := postgres.Open(ctx, cfg.Database.URL)
	if err != nil {
		return Module{}, fmt.Errorf("database: %w", err)
	}
	closers.AddFunc(pool.Close)
	if cfg.Database.Migrate {
		if err := postgres.Migrate(ctx, pool); err != nil {
			return Module{}, fmt.Errorf("database: %w", err)
		}
	}
	store := postgres.NewNotificationStore(pool)
	templateStore := postgres.NewTemplateStore(pool)
	consentStore := postgres.NewConsentStore(pool)
	quiet, err := domain.ParseQuietHours(cfg.QuietHours.Start, cfg.QuietHours.End)
	if err != nil {
		return Module{}, fmt.Errorf("quiet hours: %w", err)
	}
	checker := postgres.NewConsentChecker(pool, quiet, cfg.MarketTimeZones)

	// ---- providers and routing ----
	httpClient := &http.Client{Timeout: 10 * time.Second} // the router bounds each attempt to routing.sendTimeout
	routes := buildRoutes(ctx, newProviderFactory(cfg, httpClient, log))
	breakers := domain.NewBreakers(domain.BreakerSettings{FailureThreshold: cfg.Breaker.FailureThreshold,
		CoolDown: cfg.Breaker.CoolDown, HalfOpenProbes: cfg.Breaker.HalfOpenProbes})
	router := app.NewRouter(routes, breakers, cfg.Routing.SendTimeout, log)

	// ---- use cases ----
	signingKey := cfg.UnsubscribeSigningKey
	if signingKey == "" {
		if !local {
			return Module{}, errors.New("UNSUBSCRIBE_SIGNING_KEY is required outside local")
		}
		signingKey = "local-only-unsubscribe-key"
	}
	unsub := app.NewUnsubscriber(cfg.PublicBaseURL, cfg.Email.UnsubscribeMailto, []byte(signingKey))
	// ---- email brand (site config) and advertorials (S279) ----
	links := app.Links{Storefront: cfg.Links.Storefront, SellerCenter: cfg.Links.SellerCenter, ProviderHub: cfg.Links.ProviderHub, StaffConsole: cfg.Links.StaffConsole}
	brand := sitecontent.New(cfg.Brand.SiteConfigURL, cfg.EmailBrand(), &http.Client{Timeout: 5 * time.Second}, log)
	renderer := app.NewRenderer(app.WithBrand(brand))
	promoClient := &http.Client{Timeout: 2 * time.Second}
	promoCfg := promos.Config{SearchURL: cfg.Advertorials.SearchURL, DeliveryRunsURL: cfg.Advertorials.DeliveryRunsURL,
		ContentURL: cfg.Advertorials.ContentURL, CampaignSlot: cfg.Advertorials.CampaignSlot}
	products := promos.NewProducts(promoCfg, promoClient)
	var notifierOpts []app.NotifierOption
	if cfg.Advertorials.Enabled {
		ads := app.NewAdvertorials(app.AdvertorialsConfig{Products: products, Preorders: promos.NewPreorders(promoCfg, promoClient),
			Campaigns: promos.NewCampaigns(promoCfg, promoClient), Links: links, Timeout: cfg.Advertorials.Timeout}, log)
		notifierOpts = append(notifierOpts, app.WithAdvertorials(ads, consentStore))
	}
	notifier := app.NewNotifier(templateStore, renderer, store, unsub, notifierOpts...)
	retry := domain.DefaultRetryPolicy
	if cfg.Dispatcher.MaxAttempts > 0 {
		retry.MaxAttempts = cfg.Dispatcher.MaxAttempts
	}
	if cfg.Dispatcher.BackoffBase > 0 {
		retry.Base = cfg.Dispatcher.BackoffBase
	}
	if cfg.Dispatcher.BackoffMax > 0 {
		retry.Max = cfg.Dispatcher.BackoffMax
	}
	fetcher, err := attachmentFetcher(cfg, log)
	if err != nil {
		return Module{}, fmt.Errorf("attachments: %w", err)
	}
	dispatcher := app.NewDispatcher(app.DispatcherConfig{Batch: cfg.Dispatcher.Batch, Lease: cfg.Dispatcher.Lease,
		PollInterval: cfg.Dispatcher.PollInterval, Concurrency: cfg.Dispatcher.Concurrency, Retry: retry,
		EmailFrom: cfg.Email.From, EmailReplyTo: cfg.Email.ReplyTo, Attachments: fetcher,
		MaxAttachmentBytes: cfg.Attachments.MaxTotalBytes}, store, checker, router, log)
	contacts := jwtcontact.New(localOnly(local, cfg.TestSend.LocalEmail), localOnly(local, cfg.TestSend.LocalPhone))
	templates := app.NewTemplates(templateStore, renderer, router, contacts, cfg.Email.From)
	prefs := app.NewPreferences(consentStore, unsub)
	receipts := app.NewReceipts(store, consentStore, log)
	compliance := app.NewSmsCompliance(consentStore, app.ComplianceTexts{Help: cfg.SMSCompliance.Help,
		Stop: cfg.SMSCompliance.Stop, Start: cfg.SMSCompliance.Start, TextVersion: cfg.SMSCompliance.TextVersion})
	topics, err := app.ResolveTopics(cfg.Kafka.Topics)
	if err != nil {
		return Module{}, fmt.Errorf("config: %w", err)
	}
	registry := prometheus.NewRegistry()
	registry.MustRegister(collectors.NewGoCollector(), collectors.NewProcessCollector(collectors.ProcessCollectorOpts{}))
	failures := newFailureCounter(registry)
	var resolver port.RecipientResolver
	var contactCache port.ContactInvalidator
	if c := recipientResolver(cfg, local, log); c != nil {
		resolver, contactCache = c, c
	}
	samples, err := app.NewTemplateSamples(ctx, links, app.WithSampleAssets(cfg.Brand.AssetBaseURL),
		app.WithSampleProducts(sampleProducts(ctx, products, log)))
	if err != nil {
		return Module{}, fmt.Errorf("template samples: %w", err)
	}
	stockAlerts := app.NewStockAlerts(postgres.NewStockAlertStore(pool), notifier, resolver, links, unsub, log,
		app.WithStockAlertLimits(app.StockAlertLimits{MaxOpen: cfg.StockAlerts.MaxOpen,
			OpenLifetime: cfg.StockAlerts.OpenLifetime, SentKeep: cfg.StockAlerts.SentKeep}))
	audiences := deliveryRunsAudiences(cfg, local, log)
	var preorders port.PreorderAudience
	var locationAudience port.LocationAudience
	if audiences != nil {
		preorders, locationAudience = audiences, audiences
	}
	ingest := app.NewIngest(notifier, app.IngestConfig{Resolver: resolver, Links: links, StockAlerts: stockAlerts,
		Contacts: contactCache, Audience: preorders, Locations: locationAudience, Rules: eventRules(cfg, log)}, log)

	// One failing event must not wedge the consumer: transient errors are retried within bounds, permanent ones (and
	// exhausted ones) go to the failed_event table and the offset moves on.
	eventHandler := app.NewResilientHandler(ingest, postgres.NewFailedEventStore(pool), failures,
		app.RetryPolicy{Attempts: cfg.Kafka.Retry.Attempts, Backoff: cfg.Kafka.Retry.Backoff,
			MaxBackoff: cfg.Kafka.Retry.MaxBackoff, MaxRounds: cfg.Kafka.Retry.MaxRounds}, log)

	twilioV, resendV, sendGridV, err := verifiers(cfg)
	if err != nil {
		return Module{}, err
	}

	// ---- HTTP ----
	var verifier auth.Verifier
	if cfg.Auth.Enabled {
		verifier = auth.NewModuleVerifier(cfg.Auth.Issuer, cfg.Auth.Audience, &http.Client{Timeout: 5 * time.Second})
	}
	if err := auth.RequireVerifier(loader.Env(), verifier); err != nil {
		return Module{}, fmt.Errorf("auth: %w", err)
	}
	openapi, err := Files.ReadFile("api/openapi.yaml")
	if err != nil {
		return Module{}, fmt.Errorf("read openapi: %w", err)
	}
	srv := httpserver.New(httpserver.Options{
		Registry: registry,
		Name:     "Notifications API",
		Addr:     ":" + strconv.Itoa(cfg.Port),
		OpenAPI:  openapi,
		DocsOn:   cfg.DocsEnabled,
		Checks:   []httpserver.ReadinessCheck{readiness{store: store}},
		Logger:   log,
	})
	authMW := auth.Middleware(verifier, false)
	authn := func(h http.Handler) http.Handler { return authMW(contacts.Capture(h)) }
	httpapi.New(httpapi.Deps{Notifier: notifier, Log: app.NewNotificationLog(store), Templates: templates,
		Preferences: prefs, Alerts: app.NewAlertPreferences(postgres.NewAlertPreferenceStore(pool)), Receipts: receipts, Compliance: compliance, Unsubscriber: unsub, StockAlerts: stockAlerts,
		Samples: samples, Twilio: twilioV, Resend: resendV, SendGrid: sendGridV, Logger: log}).Register(srv.Mux(), authn)

	// ---- background workers ----
	var bg module.Background
	bg.GoQuiet(func(ctx context.Context) { brand.Run(ctx, cfg.Brand.Refresh) })
	if cfg.Dispatcher.Enabled {
		bg.GoQuiet(func(ctx context.Context) { _ = dispatcher.Run(ctx) })
	}
	bg.GoQuiet(func(ctx context.Context) { purgeStockAlerts(ctx, stockAlerts, cfg.StockAlerts.PurgeEvery, log) })
	if cfg.Kafka.Enabled {
		bg.GoQuiet(func(ctx context.Context) {
			consume(ctx, cfg.Kafka.Brokers, app.TopicAddresses(topics), eventHandler, log)
		})
	}
	closers.Add(bg.Wait)
	m := module.FromServer(Name, srv, log, loader.Env(), module.Telemetry{OTLPEndpoint: cfg.Telemetry.OTLPEndpoint,
		SampleRatio: cfg.Telemetry.SampleRatio, BestEffort: true}, openapi)
	m.Start = bg.Start
	return m, nil
}

// localClientSecret is identity's local default for the notifications-service client (application-local.yml).
const localClientSecret = "local-notifications-service-secret" //nolint:gosec // local-only default, not a credential

// recipientResolver builds the identity lookup (client credentials + TTL cache). Without it, events that carry only
// user or org ids cannot be delivered, so a missing secret outside local is logged loudly rather than crashing the
// service that also sends OTPs. The cache is also the ContactInvalidator the ingest uses on contact-change events.
func recipientResolver(cfg config.Config, local bool, log *slog.Logger) contactcache.Cache {
	if !cfg.Identity.Enabled {
		log.Warn("identity lookups disabled: only events with addresses in their payload are delivered")
		return nil
	}
	secret := cfg.Identity.ClientSecret
	if secret == "" && local {
		secret = localClientSecret
	}
	if secret == "" {
		log.Error("NOTIFICATIONS_CLIENT_SECRET missing: identity lookups disabled; order, seller and payout events need them")
		return nil
	}
	timeout := cfg.Identity.Timeout
	if timeout <= 0 {
		timeout = 3 * time.Second
	}
	inner := identity.New(identity.Config{BaseURL: cfg.Identity.BaseURL, TokenURL: cfg.Identity.TokenURL,
		ClientID: cfg.Identity.ClientID, ClientSecret: secret, Scopes: []string{"users:read"}},
		&http.Client{Timeout: timeout})
	return contactcache.New(inner, contactcache.Options{TTL: cfg.Identity.CacheTTL, NotFoundTTL: cfg.Identity.NotFoundTTL,
		MaxEntries: cfg.Identity.CacheMax})
}

// eventRules are the platform's event rules, with the run announcements' WhatsApp channel switched on when
// configured (approved templates only: see deliveryRuns.whatsapp in the config).
func eventRules(cfg config.Config, log *slog.Logger) map[string][]app.EventRule {
	rules := maps.Clone(app.DefaultEventRules)
	if !cfg.DeliveryRuns.WhatsApp.Enabled {
		return rules
	}
	log.Info("run announcements go to WhatsApp as templates (deliveryRuns.whatsapp.enabled)")
	maps.Copy(rules, app.RunRulesWithWhatsApp(true))
	return rules
}

// deliveryRunsAudiences builds delivery-runs' audience client (pre-order windows and locations) with the identity
// client's credentials. Without it, pre-order announcements, reminders and last calls and run announcements reach
// nobody (buyers still get closed / out for delivery).
func deliveryRunsAudiences(cfg config.Config, local bool, log *slog.Logger) deliveryruns.Audiences {
	if !cfg.DeliveryRuns.Enabled {
		log.Warn("delivery-runs audience disabled: pre-order announcements, reminders and last calls are not sent")
		return nil
	}
	secret := cfg.Identity.ClientSecret
	if secret == "" && local {
		secret = localClientSecret
	}
	if secret == "" {
		log.Error("NOTIFICATIONS_CLIENT_SECRET missing: pre-order audiences disabled")
		return nil
	}
	timeout := cfg.DeliveryRuns.Timeout
	if timeout <= 0 {
		timeout = 5 * time.Second
	}
	return deliveryruns.New(deliveryruns.Config{BaseURL: cfg.DeliveryRuns.BaseURL, TokenURL: cfg.Identity.TokenURL,
		ClientID: cfg.Identity.ClientID, ClientSecret: secret}, &http.Client{Timeout: timeout})
}

// attachmentFetcher builds the email attachment fetcher (signed media links, allow-listed hosts, size limit). When
// attachments are disabled, emails carry only the link their template renders.
func attachmentFetcher(cfg config.Config, log *slog.Logger) (port.AttachmentFetcher, error) {
	a := cfg.Attachments
	if !a.Enabled {
		log.Info("email attachments disabled: documents are sent as links")
		return nil, nil
	}
	timeout := a.Timeout
	if timeout <= 0 {
		timeout = 10 * time.Second
	}
	f, err := mediafetch.New(mediafetch.Config{MediaBaseURL: a.MediaBaseURL, AllowedHosts: a.AllowedHosts,
		MaxBytes: a.MaxBytes}, &http.Client{Timeout: timeout})
	if err != nil {
		return nil, fmt.Errorf("fetcher: %w", err)
	}
	return f, nil
}

func localOnly(local bool, v string) string {
	if local {
		return v
	}
	return ""
}

// verifiers builds the webhook signature verifiers. Outside local, webhooks.verify must be true; a webhook whose
// secret is missing is disabled (503) rather than left open.
func verifiers(cfg config.Config) (webhooksig.Verifier, webhooksig.Verifier, webhooksig.Verifier, error) {
	if !cfg.Webhooks.Verify {
		allow := webhooksig.NewAllowAll()
		return allow, allow, allow, nil
	}
	var tw, rs, sg webhooksig.Verifier
	if cfg.Providers.Twilio.AuthToken != "" {
		tw = webhooksig.NewTwilio(cfg.Providers.Twilio.AuthToken, cfg.PublicBaseURL)
	}
	if cfg.Webhooks.ResendSecret != "" {
		v, err := webhooksig.NewSvix(cfg.Webhooks.ResendSecret)
		if err != nil {
			return nil, nil, nil, fmt.Errorf("resend webhook: %w", err)
		}
		rs = v
	}
	if cfg.Webhooks.SendGridPublicKey != "" {
		v, err := webhooksig.NewSendGrid(cfg.Webhooks.SendGridPublicKey)
		if err != nil {
			return nil, nil, nil, fmt.Errorf("sendgrid webhook: %w", err)
		}
		sg = v
	}
	return tw, rs, sg, nil
}

// purgeStockAlerts deletes back-in-stock alerts past their retention (open ones after openLifetime, sent ones after
// sentKeep) at start-up and then every interval (default hourly).
func purgeStockAlerts(ctx context.Context, alerts app.StockAlerts, every time.Duration, log *slog.Logger) {
	if every <= 0 {
		every = time.Hour
	}
	run := func() {
		n, err := alerts.Purge(ctx)
		switch {
		case err != nil && ctx.Err() == nil:
			log.ErrorContext(ctx, "stock alert purge failed", "error", err)
		case n > 0:
			log.InfoContext(ctx, "stock alerts purged", "deleted", n)
		}
	}
	run()
	t := time.NewTicker(every)
	defer t.Stop()
	for {
		select {
		case <-ctx.Done():
			return
		case <-t.C:
			run()
		}
	}
}

// failureCounter counts events set aside by the consumer: notifications_events_failed_total{reason}.
type failureCounter struct{ failed *prometheus.CounterVec }

var _ port.FailureCounter = failureCounter{}

func newFailureCounter(reg *prometheus.Registry) port.FailureCounter {
	c := prometheus.NewCounterVec(prometheus.CounterOpts{Name: "notifications_events_failed_total",
		Help: "Consumed events set aside in failed_event (offset committed) by reason."}, []string{"reason"})
	reg.MustRegister(c)
	for _, r := range []string{app.ReasonUpstreamClientError, app.ReasonRejected, app.ReasonRetriesExhausted} {
		c.WithLabelValues(r) // export zero so rate() and absent() alerts work before the first failure
	}
	return failureCounter{failed: c}
}

func (f failureCounter) EventFailed(reason string) { f.failed.WithLabelValues(reason).Inc() }

// consume runs the Kafka consumer group. The handler absorbs per-event failures (see app.NewResilientHandler); what
// still stops the consumer is infrastructure: Kafka errors, or a transient failure still within its retry rounds. Then
// the consumer is closed and recreated so the group resumes from the last committed offset and the event is redelivered.
func consume(ctx context.Context, brokers, topics []string, h events.Handler, log *slog.Logger) {
	backoff := time.Second
	log.InfoContext(ctx, "consuming", "group", app.ConsumerGroup, "topics", topics)
	for ctx.Err() == nil {
		c, err := events.NewKafkaConsumer(brokers, app.ConsumerGroup, topics...)
		if err == nil {
			err = c.Run(ctx, h)
			c.Close()
			if err == nil {
				return
			}
		}
		log.ErrorContext(ctx, "kafka consumer stopped; restarting", "error", err, "in", backoff)
		select {
		case <-ctx.Done():
			return
		case <-time.After(backoff):
		}
		backoff = min(backoff*2, time.Minute)
	}
}

type readiness struct{ store port.NotificationStore }

func (readiness) Name() string { return "postgres" }
func (r readiness) Check(ctx context.Context) error {
	if err := r.store.Ping(ctx); err != nil {
		return fmt.Errorf("ping: %w", err)
	}
	return nil
}

// sampleProducts takes real catalog products (with photos) for the template previews, best-effort: without
// search, the previews use the hosted placeholder photo.
func sampleProducts(ctx context.Context, catalog port.ProductCatalog, log *slog.Logger) []app.SampleProduct {
	if catalog == nil {
		return nil
	}
	ctx, cancel := context.WithTimeout(ctx, 3*time.Second)
	defer cancel()
	found, err := catalog.Related(ctx, "", "us", 12)
	if err != nil {
		log.Info("template previews use placeholder photos: search unavailable", "error", err)
		return nil
	}
	out := make([]app.SampleProduct, 0, len(found))
	for _, p := range found {
		out = append(out, app.SampleProduct{Atin: p.Atin, Title: p.Title, ImageURL: p.ImageURL, PriceMinor: p.PriceMinor})
	}
	return out
}
