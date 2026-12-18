package testkit

import (
	"log/slog"
	"time"

	"github.com/billionairedev24/diaspora-commerce/go/services/gateway-bff/internal/adapter/httpapi"
	"github.com/billionairedev24/diaspora-commerce/go/services/gateway-bff/internal/adapter/httpclient"
	"github.com/billionairedev24/diaspora-commerce/go/services/gateway-bff/internal/adapter/upstreams"
	"github.com/billionairedev24/diaspora-commerce/go/services/gateway-bff/internal/app"
	"github.com/billionairedev24/diaspora-commerce/go/services/gateway-bff/internal/domain"
	"github.com/billionairedev24/diaspora-commerce/go/services/gateway-bff/internal/port"
)

// TestPublishableKey is the Stripe publishable key the test BFF hands out.
const TestPublishableKey = "pk_test_bff"

// TestStorefrontOrigin is where the test BFF's share links open.
const TestStorefrontOrigin = "https://shop.test"

// shopperServices wires the storefront account/checkout/services/Lola use cases against the shopper fakes.
func shopperServices(u *Upstreams, client func(name, url string) httpclient.Client, identity port.IdentityClient, store port.ReceiptStore, s httpapi.Services,
	estimator domain.Estimator, clock *Clock, log *slog.Logger) httpapi.ShopperServices {
	base := u.URL() + ShopperPrefix
	tokens := upstreams.NewServiceTokens(client("identity", u.URL()), upstreams.IdentityOptions{ClientID: u.ClientID, ClientSecret: u.Secret, Now: clock.Now})
	d := app.ShopperDeps{
		Wallet: upstreams.NewWallet(client("payments", base)), Orders: upstreams.NewCustomerOrders(client("orders", base)),
		Returns: upstreams.NewReturns(client("tax-returns", base), tokens), Payments: upstreams.NewOrderPayments(client("payments", base)), Security: upstreams.NewSecurity(client("identity", base)),
		Bookings:   upstreams.NewCustomerBookings(client("bookings", base)),
		Lola:       upstreams.NewLola(client("ai-gateway", base), upstreams.LolaOptions{BaseURL: base}),
		Arrival:    app.NewArrivalService(upstreams.NewPromise(client("promise", base)), log),
		Delivery:   upstreams.NewDeliveryFacts(client("promise", base), client("carrier-gateway", base), client("geo", base), tokens),
		Offers:        upstreams.NewStorefrontOffers(client("offers", base), nil, time.Minute),
		Catalog:       upstreams.NewCatalog(client("catalog", u.URL()), nil, 0, 0),
		Quotes:        upstreams.NewCustomerQuotes(client("orders", base)),
		Credit:        upstreams.NewCredit(client("payments", base)),
		Membership: upstreams.NewMembership(client("payments", base)),
		Identity:   identity, Checkout: s.Checkout, Carts: s.Cart, Location: s.Location, Estimator: estimator,
		PublishableKey: TestPublishableKey, IdentityPublicURL: u.URL(), Clock: clock.Now, Log: log,
	}
	help := app.NewHelpRequestsService(app.HelpRequestsDeps{Orders: d.Orders, Claims: upstreams.NewHelpRequests(client("trust-ops", base)),
		Media: upstreams.NewMedia(client("media", u.URL())), Receipts: store})
	return httpapi.ShopperServices{HelpRequests: help, Wallet: app.NewWalletService(d), Orders: app.NewCustomerOrdersService(d),
		Checkout: app.NewCheckoutPaymentService(d, s.Site), Security: app.NewSecurityService(d),
		Settings: app.NewAccountSettingsService(app.AccountSettingsDeps{Identity: upstreams.NewAccountSettings(client("identity", base)),
			Alerts: upstreams.NewAlertPreferences(client("notifications", base))}),
		Services: app.NewServicesService(d), Lola: app.NewLolaService(d),
		SearchClicks:   app.NewSearchClickService(upstreams.NewSearchClicks(client("search", u.URL())), "us"),
		PayLinks:       app.NewPayLinkService(upstreams.NewPayLinks(client("orders", base), tokens), TestPublishableKey),
		BusinessPages:  app.NewBusinessPageService(upstreams.NewBusinessPages(client("seller", base)), d.Bookings, s.Search),
		Credit:         app.NewCreditService(d.Credit, d.Orders, TestPublishableKey),
		DeliveryQuotes: app.NewDeliveryQuotesService(upstreams.NewCustomerQuotes(client("orders", base))),
		Membership:     app.NewMembershipService(d.Membership, tokens, s.Cart),
		Referral:       app.NewReferralService(upstreams.NewReferral(client("payments", base)), TestStorefrontOrigin),
		Reviews: app.NewProductReviewService(upstreams.NewReviews(client("catalog", u.URL())), upstreams.NewMedia(client("media", u.URL())),
			upstreams.NewAccountSettings(client("identity", base)))}
}
