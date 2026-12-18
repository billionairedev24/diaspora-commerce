package app

import (
	"context"
	"fmt"
	"net/http"
	"slices"
	"strings"

	"github.com/billionairedev24/diaspora-commerce/go/services/gateway-bff/internal/domain"
	"github.com/billionairedev24/diaspora-commerce/go/services/gateway-bff/internal/port"
)

// SellerListingService serves the one-step product form (S307): load a listing for editing, submit a new product,
// save an edit, autosaved drafts, what the form offers this member (AI listing writer, moderation) and the writer.
type SellerListingService interface {
	Product(ctx context.Context, c *domain.Caller, productID string) (domain.SellerProductDetail, error)
	Submit(ctx context.Context, c *domain.Caller, d domain.ProductDraft) (domain.ListingRow, error)
	Update(ctx context.Context, c *domain.Caller, productID string, d domain.ProductDraft) (domain.ListingRow, error)
	UpdatePrice(ctx context.Context, c *domain.Caller, productID string, u domain.ProductPriceUpdate) (domain.ListingRow, error)
	Drafts(ctx context.Context, c *domain.Caller, q port.DraftsQuery) (domain.ProductDraftList, error)
	Draft(ctx context.Context, c *domain.Caller, id string) (domain.SavedProductDraft, error)
	CreateDraft(ctx context.Context, c *domain.Caller, in domain.SaveProductDraftRequest) (domain.SavedProductDraft, error)
	SaveDraft(ctx context.Context, c *domain.Caller, id string, in domain.SaveProductDraftRequest) (domain.SavedProductDraft, error)
	DeleteDraft(ctx context.Context, c *domain.Caller, id string) error
	Context(ctx context.Context, c *domain.Caller) (domain.ListingContext, error)
	Write(ctx context.Context, c *domain.Caller, in domain.ListingWriterRequest) (domain.ListingWriterDraft, error)
}

type sellerListingImpl struct {
	r     *orgResolver
	cache *scanCache[domain.ListingRow]
}

var _ SellerListingService = (*sellerListingImpl)(nil)

// NewSellerListingService returns the SellerListingService (SellerDeps.Listing must be set).
func NewSellerListingService(d SellerDeps) SellerListingService {
	r := newResolver(d)
	return &sellerListingImpl{r: r, cache: d.listingCache()}
}

func (s *sellerListingImpl) listing() (port.SellerListingClient, error) {
	if s.r.d.Listing == nil {
		return nil, domain.UpstreamUnavailable("catalog")
	}
	return s.r.d.Listing, nil
}

// shipFrom resolves a ship-from address id to the snapshot catalog stores. With no id, a seller-shipped listing
// (shipped = true) gets the seller's default address, so a listing saved without choosing one still has somewhere to ship
// from (offers refuse a seller-fulfilled offer without it); nil when the seller has no address yet.
func (s *sellerListingImpl) shipFrom(ctx context.Context, c *domain.Caller, orgID string, id *string, shipped bool) (*port.CatalogShipFrom, error) {
	chosen := id != nil && strings.TrimSpace(*id) != ""
	if !chosen && !shipped {
		return nil, nil
	}
	list, err := s.r.d.Sellers.ShipFrom(ctx, c.BearerToken, orgID)
	if err != nil {
		return nil, mapErr("seller", err)
	}
	if !chosen {
		if a, ok := defaultShipFrom(list); ok {
			return catalogShipFrom(a), nil
		}
		return nil, nil
	}
	for _, a := range list {
		if a.ID == *id {
			return catalogShipFrom(a), nil
		}
	}
	return nil, domain.ValidationProblem(map[string]string{"listing.shipFromId": "Choose one of your ship-from addresses"})
}

// defaultShipFrom is the seller's default ship-from address, else the first one.
func defaultShipFrom(list []port.ShipFromAddress) (port.ShipFromAddress, bool) {
	for _, a := range list {
		if a.IsDefault {
			return a, true
		}
	}
	if len(list) > 0 {
		return list[0], true
	}
	return port.ShipFromAddress{}, false
}

func catalogShipFrom(a port.ShipFromAddress) *port.CatalogShipFrom {
	return &port.CatalogShipFrom{LocationID: a.ID, Label: a.Label, City: a.City, Region: a.State,
		Country: firstNonEmpty(a.Country, "US"), PostalCode: a.PostalCode}
}

// shipsBySeller: the listing is not "Fulfilled by AfroTransact", so the seller ships it (or no choice was made yet).
func shipsBySeller(d domain.ProductDraft) bool {
	return d.Listing == nil || !strings.EqualFold(d.Listing.Fulfilment, domain.FulfilledByAfroTransact)
}

func (s *sellerListingImpl) Submit(ctx context.Context, c *domain.Caller, d domain.ProductDraft) (domain.ListingRow, error) {
	if s.cache != nil {
		defer s.cache.drop("listings")
	}
	if errs := d.ValidateMin(CurrentPictureRules(ctx).Knobs.MinImages); len(errs) > 0 {
		return domain.ListingRow{}, domain.ValidationProblem(errs)
	}
	sc, err := s.r.require(ctx, c, domain.OrgKindSeller, "listings", domain.LevelEdit)
	if err != nil {
		return domain.ListingRow{}, err
	}
	l, err := s.listing()
	if err != nil {
		return domain.ListingRow{}, err
	}
	var shipFromID *string
	if d.Listing != nil {
		shipFromID = d.Listing.ShipFromID
	}
	ship, err := s.shipFrom(ctx, c, sc.org.ID, shipFromID, shipsBySeller(d))
	if err != nil {
		return domain.ListingRow{}, err
	}
	p, err := l.CreateFull(ctx, c.BearerToken, d, ship)
	if err != nil {
		return domain.ListingRow{}, mapErr("catalog", err)
	}
	row := listingOf(p)
	if row.Status == "" {
		row.Status = "IN_REVIEW"
		if d.CategoryRequestID != "" {
			row.Status = "PENDING_CATEGORY_APPROVAL"
		}
		row.StatusLabel = domain.ListingStatusLabel(row.Status)
	}
	return row, nil
}

func (s *sellerListingImpl) Update(ctx context.Context, c *domain.Caller, productID string, d domain.ProductDraft) (domain.ListingRow, error) {
	if s.cache != nil {
		defer s.cache.drop("listings")
	}
	if errs := d.ValidateEditMin(CurrentPictureRules(ctx).Knobs.MinImages); len(errs) > 0 {
		return domain.ListingRow{}, domain.ValidationProblem(errs)
	}
	sc, err := s.r.require(ctx, c, domain.OrgKindSeller, "listings", domain.LevelEdit)
	if err != nil {
		return domain.ListingRow{}, err
	}
	l, err := s.listing()
	if err != nil {
		return domain.ListingRow{}, err
	}
	var shipFromID *string
	if d.Listing != nil {
		shipFromID = d.Listing.ShipFromID
	}
	ship, err := s.shipFrom(ctx, c, sc.org.ID, shipFromID, shipsBySeller(d))
	if err != nil {
		return domain.ListingRow{}, err
	}
	p, err := l.Update(ctx, c.BearerToken, productID, d, ship)
	if err != nil {
		return domain.ListingRow{}, mapErr("catalog", err)
	}
	return listingOf(p), nil
}

func (s *sellerListingImpl) UpdatePrice(ctx context.Context, c *domain.Caller, productID string, u domain.ProductPriceUpdate) (domain.ListingRow, error) {
	if s.cache != nil {
		defer s.cache.drop("listings")
	}
	if errs := u.Validate(); len(errs) > 0 {
		return domain.ListingRow{}, domain.ValidationProblem(errs)
	}
	if _, err := s.r.require(ctx, c, domain.OrgKindSeller, "listings", domain.LevelEdit); err != nil {
		return domain.ListingRow{}, err
	}
	l, err := s.listing()
	if err != nil {
		return domain.ListingRow{}, err
	}
	p, err := l.UpdatePrice(ctx, c.BearerToken, productID, u)
	if err != nil {
		return domain.ListingRow{}, mapErr("catalog", err)
	}
	return listingOf(p), nil
}

func (s *sellerListingImpl) Product(ctx context.Context, c *domain.Caller, productID string) (domain.SellerProductDetail, error) {
	if _, err := s.r.require(ctx, c, domain.OrgKindSeller, "listings", domain.LevelView); err != nil {
		return domain.SellerProductDetail{}, err
	}
	l, err := s.listing()
	if err != nil {
		return domain.SellerProductDetail{}, err
	}
	p, err := l.Product(ctx, c.BearerToken, productID)
	if err != nil {
		return domain.SellerProductDetail{}, mapErr("catalog", err)
	}
	detail := s.detailOf(ctx, c, p)
	if s.r.d.Offers != nil {
		if page, err := s.r.d.Offers.List(ctx, c.BearerToken, 0, 100); err == nil {
			var ffs []string
			for _, o := range page.Items {
				if strings.EqualFold(o.Status, "WITHDRAWN") {
					continue
				}
				if (o.ProductID == productID || (p.ATIN != "" && strings.EqualFold(o.ProductATIN, p.ATIN))) && o.Fulfilment != "" {
					ffs = append(ffs, strings.ToUpper(o.Fulfilment))
				}
			}
			if len(ffs) > 0 {
				firstFF := ffs[0]
				allSame := true
				for _, ff := range ffs[1:] {
					if ff != firstFF {
						allSame = false
						break
					}
				}
				if allSame {
					detail.Listing.Fulfilment = firstFF
				}
			}
		}
	}
	return detail, nil
}

func (s *sellerListingImpl) detailOf(ctx context.Context, c *domain.Caller, p port.CatalogOwnProduct) domain.SellerProductDetail {
	status := strings.ToUpper(p.Status)
	out := domain.SellerProductDetail{ProductID: p.ID, ATIN: p.ATIN, Status: status, StatusLabel: domain.ListingStatusLabel(status),
		ModerationNote: strPtr(p.ModerationNote), CategoryID: strPtr(p.CategoryID), CategoryRequestID: strPtr(p.CategoryRequestID),
		ProductType: p.ProductType, Title: p.Title, Attributes: p.Attributes, Images: p.Images, VariationTheme: p.VariationTheme,
		Variants: []domain.ProductVariant{}, PreorderEligible: p.PreorderEligible, Currency: domain.Currency, Version: p.Version,
		UpdatedAt: p.UpdatedAt}
	if out.Attributes == nil {
		out.Attributes = map[string]string{}
	}
	if out.Images == nil {
		out.Images = []domain.ProductImageInput{}
	}
	for _, v := range p.Variants {
		images := v.Images
		if images == nil {
			images = []domain.ProductImageInput{}
		}
		opts := v.Options
		if opts == nil {
			opts = map[string]string{}
		}
		out.Variants = append(out.Variants, domain.ProductVariant{ATIN: v.ATIN, SellerSKU: v.SellerSKU, GTIN: strPtr(v.GTIN),
			GTINExempt: v.GTINExempt, Options: opts, PriceMinor: v.PriceMinor, CompareAtMinor: v.CompareAtMinor, Quantity: v.Quantity,
			Images: images, SellerSKUGenerated: v.SellerSKUGenerated, TaxFacts: emptyFactMap(v.TaxFacts), TaxStatus: firstNonEmpty(v.TaxStatus, "MISSING_FACTS"),
			MissingTaxFacts: emptyMissingFacts(v.MissingTaxFacts), Packaging: v.Packaging})
		if v.Currency != "" {
			out.Currency = v.Currency
		}
	}
	out.Listing = domain.ListingDetails{Condition: "NEW", Keywords: []string{}, Fulfilment: "SELLER", HandlingDays: 2, SellerBehaviour: map[string]any{}}
	if l := p.Listing; l != nil {
		out.Listing = domain.ListingDetails{Description: strPtr(l.Description), Condition: firstNonEmpty(l.Condition, "NEW"),
			Keywords: l.Keywords, Fulfilment: firstNonEmpty(l.Fulfilment, "SELLER"), Packaging: l.Packaging,
			HandlingDays: max(1, l.HandlingDays), SellerBehaviour: emptyFactMap(l.SellerBehaviour),
			DangerousGoods: l.DangerousGoods, Documents: emptyDocuments(l.Documents), Exemptions: emptyReasons(l.Exemptions)}
		if out.Listing.Keywords == nil {
			out.Listing.Keywords = []string{}
		}
		if l.ShipFrom != nil {
			out.Listing.ShipFromID = strPtr(l.ShipFrom.LocationID)
		}
		out.Listing.SizeChartID = strPtr(l.SizeChartID)
		out.Listing.FitNote = strPtr(l.FitNote)
	}
	// The category's path for the picker (catalog stores the id); a requested category shows its request's path.
	if p.CategoryID != "" {
		if nodes, err := s.r.d.Catalog.CategoryTree(ctx); err == nil {
			for _, n := range nodes {
				if n.ID == p.CategoryID {
					out.CategoryPath = n.Path
				}
			}
		}
	} else if p.CategoryRequestID != "" {
		if reqs, err := s.r.d.Catalog.CategoryRequests(ctx, c.BearerToken); err == nil {
			for _, r := range reqs {
				if r.ID == p.CategoryRequestID {
					out.CategoryPath = r.Path
				}
			}
		}
	}
	return out
}

func emptyDocuments(d []domain.ListingDocumentInput) []domain.ListingDocumentInput {
	if d == nil {
		return []domain.ListingDocumentInput{}
	}
	return d
}

func emptyReasons(m map[string]string) map[string]string {
	if m == nil {
		return map[string]string{}
	}
	return m
}

func draftSummaryOf(d port.CatalogDraft) domain.ProductDraftSummary {
	return domain.ProductDraftSummary{ID: d.ID, ProductID: strPtr(d.ProductID), Title: d.Title, CategoryPath: strPtr(d.CategoryPath),
		UpdatedAt: d.UpdatedAt, Version: d.Version, Todo: d.Todo}
}

func savedDraftOf(d port.CatalogDraft) domain.SavedProductDraft {
	payload := d.Payload
	if len(payload) == 0 {
		payload = []byte("{}")
	}
	return domain.SavedProductDraft{ProductDraftSummary: draftSummaryOf(d), Payload: payload}
}

func (s *sellerListingImpl) Drafts(ctx context.Context, c *domain.Caller, q port.DraftsQuery) (domain.ProductDraftList, error) {
	if _, err := s.r.require(ctx, c, domain.OrgKindSeller, "listings", domain.LevelEdit); err != nil {
		return domain.ProductDraftList{}, err
	}
	l, err := s.listing()
	if err != nil {
		return domain.ProductDraftList{}, err
	}
	if len(q.Q) > domain.MaxSearchLength {
		return domain.ProductDraftList{}, domain.ValidationProblem(map[string]string{"q": "The search text is too long"})
	}
	if q.Kind != "" && q.Kind != "all" && q.Kind != "new" {
		return domain.ProductDraftList{}, domain.ValidationProblem(map[string]string{"kind": "Must be all or new"})
	}
	if q.Size < 1 || q.Size > 100 || q.Page < 0 {
		return domain.ProductDraftList{}, domain.ValidationProblem(map[string]string{"size": "Page must be 0 or more and size 1 to 100"})
	}
	column, direction, _ := strings.Cut(q.Sort, ",")
	switch column {
	case "", "updatedAt", "title", "categoryPath":
	default:
		return domain.ProductDraftList{}, domain.ValidationProblem(map[string]string{"sort": "Sort by updatedAt, title or categoryPath"})
	}
	if direction != "" && direction != "asc" && direction != "desc" {
		return domain.ProductDraftList{}, domain.ValidationProblem(map[string]string{"sort": "Direction is asc or desc"})
	}
	list, total, err := l.Drafts(ctx, c.BearerToken, q)
	if err != nil {
		return domain.ProductDraftList{}, mapErr("catalog", err)
	}
	out := domain.ProductDraftList{Items: make([]domain.ProductDraftSummary, 0, len(list)), Total: total, Page: q.Page, Size: q.Size}
	for _, d := range list {
		out.Items = append(out.Items, draftSummaryOf(d))
	}
	return out, nil
}

func (s *sellerListingImpl) Draft(ctx context.Context, c *domain.Caller, id string) (domain.SavedProductDraft, error) {
	if _, err := s.r.require(ctx, c, domain.OrgKindSeller, "listings", domain.LevelEdit); err != nil {
		return domain.SavedProductDraft{}, err
	}
	l, err := s.listing()
	if err != nil {
		return domain.SavedProductDraft{}, err
	}
	d, err := l.Draft(ctx, c.BearerToken, id)
	if err != nil {
		return domain.SavedProductDraft{}, mapErr("catalog", err)
	}
	return savedDraftOf(d), nil
}

func (s *sellerListingImpl) CreateDraft(ctx context.Context, c *domain.Caller, in domain.SaveProductDraftRequest) (domain.SavedProductDraft, error) {
	if errs := in.Validate(false); len(errs) > 0 {
		return domain.SavedProductDraft{}, domain.ValidationProblem(errs)
	}
	if _, err := s.r.require(ctx, c, domain.OrgKindSeller, "listings", domain.LevelEdit); err != nil {
		return domain.SavedProductDraft{}, err
	}
	l, err := s.listing()
	if err != nil {
		return domain.SavedProductDraft{}, err
	}
	d, err := l.CreateDraft(ctx, c.BearerToken, in)
	if err != nil {
		return domain.SavedProductDraft{}, mapErr("catalog", err)
	}
	return savedDraftOf(d), nil
}

func (s *sellerListingImpl) SaveDraft(ctx context.Context, c *domain.Caller, id string, in domain.SaveProductDraftRequest) (domain.SavedProductDraft, error) {
	if errs := in.Validate(true); len(errs) > 0 {
		return domain.SavedProductDraft{}, domain.ValidationProblem(errs)
	}
	if _, err := s.r.require(ctx, c, domain.OrgKindSeller, "listings", domain.LevelEdit); err != nil {
		return domain.SavedProductDraft{}, err
	}
	l, err := s.listing()
	if err != nil {
		return domain.SavedProductDraft{}, err
	}
	d, err := l.SaveDraft(ctx, c.BearerToken, id, in)
	if err != nil {
		return domain.SavedProductDraft{}, mapErr("catalog", err)
	}
	return savedDraftOf(d), nil
}

func (s *sellerListingImpl) DeleteDraft(ctx context.Context, c *domain.Caller, id string) error {
	if _, err := s.r.require(ctx, c, domain.OrgKindSeller, "listings", domain.LevelEdit); err != nil {
		return err
	}
	l, err := s.listing()
	if err != nil {
		return err
	}
	return mapErr("catalog", l.DeleteDraft(ctx, c.BearerToken, id))
}

func (s *sellerListingImpl) writerCounterKey(orgID string) string { return "writer:" + orgID }

// aiWriter decides whether this team member's organisation may use the AI listing writer (bound strictly to Lola
// tier + configured daily writing quota) and reads today's remaining org drafts.
func (s *sellerListingImpl) aiWriter(ctx context.Context, c *domain.Caller, sc sellerCtx) domain.AIListingWriter {
	reason := func(r string) domain.AIListingWriter { return domain.AIListingWriter{Reason: &r} }
	if s.r.d.Writer == nil || !sc.access.Allows("listings", domain.LevelEdit) {
		return reason(domain.AIUnavailableRole)
	}
	e, err := s.r.entitlementsFresh(ctx, c, sc.org.ID)
	if err != nil || e == nil || !e.Allows(domain.CapAIWriter) {
		return reason(domain.AIUnavailablePlan)
	}
	limit := e.AIWriterDailyDrafts
	used := 0
	if s.r.d.Counter != nil {
		if u, uerr := s.r.d.Counter.Add(ctx, s.writerCounterKey(sc.org.ID), 0); uerr == nil {
			used = u
		}
	}
	rem := max(0, limit-used)
	if rem <= 0 {
		r := domain.AIUnavailableLimit
		return domain.AIListingWriter{Available: false, Reason: &r, DailyLimit: limit, Used: min(used, limit), Remaining: 0}
	}
	return domain.AIListingWriter{Available: true, DailyLimit: limit, Used: min(used, limit), Remaining: rem}
}

func (s *sellerListingImpl) Context(ctx context.Context, c *domain.Caller) (domain.ListingContext, error) {
	sc, err := s.r.require(ctx, c, domain.OrgKindSeller, "listings", domain.LevelView)
	if err != nil {
		return domain.ListingContext{}, err
	}
	return domain.ListingContext{AIListingWriter: s.aiWriter(ctx, c, sc), Moderated: true,
		ImportLimits: domain.BulkUploadLimits}, nil
}

func (s *sellerListingImpl) Write(ctx context.Context, c *domain.Caller, in domain.ListingWriterRequest) (domain.ListingWriterDraft, error) {
	errs := map[string]string{}
	if strings.TrimSpace(in.ProductType) == "" {
		errs["productType"] = "Required"
	}
	if n := len([]rune(strings.TrimSpace(in.Title))); n < 3 || n > 200 {
		errs["title"] = "Between 3 and 200 characters"
	}
	if in.Tone != "" && !slices.Contains([]string{"warm", "concise", "premium"}, in.Tone) {
		errs["tone"] = "Unknown tone"
	}
	if len(errs) > 0 {
		return domain.ListingWriterDraft{}, domain.ValidationProblem(errs)
	}
	sc, err := s.r.require(ctx, c, domain.OrgKindSeller, "listings", domain.LevelEdit)
	if err != nil {
		return domain.ListingWriterDraft{}, err
	}
	w := s.aiWriter(ctx, c, sc)
	if !w.Available {
		switch {
		case w.Reason != nil && *w.Reason == domain.AIUnavailableLimit:
			return domain.ListingWriterDraft{}, domain.NewProblem(http.StatusTooManyRequests, "AI_WRITER_LIMIT", "AI listing writer limit reached",
				fmt.Sprintf("You've used today's %d AI listing drafts on your plan. Try again at midnight UTC.", w.DailyLimit))
		case w.Reason != nil && *w.Reason == domain.AIUnavailablePlan:
			return domain.ListingWriterDraft{}, domain.NewProblem(http.StatusForbidden, domain.CodePlanFeatureRequired, "Not part of your plan",
				"The AI listing writer isn't included in your plan.")
		default:
			return domain.ListingWriterDraft{}, domain.NewProblem(http.StatusForbidden, domain.CodeForbidden, "Forbidden",
				"Your role can't edit listings with the AI listing writer.")
		}
	}
	key := s.writerCounterKey(sc.org.ID)
	if s.r.d.Counter != nil && w.DailyLimit > 0 {
		used, cerr := s.r.d.Counter.Add(ctx, key, 1)
		if cerr != nil {
			return domain.ListingWriterDraft{}, mapErr("valkey", cerr)
		}
		if used > w.DailyLimit {
			_, _ = s.r.d.Counter.Add(ctx, key, -1)
			return domain.ListingWriterDraft{}, domain.NewProblem(http.StatusTooManyRequests, "AI_WRITER_LIMIT", "AI listing writer limit reached",
				fmt.Sprintf("You've used today's %d AI listing drafts on your plan. Try again at midnight UTC.", w.DailyLimit))
		}
	}
	out, err := s.r.d.Writer.Write(ctx, c.BearerToken, in)
	if err != nil {
		if s.r.d.Counter != nil && w.DailyLimit > 0 {
			_, _ = s.r.d.Counter.Add(ctx, key, -1)
		}
		return domain.ListingWriterDraft{}, mapErr("ai-gateway", err)
	}
	return out, nil
}

func emptyFactMap(m map[string]any) map[string]any {
	if m == nil {
		return map[string]any{}
	}
	return m
}

func emptyMissingFacts(f []domain.MissingTaxFact) []domain.MissingTaxFact {
	if f == nil {
		return []domain.MissingTaxFact{}
	}
	return f
}
