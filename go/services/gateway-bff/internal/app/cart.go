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
	"regexp"
	"slices"
	"strconv"
	"strings"
	"sync"
	"time"

	"github.com/billionairedev24/diaspora-commerce/go/services/gateway-bff/internal/domain"
	"github.com/billionairedev24/diaspora-commerce/go/services/gateway-bff/internal/port"
)

// CartService maps the contract's cart (lineId/savedId, selection for checkout, stock-capped quantities with
// STOCK_LIMIT problems) onto the cart service. Line and saved ids are variant ATINs; a line's offerId is the
// offers-service offer the shopper chose (validated through offers before the cart service is called). The cart service has no line
// selection, so the BFF keeps the deselected lines in Valkey keyed by the cart owner (new lines start selected).
type CartService interface {
	Get(ctx context.Context, c *domain.Caller) (domain.Cart, error)
	Add(ctx context.Context, c *domain.Caller, offerID string, qty int) (domain.Cart, error)
	UpdateLine(ctx context.Context, c *domain.Caller, lineID string, qty *int, selected *bool) (domain.Cart, error)
	RemoveLine(ctx context.Context, c *domain.Caller, lineID string) (domain.Cart, error)
	SelectAll(ctx context.Context, c *domain.Caller, selected bool) (domain.Cart, error)
	SaveForLater(ctx context.Context, c *domain.Caller, lineID string) (domain.Cart, error)
	MoveToCart(ctx context.Context, c *domain.Caller, savedID string) (domain.Cart, error)
	RemoveSaved(ctx context.Context, c *domain.Caller, savedID string) (domain.Cart, error)
	// SetPreorderFulfilment chooses DOOR or PICKUP for the pre-order package of a window (PUT /v1/cart/preorder-fulfilment).
	SetPreorderFulfilment(ctx context.Context, c *domain.Caller, windowID, fulfilment string) (domain.Cart, error)
	// Snapshot returns the presented cart with the raw upstream cart (checkout).
	Snapshot(ctx context.Context, c *domain.Caller) (domain.Cart, port.UpstreamCart, error)
}

// CartDeps are the CartService's collaborators.
type CartDeps struct {
	Cart      port.CartClient
	Catalog   port.CatalogClient
	Inventory port.InventoryClient
	// Offers validates offer ids (buyable) for add-to-cart; optional (without it offer ids are ATINs).
	Offers    port.StorefrontOffersClient
	Selection port.SelectionStore
	Sessions  SessionService
	Estimator domain.Estimator
	Clock     Clock
	Log       *slog.Logger
	// Location and Market supply the delivery place sent with cart calls (optional).
	Location LocationService
	Market   string
	// ShippingSettings reads the staff delivery fee when none was ever read (optional).
	ShippingSettings ShippingSettingsEnsurer
	// Places (the shopper's place in the one priority order) and Arrival (real delivery windows) date each package; both
	// optional: without either no package carries a date.
	Places  PlaceResolver
	Arrival ArrivalService
	// Optional deliverability dependencies; when omitted deliverability is not restricted.
	GeoZip        func(ctx context.Context, zip string) (port.GeoAddress, error)
	Delivery      port.DeliveryFactsClient
	LocalDelivery port.LocalDeliveryClient
	GeoReach      port.ReachAreasClient
	Content       port.ContentClient
	SelfShipping  port.SelfShippingClient
}

type cartServiceImpl struct {
	d              CartDeps
	deliverability *deliverabilityEvaluator
}

var _ CartService = (*cartServiceImpl)(nil)

// NewCartService returns the CartService.
func NewCartService(d CartDeps) CartService {
	if d.Log == nil {
		d.Log = slog.Default()
	}
	eval := newDeliverabilityEvaluator(deliverabilityDeps{
		Location: d.Location, Places: d.Places, GeoZip: d.GeoZip, Delivery: d.Delivery,
		LocalDelivery: d.LocalDelivery, GeoReach: d.GeoReach, Content: d.Content,
		SelfShipping: d.SelfShipping, Estimator: d.Estimator, Market: d.Market, Log: d.Log,
	})
	return &cartServiceImpl{d: d, deliverability: eval}
}

func owner(c *domain.Caller) port.CartOwner {
	return port.CartOwner{BearerToken: c.BearerToken, GuestID: c.GuestCartID()}
}

// owner adds the shopper's delivery place, so cart-service can group pre-order lines by window.
func (s *cartServiceImpl) owner(ctx context.Context, c *domain.Caller) port.CartOwner {
	o := owner(c)
	if s.d.Location == nil {
		return o
	}
	loc := s.d.Location.Current(ctx, c)
	if zip := strings.TrimSpace(loc.ZIP); len(zip) == 5 {
		o.Zip = zip
	}
	if loc.State == "" {
		return o
	}
	p, errs := domain.NormalizePlace(s.d.Market, loc.State, loc.City)
	if len(errs) > 0 {
		return o
	}
	o.Country, o.Region, o.City = p.Country, p.Region, p.City
	return o
}

func selectionOwner(c *domain.Caller) string {
	if c.Authenticated() {
		return "user:" + c.Subject
	}
	if g := c.GuestCartID(); g != "" {
		return "guest:" + g
	}
	return ""
}

func emptyCart() domain.Cart {
	return domain.Cart{CartID: "cart_new", Currency: domain.Currency, Packages: []domain.CartPackage{}, Saved: []domain.SavedItem{}}
}

// remember stores a guest cart id the cart service issued (web: in the session; app: echoed as X-Guest-Cart).
func (s *cartServiceImpl) remember(ctx context.Context, c *domain.Caller, up port.UpstreamCart) error {
	if up.GuestID == "" || up.GuestID == c.GuestCartID() {
		return nil
	}
	if c.App {
		c.IssuedGuestCartID = up.GuestID
		return nil
	}
	s.d.Sessions.Ensure(c)
	c.Session.GuestCartID = up.GuestID
	if err := s.d.Sessions.Save(ctx, c); err != nil {
		return fmt.Errorf("remember guest cart: %w", err)
	}
	return nil
}

// cartErr maps cart-service problems (codes in port) onto contract problems.
func cartErr(err error, notFoundCode string) error {
	p, ok := port.AsUpstreamProblem(err)
	if !ok {
		return mapErr("cart", err)
	}
	switch p.Code {
	case port.CartLineNotFound:
		if notFoundCode == domain.CodeSavedNotFound {
			return domain.NewProblem(http.StatusNotFound, domain.CodeSavedNotFound, "Saved item not found", "That item is no longer saved.").WithCause(err)
		}
		return lineNotFound().WithCause(err)
	case port.CartNotSellable, port.CartOfferNotBuyable:
		return offerNotFound().WithCause(err)
	case port.CartInvalid:
		return domain.ValidationProblem(map[string]string{"quantity": firstNonEmpty(p.Detail, "Invalid quantity")}).WithCause(err)
	case port.CartConcurrentUpdate:
		return domain.NewProblem(http.StatusConflict, domain.CodeConflict, "Cart changed", "Your cart changed in another window. Please try again.").WithCause(err)
	}
	return mapErr("cart", err)
}

func lineNotFound() *domain.Problem {
	return domain.NewProblem(http.StatusNotFound, domain.CodeLineNotFound, "Cart line not found", "That item is no longer in your cart.")
}

func offerNotFound() *domain.Problem {
	return domain.NewProblem(http.StatusNotFound, domain.CodeOfferNotFound, "Offer not found", "This offer is no longer available.")
}

var onlyRe = regexp.MustCompile(`only (\d+) available`)

// stockProblem builds STOCK_LIMIT / OUT_OF_STOCK with live availability (inventory), falling back to the
// number in the cart service's message.
func (s *cartServiceImpl) stockProblem(ctx context.Context, atin, title, detail string, inCart, requested int) *domain.Problem {
	available := -1
	if atin != "" {
		if m, err := s.d.Inventory.Available(ctx, []string{atin}); err == nil {
			available = m[atin]
		}
	}
	if available < 0 {
		available = 0
		if g := onlyRe.FindStringSubmatch(detail); g != nil {
			available, _ = strconv.Atoi(g[1])
		}
	}
	if title == "" && atin != "" {
		if v, err := s.d.Catalog.Variant(ctx, atin); err == nil {
			title = v.Product.Title
		}
	}
	return domain.StockProblem(title, available, inCart, requested)
}

func isStock(err error) (*port.UpstreamProblem, bool) {
	p, ok := port.AsUpstreamProblem(err)
	return p, ok && p.Code == port.CartInsufficientStock
}

func (s *cartServiceImpl) fetch(ctx context.Context, c *domain.Caller) (port.UpstreamCart, bool, error) {
	o := s.owner(ctx, c)
	if o.BearerToken == "" && o.GuestID == "" {
		return port.UpstreamCart{}, false, nil
	}
	up, err := s.d.Cart.Get(ctx, o)
	if err != nil {
		return up, false, cartErr(err, domain.CodeLineNotFound)
	}
	return up, true, nil
}

func (s *cartServiceImpl) Get(ctx context.Context, c *domain.Caller) (domain.Cart, error) {
	cart, _, err := s.Snapshot(ctx, c)
	return cart, err
}

func (s *cartServiceImpl) Snapshot(ctx context.Context, c *domain.Caller) (domain.Cart, port.UpstreamCart, error) {
	up, ok, err := s.fetch(ctx, c)
	if err != nil || !ok {
		return emptyCart(), up, err
	}
	cart, err := s.present(ctx, c, up)
	return cart, up, err
}

// resolveOffer turns an offerId into a variant ATIN. Offers are variants today (one seller per product); search
// cards carry the product ATIN, which resolves to its first in-stock variant.
func (s *cartServiceImpl) resolveOffer(ctx context.Context, offerID string) (string, string, error) {
	v, err := s.d.Catalog.Variant(ctx, offerID)
	if err == nil {
		return v.Variant.ATIN, v.Product.Title, nil
	}
	if !errors.Is(err, port.ErrNotFound) {
		return "", "", mapErr("catalog", err)
	}
	p, err := s.d.Catalog.Product(ctx, offerID)
	if err != nil {
		if errors.Is(err, port.ErrNotFound) {
			return "", "", offerNotFound().WithCause(err)
		}
		return "", "", mapErr("catalog", err)
	}
	if len(p.Variants) == 0 {
		return "", "", offerNotFound()
	}
	if len(p.Variants) == 1 {
		return p.Variants[0].ATIN, p.Title, nil
	}
	skus := make([]string, len(p.Variants))
	for i, v := range p.Variants {
		skus[i] = v.ATIN
	}
	if avail, err := s.d.Inventory.Available(ctx, skus); err == nil {
		for _, v := range p.Variants {
			if avail[v.ATIN] > 0 {
				return v.ATIN, p.Title, nil
			}
		}
	}
	return p.Variants[0].ATIN, p.Title, nil
}

var uuidRe = regexp.MustCompile(`^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$`)

// offerLine validates an offers-service offer id: it must exist and be buyable now. Out of stock answers like the
// cart's stock problems; anything else that stops the purchase is OFFER_NOT_FOUND.
func (s *cartServiceImpl) offerLine(ctx context.Context, c *domain.Caller, offerID string, qty int) (string, error) {
	d, err := s.d.Offers.Offer(ctx, offerID)
	if err != nil {
		if errors.Is(err, port.ErrNotFound) {
			return "", offerNotFound().WithCause(err)
		}
		return "", mapErr("offers", err)
	}
	if !d.Buyable {
		if slices.Contains(d.NotEligible, "OUT_OF_STOCK") {
			return "", domain.StockProblem("", 0, s.inCart(ctx, c, d.Offer.ATIN), qty)
		}
		return "", offerNotFound()
	}
	return d.Offer.ATIN, nil
}

func (s *cartServiceImpl) inCart(ctx context.Context, c *domain.Caller, atin string) int {
	if cur, ok, err := s.fetch(ctx, c); err == nil && ok {
		if l, found := cur.Line(atin); found {
			return l.Quantity
		}
	}
	return 0
}

func (s *cartServiceImpl) Add(ctx context.Context, c *domain.Caller, offerID string, qty int) (domain.Cart, error) {
	var atin, title, chosen string
	var err error
	if s.d.Offers != nil && uuidRe.MatchString(offerID) {
		chosen = strings.ToLower(offerID)
		atin, err = s.offerLine(ctx, c, chosen, qty)
	} else {
		atin, title, err = s.resolveOffer(ctx, offerID)
	}
	if err != nil {
		return domain.Cart{}, err
	}
	if err := s.ensureAddDeliverable(ctx, c, atin, chosen); err != nil {
		return domain.Cart{}, err
	}
	up, err := s.d.Cart.Add(ctx, s.owner(ctx, c), atin, chosen, qty)
	if err != nil {
		if p, ok := isStock(err); ok {
			inCart := s.inCart(ctx, c, atin)
			if chosen != "" {
				// Seller-declared stock: the cart service's "only N available" is the authority.
				return domain.Cart{}, s.stockProblem(ctx, "", title, p.Detail, inCart, inCart+qty).WithCause(err)
			}
			return domain.Cart{}, s.stockProblem(ctx, atin, title, p.Detail, inCart, inCart+qty).WithCause(err)
		}
		return domain.Cart{}, cartErr(err, domain.CodeLineNotFound)
	}
	if err := s.remember(ctx, c, up); err != nil {
		return domain.Cart{}, err
	}
	if so := selectionOwner(c); so != "" {
		if err := s.d.Selection.SetSelected(ctx, so, []string{atin}, true); err != nil {
			s.d.Log.WarnContext(ctx, "selection update failed", "error", err)
		}
	}
	return s.present(ctx, c, up)
}

func (s *cartServiceImpl) UpdateLine(ctx context.Context, c *domain.Caller, lineID string, qty *int, selected *bool) (domain.Cart, error) {
	up, ok, err := s.fetch(ctx, c)
	if err != nil {
		return domain.Cart{}, err
	}
	line, found := up.Line(lineID)
	if !ok || !found {
		return domain.Cart{}, lineNotFound()
	}
	if qty != nil && *qty != line.Quantity {
		next, err := s.d.Cart.SetQuantity(ctx, s.owner(ctx, c), lineID, *qty)
		if err != nil {
			if p, ok := isStock(err); ok {
				return domain.Cart{}, s.stockProblem(ctx, lineID, line.Title, p.Detail, line.Quantity, *qty).WithCause(err)
			}
			return domain.Cart{}, cartErr(err, domain.CodeLineNotFound)
		}
		up = next
	}
	if selected != nil {
		if err := s.d.Selection.SetSelected(ctx, selectionOwner(c), []string{lineID}, *selected); err != nil {
			return domain.Cart{}, domain.UpstreamUnavailable("valkey").WithCause(err)
		}
	}
	return s.present(ctx, c, up)
}

func (s *cartServiceImpl) RemoveLine(ctx context.Context, c *domain.Caller, lineID string) (domain.Cart, error) {
	up, ok, err := s.fetch(ctx, c)
	if err != nil {
		return domain.Cart{}, err
	}
	if _, found := up.Line(lineID); !ok || !found {
		return domain.Cart{}, lineNotFound()
	}
	next, err := s.d.Cart.Remove(ctx, s.owner(ctx, c), lineID)
	if err != nil {
		return domain.Cart{}, cartErr(err, domain.CodeLineNotFound)
	}
	return s.present(ctx, c, next)
}

func (s *cartServiceImpl) SelectAll(ctx context.Context, c *domain.Caller, selected bool) (domain.Cart, error) {
	up, ok, err := s.fetch(ctx, c)
	if err != nil || !ok {
		return emptyCart(), err
	}
	var atins []string
	for _, p := range up.Packages {
		for _, l := range p.Lines {
			atins = append(atins, l.VariantATIN)
		}
	}
	if err := s.d.Selection.SetSelected(ctx, selectionOwner(c), atins, selected); err != nil {
		return domain.Cart{}, domain.UpstreamUnavailable("valkey").WithCause(err)
	}
	return s.present(ctx, c, up)
}

func (s *cartServiceImpl) SaveForLater(ctx context.Context, c *domain.Caller, lineID string) (domain.Cart, error) {
	if owner(c) == (port.CartOwner{}) {
		return domain.Cart{}, lineNotFound()
	}
	up, err := s.d.Cart.SaveForLater(ctx, s.owner(ctx, c), lineID)
	if err != nil {
		return domain.Cart{}, cartErr(err, domain.CodeLineNotFound)
	}
	return s.present(ctx, c, up)
}

func (s *cartServiceImpl) MoveToCart(ctx context.Context, c *domain.Caller, savedID string) (domain.Cart, error) {
	if owner(c) == (port.CartOwner{}) {
		return domain.Cart{}, cartErr(&port.UpstreamProblem{Status: 404, Code: port.CartLineNotFound}, domain.CodeSavedNotFound)
	}
	up, err := s.d.Cart.MoveToCart(ctx, s.owner(ctx, c), savedID)
	if err != nil {
		if p, ok := isStock(err); ok {
			return domain.Cart{}, s.stockProblem(ctx, savedID, "", p.Detail, 0, 1).WithCause(err)
		}
		if p, ok := port.AsUpstreamProblem(err); ok && p.Code == port.CartNotSellable {
			return domain.Cart{}, s.stockProblem(ctx, savedID, "", "", 0, 1).WithCause(err)
		}
		return domain.Cart{}, cartErr(err, domain.CodeSavedNotFound)
	}
	// The contract moves the item back with quantity 1 (the cart service keeps the saved quantity).
	if l, ok := up.Line(savedID); ok && l.Quantity > 1 {
		if next, err := s.d.Cart.SetQuantity(ctx, s.owner(ctx, c), savedID, 1); err == nil {
			up = next
		}
	}
	if so := selectionOwner(c); so != "" {
		_ = s.d.Selection.SetSelected(ctx, so, []string{savedID}, true)
	}
	return s.present(ctx, c, up)
}

func (s *cartServiceImpl) RemoveSaved(ctx context.Context, c *domain.Caller, savedID string) (domain.Cart, error) {
	notFound := domain.NewProblem(http.StatusNotFound, domain.CodeSavedNotFound, "Saved item not found", "That item is no longer saved.")
	up, ok, err := s.fetch(ctx, c)
	if err != nil {
		return domain.Cart{}, err
	}
	if _, found := up.SavedLine(savedID); !ok || !found {
		return domain.Cart{}, notFound
	}
	next, err := s.d.Cart.Remove(ctx, s.owner(ctx, c), savedID)
	if err != nil {
		return domain.Cart{}, cartErr(err, domain.CodeSavedNotFound)
	}
	return s.present(ctx, c, next)
}

type lineInfo struct {
	department, unit, productType, imageURL string
	perishable                              bool
	// product is the catalog product the facts came from (seller behaviour for the tax estimate); loaded is false when
	// catalog could not be read.
	product port.CatalogProduct
	loaded  bool
}

// perishableProductTypes are the product types of the category tax tree that catalog marks perishable (dairy and eggs, fresh
// produce, frozen meals, meat, poultry and fish). It mirrors orders' at.orders.perishable-types (a test compares the two).
var perishableProductTypes = map[string]bool{"dairy-eggs": true, "fresh-produce": true, "frozen-meals": true, "meat-poultry-fish": true}

// perishableProduct mirrors orders' rule (HttpProductFactsClient): a perishable product type or attribute perishable=true.
// Perishable packages need a handover code with AfroTransact Delivery and pickup.
func perishableProduct(p port.CatalogProduct) bool {
	return perishableProductTypes[strings.ToLower(p.ProductType)] || strings.EqualFold(p.Attributes["perishable"], "true")
}

// enrich adds department and unit (catalog, cached) to cart lines; failures leave them blank.
func (s *cartServiceImpl) enrich(ctx context.Context, atins []string) map[string]lineInfo {
	out := make(map[string]lineInfo, len(atins))
	var mu sync.Mutex
	var wg sync.WaitGroup
	sem := make(chan struct{}, 8)
	for _, a := range atins {
		wg.Go(func() {
			sem <- struct{}{}
			defer func() { <-sem }()
			v, err := s.d.Catalog.Variant(ctx, a)
			if err != nil {
				return
			}
			info := lineInfo{
				department:  departmentFor(ctx, s.d.Catalog, v.Product.CategoryID),
				unit:        firstNonEmpty(optionsLabel(v.Variant.Options), attr(v.Product.Attributes, "unit", "size", "netContent", "packSize")),
				productType: strings.TrimSpace(v.Product.ProductType),
				imageURL:    catalogImageURL(v.Product),
				perishable:  perishableProduct(v.Product),
				product:     v.Product,
				loaded:      true,
			}
			mu.Lock()
			out[a] = info
			mu.Unlock()
		})
	}
	wg.Wait()
	return out
}

func cartID(c *domain.Caller) string {
	key := selectionOwner(c)
	if key == "" {
		return "cart_new"
	}
	sum := sha256.Sum256([]byte(key))
	return "cart_" + hex.EncodeToString(sum[:8])
}

func (s *cartServiceImpl) present(ctx context.Context, c *domain.Caller, up port.UpstreamCart) (domain.Cart, error) {
	deselected := map[string]bool{}
	if so := selectionOwner(c); so != "" {
		d, err := s.d.Selection.Deselected(ctx, so)
		if err != nil {
			s.d.Log.WarnContext(ctx, "selection read failed; treating every line as selected", "error", err)
		} else {
			deselected = d
		}
	}
	var atins []string
	for _, p := range up.Packages {
		for _, l := range p.Lines {
			atins = append(atins, l.VariantATIN)
		}
	}
	info := s.enrich(ctx, atins)
	if s.d.ShippingSettings != nil {
		s.d.ShippingSettings.Ensure(ctx)
	}
	now := s.d.Clock.now()
	cart := domain.Cart{CartID: cartID(c), Currency: firstNonEmpty(up.Currency, domain.Currency), Packages: []domain.CartPackage{}, Saved: []domain.SavedItem{}}
	sellers := map[string]bool{}
	allSelected := true
	lineCount := 0
	for _, p := range up.Packages {
		if len(p.Lines) == 0 {
			continue
		}
		fulfilment := normFulfilment(p.Fulfilment)
		kind := p.Lines[0].SellerKind
		if kind != domain.SellerKindPlatform {
			kind = domain.SellerKindSeller
		}
		sellerID := firstNonEmpty(p.SellerOrgID, map[bool]string{true: "afrotransact", false: "seller"}[kind == domain.SellerKindPlatform])
		seller := domain.Seller{ID: sellerID, Name: firstNonEmpty(p.SellerName, sellerFallback(kind)), Kind: kind, City: ""}
		pkg := domain.CartPackage{PackageID: sellerID + ":" + fulfilment, Seller: seller, Fulfilment: fulfilment, Lines: []domain.CartLine{},
			SellerOrgRaw: p.SellerOrgID}
		for _, l := range p.Lines {
			available := max(0, l.Available)
			qty := max(1, l.Quantity)
			sel := !deselected[l.VariantATIN] && !l.Unavailable
			line := domain.CartLine{
				LineID: l.VariantATIN, VariantATIN: l.VariantATIN, ATIN: firstNonEmpty(l.ProductATIN, l.VariantATIN), OfferID: firstNonEmpty(l.OfferID, l.VariantATIN), Title: l.Title,
				Unit: info[l.VariantATIN].unit, Department: info[l.VariantATIN].department, ProductType: info[l.VariantATIN].productType,
				Perishable: info[l.VariantATIN].perishable, FactsMissing: !info[l.VariantATIN].loaded,
				SellerBehaviour: info[l.VariantATIN].product.SellerBehaviourFor(p.SellerOrgID),
				ImageURL:        strPtr(firstNonEmpty(l.ImageURL, info[l.VariantATIN].imageURL)),
				PriceMinor:      l.PriceMinor, LineTotalMinor: l.PriceMinor * int64(qty), Quantity: qty,
				MaxQuantity: domain.MaxQuantity(available), AvailableQty: available, StockStatus: domain.StockStatusFor(available), Selected: sel,
			}
			pkg.Lines = append(pkg.Lines, line)
			pkg.ItemCount += qty
			cart.ItemCount += qty
			lineCount++
			if sel {
				pkg.SubtotalMinor += line.LineTotalMinor
				cart.SelectedCount += qty
				cart.SubtotalMinor += line.LineTotalMinor
			} else {
				allSelected = false
			}
		}
		pkg.DeliveryOptions = s.d.Estimator.Options(fulfilment, pkg.SubtotalMinor)
		pkg.Delivery = s.d.Estimator.Promise(fulfilment)
		pkg.FreeShippingNudge = s.d.Estimator.Nudge(fulfilment, pkg.SubtotalMinor)
		switch fulfilment {
		case domain.FulfilledByAfroTransact:
			// Who sells it, not "shipped by AfroTransact": the heading never claims AfroTransact collects or delivers.
			pkg.Heading, pkg.ShipsFrom = "Sold by "+seller.Name, seller.Name
		case domain.AfroTransactDelivery:
			city := s.storeCity(ctx, p.Lines[0].OfferID)
			pkg.Seller.City = city
			pkg.Heading, pkg.ShipsFrom = domain.LocalDeliveryHeading(city), firstNonEmpty(city, seller.Name)
		default:
			pkg.Heading, pkg.ShipsFrom = "Sold by "+seller.Name, seller.Name
		}
		if pre := preorderBlock(p.Preorder); pre != nil {
			// A pre-order package is delivered on the window's date (door or pickup, priced by delivery-runs); the
			// storefront renders it from the preorder block, not from carrier options.
			pkg.Preorder = pre
			pkg.PackageID += ":preorder"
			pkg.Heading = "Pre-order"
			pkg.DeliveryOptions, pkg.FreeShippingNudge = []domain.DeliveryOption{}, nil
		}
		sellers[seller.ID] = true
		cart.Packages = append(cart.Packages, pkg)
	}
	s.dateAndPlace(ctx, c, &cart, now)
	s.applyCartDeliverability(ctx, c, &cart)
	for _, l := range up.Saved {
		cart.Saved = append(cart.Saved, domain.SavedItem{SavedID: l.VariantATIN, ATIN: firstNonEmpty(l.ProductATIN, l.VariantATIN),
			OfferID: firstNonEmpty(l.OfferID, l.VariantATIN), Title: l.Title, ImageURL: strPtr(l.ImageURL), PriceMinor: l.PriceMinor,
			Available: l.Available > 0 && !l.Unavailable})
	}
	cart.AllSelected = lineCount > 0 && allSelected
	cart.SellerCount = len(sellers)
	return cart, nil
}

// preorderBlock keeps a relayed pre-order block when it is a JSON object (nil otherwise).
func preorderBlock(raw json.RawMessage) json.RawMessage {
	t := strings.TrimSpace(string(raw))
	if !strings.HasPrefix(t, "{") || !json.Valid(raw) {
		return nil
	}
	return raw
}

// SetPreorderFulfilment chooses door delivery or pickup for the cart's pre-order package of a window.
func (s *cartServiceImpl) SetPreorderFulfilment(ctx context.Context, c *domain.Caller, windowID, fulfilment string) (domain.Cart, error) {
	errs := map[string]string{}
	if p := domain.ValidPreorderID(windowID); p != nil {
		errs["windowId"] = "Choose the pre-order"
	}
	f, ok := domain.ValidPreorderFulfilment(fulfilment)
	if !ok {
		errs["fulfilment"] = "Choose DOOR or PICKUP"
	}
	if len(errs) > 0 {
		return domain.Cart{}, domain.ValidationProblem(errs)
	}
	if owner(c) == (port.CartOwner{}) {
		return domain.Cart{}, domain.NewProblem(http.StatusNotFound, domain.CodeNotFound, "Not found", "Your cart has no pre-order items.")
	}
	up, err := s.d.Cart.SetPreorderFulfilment(ctx, s.owner(ctx, c), windowID, f)
	if err != nil {
		return domain.Cart{}, cartErr(err, "")
	}
	if err := s.remember(ctx, c, up); err != nil {
		return domain.Cart{}, err
	}
	return s.present(ctx, c, up)
}

// storeCity is the city of an AfroTransact Delivery offer's store (offers' seller.city is the ship-from city); best
// effort, empty when offers can't answer.
func (s *cartServiceImpl) storeCity(ctx context.Context, offerID string) string {
	if s.d.Offers == nil || offerID == "" {
		return ""
	}
	o, err := s.d.Offers.Offer(ctx, offerID)
	if err != nil {
		return ""
	}
	return o.Offer.Seller.City
}

// dateAndPlace gives every package that ships now its real delivery window, from the shopper's place (saved address, chosen,
// detected, default) and, per line, the offer's own inputs: the seller's handling time and ship-from ZIP, or the
// fulfilment centre of AfroTransact's own stock (datePackages). A package whose every line has a real basis gets a window
// ("Nov 18 – 20"); any other gets none and keeps the method only. Pre-order packages keep their own window.
func (s *cartServiceImpl) dateAndPlace(ctx context.Context, c *domain.Caller, cart *domain.Cart, now time.Time) {
	windows := datePackages(ctx, s.d.Arrival, s.d.Offers, s.destinationZIP(ctx, c), cart.Packages,
		func(domain.CartPackage) []string { return []string{domain.OptionDelivery} }, now, s.d.Log)
	for i := range cart.Packages {
		pkg := &cart.Packages[i]
		if len(pkg.Preorder) > 0 {
			continue
		}
		a, ok := windows[pkg.PackageID+"|"+domain.OptionDelivery]
		if !ok {
			a = domain.NoArrival(domain.ArrivalNoService)
		}
		pkg.Delivery = pkg.Delivery.WithArrival(a)
		for k := range pkg.DeliveryOptions {
			if o := pkg.DeliveryOptions[k]; o.Key != domain.OptionPickup && o.Key != domain.OptionQuoteRequired {
				pkg.DeliveryOptions[k] = o.WithArrival(a)
			}
		}
	}
}

// destinationZIP is the shopper's ZIP in the one priority order (saved address, chosen place, detected place, default).
func (s *cartServiceImpl) destinationZIP(ctx context.Context, c *domain.Caller) string {
	if s.d.Places != nil {
		return s.d.Places.Destination(ctx, c).ZIP
	}
	if s.d.Location != nil && c != nil {
		return firstFive(s.d.Location.Current(ctx, c).ZIP)
	}
	return ""
}

func (s *cartServiceImpl) ensureAddDeliverable(ctx context.Context, c *domain.Caller, atin, offerID string) error {
	if !s.deliverability.enabled() {
		return nil
	}
	target := deliveryTarget{Key: atin}
	if offerID != "" && s.d.Offers != nil {
		if d, err := s.d.Offers.Offer(ctx, offerID); err == nil {
			target.Fulfilment = normFulfilment(d.Offer.Fulfilment)
			target.SellerOrgID = d.Offer.Seller.ID
			target.ShipFromLocationID = d.Offer.ShipFromLocationID
		}
	}
	if target.Fulfilment == "" && s.d.Offers != nil && atin != "" {
		if bb, err := s.d.Offers.BuyBox(ctx, atin); err == nil && bb.BuyBox != nil {
			target.Fulfilment = normFulfilment(bb.BuyBox.Fulfilment)
			target.SellerOrgID = bb.BuyBox.Seller.ID
			target.ShipFromLocationID = bb.BuyBox.ShipFromLocationID
		}
	}
	if target.Fulfilment == "" && s.d.Catalog != nil && atin != "" {
		if v, err := s.d.Catalog.Variant(ctx, atin); err == nil {
			target.Fulfilment = normFulfilment(v.Product.OwnerKind)
			target.SellerOrgID = v.Product.SellerOrgID
		}
	}
	if target.Fulfilment == "" {
		return nil
	}
	_, _, verdicts := s.deliverability.evaluate(ctx, c, []deliveryTarget{target})
	if v, ok := verdicts[target.Key]; ok && v.Deliverable != nil && !*v.Deliverable {
		return deliveryUnavailableProblem(v.Issue)
	}
	return nil
}

func (s *cartServiceImpl) applyCartDeliverability(ctx context.Context, c *domain.Caller, cart *domain.Cart) {
	if !s.deliverability.enabled() || len(cart.Packages) == 0 {
		return
	}
	var targets []deliveryTarget
	for i := range cart.Packages {
		p := &cart.Packages[i]
		isPre := len(p.Preorder) > 0
		for j := range p.Lines {
			l := &p.Lines[j]
			var shipFrom string
			if p.Fulfilment == domain.AfroTransactDelivery && !isPre && s.d.Offers != nil && l.OfferID != "" && l.OfferID != l.LineID {
				if d, err := s.d.Offers.Offer(ctx, l.OfferID); err == nil {
					shipFrom = d.Offer.ShipFromLocationID
				}
			}
			targets = append(targets, deliveryTarget{
				Key:                l.LineID,
				Fulfilment:         p.Fulfilment,
				SellerOrgID:        firstNonEmpty(p.SellerOrgRaw, p.Seller.ID),
				ShipFromLocationID: shipFrom,
				Preorder:           isPre,
			})
		}
	}
	dest, hint, verdicts := s.deliverability.evaluate(ctx, c, targets)
	cart.DeliveryCoverageHint = hint
	cart.DestinationZIP = dest.ZIP
	cart.DestinationLabel = dest.Label
	undeliverable := 0
	for i := range cart.Packages {
		for j := range cart.Packages[i].Lines {
			l := &cart.Packages[i].Lines[j]
			if v, ok := verdicts[l.LineID]; ok {
				l.Deliverable = v.Deliverable
				l.DeliveryIssue = v.Issue
				if v.Deliverable != nil && !*v.Deliverable {
					undeliverable++
				}
			}
		}
	}
	cart.UndeliverableCount = undeliverable
}
