// Package app holds the media use cases.
package app

import (
	"bytes"
	"context"
	"errors"
	"fmt"
	"io"
	"log/slog"
	"path"
	"slices"
	"strings"
	"sync"
	"time"

	"github.com/google/uuid"

	"github.com/billionairedev24/diaspora-commerce/go/pkg/auth"
	"github.com/billionairedev24/diaspora-commerce/go/pkg/picturerules"
	"github.com/billionairedev24/diaspora-commerce/go/services/media/internal/domain"
	"github.com/billionairedev24/diaspora-commerce/go/services/media/internal/port"
)

// MediaService issues direct uploads, inspects and moderates what was uploaded and serves asset metadata.
type MediaService interface {
	RequestUpload(ctx context.Context, actor auth.Actor, p domain.Purpose, fileName, contentType string, size int64) (domain.Asset, port.Upload, error)
	// Complete inspects the uploaded object; public images are also moderated (EXIF stripping, perceptual-hash
	// duplicates, the AI hook) and published only when moderation passes.
	Complete(ctx context.Context, actor auth.Actor, id string) (domain.Asset, error)
	// Get returns an asset; private assets carry a signed URL valid for linkTTL (0 = the default), bounded by the
	// purpose's link policy and the store, with its expiry in URLExpiresAt. Long links (beyond the default) of
	// document purposes are media-hosted redirect links when a link signer is configured.
	Get(ctx context.Context, actor auth.Actor, id string, linkTTL time.Duration) (domain.Asset, error)
	List(ctx context.Context, actor auth.Actor, p domain.Purpose) ([]domain.Asset, error)
	// ResolveLink checks a media-hosted link token and returns a fresh short-lived download URL.
	ResolveLink(ctx context.Context, token string) (string, error)
	// Review releases (APPROVE) or rejects (REJECT) an image held by moderation (staff only).
	Review(ctx context.Context, actor auth.Actor, id string, decision domain.ReviewDecision, note string) (domain.Asset, error)
	// ImportFromURL copies a public image from an https URL for an organisation (importer clients only, scope
	// media:import): the file is quarantined, inspected and moderated exactly like a completed upload, so the
	// result is READY (published), FLAGGED (held for review) or REJECTED with flags. A URL that can't be fetched or
	// isn't an allowed image is domain.ErrRejected.
	ImportFromURL(ctx context.Context, actor auth.Actor, p domain.Purpose, rawURL, ownerOrg, uploadedBy string) (domain.Asset, error)
	// RequestLibraryUpload is RequestUpload of a product image that joins the organisation's image library: the SKU
	// and slot are parsed from the file name (S310). Organisation members only.
	RequestLibraryUpload(ctx context.Context, actor auth.Actor, fileName, contentType string, size int64) (domain.Asset, port.Upload, error)
	// ListLibrary pages the caller's organisation's completed library images, newest first.
	ListLibrary(ctx context.Context, actor auth.Actor, q domain.LibraryQuery) ([]domain.LibraryImage, int, error)
	// LookupLibrary returns an organisation's usable library images by SKU (the newest of each slot) and by file name
	// (the newest with that name) for catalog (importer clients with media:import).
	LookupLibrary(ctx context.Context, actor auth.Actor, ownerOrg string, skus, fileNames []string) ([]domain.LibraryImage, error)
	// RemoveFromLibrary takes an image out of the library; the file stays because listings may use it.
	RemoveFromLibrary(ctx context.Context, actor auth.Actor, id string) error
	// RenameLibraryImage renames an image in the library and updates its parsed SKU/slot.
	RenameLibraryImage(ctx context.Context, actor auth.Actor, id, newFileName string) (domain.LibraryImage, error)
	// RequestImageUpload is RequestUpload of a product image for a slot, with what the form knows about it (S388).
	RequestImageUpload(ctx context.Context, actor auth.Actor, p domain.Purpose, fileName, contentType string, size int64,
		opts domain.ImageOptions) (domain.Asset, port.Upload, error)
	// ImportImageFromURL is ImportFromURL for a slot, with what the bulk row knows about the image (S388).
	ImportImageFromURL(ctx context.Context, actor auth.Actor, p domain.Purpose, rawURL, ownerOrg, uploadedBy string,
		opts domain.ImageOptions) (domain.Asset, error)
	// VerifyImages judges published images, by public URL, for the slot each is to be used in, from what was
	// measured when they were uploaded (importer clients with media:import; catalog's defence in depth, S390).
	VerifyImages(ctx context.Context, actor auth.Actor, items []domain.VerifyItem) ([]domain.VerifyResult, error)
	// RescoreImages measures published images again (legacy images, changed rules) and stores the result (importer
	// clients with media:import; the back-fill of S392).
	RescoreImages(ctx context.Context, actor auth.Actor, items []domain.VerifyItem) ([]domain.VerifyResult, error)
	// ListHeld is the staff review queue: product images held by moderation, oldest first, each with its findings, AI
	// labels and mismatch score and a short-lived signed URL to look at the image (staff with media:moderate or
	// catalog:moderate). Release or reject with Review.
	ListHeld(ctx context.Context, actor auth.Actor, limit int) ([]domain.Asset, error)
	// ImageRules returns the image rules in force and the staff override.
	ImageRules(ctx context.Context, actor auth.Actor) (domain.ImageRulesView, error)
	// SetImageRules replaces the staff override of the image rules (staff with media:moderate or catalog:moderate).
	SetImageRules(ctx context.Context, actor auth.Actor, o domain.ImageRulesOverride) (domain.ImageRulesView, error)
}

// MaxVerifyBatch bounds the images of one verify call and MaxRescoreBatch those of one rescore call (rescoring reads
// and decodes each file).
const (
	MaxVerifyBatch  = 100
	MaxRescoreBatch = 20
)

// MaxLibraryLookup bounds the SKUs and the file names of one library lookup (a bulk upload has at most 5,000 rows).
const MaxLibraryLookup = 5000

// ErrForbidden is returned when an actor touches another organisation's asset.
var ErrForbidden = errors.New("forbidden")

// ErrState is returned for an action that doesn't fit the asset status.
var ErrState = errors.New("invalid state")

// ErrNotInLibrary is returned for an asset that is not (or no longer) in an image library.
var ErrNotInLibrary = errors.New("not in the image library")

// ErrLinkInvalid is returned for a link token that is malformed, forged or names an asset that can't be served.
var ErrLinkInvalid = errors.New("link not found")

// ErrLinkExpired is returned for a valid link token past its expiry.
var ErrLinkExpired = errors.New("link expired")

// ModeratePermissions release or reject held images (media's own key, or catalog listing moderation).
var ModeratePermissions = []string{"media:moderate", "catalog:moderate"}

// Option configures optional collaborators.
type Option func(*mediaServiceImpl)

// WithModeration gates public images: processor strips metadata and hashes them; moderator (may be nil) is the AI
// hook, called with aiTimeout.
func WithModeration(processor port.ImageProcessor, moderator port.ImageModerator, policy domain.ModerationPolicy,
	aiTimeout time.Duration,
) Option {
	return func(s *mediaServiceImpl) {
		s.processor, s.moderator, s.policy, s.aiTimeout = processor, moderator, policy, aiTimeout
		if s.aiTimeout <= 0 {
			s.aiTimeout = 10 * time.Second
		}
	}
}

// WithLinks enables media-hosted long-lived links: baseURL is media's public URL (links are <baseURL>/v1/l/<token>),
// redirectTTL the lifetime of the storage URL each click is redirected to.
func WithLinks(signer port.LinkSigner, baseURL string, redirectTTL time.Duration) Option {
	return func(s *mediaServiceImpl) {
		s.signer, s.linkBase, s.redirectTTL = signer, strings.TrimSuffix(baseURL, "/"), redirectTTL
		if s.redirectTTL <= 0 {
			s.redirectTTL = domain.DefaultLinkTTL
		}
	}
}

// WithFetcher enables POST /v1/assets/import (images of bulk product uploads).
func WithFetcher(f port.URLFetcher) Option { return func(s *mediaServiceImpl) { s.fetcher = f } }

// WithLibrary enables the image library (S310).
func WithLibrary(lib port.LibraryRepository) Option {
	return func(s *mediaServiceImpl) { s.library = lib }
}

// WithQuarantine holds unmoderated public images in a separate, private store (their key starts with
// domain.QuarantinePrefix) instead of the public purpose store: the public bucket then never contains an image that is
// not yet released, so no CDN or WAF rule is needed to hide quarantine/. Publishing copies the cleaned image into the
// purpose's public store and deletes the quarantined upload.
func WithQuarantine(st port.ObjectStore) Option {
	return func(s *mediaServiceImpl) { s.quarantine = st }
}

// WithImageRules enables the slot-aware image checks (S388): base are the configured thresholds, analyzer measures the
// pixels (nil: only the size rules apply) and store (may be nil) keeps the staff override on top of them.
func WithImageRules(base domain.ImageRules, analyzer port.ImageAnalyzer, store port.ImageRulesStore) Option {
	return func(s *mediaServiceImpl) { s.baseRules, s.analyzer, s.rulesStore = base, analyzer, store }
}

// WithPictureRules puts the platform picture rules (the profile and knobs staff set in Settings > Picture rules, read from
// catalog with a short cache) on top of the configured image thresholds. Without it only the configuration applies.
func WithPictureRules(src picturerules.Source) Option {
	return func(s *mediaServiceImpl) { s.pictures = src }
}

// WithRetailOrg names AfroTransact Retail's organisation: staff with catalog:retail upload product photos as it.
func WithRetailOrg(orgID string) Option { return func(s *mediaServiceImpl) { s.retailOrg = orgID } }

// WithClock replaces time.Now (tests).
func WithClock(now func() time.Time) Option { return func(s *mediaServiceImpl) { s.now = now } }

// WithLogger sets the logger (default slog.Default()).
func WithLogger(log *slog.Logger) Option { return func(s *mediaServiceImpl) { s.log = log } }

type mediaServiceImpl struct {
	// retailOrg is AfroTransact Retail's organisation (staff with catalog:retail upload as it); empty: off.
	retailOrg string
	stores    map[domain.Purpose]port.ObjectStore
	repo      port.AssetRepository
	inspector port.Inspector
	links     domain.LinkPolicy
	now       func() time.Time
	uploadTTL time.Duration
	log       *slog.Logger

	processor port.ImageProcessor
	moderator port.ImageModerator
	policy    domain.ModerationPolicy
	aiTimeout time.Duration

	signer      port.LinkSigner
	linkBase    string
	redirectTTL time.Duration

	fetcher    port.URLFetcher
	library    port.LibraryRepository
	quarantine port.ObjectStore

	baseRules  domain.ImageRules
	analyzer   port.ImageAnalyzer
	rulesStore port.ImageRulesStore
	rulesMu    sync.Mutex
	rulesAt    time.Time
	rulesNow   domain.ImageRules
	pictures   picturerules.Source
	rescoring  chan struct{}

	scanner    port.Scanner
	scanPolicy ScanPolicy
}

var _ MediaService = (*mediaServiceImpl)(nil)

// NewMediaService routes each purpose to its store (UploadThing or R2 for public images, the private cloud bucket
// for KYC documents, proof photos and documents). links bounds signed download links; zero values fall back to
// domain.DefaultLinkTTL and domain.DefaultMaxLongLinkTTL.
func NewMediaService(stores map[domain.Purpose]port.ObjectStore, repo port.AssetRepository, inspector port.Inspector,
	links domain.LinkPolicy, opts ...Option,
) MediaService {
	if links.Default <= 0 {
		links.Default = domain.DefaultLinkTTL
	}
	if links.MaxLong <= 0 {
		links.MaxLong = domain.DefaultMaxLongLinkTTL
	}
	s := &mediaServiceImpl{stores: stores, repo: repo, inspector: inspector, links: links, now: time.Now,
		uploadTTL: 10 * time.Minute, log: slog.Default(), baseRules: domain.DefaultImageRules(),
		rescoring: make(chan struct{}, 2)}
	for _, o := range opts {
		o(s)
	}
	return s
}

// maxInspect caps how much of an object is read for inspection.
const maxInspect = 16 << 20

func ownerOf(a auth.Actor) string {
	if a.OrgID != "" {
		return a.OrgID
	}
	return "user:" + a.Subject
}

// retailPermission lets staff list products as AfroTransact Retail (catalog's catalog:retail).
const retailPermission = "catalog:retail"

// owner is the organisation an upload belongs to: the actor's organisation; for staff who list products as
// AfroTransact Retail (catalog:retail, staff console › Inventory › New product), AfroTransact Retail, so catalog
// accepts the photos on the product it owns; anyone else, their own user.
func (s *mediaServiceImpl) owner(a auth.Actor) string {
	if a.OrgID == "" && a.Type == "STAFF" && s.retailOrg != "" && a.Can(retailPermission) {
		return s.retailOrg
	}
	return ownerOf(a)
}

func (s *mediaServiceImpl) store(p domain.Purpose) (port.ObjectStore, error) {
	st, ok := s.stores[p]
	if !ok {
		return nil, fmt.Errorf("%w: no storage configured for %s", domain.ErrRejected, p)
	}
	return st, nil
}

// storeFor is the store that currently holds the asset's object: the quarantine store for a quarantined key when one
// is configured, else the purpose's store.
func (s *mediaServiceImpl) storeFor(a domain.Asset) (port.ObjectStore, error) {
	if s.quarantine != nil && strings.HasPrefix(a.Key, domain.QuarantinePrefix) {
		return s.quarantine, nil
	}
	return s.store(a.Purpose)
}

// holding is the store new uploads of the purpose are written to: the quarantine store for moderated purposes when
// one is configured, else the purpose's store.
func (s *mediaServiceImpl) holding(p domain.Purpose) (port.ObjectStore, error) {
	if s.quarantine != nil && s.moderated(p) {
		return s.quarantine, nil
	}
	return s.store(p)
}

// moderated reports whether uploads of the purpose go through the moderation gate.
func (s *mediaServiceImpl) moderated(p domain.Purpose) bool {
	return s.processor != nil && domain.ModeratedPurpose(p)
}

func (s *mediaServiceImpl) RequestUpload(ctx context.Context, actor auth.Actor, p domain.Purpose, fileName,
	contentType string, size int64,
) (domain.Asset, port.Upload, error) {
	return s.requestUpload(ctx, actor, p, fileName, contentType, size, false, domain.ImageOptions{})
}

func (s *mediaServiceImpl) RequestImageUpload(ctx context.Context, actor auth.Actor, p domain.Purpose, fileName,
	contentType string, size int64, opts domain.ImageOptions,
) (domain.Asset, port.Upload, error) {
	return s.requestUpload(ctx, actor, p, fileName, contentType, size, false, opts)
}

func (s *mediaServiceImpl) RequestLibraryUpload(ctx context.Context, actor auth.Actor, fileName, contentType string,
	size int64,
) (domain.Asset, port.Upload, error) {
	if s.library == nil {
		return domain.Asset{}, port.Upload{}, fmt.Errorf("%w: the image library is not enabled", domain.ErrRejected)
	}
	if actor.OrgID == "" || actor.Type == principalService {
		return domain.Asset{}, port.Upload{}, fmt.Errorf("image library: %w", ErrForbidden)
	}
	return s.requestUpload(ctx, actor, domain.PurposeProductImage, domain.LibraryFileName(fileName), contentType, size,
		true, domain.ImageOptions{})
}

func (s *mediaServiceImpl) requestUpload(ctx context.Context, actor auth.Actor, p domain.Purpose, fileName,
	contentType string, size int64, library bool, opts domain.ImageOptions,
) (domain.Asset, port.Upload, error) {
	rules, err := s.purposeRules(ctx, p)
	if err != nil {
		return domain.Asset{}, port.Upload{}, fmt.Errorf("request upload: %w", err)
	}
	if err := domain.CheckDeclaredRules(rules, fileName, contentType, size); err != nil {
		return domain.Asset{}, port.Upload{}, fmt.Errorf("request upload: %w", err)
	}
	slot, ok := domain.ParseImageSlot(string(opts.Slot))
	if !ok {
		return domain.Asset{}, port.Upload{}, fmt.Errorf("%w: slot must be MAIN, OTHER, SWATCH or LABEL", domain.ErrRejected)
	}
	if !mayUse(actor, p) {
		return domain.Asset{}, port.Upload{}, fmt.Errorf("upload %s: %w", p, ErrForbidden)
	}
	st, err := s.holding(p)
	if err != nil {
		return domain.Asset{}, port.Upload{}, err
	}
	now := s.now().UTC()
	id := uuid.NewString()
	ext := strings.ToLower(path.Ext(fileName))
	key := fmt.Sprintf("%s/%s/%s/%s%s", p, sanitize(s.owner(actor)), now.Format("2006/01"), id, ext)
	moderated := s.moderated(p)
	if moderated {
		// Not public until moderation releases it.
		key = domain.QuarantinePrefix + key
	}
	up, err := st.PrepareUpload(ctx, key, fileName, contentType, size, s.uploadTTL)
	if err != nil {
		return domain.Asset{}, port.Upload{}, fmt.Errorf("prepare upload: %w", err)
	}
	if moderated {
		up.PublicURL = ""
	}
	a := domain.Asset{ID: id, OwnerOrg: s.owner(actor), UploadedBy: actor.Subject, Purpose: p, Provider: st.Name(),
		Key: up.Key, URL: up.PublicURL, FileName: fileName, ContentType: contentType, Bytes: size,
		Status: domain.StatusPending, Flags: []string{}, CreatedAt: now, Library: library}
	if p == domain.PurposeProductImage {
		a.ImageSlot, a.Hint = slot, cleanHint(opts.Hint, slot)
	}
	if library {
		if n, ok := domain.ParseLibraryName(fileName); ok {
			a.SKU, a.Slot = n.SKU, n.Slot
			a.ImageSlot = domain.SlotOfLibrary(n.Slot)
		}
	}
	if err := s.repo.Insert(ctx, a); err != nil {
		return domain.Asset{}, port.Upload{}, fmt.Errorf("record asset: %w", err)
	}
	return a, up, nil
}

func (s *mediaServiceImpl) ListLibrary(ctx context.Context, actor auth.Actor, q domain.LibraryQuery,
) ([]domain.LibraryImage, int, error) {
	if s.library == nil {
		return nil, 0, fmt.Errorf("%w: the image library is not enabled", domain.ErrRejected)
	}
	if actor.OrgID == "" || actor.Type == principalService {
		return nil, 0, fmt.Errorf("image library: %w", ErrForbidden)
	}
	if q.Size <= 0 {
		q.Size = 50
	}
	if q.Page < 0 || q.Size > 200 || len(q.Q) > 120 {
		return nil, 0, fmt.Errorf("%w: page must be 0 or more, size 1 to 200, q at most 120 characters", domain.ErrRejected)
	}
	as, total, err := s.library.ListLibrary(ctx, actor.OrgID, q)
	if err != nil {
		return nil, 0, fmt.Errorf("list library: %w", err)
	}
	out := make([]domain.LibraryImage, 0, len(as))
	for _, a := range as {
		out = append(out, domain.ToLibraryImage(a))
	}
	return out, total, nil
}

func (s *mediaServiceImpl) LookupLibrary(ctx context.Context, actor auth.Actor, ownerOrg string, skus,
	fileNames []string,
) ([]domain.LibraryImage, error) {
	if s.library == nil {
		return nil, fmt.Errorf("%w: the image library is not enabled", domain.ErrRejected)
	}
	if actor.Type != principalService || !slices.Contains(domain.ImporterClients(), actor.Subject) ||
		!actor.Can(domain.PermissionMediaImport) {
		return nil, fmt.Errorf("lookup library: %w", ErrForbidden)
	}
	ownerOrg = strings.TrimSpace(ownerOrg)
	if ownerOrg == "" || len(skus) > MaxLibraryLookup || len(fileNames) > MaxLibraryLookup {
		return nil, fmt.Errorf("%w: ownerOrg is required; at most %d SKUs and %d file names", domain.ErrRejected,
			MaxLibraryLookup, MaxLibraryLookup)
	}
	upper := make([]string, 0, len(skus))
	for _, k := range skus {
		if k = strings.ToUpper(strings.TrimSpace(k)); k != "" {
			upper = append(upper, k)
		}
	}
	names := make([]string, 0, len(fileNames))
	for _, f := range fileNames {
		if f = domain.LibraryFileName(f); f != "" {
			names = append(names, f)
		}
	}
	if len(upper) == 0 && len(names) == 0 {
		return []domain.LibraryImage{}, nil
	}
	as, err := s.library.LookupLibrary(ctx, ownerOrg, upper, names)
	if err != nil {
		return nil, fmt.Errorf("lookup library: %w", err)
	}
	return newestPerKey(as, upper, names), nil
}

// newestPerKey keeps, from images sorted newest first, the newest of each requested SKU and slot and the newest of
// each requested file name (an image counts once even when it answers both).
func newestPerKey(as []domain.Asset, skus, names []string) []domain.LibraryImage {
	wantSKU := map[string]bool{}
	for _, k := range skus {
		wantSKU[k] = true
	}
	wantName := map[string]bool{}
	for _, n := range names {
		wantName[strings.ToLower(n)] = true
	}
	seenSlot, seenName, kept := map[string]bool{}, map[string]bool{}, map[string]bool{}
	out := []domain.LibraryImage{}
	for _, a := range as {
		keep := false
		if a.SKU != "" && wantSKU[a.SKU] {
			key := a.SKU + "|" + string(a.Slot)
			if !seenSlot[key] {
				seenSlot[key], keep = true, true
			}
		}
		if name := strings.ToLower(a.FileName); wantName[name] && !seenName[name] {
			seenName[name], keep = true, true
		}
		if keep && !kept[a.ID] {
			kept[a.ID] = true
			out = append(out, domain.ToLibraryImage(a))
		}
	}
	return out
}

func (s *mediaServiceImpl) RemoveFromLibrary(ctx context.Context, actor auth.Actor, id string) error {
	if s.library == nil {
		return fmt.Errorf("%w: the image library is not enabled", domain.ErrRejected)
	}
	a, err := s.repo.Get(ctx, id)
	if err != nil {
		return fmt.Errorf("get asset: %w", err)
	}
	if !a.Library {
		return fmt.Errorf("asset %s is not in the library: %w", id, ErrNotInLibrary)
	}
	if actor.Type == principalService || (actor.OrgID != a.OwnerOrg && actor.Subject != a.UploadedBy) {
		return ErrForbidden
	}
	if err := s.library.RemoveFromLibrary(ctx, id); err != nil {
		return fmt.Errorf("remove from library: %w", err)
	}
	return nil
}

func (s *mediaServiceImpl) RenameLibraryImage(ctx context.Context, actor auth.Actor, id, newFileName string) (domain.LibraryImage, error) {
	if s.library == nil {
		return domain.LibraryImage{}, fmt.Errorf("%w: the image library is not enabled", domain.ErrRejected)
	}
	newFileName = domain.LibraryFileName(newFileName)
	if newFileName == "" {
		return domain.LibraryImage{}, fmt.Errorf("%w: file name cannot be empty", domain.ErrRejected)
	}
	a, err := s.repo.Get(ctx, id)
	if err != nil {
		return domain.LibraryImage{}, fmt.Errorf("get asset: %w", err)
	}
	if !a.Library {
		return domain.LibraryImage{}, fmt.Errorf("asset %s is not in the library: %w", id, ErrNotInLibrary)
	}
	if actor.Type == principalService || (actor.OrgID != a.OwnerOrg && actor.Subject != a.UploadedBy) {
		return domain.LibraryImage{}, ErrForbidden
	}
	var sku, slot *string
	if n, ok := domain.ParseLibraryName(newFileName); ok {
		sStr := string(n.Slot)
		sku, slot = &n.SKU, &sStr
		a.SKU = n.SKU
		a.Slot = n.Slot
	} else {
		a.SKU = ""
		a.Slot = ""
	}
	if err := s.library.RenameLibraryImage(ctx, id, newFileName, sku, slot); err != nil {
		return domain.LibraryImage{}, fmt.Errorf("rename library image: %w", err)
	}
	a.FileName = newFileName
	return domain.ToLibraryImage(a), nil
}

func (s *mediaServiceImpl) Complete(ctx context.Context, actor auth.Actor, id string) (domain.Asset, error) {
	a, err := s.owned(ctx, actor, id)
	if err != nil {
		return domain.Asset{}, err
	}
	if a.Status != domain.StatusPending {
		return a, nil // idempotent: completing twice returns the stored result
	}
	return s.finish(ctx, a)
}

// finish inspects a pending asset's object; public images are also checked, moderated and measured before they are
// published (S388).
func (s *mediaServiceImpl) finish(ctx context.Context, a domain.Asset) (domain.Asset, error) {
	st, err := s.storeFor(a)
	if err != nil {
		return domain.Asset{}, err
	}
	body, size, _, err := st.Open(ctx, a.Key, maxInspect)
	if err != nil {
		return domain.Asset{}, fmt.Errorf("%w: upload not found in storage yet", ErrState)
	}
	moderated := s.moderated(a.Purpose)
	var data []byte
	var reader io.Reader = body
	if moderated {
		data, err = io.ReadAll(io.LimitReader(body, maxInspect))
		if err != nil {
			_ = body.Close()
			return domain.Asset{}, fmt.Errorf("%w: upload could not be read: %w", ErrState, err)
		}
		reader = bytes.NewReader(data)
	}
	in, inspectErr := s.inspector.Inspect(reader, size, a.ContentType)
	_ = body.Close()
	rules, err := s.purposeRules(ctx, a.Purpose)
	if err != nil {
		return domain.Asset{}, err
	}
	status, flags := domain.JudgeRules(a.Purpose, rules, in)
	isImage := a.Purpose == domain.PurposeProductImage
	var checks []domain.Check
	if moderated && strings.HasPrefix(in.ContentType, "image/") && picturerules.HasActiveContent(data) {
		// A polyglot: a valid image header around markup or script. Refused under every profile, with no way to relax it.
		status, flags = domain.StatusRejected, []string{"file contains markup or script, not only an image"}
		checks = []domain.Check{domain.NewCheck(domain.CodeNotAnImage, domain.VerdictReject, nil)}
	} else if inspectErr != nil {
		status, flags = domain.StatusRejected, []string{"file could not be read as " + a.ContentType}
		checks = []domain.Check{domain.NewCheck(domain.CodeNotAnImage, domain.VerdictReject, nil)}
	} else if c := domain.ImageFileCheck(rules, in); isImage && status == domain.StatusRejected && c != nil {
		checks = []domain.Check{*c}
	}
	if isImage && status != domain.StatusRejected {
		flags = []string{} // quality is judged by the checks below, not by flags
	}
	infected := false
	if status != domain.StatusRejected {
		switch s.scan(ctx, st, a, data) {
		case scanHeld:
			// Fail closed: the object stays quarantined (PENDING, never served) and the uploader asks again.
			a.Notice = domain.NoticeChecking
			return a, nil
		case scanInfected:
			infected = true
			status, flags = domain.StatusRejected, []string{domain.FlagMalware}
		case scanPassed:
		}
	}
	a.ContentType, a.Bytes, a.Width, a.Height, a.Status, a.Flags = in.ContentType, in.Bytes, in.Width, in.Height, status, flags
	switch {
	case status == domain.StatusRejected:
		_ = st.Delete(ctx, a.Key)
		a.URL = ""
		if isImage && !infected {
			setChecks(&a, checks)
		}
	case moderated:
		if err := s.moderate(ctx, st, &a, data); err != nil {
			return domain.Asset{}, err
		}
	case isImage:
		// No image processor: only the size rules can be applied.
		imgRules := s.imageRules(ctx)
		setChecks(&a, domain.EvaluateImage(imgRules, imageFacts(a, imageSlotOf(a))))
		a.Status = domain.StatusOfVerdict(a.Verdict)
		if a.Verdict == domain.VerdictReject && imgRules.Enforce {
			_ = st.Delete(ctx, a.Key)
			a.URL = ""
		} else if a.Verdict == domain.VerdictReject {
			a.Status, a.Shadow = domain.StatusReady, true
		}
	}
	return s.save(ctx, a)
}

// imageSlotOf is the slot an asset's checks run for (OTHER when it has none).
func imageSlotOf(a domain.Asset) domain.ImageSlot {
	if a.ImageSlot == "" {
		return domain.ImageSlotOther
	}
	return a.ImageSlot
}

func (s *mediaServiceImpl) ImportFromURL(ctx context.Context, actor auth.Actor, p domain.Purpose, rawURL, ownerOrg,
	uploadedBy string,
) (domain.Asset, error) {
	return s.ImportImageFromURL(ctx, actor, p, rawURL, ownerOrg, uploadedBy, domain.ImageOptions{})
}

func (s *mediaServiceImpl) ImportImageFromURL(ctx context.Context, actor auth.Actor, p domain.Purpose, rawURL, ownerOrg,
	uploadedBy string, opts domain.ImageOptions,
) (domain.Asset, error) {
	slot, ok := domain.ParseImageSlot(string(opts.Slot))
	if !ok {
		return domain.Asset{}, fmt.Errorf("%w: slot must be MAIN, OTHER, SWATCH or LABEL", domain.ErrRejected)
	}
	if s.fetcher == nil {
		return domain.Asset{}, fmt.Errorf("%w: importing from links is not enabled", domain.ErrRejected)
	}
	if actor.Type != principalService || !slices.Contains(domain.ImporterClients(), actor.Subject) ||
		!actor.Can(domain.PermissionMediaImport) {
		return domain.Asset{}, fmt.Errorf("import %s: %w", p, ErrForbidden)
	}
	if !slices.Contains(domain.ImportablePurposes(), p) {
		return domain.Asset{}, fmt.Errorf("%w: images can only be imported as %s", domain.ErrRejected,
			domain.PurposeProductImage)
	}
	ownerOrg = strings.TrimSpace(ownerOrg)
	if ownerOrg == "" {
		return domain.Asset{}, fmt.Errorf("%w: ownerOrg is required", domain.ErrRejected)
	}
	rules, err := s.purposeRules(ctx, p)
	if err != nil {
		return domain.Asset{}, err
	}
	f, err := s.fetcher.Fetch(ctx, rawURL, rules.MaxBytes)
	if err != nil {
		return domain.Asset{}, fmt.Errorf("import image: %w", err)
	}
	// The bytes decide the type, not the server's header.
	contentType := sniff(f.Data)
	if !slices.Contains(rules.ContentTypes, contentType) || picturerules.HasActiveContent(f.Data) {
		return domain.Asset{}, fmt.Errorf("%w: the link is not a JPG, PNG, WebP or AVIF image", domain.ErrRejected)
	}
	st, err := s.holding(p)
	if err != nil {
		return domain.Asset{}, err
	}
	now := s.now().UTC()
	id := uuid.NewString()
	ext := picturerules.Extension(contentType)
	fileName := f.FileName
	if fileName == "" || len(fileName) > 200 {
		fileName = id + ext
	}
	key := domain.QuarantinePrefix + fmt.Sprintf("%s/%s/%s/%s%s", p, sanitize(ownerOrg), now.Format("2006/01"), id, ext)
	if !s.moderated(p) {
		key = strings.TrimPrefix(key, domain.QuarantinePrefix)
	}
	storedKey, _, err := st.Put(ctx, key, fileName, contentType, f.Data, false)
	if err != nil {
		return domain.Asset{}, fmt.Errorf("store imported image: %w", err)
	}
	if uploadedBy == "" {
		uploadedBy = actor.Subject
	}
	a := domain.Asset{ID: id, OwnerOrg: ownerOrg, UploadedBy: uploadedBy, Purpose: p, Provider: st.Name(),
		Key: storedKey, FileName: fileName, ContentType: contentType, Bytes: int64(len(f.Data)),
		Status: domain.StatusPending, Flags: []string{}, CreatedAt: now, ImageSlot: slot, Hint: cleanHint(opts.Hint, slot)}
	if err := s.repo.Insert(ctx, a); err != nil {
		return domain.Asset{}, fmt.Errorf("record asset: %w", err)
	}
	return s.finish(ctx, a)
}

// sniff returns the accepted image type of the bytes (image/jpeg, image/png, image/webp, image/avif) or "" for anything else:
// magic bytes only, never the file name or the server's header.
func sniff(data []byte) string { return picturerules.Sniff(data) }

// save writes the asset; when another request changed it first (a concurrent completion), the stored copy wins.
func (s *mediaServiceImpl) save(ctx context.Context, a domain.Asset) (domain.Asset, error) {
	if err := s.repo.Update(ctx, a); err != nil {
		if errors.Is(err, domain.ErrConflict) {
			if cur, gerr := s.repo.Get(ctx, a.ID); gerr == nil {
				return cur, nil
			}
		}
		return domain.Asset{}, fmt.Errorf("update asset: %w", err)
	}
	a.Version++
	return a, nil
}

// moderate runs the gate on an image that passed the purpose rules: strip metadata, measure the pixels and apply the
// image rules of its slot, hash, look for duplicates, ask the AI hook, then publish (PASSED), keep it private for
// review (HELD) or delete it (BLOCKED, or REJECT by the image rules when they are enforced).
func (s *mediaServiceImpl) moderate(ctx context.Context, st port.ObjectStore, a *domain.Asset, data []byte) error {
	isImage := a.Purpose == domain.PurposeProductImage
	rules := s.imageRules(ctx)
	img, metrics, perr := s.prepare(a, data, rules)
	if perr != nil {
		// Not a service failure: the file itself can't be cleaned (corrupt, too many pixels), so it is rejected.
		a.Status, a.Flags, a.URL = domain.StatusRejected, []string{"image could not be processed: " + perr.Error()}, ""
		if isImage {
			setChecks(a, []domain.Check{domain.NewCheck(domain.CodeNotAnImage, domain.VerdictReject, nil)})
		}
		_ = st.Delete(ctx, a.Key)
		return nil //nolint:nilerr // the outcome is recorded on the asset
	}
	slot := imageSlotOf(*a)
	var quality []domain.Check
	if isImage {
		a.Metrics, a.Width, a.Height = metrics, img.Width, img.Height
		quality = domain.EvaluateImage(rules, imageFacts(*a, slot))
		if domain.VerdictOf(quality) == domain.VerdictReject {
			if rules.Enforce {
				setChecks(a, quality)
				a.Status, a.URL = domain.StatusRejected, ""
				_ = st.Delete(ctx, a.Key)
				return nil
			}
			a.Shadow = true
		}
	}
	hash := img.Hash
	input := domain.ModerationInput{OwnerOrg: a.OwnerOrg, MetadataStripped: img.Stripped, AIOff: s.moderator == nil,
		Slot: slot, ProductTypeCode: a.Hint.ProductTypeCode, Rules: rules, NotInspectable: img.Undecoded}
	if !img.Undecoded {
		a.PHash = &hash
	}
	if s.policy.DuplicateDistance >= 0 && !img.Undecoded {
		similar, err := s.repo.SimilarImages(ctx, publicPurposes(), hash, s.policy.DuplicateDistance, a.ID, 5)
		if err != nil {
			s.log.WarnContext(ctx, "duplicate check failed; continuing without it", "asset_id", a.ID, "error", err)
		}
		input.Similar = similar
	}
	if s.moderator != nil && !img.Undecoded {
		actx, cancel := context.WithTimeout(ctx, s.aiTimeout)
		hint := a.Hint
		hint.Slot = slot
		v, err := s.moderator.Moderate(actx, img.Preview, "image/jpeg", a.Purpose, hint)
		cancel()
		if err != nil {
			s.log.WarnContext(ctx, "AI moderation unavailable", "asset_id", a.ID, "fail_open", s.policy.AIFailOpen,
				"error", err)
			input.AIErr = err
		} else {
			input.AI = &v
		}
	}
	m := domain.Moderate(s.policy, input)
	a.Moderation = &m
	a.URL = ""
	reasons := m.Reasons
	if isImage {
		setChecks(a, append(slices.Clone(quality), m.Checks...))
		reasons = nil // the flags already carry the plain messages
	}
	switch m.Verdict {
	case domain.VerdictBlocked:
		a.Status, a.Flags = domain.StatusRejected, append(a.Flags, reasons...)
		if isImage {
			a.Verdict = domain.VerdictReject
		}
		_ = st.Delete(ctx, a.Key)
		return nil
	case domain.VerdictHeld:
		a.Status, a.Flags = domain.StatusFlagged, append(a.Flags, reasons...)
		return nil
	case domain.VerdictPassed:
	}
	if isImage {
		a.Status = domain.StatusReady
	}
	return s.publish(ctx, st, a, img)
}

// publish writes the cleaned image under its public key and removes the quarantined upload.
func (s *mediaServiceImpl) publish(ctx context.Context, st port.ObjectStore, a *domain.Asset, img port.ProcessedImage) error {
	pub, err := s.store(a.Purpose)
	if err != nil {
		return err
	}
	crossStore := s.quarantine != nil && strings.HasPrefix(a.Key, domain.QuarantinePrefix)
	finalKey := strings.TrimPrefix(a.Key, domain.QuarantinePrefix)
	if finalKey == a.Key {
		// The store named the upload itself (UploadThing file keys): publish under our own key.
		finalKey = fmt.Sprintf("%s/%s/%s%s", a.Purpose, sanitize(a.OwnerOrg), a.ID, strings.ToLower(path.Ext(a.FileName)))
	}
	if ext := extFor(a.ContentType); ext != "" && !extMatches(path.Ext(finalKey), a.ContentType) {
		// The pipeline wrote the image in another format (WebP flattened to PNG): the key says so.
		finalKey = strings.TrimSuffix(finalKey, path.Ext(finalKey)) + ext
	}
	key, publicURL, err := pub.Put(ctx, finalKey, a.FileName, a.ContentType, img.Data, true)
	if err != nil {
		return fmt.Errorf("publish image: %w", err)
	}
	if key != a.Key || crossStore {
		if err := st.Delete(ctx, a.Key); err != nil {
			s.log.WarnContext(ctx, "quarantined upload not deleted", "asset_id", a.ID, "error", err)
		}
	}
	a.Key, a.URL, a.Bytes, a.Provider = key, publicURL, int64(len(img.Data)), pub.Name()
	if img.Width > 0 {
		a.Width, a.Height = img.Width, img.Height
	}
	return nil
}

func extMatches(ext, contentType string) bool {
	ext = strings.ToLower(ext)
	if contentType == "image/jpeg" {
		return ext == ".jpg" || ext == ".jpeg"
	}
	return ext == extFor(contentType)
}

func publicPurposes() []domain.Purpose {
	var out []domain.Purpose
	for _, p := range domain.Purposes() {
		if domain.ModeratedPurpose(p) {
			out = append(out, p)
		}
	}
	return out
}

func (s *mediaServiceImpl) Get(ctx context.Context, actor auth.Actor, id string, linkTTL time.Duration) (domain.Asset, error) {
	a, err := s.repo.Get(ctx, id)
	if err != nil {
		return domain.Asset{}, fmt.Errorf("get asset: %w", err)
	}
	rules, _ := domain.RulesFor(a.Purpose)
	published := a.Moderation.Published() && a.URL != ""
	if rules.Public && (a.Status == domain.StatusReady || a.Status == domain.StatusFlagged) && published {
		return a, nil
	}
	if !mayRead(actor, a) {
		return domain.Asset{}, ErrForbidden
	}
	switch {
	case a.Status == domain.StatusPending && s.scanMode(a.Purpose) == ScanRequired:
		// Not scanned yet: never served.
		a.Notice, a.URL = domain.NoticeChecking, ""
		return a, nil
	case rules.Public:
		// A held image is shown to its owner and to staff through a short-lived signed URL.
		if a.Status == domain.StatusFlagged && !a.Moderation.Published() {
			return s.signed(ctx, a, s.links.Default)
		}
		return a, nil
	case a.Status == domain.StatusRejected:
		return a, nil
	case rules.LongLinks && s.signer != nil && linkTTL > s.links.Default:
		// Media-hosted link: lasts as long as the policy allows on every cloud, whatever the store can sign.
		ttl := s.links.TTL(rules, linkTTL, 0)
		expires := s.now().UTC().Add(ttl).Truncate(time.Second)
		token, err := s.signer.Sign(a.ID, expires)
		if err != nil {
			return domain.Asset{}, fmt.Errorf("sign link: %w", err)
		}
		a.URL, a.URLExpiresAt = s.linkBase+"/v1/l/"+token, &expires
		return a, nil
	default:
		st, err := s.storeFor(a)
		if err != nil {
			return domain.Asset{}, err
		}
		return s.signed(ctx, a, s.links.TTL(rules, linkTTL, st.MaxSignedURLTTL()))
	}
}

func (s *mediaServiceImpl) signed(ctx context.Context, a domain.Asset, ttl time.Duration) (domain.Asset, error) {
	st, err := s.storeFor(a)
	if err != nil {
		return domain.Asset{}, err
	}
	if limit := st.MaxSignedURLTTL(); limit > 0 {
		ttl = min(ttl, limit)
	}
	u, err := st.SignedGetURL(ctx, a.Key, ttl)
	if err != nil {
		return domain.Asset{}, fmt.Errorf("sign url: %w", err)
	}
	expires := s.now().UTC().Add(ttl).Truncate(time.Second)
	a.URL, a.URLExpiresAt = u, &expires
	return a, nil
}

func (s *mediaServiceImpl) ResolveLink(ctx context.Context, token string) (string, error) {
	if s.signer == nil {
		return "", ErrLinkInvalid
	}
	id, expires, err := s.signer.Verify(token)
	if err != nil {
		return "", fmt.Errorf("%w: %w", ErrLinkInvalid, err)
	}
	if !s.now().Before(expires) {
		return "", ErrLinkExpired
	}
	a, err := s.repo.Get(ctx, id)
	if err != nil {
		return "", fmt.Errorf("%w: %w", ErrLinkInvalid, err)
	}
	rules, err := domain.RulesFor(a.Purpose)
	if err != nil || !rules.LongLinks || (a.Status != domain.StatusReady && a.Status != domain.StatusFlagged) {
		return "", ErrLinkInvalid
	}
	st, err := s.storeFor(a)
	if err != nil {
		return "", err
	}
	ttl := s.redirectTTL
	if limit := st.MaxSignedURLTTL(); limit > 0 {
		ttl = min(ttl, limit)
	}
	u, err := st.SignedGetURL(ctx, a.Key, ttl)
	if err != nil {
		return "", fmt.Errorf("sign url: %w", err)
	}
	return u, nil
}

func (s *mediaServiceImpl) Review(ctx context.Context, actor auth.Actor, id string, decision domain.ReviewDecision,
	note string,
) (domain.Asset, error) {
	if actor.Type != principalStaff || !slices.ContainsFunc(ModeratePermissions, actor.Can) {
		return domain.Asset{}, ErrForbidden
	}
	a, err := s.repo.Get(ctx, id)
	if err != nil {
		return domain.Asset{}, fmt.Errorf("get asset: %w", err)
	}
	if !s.moderated(a.Purpose) || a.Moderation == nil || a.Moderation.Verdict != domain.VerdictHeld {
		return domain.Asset{}, fmt.Errorf("%w: only images held by moderation can be reviewed", ErrState)
	}
	st, err := s.storeFor(a)
	if err != nil {
		return domain.Asset{}, err
	}
	m := *a.Moderation
	at := s.now().UTC()
	m.ReviewedBy, m.ReviewedAt = actor.Subject, &at
	held := m.Reasons
	isImage := a.Purpose == domain.PurposeProductImage
	if !isImage {
		a.Flags = slices.DeleteFunc(slices.Clone(a.Flags), func(f string) bool { return slices.Contains(held, f) })
	}
	note = strings.TrimSpace(note)
	switch decision {
	case domain.ReviewApprove:
		data, err := s.read(ctx, st, a.Key)
		if err != nil {
			return domain.Asset{}, err
		}
		img, metrics, err := s.prepare(&a, data, s.imageRules(ctx))
		if err != nil {
			return domain.Asset{}, fmt.Errorf("%w: image could not be processed: %w", ErrState, err)
		}
		if err := s.publish(ctx, st, &a, img); err != nil {
			return domain.Asset{}, err
		}
		m.Verdict = domain.VerdictPassed
		m.Reasons = append(slices.Clone(held), "released by staff")
		if isImage {
			if metrics != nil {
				a.Metrics = metrics
			}
			// Staff cleared the holds; the measured findings (warnings) stay.
			setChecks(&a, slices.DeleteFunc(slices.Clone(a.Checks), func(c domain.Check) bool { return c.Level == domain.VerdictHold }))
			a.Status = domain.StatusReady
		} else {
			a.Status = domain.StatusForFlags(a.Flags)
		}
	case domain.ReviewReject:
		_ = st.Delete(ctx, a.Key)
		reason := "rejected by staff"
		if note != "" {
			reason += ": " + note
		}
		m.Verdict, m.Reasons = domain.VerdictBlocked, append(slices.Clone(held), reason)
		a.Status, a.URL, a.Flags = domain.StatusRejected, "", append(a.Flags, reason)
		if isImage {
			setChecks(&a, []domain.Check{domain.NewCheck(domain.CodeReviewRejected, domain.VerdictReject, nil)})
			if note != "" {
				a.Flags = append(a.Flags, note)
			}
		}
	default:
		return domain.Asset{}, fmt.Errorf("%w: decision must be APPROVE or REJECT", domain.ErrRejected)
	}
	a.Moderation = &m
	return s.save(ctx, a)
}

func (s *mediaServiceImpl) read(ctx context.Context, st port.ObjectStore, key string) ([]byte, error) {
	body, _, _, err := st.Open(ctx, key, maxInspect)
	if err != nil {
		return nil, fmt.Errorf("%w: object not found in storage: %w", ErrState, err)
	}
	defer func() { _ = body.Close() }()
	data, err := io.ReadAll(io.LimitReader(body, maxInspect))
	if err != nil {
		return nil, fmt.Errorf("read object: %w", err)
	}
	return data, nil
}

func (s *mediaServiceImpl) List(ctx context.Context, actor auth.Actor, p domain.Purpose) ([]domain.Asset, error) {
	as, err := s.repo.ListByOrg(ctx, s.owner(actor), p, 100)
	if err != nil {
		return nil, fmt.Errorf("list assets: %w", err)
	}
	return as, nil
}

func (s *mediaServiceImpl) owned(ctx context.Context, actor auth.Actor, id string) (domain.Asset, error) {
	a, err := s.repo.Get(ctx, id)
	if err != nil {
		return domain.Asset{}, fmt.Errorf("get asset: %w", err)
	}
	if actor.Subject != a.UploadedBy && (!actor.IsStaff() || !mayUse(actor, a.Purpose) || !staffMayView(actor, a.Purpose)) {
		return domain.Asset{}, ErrForbidden
	}
	return a, nil
}

// mayUse reports whether the actor's kind may work with a purpose at all. Purposes that name their service clients
// refuse every other service principal (and, when staff-only, every human but staff); the named clients, whose own
// tokens media accepts for those purposes, are kept to the purposes that name them.
func mayUse(actor auth.Actor, p domain.Purpose) bool {
	rules, err := domain.RulesFor(p)
	if err != nil {
		return false
	}
	if readerClient(actor) {
		return false // read-only clients never upload, complete or manage assets
	}
	if actor.Type == principalService {
		if rules.Restricted() {
			if p == domain.PurposeCareerResume && actor.Subject == domain.ClientGatewayBFF {
				// The BFF's guest path carries only this minimal scope (security audit F14).
				return actor.Can(domain.PermissionCareerResume)
			}
			return rules.AllowsServiceClient(actor.Subject)
		}
		return !slices.Contains(domain.ServiceClients(), actor.Subject)
	}
	return !rules.StaffOnly || actor.Type == principalStaff
}

// mayRead reports whether the actor may read a private (or not yet approved) asset: its uploader, its owner
// organisation, or staff and service principals allowed for the purpose.
func mayRead(actor auth.Actor, a domain.Asset) bool {
	if proofReaderClient(actor) {
		return a.Purpose == domain.PurposeProofPhoto && actor.Can(domain.PermissionMediaRead)
	}
	if readerClient(actor) {
		// A reader client (delivery-runs) checks public assets that are not published yet (pending, held).
		rules, err := domain.RulesFor(a.Purpose)
		return err == nil && rules.Public && actor.Can(domain.PermissionMediaRead)
	}
	if actor.Subject == a.UploadedBy && actor.Subject != "" {
		return true
	}
	if actor.IsStaff() {
		return mayUse(actor, a.Purpose) && staffMayView(actor, a.Purpose)
	}
	return ownerOf(actor) == a.OwnerOrg
}

// staffMayView holds a STAFF principal to the dedicated kyc:read permission for KYC documents and proof photos, so
// the broader media or catalog staff permissions never open them. Service principals are decided by mayUse and the
// named clients' own scopes.
func staffMayView(actor auth.Actor, p domain.Purpose) bool {
	if actor.Type != principalStaff || !domain.StaffNeedsKYCRead(p) {
		return true
	}
	return actor.Can(domain.PermissionKYCRead)
}

const (
	principalService = "SERVICE"
	principalStaff   = "STAFF"
)

func sanitize(s string) string {
	return strings.Map(func(r rune) rune {
		if r >= 'a' && r <= 'z' || r >= 'A' && r <= 'Z' || r >= '0' && r <= '9' || r == '-' || r == '_' {
			return r
		}
		return '_'
	}, s)
}

// readerClient reports whether the actor is a read-only service client's own token (domain.ReaderClients).
func readerClient(actor auth.Actor) bool {
	return actor.Type == principalService && slices.Contains(domain.ReaderClients(), actor.Subject)
}

// proofReaderClient: a service client that may read proof-of-delivery photos (never other private purposes).
func proofReaderClient(actor auth.Actor) bool {
	return actor.Type == principalService && slices.Contains(domain.ProofReaderClients(), actor.Subject)
}
