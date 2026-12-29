package httpapi_test

import (
	"net/url"
	"slices"
	"strconv"
	"strings"
	"testing"
	"time"

	"github.com/golang-jwt/jwt/v5"

	"github.com/billionairedev24/diaspora-commerce/go/services/gateway-bff/internal/testkit"
)

// signIn runs the whole authorization-code + PKCE flow: BFF → identity authorize (simulated) → BFF callback.
func signIn(t *testing.T, bff *testkit.BFF, b *browser, returnTo string) resp {
	t.Helper()
	r := b.do("GET", "/v1/auth/login?returnTo="+url.QueryEscape(returnTo), nil)
	mustStatus(t, r, 302)
	loc, err := url.Parse(r.header.Get("Location"))
	if err != nil {
		t.Fatal(err)
	}
	q := loc.Query()
	if loc.Path != "/oauth2/authorize" || q.Get("response_type") != "code" || q.Get("client_id") != "gateway-bff" ||
		q.Get("code_challenge_method") != "S256" || len(q.Get("code_challenge")) != 43 || q.Get("state") == "" || q.Get("nonce") == "" ||
		q.Get("redirect_uri") != testkit.RedirectURI || !strings.Contains(q.Get("scope"), "openid") {
		t.Fatalf("authorize redirect = %s", loc)
	}
	code := bff.Upstreams.IssueCode(q.Get("code_challenge"), q.Get("nonce"), "user-1", testkit.RedirectURI)
	return b.do("GET", "/v1/auth/oidc/callback?code="+url.QueryEscape(code)+"&state="+url.QueryEscape(q.Get("state")), nil)
}

func TestSignInRotatesSessionMergesCartRefreshesAndSignsOut(t *testing.T) {
	bff, b := setup(t, testkit.Options{})
	// Guest state before sign-in: a cart line and a deliver-to ZIP.
	mustStatus(t, b.do("POST", "/v1/cart/items", map[string]any{"offerId": "ATSHEAV001", "quantity": 2}), 200)
	mustStatus(t, b.do("PUT", "/v1/delivery-location", map[string]any{"zip": "10456"}), 200)
	guestCookie := b.cookie
	if me := b.do("GET", "/v1/me", nil).json(t); me["authenticated"] != false || me["user"] != nil {
		t.Fatalf("guest me = %v", me)
	}

	r := signIn(t, bff, b, "/cart?x=1")
	mustStatus(t, r, 302)
	if loc := r.header.Get("Location"); loc != testkit.WebOrigin+"/cart?x=1" {
		t.Fatalf("callback redirect = %s", loc)
	}
	if b.cookie == "" || b.cookie == guestCookie {
		t.Fatal("sign-in must rotate the session id")
	}
	if keys := bff.Store.(*testkit.MemStore).SessionKeys(); len(keys) != 1 {
		t.Fatalf("old session not deleted: %v", keys)
	}
	me := b.do("GET", "/v1/me", nil).json(t)
	user := me["user"].(map[string]any)
	if me["authenticated"] != true || user["initials"] != "AN" || user["email"] != "adaeze@example.com" || me["counts"] == nil {
		t.Fatalf("me = %v", me)
	}
	// Guest cart merged into the customer's cart; ZIP carried over.
	cart := b.do("GET", "/v1/cart", nil).json(t)
	if ls := lines(t, cart); len(ls) != 1 || num(ls[0], "quantity") != 2 {
		t.Fatalf("merged cart = %v", cart)
	}
	if loc := b.do("GET", "/v1/delivery-location", nil).json(t); loc["zip"] != "10456" {
		t.Fatalf("zip after sign-in = %v", loc)
	}

	// Near expiry the BFF refreshes with the (single-use) refresh token.
	before := bff.Upstreams.CallCount("POST /oauth2/token")
	bff.Clock.T = time.Now().Add(bff.Upstreams.AccessTTL - 5*time.Second)
	mustStatus(t, b.do("GET", "/v1/me", nil), 200)
	if after := bff.Upstreams.CallCount("POST /oauth2/token"); after != before+1 {
		t.Fatalf("token calls %d → %d; want one refresh", before, after)
	}
	bff.Clock.T = time.Time{}
	mustStatus(t, b.do("GET", "/v1/me", nil), 200)
	if after := bff.Upstreams.CallCount("POST /oauth2/token"); after != before+1 {
		t.Fatal("a fresh token must not be refreshed again")
	}

	// Sign-out revokes the refresh token, clears the cookie and hands back identity's end-session URL (single
	// sign-out) returning to the calling app's signed-out landing (registered at identity per app).
	r = b.do("POST", "/v1/auth/sign-out", nil)
	mustStatus(t, r, 200)
	if ck := r.header.Get("Set-Cookie"); !strings.Contains(ck, "Max-Age=0") {
		t.Fatalf("cookie not cleared: %q", ck)
	}
	logout, err := url.Parse(r.json(t)["redirectTo"].(string))
	if err != nil || logout.Path != "/connect/logout" || logout.Query().Get("id_token_hint") == "" ||
		logout.Query().Get("client_id") != "gateway-bff" ||
		logout.Query().Get("post_logout_redirect_uri") != testkit.WebOrigin+"/api/bff/v1/auth/signed-out/storefront" ||
		logout.Query().Has("state") {
		t.Fatalf("logout redirect = %v (%v)", logout, err)
	}
	if rev := bff.Upstreams.Revoked(); len(rev) < 1 || !strings.HasPrefix(rev[0], "rt-") {
		t.Fatalf("revoked = %v", rev)
	}
	if me := b.do("GET", "/v1/me", nil).json(t); me["authenticated"] != false {
		t.Fatalf("after sign-out = %v", me)
	}
}

func TestRefreshRejectedSignsOut(t *testing.T) {
	bff, b := setup(t, testkit.Options{})
	mustStatus(t, signIn(t, bff, b, "/"), 302)
	mustStatus(t, b.do("PUT", "/v1/delivery-location", map[string]any{"zip": "10456"}), 200)
	// Another device rotated the refresh token: identity answers invalid_grant and the customer is signed out,
	// keeping the guest state (deliver-to ZIP) on the same session.
	bff.Upstreams.ForgetRefreshTokens()
	bff.Clock.T = time.Now().Add(time.Hour)
	if me := b.do("GET", "/v1/me", nil).json(t); me["authenticated"] != false {
		t.Fatalf("me after invalid_grant = %v", me)
	}
	if loc := b.do("GET", "/v1/delivery-location", nil).json(t); loc["zip"] != "10456" {
		t.Fatalf("guest state lost: %v", loc)
	}
}

func TestIdentityDownWithExpiredTokenDoesNotCrash(t *testing.T) {
	bff, b := setup(t, testkit.Options{})
	mustStatus(t, signIn(t, bff, b, "/"), 302)
	bff.Upstreams.Close() // every upstream (identity included) is gone
	bff.Clock.T = time.Now().Add(time.Hour)
	if me := b.do("GET", "/v1/me", nil).json(t); me["authenticated"] != false {
		t.Fatalf("me with identity down and expired token = %v", me)
	}
	r := b.do("GET", "/v1/search?q=x", nil)
	mustStatus(t, r, 503)
	if c := problemCode(t, r); c != "UPSTREAM_UNAVAILABLE" {
		t.Fatalf("code = %s", c)
	}
}

func TestCallbackRejectsUnknownStateAndForeignReturnTo(t *testing.T) {
	bff, b := setup(t, testkit.Options{})
	r := b.do("GET", "/v1/auth/oidc/callback?code=x&state=forged", nil)
	mustStatus(t, r, 302)
	if loc := r.header.Get("Location"); loc != testkit.WebOrigin+"/signin?error=expired" {
		t.Fatalf("location = %s", loc)
	}
	r = signIn(t, bff, b, "https://evil.example/steal")
	if loc := r.header.Get("Location"); loc != testkit.WebOrigin+"/" {
		t.Fatalf("absolute returnTo must be dropped: %s", loc)
	}
	r = b.do("GET", "/v1/auth/login?returnTo=//evil.example", nil)
	if strings.Contains(r.header.Get("Location"), "evil") {
		t.Fatal("protocol-relative returnTo leaked")
	}
	// Identity reported an error.
	r = b.do("GET", "/v1/auth/login", nil)
	state, _ := url.Parse(r.header.Get("Location"))
	r = b.do("GET", "/v1/auth/oidc/callback?error=access_denied&state="+state.Query().Get("state"), nil)
	if loc := r.header.Get("Location"); loc != testkit.WebOrigin+"/signin?error=access_denied" {
		t.Fatalf("location = %s", loc)
	}
}

func TestSocialProviders(t *testing.T) {
	_, b := setup(t, testkit.Options{})
	r := b.do("GET", "/v1/auth/oidc/google/authorize?returnTo=/p/ATSHEA0001", nil)
	mustStatus(t, r, 302)
	loc, _ := url.Parse(r.header.Get("Location"))
	if loc.Query().Get("idp_hint") != "google" {
		t.Fatalf("location = %s", loc)
	}
	for _, p := range []string{"apple", "myspace"} {
		r = b.do("GET", "/v1/auth/oidc/"+p+"/authorize", nil)
		mustStatus(t, r, 404)
		if c := problemCode(t, r); c != "PROVIDER_DISABLED" {
			t.Fatalf("%s: code = %s", p, c)
		}
	}
}

func TestAppBearerTokens(t *testing.T) {
	bff, b := setup(t, testkit.Options{})
	b.origin = ""
	tok := bff.Upstreams.Token(jwt.MapClaims{"sub": "user-9", "pt": "CUSTOMER"})
	b.headers["Authorization"] = "Bearer " + tok
	if me := b.do("GET", "/v1/me", nil).json(t); me["authenticated"] != true {
		t.Fatalf("me = %v", me)
	}
	// Bearer requests skip the Origin check and keep app state per subject.
	mustStatus(t, b.do("PUT", "/v1/delivery-location", map[string]any{"zip": "10456"}), 200)
	if loc := b.do("GET", "/v1/delivery-location", nil).json(t); loc["zip"] != "10456" {
		t.Fatalf("app zip = %v", loc)
	}
	if b.cookie != "" {
		t.Fatal("apps get no cookie")
	}
	mustStatus(t, b.do("POST", "/v1/cart/items", map[string]any{"offerId": "ATSHEAV001", "quantity": 1}), 200)
	b.headers["Authorization"] = "Bearer not-a-jwt"
	r := b.do("GET", "/v1/me", nil)
	mustStatus(t, r, 401)
	if c := problemCode(t, r); c != "UNAUTHENTICATED" {
		t.Fatalf("code = %s", c)
	}
	// Anonymous app: the cart service issues a guest cart id, echoed as X-Guest-Cart.
	delete(b.headers, "Authorization")
	r = b.do("POST", "/v1/cart/items", map[string]any{"offerId": "ATSHEAV001", "quantity": 1})
	mustStatus(t, r, 200)
	if b.cookie == "" {
		t.Fatal("anonymous app without bearer uses the cookie session")
	}
}

// Seller Center and the staff console sign in through their own origin's callback, so the session cookie is set on
// their host, and land back on the absolute returnTo; other origins are never redirect targets.
func TestSignInFromAnotherAppReturnsThere(t *testing.T) {
	bff, b := setup(t, testkit.Options{})
	r := b.do("GET", "/v1/auth/login?returnTo="+url.QueryEscape(testkit.SellerCenterOrigin+"/orders?tab=open"), nil)
	mustStatus(t, r, 302)
	loc, _ := url.Parse(r.header.Get("Location"))
	q := loc.Query()
	if q.Get("redirect_uri") != testkit.SellerCenterRedirectURI {
		t.Fatalf("redirect_uri = %s", q.Get("redirect_uri"))
	}
	code := bff.Upstreams.IssueCode(q.Get("code_challenge"), q.Get("nonce"), "user-1", testkit.SellerCenterRedirectURI)
	r = b.do("GET", "/v1/auth/oidc/callback?code="+url.QueryEscape(code)+"&state="+url.QueryEscape(q.Get("state")), nil)
	mustStatus(t, r, 302)
	if to := r.header.Get("Location"); to != testkit.SellerCenterOrigin+"/orders?tab=open" {
		t.Fatalf("callback redirect = %s", to)
	}
	b.origin = testkit.SellerCenterOrigin
	r = b.do("POST", "/v1/auth/sign-out", nil)
	mustStatus(t, r, 200)
	logout, _ := url.Parse(r.json(t)["redirectTo"].(string))
	if logout.Query().Get("post_logout_redirect_uri") != testkit.SellerCenterOrigin+"/api/bff/v1/auth/signed-out/seller-center" {
		t.Fatalf("post-logout = %s", logout)
	}
	// Signed out: nothing to end at identity any more, so straight to Seller Center's signed-out landing.
	if v := b.do("POST", "/v1/auth/sign-out", nil).json(t); v["redirectTo"] != testkit.SellerCenterOrigin+"/api/bff/v1/auth/signed-out/seller-center" {
		t.Fatalf("second sign-out = %v", v)
	}
}

func TestForeignOriginErrorRedirectsToLoginWithoutStorefrontError(t *testing.T) {
	bff, b := setup(t, testkit.Options{})
	// Sign in to storefront first to establish a storefront session.
	mustStatus(t, signIn(t, bff, b, "/"), 302)
	if b.cookie == "" {
		t.Fatal("expected storefront session cookie")
	}

	// Now navigate towards Seller Center.
	r := b.do("GET", "/v1/auth/login?returnTo="+url.QueryEscape(testkit.SellerCenterOrigin+"/orders"), nil)
	mustStatus(t, r, 302)
	loc, _ := url.Parse(r.header.Get("Location"))
	state := loc.Query().Get("state")

	// If identity returns an error, gateway-bff routes directly to Seller Center's login start
	// with prompt=login, never showing an intermediate storefront error page.
	r = b.do("GET", "/v1/auth/oidc/callback?error=access_denied&state="+state, nil)
	mustStatus(t, r, 302)
	wantLoc := testkit.SellerCenterOrigin + "/api/bff/v1/auth/login?prompt=login&retried=1&returnTo=" + url.QueryEscape(testkit.SellerCenterOrigin+"/orders")
	if got := r.header.Get("Location"); got != wantLoc {
		t.Fatalf("location = %s, want %s", got, wantLoc)
	}

	// Cross-app session ID difference does not trigger state_mismatch for foreign origins.
	r = b.do("GET", "/v1/auth/login?returnTo="+url.QueryEscape(testkit.SellerCenterOrigin+"/dashboard"), nil)
	mustStatus(t, r, 302)
	loc, _ = url.Parse(r.header.Get("Location"))
	q := loc.Query()
	code := bff.Upstreams.IssueCode(q.Get("code_challenge"), q.Get("nonce"), "user-1", testkit.SellerCenterRedirectURI)

	// Simulate different cookie context on Seller Center origin proxy
	b.cookie = "other-cookie"
	r = b.do("GET", "/v1/auth/oidc/callback?code="+url.QueryEscape(code)+"&state="+url.QueryEscape(q.Get("state")), nil)
	mustStatus(t, r, 302)
	if to := r.header.Get("Location"); to != testkit.SellerCenterOrigin+"/dashboard" {
		t.Fatalf("callback redirect = %s, want %s", to, testkit.SellerCenterOrigin+"/dashboard")
	}
}

// Signing out of each web app ends the identity session too (single sign-out) and comes back to that app: the
// storefront stays signed out on the page (with signedOut=1 for the toast), Seller Center and the staff console go
// straight to their own branded sign-in (prompt=login, notice=signed_out) and return there afterwards.
func TestSignOutReturnsEachAppToItsOwnPage(t *testing.T) {
	bff, b := setup(t, testkit.Options{})
	cases := []struct {
		origin, app, callback string
	}{
		{testkit.WebOrigin, "storefront", testkit.RedirectURI},
		{testkit.SellerCenterOrigin, "seller-center", testkit.SellerCenterRedirectURI},
		{testkit.StaffConsoleOrigin, "staff-console", testkit.StaffConsoleRedirectURI},
	}
	for _, c := range cases {
		b.origin = c.origin
		r := b.do("GET", "/v1/auth/login?returnTo="+url.QueryEscape(c.origin+"/start"), nil)
		loc, _ := url.Parse(r.header.Get("Location"))
		q := loc.Query()
		if q.Get("redirect_uri") != c.callback {
			t.Fatalf("%s: redirect_uri = %s", c.app, q.Get("redirect_uri"))
		}
		code := bff.Upstreams.IssueCode(q.Get("code_challenge"), q.Get("nonce"), "user-1", c.callback)
		mustStatus(t, b.do("GET", "/v1/auth/oidc/callback?code="+url.QueryEscape(code)+"&state="+url.QueryEscape(q.Get("state")), nil), 302)

		r = b.do("POST", "/v1/auth/sign-out", map[string]any{"returnTo": "/orders?tab=open"})
		mustStatus(t, r, 200)
		logout, _ := url.Parse(r.json(t)["redirectTo"].(string))
		lq := logout.Query()
		landing := c.origin + "/api/bff/v1/auth/signed-out/" + c.app
		if logout.Path != "/connect/logout" || lq.Get("id_token_hint") == "" || lq.Get("client_id") != "gateway-bff" ||
			lq.Get("post_logout_redirect_uri") != landing || lq.Get("state") != "/orders?tab=open" {
			t.Fatalf("%s: logout = %s", c.app, logout)
		}
	}

	// Identity then sends the browser to the landing (state appended).
	r := b.do("GET", "/v1/auth/signed-out/storefront?state="+url.QueryEscape("/deals?page=2"), nil)
	mustStatus(t, r, 302)
	if to := r.header.Get("Location"); to != testkit.WebOrigin+"/deals?page=2&signedOut=1" {
		t.Fatalf("storefront landing = %s", to)
	}
	if to := b.do("GET", "/v1/auth/signed-out/storefront", nil).header.Get("Location"); to != testkit.WebOrigin+"/?signedOut=1" {
		t.Fatalf("storefront home landing = %s", to)
	}
	// Never an open redirect.
	for _, bad := range []string{"https://evil.example/x", "//evil.example", "/\\evil.example"} {
		if to := b.do("GET", "/v1/auth/signed-out/storefront?state="+url.QueryEscape(bad), nil).header.Get("Location"); to != testkit.WebOrigin+"/?signedOut=1" {
			t.Fatalf("state %q → %s", bad, to)
		}
	}
	for _, c := range cases[1:] {
		r := b.do("GET", "/v1/auth/signed-out/"+c.app+"?state="+url.QueryEscape("/orders"), nil)
		mustStatus(t, r, 302)
		loc, _ := url.Parse(r.header.Get("Location"))
		q := loc.Query()
		if loc.Path != "/oauth2/authorize" || q.Get("redirect_uri") != c.callback || q.Get("prompt") != "login" ||
			q.Get("notice") != "signed_out" || q.Get("client_id") != "gateway-bff" {
			t.Fatalf("%s landing = %s", c.app, loc)
		}
		// Signing in again returns to that app's page.
		code := bff.Upstreams.IssueCode(q.Get("code_challenge"), q.Get("nonce"), "user-1", c.callback)
		back := b.do("GET", "/v1/auth/oidc/callback?code="+url.QueryEscape(code)+"&state="+url.QueryEscape(q.Get("state")), nil)
		if to := back.header.Get("Location"); to != c.origin+"/orders" {
			t.Fatalf("%s: back to %s", c.app, to)
		}
	}
	mustStatus(t, b.do("GET", "/v1/auth/signed-out/nope", nil), 404)

	// A foreign returnTo is never carried.
	b.origin = testkit.WebOrigin
	r = b.do("POST", "/v1/auth/sign-out", map[string]any{"returnTo": "https://evil.example/"})
	mustStatus(t, r, 200)
	foreign, _ := url.Parse(r.json(t)["redirectTo"].(string))
	if foreign.Query().Get("post_logout_redirect_uri") != testkit.WebOrigin+"/api/bff/v1/auth/signed-out/storefront" ||
		foreign.Query().Has("state") {
		t.Fatalf("foreign returnTo sign-out = %s", foreign)
	}
}

// Create account and invitation links go to identity's sign-up page with the hints it honours.
func TestHostedLoginHints(t *testing.T) {
	_, b := setup(t, testkit.Options{})
	r := b.do("GET", "/v1/auth/login?returnTo=%2Fcart&prompt=create&login_hint=ada%40example.com&invitation=inv-123", nil)
	mustStatus(t, r, 302)
	q, _ := url.Parse(r.header.Get("Location"))
	if v := q.Query(); v.Get("prompt") != "create" || v.Get("login_hint") != "ada@example.com" || v.Get("invitation") != "inv-123" {
		t.Fatalf("authorize = %s", q)
	}
	r = b.do("GET", "/v1/auth/login?prompt=consent&login_hint=not-an-email", nil)
	q, _ = url.Parse(r.header.Get("Location"))
	if v := q.Query(); v.Has("prompt") || v.Has("login_hint") || v.Has("invitation") {
		t.Fatalf("unsupported hints must be dropped: %s", q)
	}
}

func TestAccountAddresses(t *testing.T) {
	bff, b := setup(t, testkit.Options{Payments: true})
	r := b.do("GET", "/v1/account/addresses", nil)
	mustStatus(t, r, 401)
	if c := problemCode(t, r); c != "UNAUTHENTICATED" {
		t.Fatalf("code = %s", c)
	}
	mustStatus(t, signIn(t, bff, b, "/"), 302)
	in := map[string]any{"name": "Adaeze Nwosu", "phone": "+17135550142", "line1": "9800 Westheimer Rd", "city": "Houston", "state": "TX", "zip": "77042"}
	r = b.do("POST", "/v1/account/addresses", in)
	mustStatus(t, r, 201)
	if a := r.json(t); a["isDefault"] != true || a["name"] != "Adaeze Nwosu" || a["notice"] != nil || a["verified"] != nil {
		t.Fatalf("created = %v", a)
	}
	// Google cannot find it: the address is saved anyway, with a plain-words notice (saving is never blocked).
	in["line1"] = "1 Nowhere Lane"
	r = b.do("POST", "/v1/account/addresses", in)
	mustStatus(t, r, 201)
	if a := r.json(t); a["notice"] == nil || !strings.Contains(a["notice"].(string), "couldn't find this address") || a["verified"] != nil {
		t.Fatalf("not found = %v", a)
	}
	in["state"] = "Texas"
	mustStatus(t, b.do("POST", "/v1/account/addresses", in), 422)
	page := b.do("GET", "/v1/account/addresses", nil).json(t)
	if len(page["items"].([]any)) != 2 || page["nextCursor"] != nil {
		t.Fatalf("addresses = %v", page)
	}
	r = b.do("DELETE", "/v1/account/addresses/nope", nil)
	mustStatus(t, r, 404)
	if c := problemCode(t, r); c != "ADDRESS_NOT_FOUND" {
		t.Fatalf("code = %s", c)
	}
	if me := b.do("GET", "/v1/me", nil).json(t); num(me["counts"].(map[string]any), "addresses") != 2 || num(me["counts"].(map[string]any), "paymentMethods") != 1 {
		t.Fatalf("counts = %v", me["counts"])
	}
	// Saved methods come from payments' /v1/customers/me routes (testkit shopper fakes: a card and a bank account).
	pms := b.do("GET", "/v1/account/payment-methods", nil).json(t)
	if len(pms["items"].([]any)) != 2 {
		t.Fatalf("payment methods = %v", pms)
	}
	mustStatus(t, b.do("POST", "/v1/account/payment-methods/setup-intents", nil), 201)
	// Orders (orders service) are served; the old self-service returns routes are gone.
	mustStatus(t, b.do("GET", "/v1/account/orders", nil), 200)
	for _, p := range []string{"/v1/account/returns", "/v1/account/returns/RMA-0000ABCD", "/v1/account/orders/" + testkit.ShopperOrderNumber + "/returnable"} {
		if st := b.do("GET", p, nil).status; st != 404 && st != 405 {
			t.Fatalf("%s should be gone, got %d", p, st)
		}
	}
	// Checkout summary composes cart + addresses + payment methods.
	mustStatus(t, b.do("POST", "/v1/cart/items", map[string]any{"offerId": "ATSHEAV001", "quantity": 2}), 200)
	// One address book read for the whole summary (it is used twice inside: the list and the pricing).
	before := bff.Upstreams.CallCount("GET /v1/me/addresses")
	sum := b.do("GET", "/v1/checkout/summary", nil).json(t)
	if got := bff.Upstreams.CallCount("GET /v1/me/addresses") - before; got != 1 {
		t.Fatalf("address book reads for one summary = %d", got)
	}
	if num(sum, "subtotalMinor") != 2500 || num(sum, "shippingMinor") != 599 || num(sum, "totalMinor") != 3099 || len(sum["addresses"].([]any)) != 2 {
		t.Fatalf("summary = %v", sum)
	}
	r = b.do("POST", "/v1/checkout/orders", map[string]any{"addressId": "a", "paymentMethodId": "pm_1", "deliverySelections": []any{map[string]any{"packageId": "org_kente:AFROTRANSACT", "option": "carrier"}}})
	mustStatus(t, r, 422) // missing Idempotency-Key
	b.headers["Idempotency-Key"] = "0123456789abcdef0123"
	r = b.do("POST", "/v1/checkout/orders", map[string]any{"addressId": "a", "paymentMethodId": "pm_1", "deliverySelections": []any{map[string]any{"packageId": "org_kente:AFROTRANSACT", "option": "carrier"}}})
	mustStatus(t, r, 201) // orders' checkout saga (testkit shopper fakes) — the client secret always comes back
	if r.json(t)["paymentClientSecret"] == nil {
		t.Fatalf("placement = %s", r.body)
	}
}

func TestRateLimitOnAuthEndpoints(t *testing.T) {
	u := testkit.NewUpstreams(testkit.Options{})
	t.Cleanup(u.Close)
	bff := testkit.NewBFF(u, testkit.Config{AuthPerMinute: 2})
	b := newBrowser(t, bff.Handler)
	var codes []int
	for range 3 {
		codes = append(codes, b.do("GET", "/v1/auth/login", nil).status)
	}
	if !slices.Equal(codes, []int{302, 302, 429}) {
		t.Fatalf("statuses = %v", codes)
	}
	r := b.do("GET", "/v1/auth/login", nil)
	if r.header.Get("Retry-After") == "" || problemCode(t, r) != "RATE_LIMITED" {
		t.Fatalf("429 = %v %s", r.header, r.body)
	}
}

// A spoofed X-Forwarded-For must not change the rate-limit key: rotating it still hits the limit.
func TestRateLimitIgnoresSpoofedForwardedFor(t *testing.T) {
	u := testkit.NewUpstreams(testkit.Options{})
	t.Cleanup(u.Close)
	bff := testkit.NewBFF(u, testkit.Config{AuthPerMinute: 2, ClientIPHeader: "CF-Connecting-IP"})
	b := newBrowser(t, bff.Handler)
	b.headers["CF-Connecting-IP"] = "203.0.113.7"
	var codes []int
	for i := range 4 {
		b.headers["X-Forwarded-For"] = "198.51.100." + strconv.Itoa(i+1)
		codes = append(codes, b.do("GET", "/v1/auth/login", nil).status)
	}
	if !slices.Equal(codes, []int{302, 302, 429, 429}) {
		t.Fatalf("statuses with rotating X-Forwarded-For = %v", codes)
	}
	// A different edge-reported visitor has its own bucket.
	b.headers["CF-Connecting-IP"] = "203.0.113.8"
	if st := b.do("GET", "/v1/auth/login", nil).status; st != 302 {
		t.Fatalf("other visitor = %d", st)
	}
	// Without the trusted header the socket peer is the key, still not X-Forwarded-For.
	delete(b.headers, "CF-Connecting-IP")
	b.headers["X-Forwarded-For"] = "192.0.2.99"
	if st := b.do("GET", "/v1/auth/login", nil).status; st != 302 {
		t.Fatalf("socket peer bucket = %d", st)
	}
}

func TestRateLimitProxyTokenGatesForwardedVisitor(t *testing.T) {
	u := testkit.NewUpstreams(testkit.Options{})
	t.Cleanup(u.Close)
	bff := testkit.NewBFF(u, testkit.Config{AuthPerMinute: 1, ClientIPHeader: "CF-Connecting-IP", ProxyToken: "s3cret"})
	b := newBrowser(t, bff.Handler)
	b.headers["CF-Connecting-IP"] = "203.0.113.7"
	// Without the token X-AT-Client-IP is ignored: rotating it still hits the limit.
	var codes []int
	for i := range 3 {
		b.headers["X-AT-Client-IP"] = "198.51.100." + strconv.Itoa(i+1)
		codes = append(codes, b.do("GET", "/v1/auth/login", nil).status)
	}
	if !slices.Equal(codes, []int{302, 429, 429}) {
		t.Fatalf("forged proxy header statuses = %v", codes)
	}
	// With the token each visitor the proxy names gets its own bucket.
	b.headers["X-AT-Proxy-Token"] = "s3cret"
	b.headers["X-AT-Client-IP"] = "198.51.100.50"
	if st := b.do("GET", "/v1/auth/login", nil).status; st != 302 {
		t.Fatalf("proxied visitor = %d", st)
	}
	if st := b.do("GET", "/v1/auth/login", nil).status; st != 429 {
		t.Fatalf("proxied visitor repeat = %d", st)
	}
}
