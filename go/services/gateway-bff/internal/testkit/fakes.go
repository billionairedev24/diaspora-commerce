package testkit

import (
	"crypto/rand"
	"crypto/rsa"
	"crypto/sha256"
	"encoding/base64"
	"encoding/json"
	"fmt"
	"math/big"
	"net/http"
	"net/http/httptest"
	"net/url"
	"slices"
	"strconv"
	"strings"
	"sync"
	"time"

	"github.com/golang-jwt/jwt/v5"

	"github.com/billionairedev24/diaspora-commerce/go/pkg/auth"
)

// Variant is a fake sellable variant.
type Variant struct {
	ATIN       string
	Options    map[string]string
	PriceMinor int64
	Stock      int
}

// Product is a fake live catalog product.
type Product struct {
	ATIN        string
	Title       string
	OwnerKind   string // PLATFORM | SELLER
	SellerOrgID string
	SellerName  string
	CategoryID  string
	Attributes  map[string]string
	Variants    []Variant
	// SizeChart is the chart the public page shows (fashion).
	SizeChart map[string]any
}

// Fixture products: low stock (platform), a seller product with an in-stock and a sold-out variant, and a sold-out
// platform product.
func defaultProducts() []Product {
	return []Product{
		{ATIN: "ATJOLLOF01", Title: "Jollof Seasoning", OwnerKind: "PLATFORM", SellerOrgID: "org_afrotransact_retail",
			SellerName: "AfroTransact Retail", CategoryID: "cat-spices", Attributes: map[string]string{"brand": "Mama's",
				"bullets": "Smoky tomato blend\nNo MSG", "community": "Nigerian"},
			Variants: []Variant{{ATIN: "ATJOLLOFV1", Options: map[string]string{"Size": "6 oz"}, PriceMinor: 599, Stock: 3}}},
		{ATIN: "ATSHEA0001", Title: "Raw Shea Butter", OwnerKind: "SELLER", SellerOrgID: "org_kente", SellerName: "Kente Naturals",
			CategoryID: "cat-skin", Attributes: map[string]string{"brand": "Kente"},
			Variants: []Variant{{ATIN: "ATSHEAV001", Options: map[string]string{"Size": "8 oz"}, PriceMinor: 1250, Stock: 40},
				{ATIN: "ATSHEAV002", Options: map[string]string{"Size": "16 oz"}, PriceMinor: 2000, Stock: 0}}},
		{ATIN: "ATGARI0001", Title: "Ijebu Garri", OwnerKind: "PLATFORM", SellerOrgID: "org_afrotransact_retail",
			SellerName: "AfroTransact Retail", CategoryID: "cat-grains", Attributes: map[string]string{"unit": "2 lb bag"},
			Variants: []Variant{{ATIN: "ATGARIV001", PriceMinor: 899, Stock: 0}}},
		{ATIN: SizedProductATIN, Title: "Adire Wrap Dress, Puff Sleeve", OwnerKind: "SELLER", SellerOrgID: "org_adire",
			SellerName: "Adire Lagos", CategoryID: "cat-dresses", Attributes: map[string]string{"brand": "Adire Lagos"},
			Variants: []Variant{
				{ATIN: "ATADIREV01", Options: map[string]string{"Size": "S", "Color": "Indigo adire"}, PriceMinor: 8900, Stock: 6},
				{ATIN: "ATADIREV02", Options: map[string]string{"Size": "UK 12", "Color": "Indigo adire"}, PriceMinor: 8900, Stock: 4},
				{ATIN: "ATADIREV03", Options: map[string]string{"Size": "Free size", "Color": "Ankara blue print"}, PriceMinor: 9400, Stock: 0}},
			SizeChart: sizedProductChart()},
	}
}

var categories = []map[string]string{
	{"id": "cat-spices", "name": "Spices", "path": "Groceries › Spices"},
	{"id": "cat-skin", "name": "Skin care", "path": "Beauty › Skin care"},
	{"id": "cat-grains", "name": "Grains", "path": "Groceries › Grains"},
}

type cartLine struct {
	atin  string
	qty   int
	offer string
}

type fakeCart struct {
	lines []cartLine
	saved []cartLine
	// preorder is the pre-order fulfilment chosen with PUT /v1/cart/preorder-fulfilment (DOOR | PICKUP); once set,
	// the first package is presented as the window's pre-order package.
	preorder string
}

// Options choose which pending upstreams the fake serves (others answer 404 for every route, like a service not
// built yet).
type Options struct {
	Content  bool
	Payments bool
	Promise  bool
	// Offers serves the offers service's public reads (buy boxes, other sellers, offer lookup).
	Offers bool
	// Notifications serves back-in-stock alerts.
	Notifications bool
	// SellerPending serves the seller-side routes of services still being built (orders, bookings) so their
	// mapping can be tested; without it they answer 404 like a service that does not exist yet.
	SellerPending bool
	// SellerPublishableKey is the Stripe publishable key the BFF hands to Connect.js for the onboarding wizard.
	SellerPublishableKey string
	// SellerNoPageAddress makes the seller's and the provider's business page have no address yet (it is made when the payout
	// account is set up), the state in which the store page preview must still work.
	SellerNoPageAddress bool
	// SellerSelfShipping turns on the staff switch for sellers who ship themselves in the fake orders service (off by default,
	// like the platform default): off, the seller's setting says not available and a change is refused with 409.
	SellerSelfShipping bool
}

// Upstreams is one httptest server playing every upstream the BFF calls.
type Upstreams struct {
	Server   *httptest.Server
	ClientID string
	Secret   string

	mu        sync.Mutex
	products  []Product
	carts     map[string]*fakeCart
	codes     map[string]issuedCode
	refresh   map[string]string // refresh token → subject
	revoked   []string
	addresses map[string][]map[string]any
	key       *rsa.PrivateKey
	// AccessTTL is the lifetime of issued access tokens.
	AccessTTL time.Duration
	// Calls counts requests per "METHOD path" (tests assert retries and caching).
	Calls map[string]int
	// actingAs is the X-Acting-As header of the last request with a bearer token per "METHOD path".
	actingAs map[string]string
	// AssistantCalls records the seller assistant's model calls.
	AssistantCalls []AssistantCall
	// LastSizeChartBody is the body of the last size chart create or edit catalog received; LastSizeChartQuery the query of
	// the last list or upload.
	LastSizeChartBody  map[string]any
	LastSizeChartQuery url.Values
	// selfShipEnabled and selfShipCharge are the seller's own shipping setting in the fake orders service.
	selfShipEnabled bool
	selfShipCharge  int64
	// FailInventory makes inventory answer 503.
	FailInventory bool
	opts          Options
	// MemberOrgs are the organisations of every signed-in member; ActiveOrgID is identity's active org.
	MemberOrgs  []MemberOrg
	ActiveOrgID string
	// StaffSubjects are signed-in users whose token says pt STAFF with staff roles and permissions (a staff or platform
	// admin account shopping on the storefront). CartOwners and CheckoutCustomers record, per request, the cart key and
	// the customer id the cart and orders fakes resolved for the caller.
	StaffSubjects     []string
	CartOwners        []string
	CheckoutCustomers []string
	// GuestStockAlerts records what notifications received on POST /v1/stock-alerts/guest (service token required).
	GuestStockAlerts []map[string]string
	// ServiceTokenRequests records the scopes of client-credentials token requests.
	ServiceTokenRequests []string
	// GeoAutocompleteQueries are the query strings geo's autocomplete received; GeoResolves "id?query" per resolve.
	GeoAutocompleteQueries []url.Values
	GeoResolves            []string
	// LastClientIP is the clientIp identity's first-party API last received.
	LastClientIP string
	tickets      map[string]string
	// AccessDeniedMatrix makes identity's module matrix answer 403 (like for org members without access:read).
	AccessDeniedMatrix bool
	// AccountHealthForbidden makes seller-service's account health answer 403 (members other than owner and finance).
	AccountHealthForbidden bool
	seller                 *sellerState
	// MemberRoles are identity's roles for every member (default account.customer); ApplicantRoles records
	// POST /v1/me/roles/{seller|provider}-applicant; Application is the seller service's application of the caller
	// (nil: the fixed INFO_REQUESTED application); LastPrefill is the last start-application prefill.
	MemberRoles []string
	// NoApplication makes GET /v1/applications/me answer 404 until an application is started.
	NoApplication bool
	// SellerTruth is the seller service's state of organisations identity's POST /v1/orgs/{id}/sync repairs from:
	// syncing one puts it into MemberOrgs (and makes it the active organisation when there is none). Absent: 404.
	SellerTruth map[string]MemberOrg
	// DefaultAddresses is the address book of members who saved none themselves.
	DefaultAddresses []map[string]any
	ApplicantRoles   []string
	Application      map[string]any
	LastPrefill      map[string]any
	// StepBodies records the seller service's step saves (PUT /v1/applications/me/steps/{step}) by step;
	// StripeLocalTest makes account sessions come from the seller service's local stand-in;
	// LastUploadPurpose is media's last upload purpose.
	StepBodies      map[string]map[string]any
	StripeLocalTest bool
	// PlanFeeCollectionOff makes the seller service answer 409 to plan fee collection changes (S298 kill switch off).
	PlanFeeCollectionOff bool
	LastUploadPurpose    string
	// LastImageUpload is the whole body of media's last POST /v1/uploads (slot, title, brand, productTypeCode reach it, S388).
	LastImageUpload map[string]any
	// LastCandidateQuery is the body of catalog's last POST /v1/catalog/matches/candidates (query and categoryId only).
	LastCandidateQuery map[string]string
	// LastSizeRequest is the body of catalog's last POST /v1/catalog/matches/size-requests.
	LastSizeRequest map[string]any
	// LastOfferBody is the body of offers' last POST /v1/offers (S382).
	LastOfferBody map[string]any

	// LastProductBody is the body of catalog's last PUT /v1/products/{id}; LastUpload the last bulk upload
	// (name, contentType, mode, productType, uploadedByName, body) — S307/S308.
	LastProductBody map[string]any
	LastUpload      map[string]string
	// LastImportQuery is the raw query of the last bulk template request; LastStockUpload the last stock file upload.
	LastImportQuery string
	LastStockUpload map[string]string
	// PhoneVerified is identity's phoneVerified for every account; LastSignUp is the last POST /v1/accounts body.
	PhoneVerified bool
	LastSignUp    map[string]any
	team          *teamState
	// LastWaitlist is the last delivery-runs POST /v1/public/subscriptions body (pre-order waitlist).
	LastWaitlist map[string]any
	// Last delivery-runs bodies and queries of the run-alert routes (S262, S263) and the advertorial events counted.
	LastRunUnsubscribe, LastRunSubscribeMine, LastRunVisit map[string]any
	LastRunUnsubscribeMine                                 []string
	LastAdvertorialQuery                                   url.Values
	AdvertorialEvents                                      []string
	// AdvertorialEventVisitors and AdvertorialEventClients are the visitor id and the X-Forwarded-For of each event.
	AdvertorialEventVisitors, AdvertorialEventClients []string
	// LastConsent / LastConsentGPC are the last content POST /v1/consent/records body and Sec-GPC header.
	LastConsent    map[string]any
	LastConsentGPC string
	// LastPrivacyRequest / LastPrivacyBearer are the last content POST /v1/privacy/requests body and bearer token.
	LastPrivacyRequest map[string]any
	LastPrivacyBearer  string
	// LastHelpQuery is the query string of the last content GET /v1/help/articles.
	LastHelpQuery url.Values
}

type issuedCode struct {
	challenge, nonce, subject, redirectURI string
}

// NewUpstreams starts the fake upstream server.
func NewUpstreams(o Options) *Upstreams {
	key, err := rsa.GenerateKey(rand.Reader, 2048)
	if err != nil {
		panic(err)
	}
	u := &Upstreams{ClientID: "gateway-bff", Secret: "test-secret", products: defaultProducts(), carts: map[string]*fakeCart{},
		codes: map[string]issuedCode{}, refresh: map[string]string{}, addresses: map[string][]map[string]any{}, key: key,
		AccessTTL: 5 * time.Minute, Calls: map[string]int{}, actingAs: map[string]string{}, opts: o, MemberOrgs: DefaultMemberOrgs(), ActiveOrgID: SellerOrgID,
		AccessDeniedMatrix: true, seller: newSellerState(), tickets: map[string]string{},
		team: &teamState{removed: map[string]bool{}}}
	mux := http.NewServeMux()
	u.routes(mux)
	u.preorderRoutes(mux)
	u.sellerRoutes(mux)
	u.shopperRoutes(mux)
	u.Server = httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		u.mu.Lock()
		u.Calls[r.Method+" "+r.URL.Path]++
		if r.Header.Get("Authorization") != "" {
			u.actingAs[r.Method+" "+r.URL.Path] = r.Header.Get(auth.ActingAsHeader)
		}
		u.mu.Unlock()
		mux.ServeHTTP(w, r)
	}))
	return u
}

// Close stops the server.
func (u *Upstreams) Close() { u.Server.Close() }

// URL is the base URL of every fake upstream.
func (u *Upstreams) URL() string { return u.Server.URL }

// ActingAsSent returns the X-Acting-As header of the last authenticated "METHOD path" request ("" when absent) and
// whether there was one.
func (u *Upstreams) ActingAsSent(key string) (string, bool) {
	u.mu.Lock()
	defer u.mu.Unlock()
	v, ok := u.actingAs[key]
	return v, ok
}

// AccessClaimsOf returns the platform claims the fake identity puts on the subject's access token.
func (u *Upstreams) AccessClaimsOf(sub string) jwt.MapClaims {
	u.mu.Lock()
	defer u.mu.Unlock()
	return u.accessClaims(sub)
}

// CallCount returns how often "METHOD path" was requested.
func (u *Upstreams) CallCount(key string) int {
	u.mu.Lock()
	defer u.mu.Unlock()
	return u.Calls[key]
}

// Revoked lists revoked tokens.
func (u *Upstreams) Revoked() []string {
	u.mu.Lock()
	defer u.mu.Unlock()
	return slices.Clone(u.revoked)
}

// ForgetRefreshTokens invalidates every refresh token (as if rotated on another device).
func (u *Upstreams) ForgetRefreshTokens() {
	u.mu.Lock()
	defer u.mu.Unlock()
	u.refresh = map[string]string{}
}

// SetStock changes a variant's stock.
func (u *Upstreams) SetStock(atin string, stock int) {
	u.mu.Lock()
	defer u.mu.Unlock()
	for i := range u.products {
		for j := range u.products[i].Variants {
			if u.products[i].Variants[j].ATIN == atin {
				u.products[i].Variants[j].Stock = stock
			}
		}
	}
}

// legalFixtureOrder / legalFixtureTitles are the legal documents the fake content service publishes.
var legalFixtureOrder = []string{"conditions-of-use", "privacy", "cookies", "privacy-choices", "returns", "seller-terms",
	"prohibited-items", "accessibility", "sms-terms", "gift-card-terms", "store-credit-terms", "membership-terms",
	"referral-terms", "preorder-delivery-terms", "community-guidelines", "ip-policy", "provider-terms", "payments-terms",
	"subprocessors", "data-processing", "seller-fees"}

var legalFixtureTitles = map[string]string{"conditions-of-use": "Conditions of Use", "privacy": "Privacy Notice", //nolint:gosec // G101: page titles, not credentials
	"cookies": "Cookie Notice", "privacy-choices": "Your Privacy Choices", "returns": "Returns & Refunds",
	"seller-terms": "Seller Terms", "prohibited-items": "Prohibited & Restricted Items",
	"accessibility": "Accessibility Statement", "sms-terms": "SMS & Notification Terms", "gift-card-terms": "Gift Card Terms",
	"store-credit-terms": "Store Credit Terms", "membership-terms": "Plus Membership Terms", "referral-terms": "Referral Program Terms",
	"preorder-delivery-terms": "Pre-order and Delivery Run Terms", "community-guidelines": "Community Guidelines",
	"ip-policy": "Intellectual Property and Copyright Policy", "provider-terms": "Service Provider Terms", "payments-terms": "Payment Terms for Sellers and Providers",
	"subprocessors": "Sub-processors and Service Providers", "data-processing": "Data Processing Terms", "seller-fees": "Seller Fees Summary"}

func writeJSON(w http.ResponseWriter, status int, v any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(v)
}

func problem(w http.ResponseWriter, status int, code, detail string, extra map[string]any) {
	doc := map[string]any{"type": "https://developers.afrotransact.com/problems/" + code, "title": http.StatusText(status), "status": status, "code": code, "detail": detail}
	for k, v := range extra {
		doc[k] = v
	}
	w.Header().Set("Content-Type", "application/problem+json")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(doc)
}

func (u *Upstreams) variant(atin string) (Product, Variant, bool) {
	for _, p := range u.products {
		for _, v := range p.Variants {
			if v.ATIN == atin {
				return p, v, true
			}
		}
	}
	return Product{}, Variant{}, false
}

func (u *Upstreams) product(atin string) (Product, bool) {
	for _, p := range u.products {
		if p.ATIN == atin {
			return p, true
		}
	}
	return Product{}, false
}

func publicProduct(p Product) map[string]any {
	vs := []map[string]any{}
	for _, v := range p.Variants {
		vs = append(vs, map[string]any{"atin": v.ATIN, "options": v.Options, "priceMinor": v.PriceMinor, "currency": "usd", "taxStatus": "READY"})
	}
	out := map[string]any{"atin": p.ATIN, "ownerKind": p.OwnerKind, "sellerOrgId": p.SellerOrgID, "categoryId": p.CategoryID,
		"title": p.Title, "attributes": p.Attributes, "images": []map[string]any{{"url": "https://img.example/" + p.ATIN + ".jpg"}}, "variants": vs}
	if p.SizeChart != nil {
		out["sizeChart"] = p.SizeChart
	}
	return out
}

func (u *Upstreams) routes(mux *http.ServeMux) {
	u.reviewRoutes(mux)
	// ---- catalog
	mux.HandleFunc("GET /v1/public/products/{atin}", func(w http.ResponseWriter, r *http.Request) {
		u.mu.Lock()
		p, ok := u.product(r.PathValue("atin"))
		u.mu.Unlock()
		if !ok {
			problem(w, 404, "catalog.product-not-found", "No live product", nil)
			return
		}
		w.Header().Set("Cache-Control", "max-age=60, public")
		writeJSON(w, 200, u.withRating(publicProduct(p)))
	})
	mux.HandleFunc("GET /v1/public/variants/{atin}", func(w http.ResponseWriter, r *http.Request) {
		u.mu.Lock()
		p, v, ok := u.variant(r.PathValue("atin"))
		u.mu.Unlock()
		if !ok {
			problem(w, 404, "catalog.product-not-found", "No live variant", nil)
			return
		}
		w.Header().Set("Cache-Control", "max-age=60, public")
		writeJSON(w, 200, map[string]any{"product": u.withRating(publicProduct(p)), "variant": map[string]any{"atin": v.ATIN, "options": v.Options, "priceMinor": v.PriceMinor, "currency": "usd"}})
	})
	mux.HandleFunc("GET /v1/categories", func(w http.ResponseWriter, _ *http.Request) { writeJSON(w, 200, categories) })
	// ---- inventory
	mux.HandleFunc("GET /v1/availability", func(w http.ResponseWriter, r *http.Request) {
		u.mu.Lock()
		defer u.mu.Unlock()
		if u.FailInventory {
			w.WriteHeader(503)
			return
		}
		rows := []map[string]any{}
		for _, s := range strings.Split(r.URL.Query().Get("skus"), ",") {
			if _, v, ok := u.variant(s); ok {
				rows = append(rows, map[string]any{"sku": s, "available": v.Stock, "inStock": v.Stock > 0})
			}
		}
		writeJSON(w, 200, rows)
	})
	// ---- search
	mux.HandleFunc("GET /v1/search", u.search)
	mux.HandleFunc("GET /v1/suggest", func(w http.ResponseWriter, r *http.Request) {
		u.mu.Lock()
		defer u.mu.Unlock()
		q := strings.ToLower(r.URL.Query().Get("q"))
		var hits []map[string]any
		for _, p := range u.products {
			if strings.Contains(strings.ToLower(p.Title), q) {
				hits = append(hits, u.hit(p))
			}
		}
		writeJSON(w, 200, map[string]any{"phrases": []map[string]any{{"text": q + " seasoning", "department": "Groceries"}, {"text": q}}, "products": hits})
	})
	// ---- cart
	u.cartRoutes(mux)
	// ---- geo
	mux.HandleFunc("GET /v1/zip/{zip}", func(w http.ResponseWriter, r *http.Request) {
		switch r.PathValue("zip") {
		case "77042":
			writeJSON(w, 200, map[string]any{"city": "Houston", "state": "TX", "postalCode": "77042", "country": "US"})
		case "10456":
			writeJSON(w, 200, map[string]any{"city": "Bronx", "state": "NY", "postalCode": "10456", "country": "US"})
		case "79401":
			writeJSON(w, 200, map[string]any{"city": "Lubbock", "state": "TX", "postalCode": "79401", "country": "US"})
		default:
			problem(w, 404, "geo.not-found", "No matching address", nil)
		}
	})
	mux.HandleFunc("GET /v1/reverse", func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Query().Get("lng") == "" {
			problem(w, 400, "geo.invalid-point", "lat and lng are required numbers", nil)
			return
		}
		if strings.HasPrefix(r.URL.Query().Get("lat"), "0.") {
			problem(w, 404, "geo.not-found", "No matching address", nil)
			return
		}
		writeJSON(w, 200, map[string]any{"line1": "9800 Westheimer Rd", "city": "Houston", "state": "TX", "postalCode": "77042", "country": "US", "lat": 29.7376, "lon": -95.5134})
	})
	mux.HandleFunc("GET /v1/addresses/autocomplete", func(w http.ResponseWriter, r *http.Request) {
		u.mu.Lock()
		u.GeoAutocompleteQueries = append(u.GeoAutocompleteQueries, r.URL.Query())
		u.mu.Unlock()
		// "Peckham …" answers like Google Places (resolved on pick), everything else like Nominatim.
		if strings.HasPrefix(r.URL.Query().Get("q"), "Peckham") {
			writeJSON(w, 200, map[string]any{"suggestions": []map[string]any{
				{"id": "g:ChIJpeckham", "text": "27 Peckham High St, London, UK", "mainText": "27 Peckham High St", "secondaryText": "London, UK", "provider": "google-places"}},
				"session": r.URL.Query().Get("session")})
			return
		}
		writeJSON(w, 200, map[string]any{"suggestions": []map[string]any{
			{"id": "o:1", "text": "9800 Westheimer Rd, Houston, TX", "mainText": "9800 Westheimer Rd", "secondaryText": "Houston, TX 77042", "provider": "osm-nominatim"}},
			"session": r.URL.Query().Get("session")})
	})
	mux.HandleFunc("GET /v1/addresses/resolve/{id}", func(w http.ResponseWriter, r *http.Request) {
		u.mu.Lock()
		u.GeoResolves = append(u.GeoResolves, r.PathValue("id")+"?"+r.URL.RawQuery)
		u.mu.Unlock()
		if r.PathValue("id") == "g:ChIJpeckham" {
			writeJSON(w, 200, map[string]any{"line1": "27 Peckham High St", "line2": "Flat 3", "city": "London", "state": "England", "postalCode": "SE15 5EB", "country": "GB", "lat": 51.47, "lon": -0.07})
			return
		}
		writeJSON(w, 200, map[string]any{"line1": "9800 Westheimer Rd", "city": "Houston", "state": "TX", "postalCode": "77042", "country": "US", "lat": 29.73, "lon": -95.55})
	})
	mux.HandleFunc("POST /v1/addresses/validate", func(w http.ResponseWriter, r *http.Request) {
		var a map[string]any
		_ = json.NewDecoder(r.Body).Decode(&a)
		if l, _ := a["line1"].(string); strings.Contains(l, "Nowhere") {
			writeJSON(w, 200, map[string]any{"status": "NOT_FOUND", "suggestions": []any{}, "messages": []string{"We couldn't find this address. Check the street and ZIP, or pick a suggestion."}})
			return
		}
		writeJSON(w, 200, map[string]any{"status": "VALID", "standardized": a, "suggestions": []any{}, "messages": []string{}})
	})
	// ---- identity
	u.identityRoutes(mux)
	// ---- pending services, when enabled
	if u.opts.Content {
		u.contentRoutes(mux)
	}
	if u.opts.Payments {
		mux.HandleFunc("GET /v1/customers/me/payment-methods", customerOnly("payments.customer-only", func(w http.ResponseWriter, _ *http.Request) {
			writeJSON(w, 200, map[string]any{"items": []map[string]any{{"id": "pm_1", "type": "card", "brand": "visa", "last4": "4242", "label": "Visa ending in 4242", "expires": "08/29", "isDefault": true}}})
		}))
		mux.HandleFunc("POST /v1/customers/me/setup-intents", customerOnly("payments.customer-only", func(w http.ResponseWriter, _ *http.Request) {
			writeJSON(w, 201, map[string]any{"clientSecret": "seti_123_secret_abc", "publishableKey": "pk_test_123"})
		}))
	}
	if u.opts.Offers {
		u.offersRoutes(mux)
	}
	if u.opts.Notifications {
		u.notificationsRoutes(mux)
	}
	if u.opts.Promise {
		mux.HandleFunc("POST /v1/promises", func(w http.ResponseWriter, r *http.Request) {
			var b struct {
				Offers []struct {
					OfferID string `json:"offerId"`
				} `json:"offers"`
			}
			_ = json.NewDecoder(r.Body).Decode(&b)
			out := []map[string]any{}
			for _, o := range b.Offers {
				out = append(out, map[string]any{"offerId": o.OfferID, "available": true, "earliestDate": "2026-10-12", "latestDate": "2026-10-14"})
			}
			writeJSON(w, 200, map[string]any{"promises": out})
		})
	}
}

func (u *Upstreams) hit(p Product) map[string]any {
	v := p.Variants[0]
	stock := 0
	for _, x := range p.Variants {
		stock += x.Stock
	}
	ff := "SELLER"
	if p.OwnerKind == "PLATFORM" {
		ff = "AFROTRANSACT"
	}
	path := ""
	for _, c := range categories {
		if c["id"] == p.CategoryID {
			path = c["path"]
		}
	}
	return map[string]any{"atin": p.ATIN, "title": p.Title, "brand": p.Attributes["brand"], "categoryPath": path,
		"sellerName": p.SellerName, "sellerKind": p.OwnerKind, "fulfilment": ff, "priceMinor": v.PriceMinor, "currency": "USD",
		"rating": 4.6, "reviewCount": 120, "inStock": stock > 0, "lowStock": stock > 0 && stock <= 5, "availableQty": stock,
		"deliveryDays": 1, "imageUrl": "https://img.example/" + p.ATIN + ".jpg", "offerCount": 1, "score": 1.0}
}

func (u *Upstreams) search(w http.ResponseWriter, r *http.Request) {
	u.mu.Lock()
	defer u.mu.Unlock()
	q := strings.ToLower(r.URL.Query().Get("q"))
	if r.URL.Query().Get("sort") == "bogus" {
		problem(w, 400, "search.invalid-query", "unknown sort bogus", nil)
		return
	}
	hits := []map[string]any{}
	for _, p := range u.products {
		if q == "" || strings.Contains(strings.ToLower(p.Title), q) {
			if ff := r.URL.Query().Get("fulfilment"); ff == "AFROTRANSACT" && p.OwnerKind != "PLATFORM" {
				continue
			}
			hits = append(hits, u.hit(p))
		}
	}
	size, _ := strconv.Atoi(r.URL.Query().Get("size"))
	if size == 0 {
		size = 24
	}
	writeJSON(w, 200, map[string]any{"searchId": u.searchSeen(r), "hits": u.withAds(r, hits), "total": len(hits), "page": 0, "size": size, "tookMs": 3, "semantic": false,
		"facets": map[string]any{
			"department":  []map[string]any{{"value": "Groceries", "count": 2}, {"value": "Beauty", "count": 1}},
			"communities": []map[string]any{{"value": "Nigerian", "count": 1}},
			"fulfilment":  []map[string]any{{"value": "AFROTRANSACT", "count": 2}, {"value": "SELLER", "count": 1}},
			"seller_kind": []map[string]any{{"value": "PLATFORM", "count": 2}, {"value": "SELLER", "count": 1}},
			"rating":      []map[string]any{{"value": "4+", "count": 3}, {"value": "3+", "count": 3}},
			"price":       []map[string]any{{"value": "under-10", "count": 2}, {"value": "10-25", "count": 1}, {"value": "25-50", "count": 0}, {"value": "50-plus", "count": 0}},
			"delivery":    []map[string]any{{"value": "tomorrow", "count": 3}, {"value": "2-days", "count": 3}},
		}})
}

// ---------------------------------------------------------------- cart (same rules as go/services/cart)

func subjectOf(r *http.Request) string {
	t, ok := strings.CutPrefix(r.Header.Get("Authorization"), "Bearer ")
	if !ok {
		return ""
	}
	claims := jwt.MapClaims{}
	if _, _, err := jwt.NewParser().ParseUnverified(t, claims); err != nil {
		return ""
	}
	s, _ := claims["sub"].(string)
	return s
}

func (u *Upstreams) owner(w http.ResponseWriter, r *http.Request) string {
	if s := customerSubject(r); s != "" {
		u.CartOwners = append(u.CartOwners, "user:"+s)
		return "user:" + s
	}
	g := r.Header.Get("X-Guest-Cart")
	if g == "" {
		g = newUUID()
	}
	w.Header().Set("X-Guest-Cart", g)
	return "guest:" + g
}

func newUUID() string {
	b := make([]byte, 16)
	_, _ = rand.Read(b)
	return fmt.Sprintf("%x-%x-%x-%x-%x", b[0:4], b[4:6], b[6:8], b[8:10], b[10:16])
}

func (u *Upstreams) cartOf(key string) *fakeCart {
	c := u.carts[key]
	if c == nil {
		c = &fakeCart{}
		u.carts[key] = c
	}
	return c
}

func idx(lines []cartLine, atin string) int {
	return slices.IndexFunc(lines, func(l cartLine) bool { return l.atin == atin })
}

func (u *Upstreams) view(c *fakeCart) map[string]any {
	type pkg struct {
		SellerOrgID string           `json:"sellerOrgId"`
		SellerName  string           `json:"sellerName"`
		Fulfilment  string           `json:"fulfilment"`
		Lines       []map[string]any `json:"lines"`
		Subtotal    int64            `json:"subtotalMinor"`
	}
	line := func(l cartLine) map[string]any {
		p, v, _ := u.variant(l.atin)
		ff := "SELLER"
		// Kente Naturals is Fulfilled by AfroTransact (sellers do not ship themselves: a plain seller package has no delivery).
		if p.OwnerKind == "PLATFORM" || p.SellerOrgID == "org_kente" {
			ff = "AFROTRANSACT"
		}
		return map[string]any{"offerId": l.offer, "variantAtin": v.ATIN, "productAtin": p.ATIN, "title": p.Title, "options": v.Options,
			"imageUrl": "https://img.example/" + p.ATIN + ".jpg", "sellerOrgId": p.SellerOrgID, "sellerName": p.SellerName,
			"sellerKind": p.OwnerKind, "fulfilment": ff, "priceMinor": v.PriceMinor, "currency": "USD", "quantity": l.qty,
			"available": v.Stock, "lowStock": v.Stock > 0 && v.Stock <= 5, "unavailable": v.Stock <= 0 || l.qty > v.Stock,
			"lineTotalMinor": v.PriceMinor * int64(l.qty)}
	}
	var pkgs []*pkg
	byKey := map[string]*pkg{}
	items, subtotal := 0, int64(0)
	for _, l := range c.lines {
		lv := line(l)
		key := lv["sellerOrgId"].(string) + "|" + lv["fulfilment"].(string)
		pk := byKey[key]
		if pk == nil {
			pk = &pkg{SellerOrgID: lv["sellerOrgId"].(string), SellerName: lv["sellerName"].(string), Fulfilment: lv["fulfilment"].(string)}
			byKey[key] = pk
			pkgs = append(pkgs, pk)
		}
		pk.Lines = append(pk.Lines, lv)
		pk.Subtotal += lv["lineTotalMinor"].(int64)
		items += l.qty
		subtotal += lv["lineTotalMinor"].(int64)
	}
	saved := []map[string]any{}
	for _, l := range c.saved {
		saved = append(saved, line(l))
	}
	if pkgs == nil {
		pkgs = []*pkg{}
	}
	if c.preorder != "" && len(pkgs) > 0 {
		out := make([]any, 0, len(pkgs))
		for i, p := range pkgs {
			m := map[string]any{"sellerOrgId": p.SellerOrgID, "sellerName": p.SellerName, "fulfilment": p.Fulfilment, "lines": p.Lines,
				"subtotalMinor": p.Subtotal}
			if i == 0 {
				m["fulfilment"] = "PREORDER"
				m["preorder"] = PreorderCartBlock(c.preorder)
			}
			out = append(out, m)
		}
		return map[string]any{"packages": out, "saved": saved, "itemCount": items, "subtotalMinor": subtotal, "currency": "USD", "checkoutable": items > 0, "version": 1}
	}
	return map[string]any{"packages": pkgs, "saved": saved, "itemCount": items, "subtotalMinor": subtotal, "currency": "USD", "checkoutable": items > 0, "version": 1}
}

func (u *Upstreams) stock409(w http.ResponseWriter, limit int) {
	problem(w, 409, "cart.insufficient-stock", fmt.Sprintf("quantity exceeds available stock: only %d available", max(limit, 0)), nil)
}

func (u *Upstreams) cartRoutes(mux *http.ServeMux) {
	mux.HandleFunc("GET /v1/cart", func(w http.ResponseWriter, r *http.Request) {
		u.mu.Lock()
		defer u.mu.Unlock()
		writeJSON(w, 200, u.view(u.cartOf(u.owner(w, r))))
	})
	mux.HandleFunc("POST /v1/cart/items", func(w http.ResponseWriter, r *http.Request) {
		u.mu.Lock()
		defer u.mu.Unlock()
		c := u.cartOf(u.owner(w, r))
		var b struct {
			VariantATIN string `json:"variantAtin"`
			OfferID     string `json:"offerId"`
			Quantity    int    `json:"quantity"`
		}
		_ = json.NewDecoder(r.Body).Decode(&b)
		if b.OfferID == OfferPausedID {
			problem(w, 409, "cart.offer-not-buyable", "this offer cannot be bought right now", nil)
			return
		}
		_, v, ok := u.variant(b.VariantATIN)
		if !ok {
			problem(w, 409, "cart.not-sellable", "product is not available for sale", nil)
			return
		}
		limit := min(v.Stock, 99)
		if v.Stock <= 0 {
			problem(w, 409, "cart.insufficient-stock", "out of stock", nil)
			return
		}
		if i := idx(c.lines, b.VariantATIN); i >= 0 {
			if c.lines[i].qty+b.Quantity > limit {
				u.stock409(w, limit)
				return
			}
			c.lines[i].qty += b.Quantity
			c.lines[i].offer = b.OfferID
		} else {
			if b.Quantity > limit {
				u.stock409(w, limit)
				return
			}
			if j := idx(c.saved, b.VariantATIN); j >= 0 {
				c.saved = slices.Delete(c.saved, j, j+1)
			}
			c.lines = append(c.lines, cartLine{atin: b.VariantATIN, qty: b.Quantity, offer: b.OfferID})
		}
		writeJSON(w, 200, u.view(c))
	})
	mux.HandleFunc("PUT /v1/cart/items/{atin}", func(w http.ResponseWriter, r *http.Request) {
		u.mu.Lock()
		defer u.mu.Unlock()
		c := u.cartOf(u.owner(w, r))
		var b struct {
			Quantity int `json:"quantity"`
		}
		_ = json.NewDecoder(r.Body).Decode(&b)
		i := idx(c.lines, r.PathValue("atin"))
		if i < 0 {
			problem(w, 404, "cart.line-not-found", "line not in cart", nil)
			return
		}
		_, v, _ := u.variant(r.PathValue("atin"))
		if b.Quantity > min(v.Stock, 99) {
			u.stock409(w, min(v.Stock, 99))
			return
		}
		if b.Quantity == 0 {
			c.lines = slices.Delete(c.lines, i, i+1)
		} else {
			c.lines[i].qty = b.Quantity
		}
		writeJSON(w, 200, u.view(c))
	})
	mux.HandleFunc("DELETE /v1/cart/items/{atin}", func(w http.ResponseWriter, r *http.Request) {
		u.mu.Lock()
		defer u.mu.Unlock()
		c := u.cartOf(u.owner(w, r))
		a := r.PathValue("atin")
		if i := idx(c.lines, a); i >= 0 {
			c.lines = slices.Delete(c.lines, i, i+1)
		} else if j := idx(c.saved, a); j >= 0 {
			c.saved = slices.Delete(c.saved, j, j+1)
		} else {
			problem(w, 404, "cart.line-not-found", "line not in cart", nil)
			return
		}
		writeJSON(w, 200, u.view(c))
	})
	mux.HandleFunc("POST /v1/cart/items/{atin}/save-for-later", func(w http.ResponseWriter, r *http.Request) {
		u.mu.Lock()
		defer u.mu.Unlock()
		c := u.cartOf(u.owner(w, r))
		i := idx(c.lines, r.PathValue("atin"))
		if i < 0 {
			problem(w, 404, "cart.line-not-found", "line not in cart", nil)
			return
		}
		l := c.lines[i]
		c.lines = slices.Delete(c.lines, i, i+1)
		c.saved = append([]cartLine{l}, c.saved...)
		writeJSON(w, 200, u.view(c))
	})
	mux.HandleFunc("POST /v1/cart/saved/{atin}/move-to-cart", func(w http.ResponseWriter, r *http.Request) {
		u.mu.Lock()
		defer u.mu.Unlock()
		c := u.cartOf(u.owner(w, r))
		i := idx(c.saved, r.PathValue("atin"))
		if i < 0 {
			problem(w, 404, "cart.line-not-found", "line not in cart", nil)
			return
		}
		_, v, _ := u.variant(r.PathValue("atin"))
		if v.Stock <= 0 {
			problem(w, 409, "cart.insufficient-stock", "out of stock", nil)
			return
		}
		l := c.saved[i]
		l.qty = min(l.qty, v.Stock, 99)
		c.saved = slices.Delete(c.saved, i, i+1)
		c.lines = append(c.lines, l)
		writeJSON(w, 200, u.view(c))
	})
	mux.HandleFunc("POST /v1/cart/merge", func(w http.ResponseWriter, r *http.Request) {
		u.mu.Lock()
		defer u.mu.Unlock()
		sub := customerSubject(r)
		g := r.Header.Get("X-Guest-Cart")
		if sub == "" || g == "" {
			problem(w, 400, "cart.merge-invalid", "A signed-in customer and a guest cart id are required", nil)
			return
		}
		user, guest := u.cartOf("user:"+sub), u.cartOf("guest:"+g)
		for _, l := range guest.lines {
			if i := idx(user.lines, l.atin); i >= 0 {
				user.lines[i].qty += l.qty
			} else {
				user.lines = append(user.lines, l)
			}
		}
		delete(u.carts, "guest:"+g)
		writeJSON(w, 200, u.view(user))
	})
	mux.HandleFunc("PUT /v1/cart/preorder-fulfilment", func(w http.ResponseWriter, r *http.Request) {
		u.mu.Lock()
		defer u.mu.Unlock()
		var b struct {
			WindowID   string `json:"windowId"`
			Fulfilment string `json:"fulfilment"`
		}
		_ = json.NewDecoder(r.Body).Decode(&b)
		c := u.cartOf(u.owner(w, r))
		if b.WindowID != PreorderWindowID || len(c.lines) == 0 {
			problem(w, 404, "cart.preorder-not-found", "The cart has no pre-order items for this window", nil)
			return
		}
		c.preorder = b.Fulfilment
		writeJSON(w, 200, u.view(c))
	})
}

// PreorderWindowID is the fake delivery-runs window (Lubbock Pre-order #7).
const PreorderWindowID = "LBK-7"

// PreorderCartBlock is the cart service's pre-order block of the fake window with the chosen fulfilment.
func PreorderCartBlock(fulfilment string) map[string]any {
	//nolint:gosec // fake cart data, no credentials (G101 matches "pickup…" keys)
	return map[string]any{"windowId": PreorderWindowID, "code": "LBK-7", "name": "Lubbock Pre-order #7", "stage": "OPEN",
		"opensAt": "2026-10-06T14:00:00Z", "closesAt": "2026-10-22T04:59:00Z", "deliversOn": "2026-10-25", "timeZone": "America/Chicago",
		"fulfilment": fulfilment, "door": true, "pickup": true, "doorFeeMinor": 799, "pickupFeeMinor": 0, "currency": "USD",
		"pickupWindow": "10am–2pm", "allowedMethods": []string{"CARD", "WALLET"},
		"feeRule": preorderFeeRule(fulfilment),
		"options": []any{map[string]any{"fulfilment": "DOOR", "feeMinor": 799, "rule": preorderFeeRule("DOOR")},
			map[string]any{"fulfilment": "PICKUP", "feeMinor": 0, "rule": preorderFeeRule("PICKUP")}}}
}

// preorderFeeRule is the delivery fee rule (ADR 0005 §3) behind the fake window's door or pickup fee.
func preorderFeeRule(fulfilment string) map[string]any {
	if fulfilment == "PICKUP" {
		return map[string]any{"method": "PICKUP", "ruleId": "7f0c6d4e-1c1e-4f43-9c1e-0a0f5f1d2a12", "ruleVersion": 2, "currency": "USD",
			"amountMinor": 0, "source": "RULE"}
	}
	return map[string]any{"method": "AFROTRANSACT_DELIVERY", "ruleId": "7f0c6d4e-1c1e-4f43-9c1e-0a0f5f1d2a11", "ruleVersion": 3,
		"currency": "USD", "amountMinor": 799, "source": "RULE", "band": "10–40 mi", "distanceMiles": 32.0}
}

// preorderRoutes fakes delivery-runs' public pre-order routes: Lubbock (US/TX/Lubbock) has an open window; every
// other place is off with the SHIP fallback.
func (u *Upstreams) preorderRoutes(mux *http.ServeMux) {
	placements := map[string]any{"ribbon": true, "hero": true, "badge": true, "pdp": true, "cart": true, "family": true}
	//nolint:gosec // fake window, no credentials
	window := map[string]any{"id": "7b1e2c3d-0000-4000-8000-000000000007", "code": "LBK-7", "name": "Lubbock Pre-order #7",
		"ribbon": "Lubbock pre-order is open", "headline": "African groceries, delivered to Lubbock", "categories": []string{"Pantry", "Spices"},
		"departments": []string{"Groceries"}, "opensAt": "2026-10-06T14:00:00Z", "closesAt": "2026-10-22T04:59:00Z", "deliversOn": "2026-10-25",
		"timeZone": "America/Chicago", "showCount": true, "count": 142, "door": true, "pickup": true, "doorFeeMinor": 799, "pickupFeeMinor": 0,
		"currency": "USD", "pickupWindow": "10am–2pm", "allowedMethods": []string{"CARD", "WALLET"},
		"creatives": map[string]any{"hero": map[string]any{"url": "https://img.example/hero.jpg", "width": 1920, "height": 640}, "pdp": nil}}
	mux.HandleFunc("GET /v1/public/preorders/resolve", func(w http.ResponseWriter, r *http.Request) {
		q := r.URL.Query()
		if q.Get("country") == "US" && q.Get("region") == "TX" && strings.EqualFold(q.Get("city"), "Lubbock") {
			writeJSON(w, 200, map[string]any{"metro": false, "covered": true, "on": true, "stage": "OPEN", "countdownTo": window["closesAt"],
				"window": window, "fallback": "SHIP", "placements": placements, "supportPhone": "+1 832 555 0100"})
			return
		}
		writeJSON(w, 200, map[string]any{"metro": q.Get("city") == "Houston", "covered": false, "on": false, "stage": nil, "countdownTo": nil,
			"window": nil, "fallback": "SHIP", "placements": placements, "supportPhone": "+1 832 555 0100"})
	})
	mux.HandleFunc("GET /v1/public/preorders/open", func(w http.ResponseWriter, _ *http.Request) {
		writeJSON(w, 200, map[string]any{"placements": placements, "windows": []any{map[string]any{"id": window["id"], "code": "LBK-7",
			"name": "Lubbock Pre-order #7", "where": "Lubbock, TX", "stage": "OPEN", "opensAt": window["opensAt"], "closesAt": window["closesAt"],
			"deliversOn": "2026-10-25", "timeZone": "America/Chicago", "place": map[string]any{"country": "US", "region": "TX", "city": "Lubbock"},
			"zip": "79401", "heroUrl": "https://img.example/hero.jpg", "doorFeeMinor": 799, "currency": "USD"}}})
	})
	u.runAlertRoutes(mux)
	mux.HandleFunc("POST /v1/public/preorders/waitlist/unsubscribe", func(w http.ResponseWriter, r *http.Request) {
		var b map[string]any
		_ = json.NewDecoder(r.Body).Decode(&b)
		if b["token"] != "wl-token-1" {
			problem(w, 422, "delivery-runs.invalid-token", "This link is not valid", nil)
			return
		}
		w.WriteHeader(http.StatusNoContent)
	})
}

// ---------------------------------------------------------------- identity (authorization server + REST)

// IssueCode simulates identity's /oauth2/authorize: the user signed in, a code is bound to the PKCE challenge.
func (u *Upstreams) IssueCode(challenge, nonce, subject, redirectURI string) string {
	u.mu.Lock()
	defer u.mu.Unlock()
	code := "code-" + newUUID()
	u.codes[code] = issuedCode{challenge: challenge, nonce: nonce, subject: subject, redirectURI: redirectURI}
	return code
}

// Token signs a JWT with the fake identity key (issuer = server URL).
func (u *Upstreams) Token(claims jwt.MapClaims) string {
	claims["iss"] = u.Server.URL
	if _, ok := claims["exp"]; !ok {
		claims["exp"] = time.Now().Add(u.AccessTTL).Unix()
	}
	claims["iat"] = time.Now().Unix()
	t := jwt.NewWithClaims(jwt.SigningMethodRS256, claims)
	t.Header["kid"] = "k1"
	s, err := t.SignedString(u.key)
	if err != nil {
		panic(err)
	}
	return s
}

// accessClaims are the platform claims identity puts on a user's access token (IdentityTokenCustomizer,
// DefaultAccessPolicy): a member of an organisation acts for the active one (pt SELLER_MEMBER / PROVIDER_MEMBER, org
// and the org role), whichever app asked for the token; everyone else is a CUSTOMER. Callers hold u.mu.
func (u *Upstreams) accessClaims(sub string) jwt.MapClaims {
	claims := jwt.MapClaims{"sub": sub, "pt": "CUSTOMER", "roles": []string{"account.customer"}}
	if slices.Contains(u.StaffSubjects, sub) {
		claims["pt"], claims["roles"] = "STAFF", []string{"account.customer", "platform.ops_manager"}
		claims["perms"] = []string{"orders:read", "orders:manage", "users:read"}
		return claims
	}
	active, ok := u.orgByID(u.ActiveOrgID)
	if !ok && len(u.MemberOrgs) > 0 {
		active, ok = u.MemberOrgs[0], true
	}
	if !ok {
		return claims
	}
	pt := "SELLER_MEMBER"
	if active.Kind == "PROVIDER" || strings.HasPrefix(active.Role, "provider.") {
		pt = "PROVIDER_MEMBER"
	}
	claims["pt"], claims["org"] = pt, active.ID
	claims["roles"] = []string{"account.customer", active.Role}
	return claims
}

func (u *Upstreams) tokens(sub, nonce string) map[string]any {
	rt := "rt-" + newUUID()
	u.refresh[rt] = sub
	return map[string]any{
		"access_token":  u.Token(u.accessClaims(sub)),
		"refresh_token": rt,
		"id_token": u.Token(jwt.MapClaims{"sub": sub, "aud": u.ClientID, "nonce": nonce, "given_name": "Adaeze",
			"family_name": "Nwosu", "email": "adaeze@example.com", "roles": []string{"account.customer"}}),
		"token_type": "Bearer",
		"expires_in": int(u.AccessTTL.Seconds()),
	}
}

func (u *Upstreams) identityRoutes(mux *http.ServeMux) {
	mux.HandleFunc("GET /oauth2/jwks", func(w http.ResponseWriter, _ *http.Request) {
		pub := u.key.PublicKey
		writeJSON(w, 200, map[string]any{"keys": []map[string]any{{"kty": "RSA", "kid": "k1", "alg": "RS256", "use": "sig",
			"n": base64.RawURLEncoding.EncodeToString(pub.N.Bytes()), "e": base64.RawURLEncoding.EncodeToString(big.NewInt(int64(pub.E)).Bytes())}}})
	})
	mux.HandleFunc("POST /oauth2/token", func(w http.ResponseWriter, r *http.Request) {
		u.mu.Lock()
		defer u.mu.Unlock()
		id, secret, ok := r.BasicAuth()
		if !ok || id != u.ClientID || secret != u.Secret {
			writeJSON(w, 401, map[string]any{"error": "invalid_client"})
			return
		}
		_ = r.ParseForm()
		switch r.PostForm.Get("grant_type") {
		case "client_credentials":
			u.ServiceTokenRequests = append(u.ServiceTokenRequests, r.PostForm.Get("scope"))
			writeJSON(w, 200, map[string]any{"access_token": "svc-" + r.PostForm.Get("scope"), "token_type": "Bearer", "expires_in": 300})
		case "authorization_code":
			c, ok := u.codes[r.PostForm.Get("code")]
			delete(u.codes, r.PostForm.Get("code"))
			sum := sha256.Sum256([]byte(r.PostForm.Get("code_verifier")))
			if !ok || base64.RawURLEncoding.EncodeToString(sum[:]) != c.challenge || r.PostForm.Get("redirect_uri") != c.redirectURI {
				writeJSON(w, 400, map[string]any{"error": "invalid_grant"})
				return
			}
			writeJSON(w, 200, u.tokens(c.subject, c.nonce))
		case "refresh_token":
			sub, ok := u.refresh[r.PostForm.Get("refresh_token")]
			delete(u.refresh, r.PostForm.Get("refresh_token")) // single use, like identity
			if !ok {
				writeJSON(w, 400, map[string]any{"error": "invalid_grant"})
				return
			}
			writeJSON(w, 200, u.tokens(sub, ""))
		default:
			writeJSON(w, 400, map[string]any{"error": "unsupported_grant_type"})
		}
	})
	// First-party sign-in API (scope auth:first-party) and the login-ticket redemption on /oauth2/authorize.
	// adaeze@example.com / Passw0rd! signs in; mfa@example.com / Passw0rd! needs the code 123456 first.
	mux.HandleFunc("POST /v1/auth/password", func(w http.ResponseWriter, r *http.Request) {
		var b map[string]any
		_ = json.NewDecoder(r.Body).Decode(&b)
		if r.Header.Get("Authorization") != "Bearer svc-auth:first-party" || b["appClientId"] == "" || b["clientIp"] == "" {
			problem(w, 403, "identity.first-party-client-required", "Forbidden", nil)
			return
		}
		email, _ := b["email"].(string)
		if b["password"] != "Passw0rd!" || (email != "adaeze@example.com" && email != "mfa@example.com" && email != "staff@example.com") {
			problem(w, 401, "identity.invalid-credentials", "Email or password is incorrect", nil)
			return
		}
		switch email {
		case "mfa@example.com":
			writeJSON(w, 200, map[string]any{"status": "MFA_REQUIRED", "challengeId": "chal-1", "challengeExpiresAt": "2026-10-10T12:05:00Z",
				"factors": map[string]any{"totp": true, "emailOtp": true, "emailHint": "m••@example.com", "sms": false, "recoveryCode": true}})
			return
		case "staff@example.com": // mandatory MFA, nothing enrolled: no code is sent, enrol first
			writeJSON(w, 200, map[string]any{"status": "MFA_ENROLMENT_REQUIRED", "challengeId": "chal-enrol", "challengeExpiresAt": "2026-10-10T12:05:00Z",
				"factors": map[string]any{"totp": false, "emailOtp": false, "sms": false, "recoveryCode": false, "enrolMethods": []string{"TOTP", "EMAIL_OTP"}}})
			return
		}
		writeJSON(w, 200, map[string]any{"status": "AUTHENTICATED", "userId": "user-1", "loginTicket": "ticket-" + b["appClientId"].(string),
			"mfaSetupSuggested": true})
	})
	mux.HandleFunc("POST /v1/auth/mfa/sms", func(w http.ResponseWriter, _ *http.Request) {
		writeJSON(w, 202, map[string]any{"sentTo": "•••• 0142", "expiresAt": "2026-10-10T12:05:00Z"})
	})
	mux.HandleFunc("POST /v1/auth/mfa/email", func(w http.ResponseWriter, _ *http.Request) {
		writeJSON(w, 202, map[string]any{"sentTo": "m••@example.com", "expiresAt": "2026-10-10T12:05:00Z"})
	})
	mux.HandleFunc("POST /v1/auth/mfa/enrol/totp", func(w http.ResponseWriter, r *http.Request) {
		var b map[string]any
		_ = json.NewDecoder(r.Body).Decode(&b)
		if b["challengeId"] != "chal-enrol" {
			problem(w, 422, "identity.challenge-invalid", "This sign-in expired", nil)
			return
		}
		//nolint:gosec // a fake TOTP secret
		writeJSON(w, 200, map[string]any{"secret": "JBSWY3DPEHPK3PXP", "otpauthUri": "otpauth://totp/AfroTransact:staff@example.com?secret=JBSWY3DPEHPK3PXP"})
	})
	enrolConfirm := func(w http.ResponseWriter, r *http.Request) {
		var b map[string]any
		_ = json.NewDecoder(r.Body).Decode(&b)
		if b["challengeId"] != "chal-enrol" {
			problem(w, 422, "identity.challenge-invalid", "This sign-in expired", nil)
			return
		}
		if b["code"] != "123456" {
			problem(w, 422, "identity.invalid-code", "That code isn't right", nil)
			return
		}
		writeJSON(w, 200, map[string]any{"recoveryCodes": []string{"abcde-fghjk", "mnpqr-stuvw"},
			"step": map[string]any{"status": "AUTHENTICATED", "userId": "user-1", "loginTicket": "ticket-" + b["appClientId"].(string)}})
	}
	mux.HandleFunc("POST /v1/auth/mfa/enrol/totp/confirm", enrolConfirm)
	mux.HandleFunc("POST /v1/auth/mfa/enrol/email", func(w http.ResponseWriter, _ *http.Request) {
		writeJSON(w, 202, map[string]any{"sentTo": "s••@example.com", "expiresAt": "2026-10-10T12:05:00Z"})
	})
	mux.HandleFunc("POST /v1/auth/mfa/enrol/email/confirm", enrolConfirm)
	mux.HandleFunc("POST /v1/auth/mfa/verify", func(w http.ResponseWriter, r *http.Request) {
		var b map[string]any
		_ = json.NewDecoder(r.Body).Decode(&b)
		if b["challengeId"] != "chal-1" {
			problem(w, 422, "identity.challenge-invalid", "This sign-in expired", nil)
			return
		}
		if b["code"] != "123456" {
			problem(w, 422, "identity.invalid-code", "That code isn't right", nil)
			return
		}
		out := map[string]any{"status": "AUTHENTICATED", "userId": "user-1", "loginTicket": "ticket-" + b["appClientId"].(string)}
		if b["trustDevice"] == true {
			out["trustedDeviceToken"] = "trusted-1"
		}
		writeJSON(w, 200, out)
	})
	mux.HandleFunc("GET /oauth2/authorize", func(w http.ResponseWriter, r *http.Request) {
		q := r.URL.Query()
		if q.Get("login_ticket") != "ticket-"+q.Get("client_id") || q.Get("code_challenge_method") != "S256" {
			writeJSON(w, 400, map[string]any{"error": "invalid_grant"})
			return
		}
		code := u.IssueCode(q.Get("code_challenge"), "", "user-1", q.Get("redirect_uri"))
		w.Header().Set("Location", q.Get("redirect_uri")+"?code="+url.QueryEscape(code)+"&state="+url.QueryEscape(q.Get("state")))
		w.WriteHeader(http.StatusFound)
	})
	mux.HandleFunc("POST /oauth2/revoke", func(w http.ResponseWriter, r *http.Request) {
		u.mu.Lock()
		defer u.mu.Unlock()
		_ = r.ParseForm()
		u.revoked = append(u.revoked, r.PostForm.Get("token"))
		delete(u.refresh, r.PostForm.Get("token"))
		w.WriteHeader(200)
	})
	mux.HandleFunc("GET /v1/me", func(w http.ResponseWriter, r *http.Request) {
		sub := subjectOf(r)
		if sub == "" {
			problem(w, 401, "auth.unauthenticated", "Bearer token required", nil)
			return
		}
		u.mu.Lock()
		orgs, active := u.memberOrgsJSON(), u.ActiveOrgID
		u.mu.Unlock()
		u.mu.Lock()
		verified := u.PhoneVerified
		u.mu.Unlock()
		u.mu.Lock()
		roles := u.MemberRoles
		u.mu.Unlock()
		if roles == nil {
			roles = []string{"account.customer"}
		}
		u.mu.Lock()
		pt := u.accessClaims(sub)["pt"]
		u.mu.Unlock()
		writeJSON(w, 200, map[string]any{"id": sub, "firstName": "Adaeze", "lastName": "Nwosu", "email": "adaeze@example.com", "roles": roles,
			"landing": "shop", "principalType": pt, "orgId": active, "orgs": orgs, "phone": "+17135550142", "phoneVerified": verified})
	})
	mux.HandleFunc("GET /v1/identity-providers", func(w http.ResponseWriter, _ *http.Request) {
		writeJSON(w, 200, []map[string]any{{"id": "google", "displayName": "Google", "authorizationPath": "/oauth2/authorization/google"}})
	})
	mux.HandleFunc("POST /v1/accounts", func(w http.ResponseWriter, r *http.Request) {
		var b map[string]any
		_ = json.NewDecoder(r.Body).Decode(&b)
		u.mu.Lock()
		u.LastSignUp = b
		u.mu.Unlock()
		if b["email"] == "taken@example.com" {
			problem(w, 422, "identity.email-taken", "Email already registered", map[string]any{"fieldErrors": map[string]string{"email": "taken"}})
			return
		}
		writeJSON(w, 201, map[string]any{"userId": newUUID(), "email": b["email"], "verificationRequired": true})
	})
	mux.HandleFunc("POST /v1/accounts/verification", func(w http.ResponseWriter, r *http.Request) {
		var b map[string]any
		_ = json.NewDecoder(r.Body).Decode(&b)
		if b["code"] != "123456" {
			problem(w, 422, "identity.invalid-code", "Wrong code", map[string]any{"fieldErrors": map[string]string{"code": "wrong"}})
			return
		}
		w.WriteHeader(204)
	})
	mux.HandleFunc("POST /v1/accounts/verification/resend", func(w http.ResponseWriter, _ *http.Request) {
		writeJSON(w, 202, map[string]any{"codeExpiresAt": time.Now().Add(10 * time.Minute)})
	})
	mux.HandleFunc("GET /v1/me/addresses", func(w http.ResponseWriter, r *http.Request) {
		u.mu.Lock()
		defer u.mu.Unlock()
		list := u.addresses[subjectOf(r)]
		if list == nil {
			list = u.DefaultAddresses
		}
		if list == nil {
			list = []map[string]any{}
		}
		writeJSON(w, 200, list)
	})
	mux.HandleFunc("POST /v1/me/addresses", func(w http.ResponseWriter, r *http.Request) {
		u.mu.Lock()
		defer u.mu.Unlock()
		var a map[string]any
		_ = json.NewDecoder(r.Body).Decode(&a)
		sub := subjectOf(r)
		a["id"] = newUUID()
		a["isDefault"] = len(u.addresses[sub]) == 0 || a["makeDefault"] == true
		delete(a, "makeDefault")
		u.addresses[sub] = append(u.addresses[sub], a)
		writeJSON(w, 201, a)
	})
	mux.HandleFunc("DELETE /v1/me/addresses/{id}", func(w http.ResponseWriter, r *http.Request) {
		u.mu.Lock()
		defer u.mu.Unlock()
		sub := subjectOf(r)
		i := slices.IndexFunc(u.addresses[sub], func(a map[string]any) bool { return a["id"] == r.PathValue("id") })
		if i < 0 {
			problem(w, 404, "identity.address-not-found", "No such address", nil)
			return
		}
		u.addresses[sub] = slices.Delete(u.addresses[sub], i, i+1)
		w.WriteHeader(204)
	})
}

func (u *Upstreams) contentRoutes(mux *http.ServeMux) {
	// Shapes follow contracts/openapi/content.yaml.
	mux.HandleFunc("GET /v1/site-config", func(w http.ResponseWriter, _ *http.Request) {
		w.Header().Set("ETag", `"rev-7"`)
		w.Header().Set("Cache-Control", "public, max-age=60, stale-while-revalidate=600")
		writeJSON(w, 200, map[string]any{"revision": 7,
			"socials": []map[string]any{{"network": "instagram", "url": "https://instagram.com/afrotransact", "label": "Instagram"},
				{"network": "myspace", "url": "https://myspace.com/x", "label": "MySpace"}},
			"contacts": map[string]any{"phone": "+1 713 555 0100", "phoneE164": "+17135550100", "supportEmail": "support@afrotransact.com", "privacyEmail": "privacy@afrotransact.com",
				"accessibilityEmail": "a11y@afrotransact.com", "legalEmail": "legal@afrotransact.com", "pressEmail": "press@afrotransact.com",
				"partnersEmail": "partners@afrotransact.com", "careersEmail": "jobs@afrotransact.com", "address": "Houston, TX",
				"postalAddress": map[string]any{"line1": "1 Main", "city": "Houston", "region": "TX", "postalCode": "77002", "country": "US"}},
			"legal": []map[string]any{{"key": "terms", "title": "Conditions of Use", "version": "3", "effective": "2026-09-01", "href": "/legal/terms", "draft": false},
				{"key": "privacy", "title": "Privacy", "version": "4", "effective": "2026-12-01", "href": "/legal/privacy", "draft": true}},
			"identityProviders": []map[string]any{{"id": "apple", "name": "Apple", "order": 2}, {"id": "google", "name": "Google", "order": 1}},
			"locales":           []map[string]any{{"code": "en", "name": "English", "dir": "ltr"}, {"code": "ar", "name": "العربية", "dir": "rtl"}},
			"market":            map[string]any{"code": "us", "currency": "USD", "country": "US"},
			"appLinks":          map[string]any{"ios": "https://apps.apple.com/app/afrotransact"},
			"paymentMethods":    []string{"visa", "mastercard"},
			"smsProgramName":    "AfroTransact Alerts",
			"updatedAt":         "2026-10-01T00:00:00Z"})
	})
	mux.HandleFunc("GET /v1/placements/resolve", func(w http.ResponseWriter, _ *http.Request) {
		w.Header().Set("Cache-Control", "public, max-age=30")
		writeJSON(w, 200, map[string]any{"market": "us", "placements": []map[string]any{
			{"id": "plc_ann", "slot": "announcement_bar", "priority": 30, "payload": map[string]any{"tone": "gold", "icon": "ph ph-truck", "text": "Free delivery over $35", "cta": "Shop", "href": "/s"}},
			{"id": "plc_hero", "slot": "hero_carousel", "priority": 40, "label": "Sponsored", "advertiser": "Kingston Kitchen",
				"payload": map[string]any{"theme": "ink", "kicker": "New", "title": "Taste of home", "sub": "Groceries from home", "cta": "Shop", "href": "/s", "label": "Sponsored", "imageUrl": nil}},
			{"id": "plc_tiles", "slot": "home_tiles", "priority": 10, "payload": map[string]any{"title": "Shop by community", "cta": "See all", "href": "/communities",
				"cells": []map[string]any{{"label": "Nigerian", "href": "/communities/nigerian", "imageUrl": nil}, {"label": "Ghanaian", "href": "/communities/ghanaian"}}}},
			{"id": "plc_banner", "slot": "display_banner", "priority": 10, "payload": map[string]any{"position": "home-mid", "advertiser": "Bonwire Weavers", "title": "Kente", "sub": "Hand-woven", "cta": "Shop", "href": "/s?q=kente", "imageUrl": nil}},
			{"id": "plc_row_fast", "slot": "home_product_row", "priority": 20, "payload": map[string]any{"title": "Pantry staples", "href": "/s?q=garri", "query": "jollof OR garri OR nothing-matches", "minItems": 1}},
			{"id": "plc_row_picked", "slot": "home_product_row", "priority": 10, "payload": map[string]any{"title": "Picked for you", "href": "/s", "skus": []string{"ATSHEA0001", "ATNOPE0000"}, "minItems": 1}},
			{"id": "plc_unknown", "slot": "checkout_cross_sell", "priority": 10, "payload": map[string]any{"title": "x", "skus": []string{"ATSHEA0001"}}},
		}})
	})
	mux.HandleFunc("POST /v1/placements/{id}/events", func(w http.ResponseWriter, r *http.Request) {
		if r.PathValue("id") == "plc_gone" {
			problem(w, 404, "content.placement-not-found", "No such placement", nil)
			return
		}
		w.WriteHeader(204)
	})
	mux.HandleFunc("GET /v1/markets/eligibility", func(w http.ResponseWriter, r *http.Request) {
		allowed := r.URL.Query().Get("state") != "NY" // New York switched off in this fixture
		writeJSON(w, 200, map[string]any{"country": r.URL.Query().Get("country"), "countryStatus": "LIVE", "region": r.URL.Query().Get("state"),
			"onboardingAllowed": true, "deliveryAllowed": allowed, "marketsVersion": 3})
	})
	mux.HandleFunc("GET /v1/markets/countries/{code}", func(w http.ResponseWriter, r *http.Request) {
		cc := strings.ToUpper(r.PathValue("code"))
		writeJSON(w, 200, map[string]any{
			"code": cc, "name": "United States", "status": "LIVE",
			"regions": []map[string]any{
				{"code": "TX", "name": "Texas", "kind": "STATE", "status": "LIVE", "everyCity": true, "cities": []any{}},
				{"code": "NY", "name": "New York", "kind": "STATE", "status": "OFF", "everyCity": false, "cities": []any{}},
			},
		})
	})
	mux.HandleFunc("POST /v1/newsletter/subscriptions", func(w http.ResponseWriter, _ *http.Request) {
		writeJSON(w, 202, map[string]any{"status": "pending_confirmation"})
	})
	mux.HandleFunc("GET /v1/legal", func(w http.ResponseWriter, _ *http.Request) {
		w.Header().Set("Cache-Control", "public, max-age=60")
		docs := make([]map[string]any, 0, len(legalFixtureTitles))
		for _, k := range legalFixtureOrder {
			docs = append(docs, map[string]any{"key": k, "title": legalFixtureTitles[k], "version": "1.0", "effectiveDate": "2026-10-10",
				"href": "/legal/" + k, "draftBanner": true})
		}
		// A key this BFF does not know must be dropped from the index, not forwarded.
		docs = append(docs, map[string]any{"key": "future-policy", "title": "Future", "version": "1.0", "effectiveDate": "2027-01-01",
			"href": "/legal/future-policy", "draftBanner": false})
		writeJSON(w, 200, map[string]any{"documents": docs})
	})
	mux.HandleFunc("GET /v1/legal/{key}", func(w http.ResponseWriter, r *http.Request) {
		key := r.PathValue("key")
		title, ok := legalFixtureTitles[key]
		if !ok {
			problem(w, 404, "content.legal-not-found", "Not found", nil)
			return
		}
		w.Header().Set("Cache-Control", "public, max-age=60")
		loc := r.URL.Query().Get("locale")
		writeJSON(w, 200, map[string]any{"key": key, "title": title, "version": "1.0", "effectiveDate": "2026-10-10",
			"status": "CURRENT", "draftBanner": true, "locale": "en", "binding": true, "translationFallback": loc != "en", "bindingLocale": "en",
			"body": "# " + title + "\n\n## Program\n\nAfroTransact Alerts sends order updates.\n", "outline": []map[string]any{{"id": "program", "title": "Program"}},
			"versions": []map[string]any{{"version": "1.0", "effectiveDate": "2026-10-10", "status": "CURRENT", "archivedAt": nil, "changeSummary": "First draft"}},
			"href":     "/legal/" + key, "archivedAt": nil})
	})
	mux.HandleFunc("GET /v1/legal/{key}/versions/{version}", func(w http.ResponseWriter, r *http.Request) {
		problem(w, 404, "content.legal-version-not-found", "No such version", nil)
	})
	mux.HandleFunc("GET /v1/help/articles", func(w http.ResponseWriter, r *http.Request) {
		u.mu.Lock()
		u.LastHelpQuery = r.URL.Query()
		u.mu.Unlock()
		if r.URL.Query().Get("cursor") == "bad" {
			problem(w, 422, "content.invalid-cursor", "The cursor is invalid", map[string]any{"fieldErrors": map[string]string{"cursor": "Invalid"}})
			return
		}
		w.Header().Set("Cache-Control", "public, max-age=60")
		items := []map[string]any{{"slug": "shipping", "topic": "ORDERS_DELIVERY", "topicTitle": "Orders & delivery", "title": "Shipping & delivery",
			"summary": "Carriers and pickup", "updatedAt": "2026-10-11T00:00:00Z"}}
		var next any = "b2Ox"
		if r.URL.Query().Get("cursor") != "" {
			items = []map[string]any{{"slug": "press", "topic": "COMPANY", "topicTitle": "About AfroTransact", "title": "Press", "summary": "Media enquiries", "updatedAt": "2026-10-11T00:00:00Z"}}
			next = nil
		}
		writeJSON(w, 200, map[string]any{"items": items, "nextCursor": next,
			"topics": []map[string]any{{"key": "ORDERS_DELIVERY", "title": "Orders & delivery", "count": 1}, {"key": "COMPANY", "title": "About AfroTransact", "count": 1}}})
	})
	mux.HandleFunc("GET /v1/help/articles/{slug}", func(w http.ResponseWriter, r *http.Request) {
		if r.PathValue("slug") != "help-center" {
			problem(w, 404, "content.help-article-not-found", "No help article", nil)
			return
		}
		writeJSON(w, 200, map[string]any{"slug": "help-center", "topic": "ORDERS_DELIVERY", "topicTitle": "Orders & delivery", "title": "Help center",
			"summary": "Track, return, contact", "status": "PUBLISHED", "version": 3, "updatedAt": "2026-10-11T00:00:00Z",
			"sections": []map[string]any{{"heading": "Track a package", "body": "[Your orders](/orders) shows every shipment."}}})
	})
	mux.HandleFunc("GET /v1/consent/cookie-policy", func(w http.ResponseWriter, _ *http.Request) {
		w.Header().Set("Cache-Control", "public, max-age=300")
		writeJSON(w, 200, map[string]any{"noticeVersion": "2.1", "effectiveDate": "2026-09-01", "noticeHref": "/legal/cookies",
			"categories": []map[string]any{{"key": "necessary", "name": "Strictly necessary", "description": "Sign-in", "required": true, "gpcOptOut": false, "order": 0},
				{"key": "advertising", "name": "Advertising", "description": "Ads", "required": false, "gpcOptOut": true, "order": 30}},
			"cookies": []map[string]any{{"name": "at_session", "provider": "AfroTransact", "purpose": "Keeps you signed in", "duration": "Session", "category": "necessary"}}})
	})
	mux.HandleFunc("POST /v1/consent/records", func(w http.ResponseWriter, r *http.Request) {
		var b map[string]any
		_ = json.NewDecoder(r.Body).Decode(&b)
		u.mu.Lock()
		u.LastConsent, u.LastConsentGPC = b, r.Header.Get("Sec-GPC")
		u.mu.Unlock()
		optOut, _ := b["saleOptOut"].(bool)
		gpc, _ := b["gpc"].(bool)
		ads := false
		if cats, ok := b["categories"].(map[string]any); ok {
			ads, _ = cats["advertising"].(bool)
		}
		writeJSON(w, 201, map[string]any{"id": "7d8a1c2e-0000-4000-8000-000000000001", "categories": map[string]bool{"necessary": true, "advertising": ads && !optOut && !gpc},
			"gpc": gpc, "saleOptOut": optOut || gpc, "policyVersion": "2.1", "recordedAt": "2026-10-11T00:00:00Z"})
	})
	mux.HandleFunc("POST /v1/privacy/requests", func(w http.ResponseWriter, r *http.Request) {
		var b map[string]any
		_ = json.NewDecoder(r.Body).Decode(&b)
		u.mu.Lock()
		u.LastPrivacyRequest, u.LastPrivacyBearer = b, strings.TrimPrefix(r.Header.Get("Authorization"), "Bearer ")
		u.mu.Unlock()
		writeJSON(w, 201, map[string]any{"reference": "PR-100001", "type": b["type"], "status": "RECEIVED",
			"submittedAt": "2026-10-11T00:00:00Z", "dueAt": "2026-11-25T00:00:00Z"})
	})
	mux.HandleFunc("GET /v1/careers/jobs", func(w http.ResponseWriter, _ *http.Request) {
		writeJSON(w, 200, map[string]any{"teams": []string{"Platform"}, "locations": []string{"Remote (US)"}, "jobs": []map[string]any{
			{"id": "eng-1", "title": "Backend engineer", "team": "Platform", "location": "Remote (US)", "type": "Full-time", "pay": "$150k–$190k", "summary": "Build the BFF", "responsibilities": []string{"Ship"}, "requirements": []string{"Go"}, "status": "OPEN", "postedAt": "2026-09-01T00:00:00Z"},
			{"id": "old-1", "title": "Closed role", "team": "Platform", "location": "Remote", "type": "Full-time", "pay": "-", "summary": "-", "status": "CLOSED"}}})
	})
	mux.HandleFunc("POST /v1/careers/jobs/{id}/applications", func(w http.ResponseWriter, r *http.Request) {
		if r.PathValue("id") != "eng-1" {
			problem(w, 404, "content.job-not-found", "No such job", nil)
			return
		}
		var b map[string]any
		_ = json.NewDecoder(r.Body).Decode(&b)
		if b["resumeAssetId"] == nil {
			problem(w, 422, "content.rule-violation", "Application invalid", map[string]any{"fieldErrors": map[string]string{"resumeAssetId": "Upload your résumé"}})
			return
		}
		writeJSON(w, 201, map[string]any{"reference": "CAR-100001", "jobId": "eng-1", "submittedAt": time.Now()})
	})
}
