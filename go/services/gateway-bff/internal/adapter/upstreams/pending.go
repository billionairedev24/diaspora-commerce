package upstreams

import (
	"context"
	"encoding/json"
	"net/http"
	"net/url"
	"strconv"
	"strings"
	"time"

	"github.com/billionairedev24/diaspora-commerce/go/services/gateway-bff/internal/adapter/httpclient"
	"github.com/billionairedev24/diaspora-commerce/go/services/gateway-bff/internal/domain"
	"github.com/billionairedev24/diaspora-commerce/go/services/gateway-bff/internal/port"
)

// ---------------------------------------------------------------- content (contracts/openapi/content.yaml)

type contentImpl struct {
	c       httpclient.Client
	cache   port.Cache
	ceiling time.Duration
}

var _ port.ContentClient = (*contentImpl)(nil)

// NewContent returns the content-service client. Site config, placements and eligibility are cached for the
// upstream's max-age (capped by ceiling) — they are public and keyed by market/ZIP, never by user.
func NewContent(c httpclient.Client, cache port.Cache, ceiling time.Duration) port.ContentClient {
	return &contentImpl{c: c, cache: cache, ceiling: ceiling}
}

func (k *contentImpl) ttl(h http.Header) time.Duration { return ttlFor(h, k.ceiling, k.ceiling) }

type siteConfigEntry struct {
	Config       port.ContentSiteConfig `json:"config"`
	CacheControl string                 `json:"cacheControl"`
}

func (k *contentImpl) SiteConfig(ctx context.Context) (port.ContentSiteConfig, error) {
	e, err := cached(k.cache, "content:site-config", func() (siteConfigEntry, http.Header, error) {
		var cfg port.ContentSiteConfig
		res, err := call(ctx, k.c, httpclient.Request{Path: "/v1/site-config"}, &cfg)
		if err != nil {
			return siteConfigEntry{}, nil, err
		}
		return siteConfigEntry{Config: cfg, CacheControl: res.Header.Get("Cache-Control")}, res.Header, nil
	}, k.ttl)
	if err != nil {
		return port.ContentSiteConfig{}, err
	}
	e.Config.CacheControl = e.CacheControl
	return e.Config, nil
}

// servedPlacement is content's ServedPlacement: the slot decides the payload shape (JSON Schemas in content's slot
// catalogue: announcement_bar, hero_carousel, home_tiles, display_banner, home_product_row).
type servedPlacement struct {
	ID         string          `json:"id"`
	Slot       string          `json:"slot"`
	Priority   int             `json:"priority"`
	Label      string          `json:"label"`
	Advertiser string          `json:"advertiser"`
	Payload    json.RawMessage `json:"payload"`
}

func (k *contentImpl) Placements(ctx context.Context, market, zip string) (domain.Placements, error) {
	return cached(k.cache, "content:placements:"+market+":"+zip, func() (domain.Placements, http.Header, error) {
		var out struct {
			Placements []servedPlacement `json:"placements"`
		}
		q := url.Values{"market": {market}, "device": {"DESKTOP"}}
		if zip != "" {
			q.Set("zip", zip)
		}
		res, err := call(ctx, k.c, httpclient.Request{Path: "/v1/placements/resolve", Query: q}, &out)
		if err != nil {
			return domain.Placements{}, nil, err
		}
		return placementsFrom(out.Placements), res.Header, nil
	}, k.ttl)
}

// bodySlots are the slots whose placements make up the home page body, composed by priority in the gateway.
var bodySlots = map[string]bool{"home_product_row": true, "display_banner": true, "home_brand_banner": true, "home_sponsored_products": true,
	"home_ad_row": true, "home_advertorial": true, "home_block": true}

// placementsFrom maps slot payloads onto the home page shapes; payloads that do not decode are skipped.
func placementsFrom(in []servedPlacement) domain.Placements {
	var p domain.Placements
	for _, sp := range in {
		if bodySlots[sp.Slot] {
			p.Body = append(p.Body, domain.BodyPlacement{ID: sp.ID, Slot: sp.Slot, Priority: sp.Priority, Advertiser: sp.Advertiser, Payload: sp.Payload})
		}
		if sp.Slot == "rail_fill" {
			p.RailFill = append(p.RailFill, domain.BodyPlacement{ID: sp.ID, Slot: sp.Slot, Priority: sp.Priority, Advertiser: sp.Advertiser, Payload: sp.Payload})
		}
		switch sp.Slot {
		case "announcement_bar":
			var a domain.Announcement
			if json.Unmarshal(sp.Payload, &a) == nil && a.Text != "" {
				a.ID = sp.ID
				if a.Style != "ticker" && a.Style != "popup" {
					a.Style = "bar"
				}
				p.Announcements = append(p.Announcements, a)
			}
		case "hero_carousel":
			var h domain.HeroSlide
			if json.Unmarshal(sp.Payload, &h) == nil && h.Title != "" {
				h.ID = sp.ID
				if h.Label == "" {
					h.Label = "AfroTransact"
				}
				p.Hero = append(p.Hero, h)
			}
		case "home_tiles":
			var t domain.Tile
			if json.Unmarshal(sp.Payload, &t) == nil && t.Title != "" {
				t.ID = sp.ID
				p.Tiles = append(p.Tiles, t)
			}
		case "display_banner":
			var b struct {
				Position   string  `json:"position"`
				Advertiser string  `json:"advertiser"`
				Title      string  `json:"title"`
				Sub        string  `json:"sub"`
				CTA        string  `json:"cta"`
				Href       string  `json:"href"`
				ImageURL   *string `json:"imageUrl"`
			}
			if json.Unmarshal(sp.Payload, &b) == nil && b.Title != "" {
				adv := b.Advertiser
				if adv == "" {
					adv = sp.Advertiser
				}
				p.Banners = append(p.Banners, domain.Banner{ID: sp.ID, Slot: b.Position, Advertiser: adv, Title: b.Title, Sub: b.Sub,
					CTA: b.CTA, Href: b.Href, ImageURL: b.ImageURL})
			}
		case "home_product_row", "checkout_cross_sell":
			var r struct {
				Title string   `json:"title"`
				Href  string   `json:"href"`
				Query string   `json:"query"`
				SKUs  []string `json:"skus"`
				// Optional rule (see domain.RailSource): near-you, deliverable-fast, community, ...
				Kind       string `json:"kind"`
				Department string `json:"department"`
				MaxDays    int    `json:"maxDays"`
				Community  string `json:"community"`
				MinItems   int    `json:"minItems"`
			}
			if json.Unmarshal(sp.Payload, &r) == nil && r.Title != "" {
				src := domain.RailSource{Kind: "search", Query: r.Query, Limit: 24}
				if r.Kind != "" {
					src = domain.RailSource{Kind: r.Kind, Query: r.Query, Department: r.Department, MaxDays: r.MaxDays, Community: r.Community, Limit: 24}
				}
				if len(r.SKUs) > 0 {
					src = domain.RailSource{Kind: "atins", ATINs: r.SKUs, Limit: 24}
				}
				rp := domain.RailPlacement{ID: sp.ID, Title: r.Title, Href: r.Href, Source: src, MinItems: r.MinItems}
				if sp.Slot == "checkout_cross_sell" {
					rp.Source.Limit = 12
					p.CheckoutCrossSell = append(p.CheckoutCrossSell, rp)
				} else {
					p.Rails = append(p.Rails, rp)
				}
			}
		}
	}
	return p
}

func (k *contentImpl) RecordPlacementEvent(ctx context.Context, placementID, kind string) error {
	_, err := call(ctx, k.c, httpclient.Request{Method: http.MethodPost, Path: "/v1/placements/" + url.PathEscape(placementID) + "/events",
		JSON: map[string]string{"kind": kind}}, nil)
	return err
}

func (k *contentImpl) Subscribe(ctx context.Context, email string) (string, error) {
	var out struct {
		Status string `json:"status"`
	}
	_, err := call(ctx, k.c, httpclient.Request{Method: http.MethodPost, Path: "/v1/newsletter/subscriptions",
		JSON: map[string]string{"email": email, "source": "storefront"}}, &out)
	return out.Status, err
}

func (k *contentImpl) Jobs(ctx context.Context) ([]domain.Job, error) {
	var out struct {
		Jobs []struct {
			domain.Job
			Status string `json:"status"`
		} `json:"jobs"`
	}
	if _, err := call(ctx, k.c, httpclient.Request{Path: "/v1/careers/jobs"}, &out); err != nil {
		return nil, err
	}
	jobs := make([]domain.Job, 0, len(out.Jobs))
	for _, j := range out.Jobs {
		if j.Status == "" || j.Status == "OPEN" {
			jobs = append(jobs, j.Job)
		}
	}
	return jobs, nil
}

func (k *contentImpl) Apply(ctx context.Context, jobID string, a domain.JobApplication) (domain.ApplicationReceipt, error) {
	var out domain.ApplicationReceipt
	_, err := call(ctx, k.c, httpclient.Request{Method: http.MethodPost, Path: "/v1/careers/jobs/" + url.PathEscape(jobID) + "/applications", JSON: a}, &out)
	if out.JobID == "" {
		out.JobID = jobID
	}
	return out, err
}

func (k *contentImpl) Eligibility(ctx context.Context, country, state, zip, city string) (domain.MarketEligibility, error) {
	return cached(k.cache, "content:eligibility:"+country+":"+state+":"+zip+":"+strings.ToLower(city), func() (domain.MarketEligibility, http.Header, error) {
		var out domain.MarketEligibility
		q := url.Values{"country": {country}}
		if state != "" {
			q.Set("state", state)
		}
		if zip != "" {
			q.Set("zip", zip)
		}
		if city != "" {
			q.Set("city", city)
		}
		res, err := call(ctx, k.c, httpclient.Request{Path: "/v1/markets/eligibility", Query: q}, &out)
		if err != nil {
			return out, nil, err
		}
		return out, res.Header, nil
	}, k.ttl)
}

func (k *contentImpl) MarketCountry(ctx context.Context, code string) (domain.MarketCountry, error) {
	cc := strings.ToUpper(strings.TrimSpace(code))
	if cc == "" {
		cc = "US"
	}
	return cached(k.cache, "content:market-country:"+cc, func() (domain.MarketCountry, http.Header, error) {
		var out domain.MarketCountry
		res, err := call(ctx, k.c, httpclient.Request{Path: "/v1/markets/countries/" + url.PathEscape(cc)}, &out)
		if err != nil {
			return out, nil, err
		}
		return out, res.Header, nil
	}, k.ttl)
}

// ---------------------------------------------------------------- payments (planned paths)

type paymentsImpl struct{ c httpclient.Client }

var _ port.PaymentsClient = (*paymentsImpl)(nil)

// NewPayments returns the payments client (saved payment methods and SetupIntents of the token's customer).
func NewPayments(c httpclient.Client) port.PaymentsClient { return &paymentsImpl{c: c} }

func (p *paymentsImpl) PaymentMethods(ctx context.Context, bearer string) (port.Wallet, error) {
	var out port.Wallet
	_, err := call(ctx, p.c, httpclient.Request{Path: "/v1/customers/me/payment-methods", Bearer: bearer, UserBearer: true}, &out)
	return out, err
}

func (p *paymentsImpl) SetupIntent(ctx context.Context, bearer string) (domain.SetupIntent, error) {
	var out domain.SetupIntent
	_, err := call(ctx, p.c, httpclient.Request{Method: http.MethodPost, Path: "/v1/customers/me/setup-intents", Bearer: bearer, UserBearer: true}, &out)
	return out, err
}

func (p *paymentsImpl) DeletePaymentMethod(ctx context.Context, bearer, id string) error {
	_, err := call(ctx, p.c, httpclient.Request{Method: http.MethodDelete, Path: "/v1/customers/me/payment-methods/" + url.PathEscape(id), Bearer: bearer, UserBearer: true}, nil)
	return err
}

// ---------------------------------------------------------------- promise (planned)

type promiseImpl struct{ c httpclient.Client }

var _ port.PromiseClient = (*promiseImpl)(nil)

// NewPromise returns the promise client (POST /v1/promises {destinationZip, offers} → {promises}).
func NewPromise(c httpclient.Client) port.PromiseClient { return &promiseImpl{c: c} }

// noPromiseImpl is the promise client of a deployment without the promise service: it makes no call and knows no
// dates, so every package is shown without one (never an invented date).
type noPromiseImpl struct{}

var _ port.PromiseClient = noPromiseImpl{}

// NewNoPromise returns the promise client used when upstreams.promise.disabled is set (PROMISE_DISABLED=true).
func NewNoPromise() port.PromiseClient { return noPromiseImpl{} }

func (noPromiseImpl) Promises(context.Context, string, []port.PromiseOffer) ([]port.PromiseQuote, error) {
	return nil, nil
}

func (p *promiseImpl) Promises(ctx context.Context, zip string, offers []port.PromiseOffer) ([]port.PromiseQuote, error) {
	var out struct {
		Promises []port.PromiseQuote `json:"promises"`
	}
	if _, err := call(ctx, p.c, httpclient.Request{Method: http.MethodPost, Path: "/v1/promises", RetryUnsafe: true,
		JSON: map[string]any{"destinationZip": zip, "offers": offers}}, &out); err != nil {
		return nil, err
	}
	return out.Promises, nil
}

// ---------------------------------------------------------------- orders (planned)

type ordersImpl struct{ c httpclient.Client }

var _ port.OrdersClient = (*ordersImpl)(nil)

// NewOrders returns the orders client (orders of the token's customer, checkout, shipment cancel, returns).
func NewOrders(c httpclient.Client) port.OrdersClient { return &ordersImpl{c: c} }

func (o *ordersImpl) List(ctx context.Context, bearer, cursor string, limit int) (domain.Page[domain.OrderSummary], error) {
	q := url.Values{"customer": {"me"}, "limit": {strconv.Itoa(limit)}}
	if cursor != "" {
		q.Set("cursor", cursor)
	}
	res, err := call(ctx, o.c, httpclient.Request{Path: "/v1/orders", Query: q, Bearer: bearer, UserBearer: true}, nil)
	if err != nil {
		return domain.Page[domain.OrderSummary]{}, err
	}
	items, next, err := itemsOf[domain.OrderSummary](res.Body)
	return domain.Page[domain.OrderSummary]{Items: items, NextCursor: next}, err
}

func (o *ordersImpl) Place(ctx context.Context, bearer, key string, req domain.PlaceOrderRequest, lines []port.OrderLine) (port.PlaceOrderResult, error) {
	body := map[string]any{"addressId": req.AddressID, "deliverySelections": req.DeliverySelections, "lines": lines,
		"gift": req.Gift}
	if req.PaymentMethodID != "" {
		body["paymentMethodId"] = req.PaymentMethodID
	}
	if req.Wallet != "" {
		body["wallet"] = req.Wallet
	}
	if code := strings.TrimSpace(req.CouponCode); code != "" {
		body["couponCode"] = code
	}
	if a := req.Attribution.Clean(); a != nil {
		body["attribution"] = a
	}
	var out domain.OrderConfirmation
	res, err := call(ctx, o.c, httpclient.Request{Method: http.MethodPost, Path: "/v1/orders", Bearer: bearer, UserBearer: true, JSON: body,
		Header: http.Header{"Idempotency-Key": {key}}, RetryUnsafe: true}, &out)
	if err != nil {
		return port.PlaceOrderResult{}, err
	}
	return port.PlaceOrderResult{Status: res.Status, Confirmation: out}, nil
}

func (o *ordersImpl) CancelShipment(ctx context.Context, bearer, order, shipment string) (domain.OrderSummary, error) {
	var out domain.OrderSummary
	_, err := call(ctx, o.c, httpclient.Request{Method: http.MethodPost, Bearer: bearer, UserBearer: true,
		Path: "/v1/orders/" + url.PathEscape(order) + "/shipments/" + url.PathEscape(shipment) + "/cancel"}, &out)
	return out, err
}

// ---------------------------------------------------------------- notifications (contracts/openapi/notifications.yaml)

type notificationsImpl struct{ c httpclient.Client }

var _ port.NotificationsClient = (*notificationsImpl)(nil)

// NewNotifications returns the notifications client for back-in-stock alerts (POST/GET /v1/stock-alerts,
// DELETE /v1/stock-alerts/{atin}), always with the shopper's own token.
func NewNotifications(c httpclient.Client) port.NotificationsClient { return &notificationsImpl{c: c} }

func (n *notificationsImpl) SubscribeStockAlert(ctx context.Context, bearer string, in port.StockAlertInput) error {
	// 201 armed, 200 already active: both succeed.
	_, err := call(ctx, n.c, httpclient.Request{Method: http.MethodPost, Path: "/v1/stock-alerts", Bearer: bearer, UserBearer: true, JSON: in}, nil)
	return err
}

func (n *notificationsImpl) SubscribeGuestStockAlert(ctx context.Context, serviceToken string, in port.GuestStockAlertInput) error {
	_, err := call(ctx, n.c, httpclient.Request{Method: http.MethodPost, Path: "/v1/stock-alerts/guest", Bearer: serviceToken, JSON: in}, nil)
	return err
}

func (n *notificationsImpl) StockAlerts(ctx context.Context, bearer string) ([]port.StockAlert, error) {
	res, err := call(ctx, n.c, httpclient.Request{Path: "/v1/stock-alerts", Bearer: bearer, UserBearer: true}, nil)
	if err != nil {
		return nil, err
	}
	items, _, err := itemsOf[port.StockAlert](res.Body)
	return items, err
}

func (n *notificationsImpl) RemoveStockAlert(ctx context.Context, bearer, atin string) error {
	_, err := call(ctx, n.c, httpclient.Request{Method: http.MethodDelete, Path: "/v1/stock-alerts/" + url.PathEscape(atin), Bearer: bearer, UserBearer: true}, nil)
	return err
}

// ---------------------------------------------------------------- legal & privacy center (content)

func (k *contentImpl) LegalIndex(ctx context.Context) (domain.LegalIndex, error) {
	return cached(k.cache, "content:legal:index", func() (domain.LegalIndex, http.Header, error) {
		var out domain.LegalIndex
		res, err := call(ctx, k.c, httpclient.Request{Path: "/v1/legal"}, &out)
		if err != nil {
			return out, nil, err
		}
		return out, res.Header, nil
	}, k.ttl)
}

func (k *contentImpl) LegalDocument(ctx context.Context, key, version, locale string) (domain.LegalPage, error) {
	path := "/v1/legal/" + url.PathEscape(key)
	if version != "" {
		path += "/versions/" + url.PathEscape(version)
	}
	return cached(k.cache, "content:legal:"+key+":"+version+":"+locale, func() (domain.LegalPage, http.Header, error) {
		var out domain.LegalPage
		res, err := call(ctx, k.c, httpclient.Request{Path: path, Query: url.Values{"locale": {locale}}}, &out)
		if err != nil {
			return out, nil, err
		}
		return out, res.Header, nil
	}, k.ttl)
}

func (k *contentImpl) HelpArticles(ctx context.Context, q domain.HelpQuery) (domain.HelpArticlePage, error) {
	v := url.Values{}
	if q.Topic != "" {
		v.Set("topic", q.Topic)
	}
	if q.Q != "" {
		v.Set("q", q.Q)
	}
	if q.Cursor != "" {
		v.Set("cursor", q.Cursor)
	}
	if q.Limit > 0 {
		v.Set("limit", strconv.Itoa(q.Limit))
	}
	return cached(k.cache, "content:help:list:"+v.Encode(), func() (domain.HelpArticlePage, http.Header, error) {
		var out domain.HelpArticlePage
		res, err := call(ctx, k.c, httpclient.Request{Path: "/v1/help/articles", Query: v}, &out)
		if err != nil {
			return out, nil, err
		}
		return out, res.Header, nil
	}, k.ttl)
}

func (k *contentImpl) HelpArticle(ctx context.Context, slug string) (domain.HelpArticle, error) {
	return cached(k.cache, "content:help:article:"+slug, func() (domain.HelpArticle, http.Header, error) {
		var out domain.HelpArticle
		res, err := call(ctx, k.c, httpclient.Request{Path: "/v1/help/articles/" + url.PathEscape(slug)}, &out)
		if err != nil {
			return out, nil, err
		}
		return out, res.Header, nil
	}, k.ttl)
}

func (k *contentImpl) CookiePolicy(ctx context.Context) (domain.CookiePolicy, error) {
	return cached(k.cache, "content:cookie-policy", func() (domain.CookiePolicy, http.Header, error) {
		var out domain.CookiePolicy
		res, err := call(ctx, k.c, httpclient.Request{Path: "/v1/consent/cookie-policy"}, &out)
		if err != nil {
			return out, nil, err
		}
		return out, res.Header, nil
	}, k.ttl)
}

func (k *contentImpl) RecordConsent(ctx context.Context, in port.ContentConsent) (domain.ConsentRecord, error) {
	var out domain.ConsentRecord
	req := httpclient.Request{Method: http.MethodPost, Path: "/v1/consent/records", JSON: in}
	if in.GPC {
		req.Header = http.Header{"Sec-GPC": {"1"}}
	}
	_, err := call(ctx, k.c, req, &out)
	return out, err
}

func (k *contentImpl) SubmitPrivacyRequest(ctx context.Context, bearer string, in domain.PrivacyRequest) (domain.PrivacyRequestReceipt, error) {
	var out domain.PrivacyRequestReceipt
	_, err := call(ctx, k.c, httpclient.Request{Method: http.MethodPost, Path: "/v1/privacy/requests", JSON: in, Bearer: bearer, UserBearer: true}, &out)
	return out, err
}
