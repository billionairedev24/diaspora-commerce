package app

import (
	"context"
	"encoding/json"
	"errors"
	"log/slog"
	"net/http"
	"net/url"
	"strings"
	"sync"
	"time"

	"github.com/billionairedev24/diaspora-commerce/go/services/gateway-bff/internal/domain"
	"github.com/billionairedev24/diaspora-commerce/go/services/gateway-bff/internal/port"
)

// StaffDeps are the upstreams and stores of the staff console routes.
type StaffDeps struct {
	Up port.StaffUpstreams
	// Matrix reads identity's module matrix (shared with the Seller Center routes).
	Matrix port.OrgAccessClient
	// Cache holds identity's platform matrix (not personal data).
	Cache     port.Cache
	MatrixTTL time.Duration
	Jobs      port.ExportJobStore
	// Maintenance is the platform maintenance switch (Settings → General).
	Maintenance MaintenanceService
	Blobs       port.ExportBlobStore
	// Renderer writes export files (CSV, XLSX with native charts, PDF).
	Renderer port.ExportRenderer
	// ExportBasePath prefixes download links handed to the console (its same-origin BFF proxy, e.g. /api/bff).
	ExportBasePath string
	Clock          Clock
	Log            *slog.Logger
	// Background runs export jobs (defaults to a goroutine); tests run them inline.
	Background func(func())
	// StorefrontURL is the public storefront origin (PUBLIC_WEB_URL, no trailing slash): every "view the live page" link the
	// console shows is built on it, because the console cannot open a storefront path on its own origin.
	StorefrontURL string
	// RetailOrgID is AfroTransact Retail (merchant of record): never charged commission or fees, never overridden.
	RetailOrgID string
	// DriverAppEnabled mirrors fulfilment's DRIVER_APP_ENABLED (default false): with it off the driver and run modules
	// (Delivery dispatch, Delivery quotes) are labelled as not in use and staff deliver from the Delivery module.
	DriverAppEnabled bool
}

func (d *StaffDeps) defaults() {
	if d.Log == nil {
		d.Log = slog.Default()
	}
	if d.Clock == nil {
		d.Clock = time.Now
	}
	if d.MatrixTTL <= 0 {
		d.MatrixTTL = time.Minute
	}
	if d.Background == nil {
		d.Background = func(f func()) { go f() }
	}
}

// staffMe is identity's GET /v1/me as the staff routes need it.
type staffMe struct {
	ID            string   `json:"id"`
	FirstName     string   `json:"firstName"`
	LastName      string   `json:"lastName"`
	Email         string   `json:"email"`
	PrincipalType string   `json:"principalType"`
	Roles         []string `json:"roles"`
	Permissions   []string `json:"permissions"`
}

// staffCtx is the signed-in staff member and their access, plus everything an upstream call needs.
type staffCtx struct {
	me     staffMe
	access domain.StaffAccess
	bearer string
	up     port.StaffUpstreams
	cache  port.Cache
	now    time.Time
	maint  MaintenanceService
	// names turns ids into display names (nil in unit tests: ids are then named "Unknown …").
	names *staffNames
	// storefront is the storefront origin ("" when unknown: links are then left out rather than pointing at the console).
	storefront string
	// nameWho names the people and organisations in every document relayed as-is (pass-through screens set it).
	nameWho bool
	// idem is the request's Idempotency-Key (relayed to upstreams that accept one).
	idem string
	// reveal collects a secret an action or creation wants to show once (see showOnce); nil elsewhere.
	reveal *domain.OneTimeSecret
}

// showOnce puts a secret in the answer of the current action or creation, and nowhere else: it is not cached, logged
// or kept, and the upstream cannot return it again.
// storefrontLink is the absolute storefront address of a public path ("/help/shipping"), or "" when the storefront
// origin is not configured. Staff links to live pages always go through it.
func (s staffCtx) storefrontLink(path string) string {
	if s.storefront == "" {
		return ""
	}
	if path == "" || path[0] != '/' {
		path = "/" + path
	}
	return s.storefront + path
}

func (s staffCtx) showOnce(label, value, note string) {
	if s.reveal != nil {
		*s.reveal = domain.OneTimeSecret{Label: label, Value: value, Note: note}
	}
}

func (s staffCtx) invalidateCache(key string) {
	if s.cache != nil {
		s.cache.Delete(key)
	}
}

// call runs one upstream call with the staff member's token.
func (s staffCtx) call(ctx context.Context, up port.StaffUpstream, c port.StaffCall, out any) error {
	if up == nil {
		return domain.UpstreamUnavailable("staff")
	}
	if err := up.Call(ctx, s.bearer, c, out); err != nil {
		return mapErr(up.Name(), err)
	}
	if doc, ok := out.(*any); ok && s.nameWho && *doc != nil {
		s.names.nameWho(ctx, s, *doc)
	}
	return nil
}

func (s staffCtx) get(ctx context.Context, up port.StaffUpstream, path string, q url.Values, out any) error {
	return s.call(ctx, up, port.StaffCall{Path: path, Query: q}, out)
}

func (s staffCtx) post(ctx context.Context, up port.StaffUpstream, path string, body, out any) error {
	return s.call(ctx, up, port.StaffCall{Method: http.MethodPost, Path: path, Body: body, IdempotencyKey: s.idem}, out)
}

// staffResolver resolves the staff member for every staff route.
type staffResolver struct {
	d     StaffDeps
	names *staffNames
}

func newStaffResolver(d StaffDeps) *staffResolver {
	d.defaults()
	return &staffResolver{d: d, names: newStaffNames(d.Clock, d.RetailOrgID)}
}

// forgetMatrix drops the cached platform matrix (after a change made through this BFF): the next staff call reads identity again.
func (r *staffResolver) forgetMatrix() {
	if r.d.Cache != nil {
		r.d.Cache.Set("identity:module-matrix:platform", []byte("null"), time.Second)
	}
}

// matrix reads identity's PLATFORM matrix; staff without access:read (403) and an unavailable identity fall back to
// the seeded defaults. Either result is cached.
func (r *staffResolver) matrix(ctx context.Context, bearer string) domain.ModuleMatrix {
	const key = "identity:module-matrix:platform"
	if r.d.Cache != nil {
		if b, ok := r.d.Cache.Get(key); ok {
			var m domain.ModuleMatrix
			if json.Unmarshal(b, &m) == nil && len(m) > 0 {
				return m
			}
		}
	}
	var m domain.ModuleMatrix
	var err error
	if r.d.Matrix != nil {
		m, err = r.d.Matrix.ModuleMatrix(ctx, bearer, "platform")
	}
	if err != nil || len(m) == 0 {
		if p, ok := port.AsUpstreamProblem(err); !ok || p.Status != http.StatusForbidden {
			r.d.Log.DebugContext(ctx, "platform module matrix unavailable; using defaults", "error", errString(err))
		}
		m = domain.DefaultPlatformMatrix
	}
	if r.d.Cache != nil {
		if b, err := json.Marshal(m); err == nil {
			r.d.Cache.Set(key, b, r.d.MatrixTTL)
		}
	}
	return m
}

// resolve returns the staff context: 401 for guests, 403 NOT_STAFF for customers and seller members.
func (r *staffResolver) resolve(ctx context.Context, c *domain.Caller) (staffCtx, error) {
	if err := requireCustomer(c); err != nil {
		return staffCtx{}, err
	}
	sc := staffCtx{bearer: c.BearerToken, up: r.d.Up, cache: r.d.Cache, now: r.d.Clock(), maint: r.d.Maintenance, names: r.names, storefront: strings.TrimRight(r.d.StorefrontURL, "/")}
	if err := sc.get(ctx, r.d.Up.Identity, "/v1/me", nil, &sc.me); err != nil {
		return staffCtx{}, err
	}
	if !strings.EqualFold(sc.me.PrincipalType, domain.PrincipalStaff) {
		return staffCtx{}, domain.NotStaff()
	}
	sc.access = domain.StaffAccess{Roles: domain.PlatformRoles(sc.me.Roles), Permissions: sc.me.Permissions, Matrix: r.matrix(ctx, c.BearerToken)}
	return sc, nil
}

// require resolves the staff member and checks the module level.
func (r *staffResolver) require(ctx context.Context, c *domain.Caller, module, level string) (staffCtx, error) {
	sc, err := r.resolve(ctx, c)
	if err != nil {
		return sc, err
	}
	if !sc.access.Allows(module, level) {
		return sc, staffModuleDenied(module, level)
	}
	return sc, nil
}

func staffModuleDenied(module, level string) *domain.Problem {
	verb := "open"
	if level != domain.LevelView {
		verb = "change"
	}
	label := module
	for _, g := range domain.StaffNav {
		for _, m := range g.Modules {
			if m.Key == module {
				label = m.Label
			}
		}
	}
	return domain.NewProblem(http.StatusForbidden, domain.CodeForbidden, "Forbidden", "Your roles can't "+verb+" "+strings.ToLower(label)+".")
}

func needsPermission(permission string) *domain.Problem {
	return domain.NewProblem(http.StatusForbidden, domain.CodeForbidden, "Forbidden", "This needs the "+permission+" permission.")
}

// ---------------------------------------------------------------- shell

// StaffShellService serves GET /v1/staff/session.
type StaffShellService interface {
	Session(ctx context.Context, c *domain.Caller) (domain.StaffSession, error)
	// OrderCounts is how many orders are in each state, for the Orders page.
	OrderCounts(ctx context.Context, c *domain.Caller) (domain.OrderCounts, error)
}

type staffShellImpl struct{ r *staffResolver }

var _ StaffShellService = (*staffShellImpl)(nil)

// NewStaffShellService returns the staff shell use case.
func NewStaffShellService(d StaffDeps) StaffShellService {
	return &staffShellImpl{r: newStaffResolver(d)}
}

func (s *staffShellImpl) Session(ctx context.Context, c *domain.Caller) (domain.StaffSession, error) {
	sc, err := s.r.resolve(ctx, c)
	if err != nil {
		return domain.StaffSession{}, err
	}
	nav := domain.StaffNavigation(sc.access, s.badges(ctx, sc))
	if !s.r.d.DriverAppEnabled {
		domain.MarkDormant(nav)
	}
	if len(nav) == 0 {
		return domain.StaffSession{}, domain.NewProblem(http.StatusForbidden, domain.CodeForbidden, "No access",
			"Your roles don't open any part of the admin console.")
	}
	roles := make([]domain.StaffRole, 0, len(sc.access.Roles))
	labels := make([]string, 0, len(sc.access.Roles))
	for _, r := range sc.access.Roles {
		roles = append(roles, domain.StaffRole{Key: r, Label: domain.PlatformRoleLabel(r)})
		labels = append(labels, domain.PlatformRoleLabel(r))
	}
	landing := nav[0].Modules[0].Key
	if sc.access.Allows("dash", domain.LevelView) {
		landing = "dash"
	}
	perms := sc.access.Permissions
	if perms == nil {
		perms = []string{}
	}
	return domain.StaffSession{
		User: domain.StaffUser{ID: sc.me.ID, FirstName: sc.me.FirstName, LastName: sc.me.LastName, Email: sc.me.Email,
			Initials: domain.Profile{FirstName: sc.me.FirstName, LastName: sc.me.LastName}.Initials()},
		Roles: roles, RoleLabel: strings.Join(labels, " · "), Permissions: perms, NavGroups: nav, Landing: landing,
		AccessNote: "Least privilege by role · enforced server-side", RefundLimitMinor: domain.RefundLimit(sc.access.Roles),
	}, nil
}

const orderCountsPath = "/v1/admin/orders/counts"

func (s *staffShellImpl) OrderCounts(ctx context.Context, c *domain.Caller) (domain.OrderCounts, error) {
	var out domain.OrderCounts
	sc, err := s.r.require(ctx, c, "orders", domain.LevelView)
	if err != nil {
		return out, err
	}
	if !sc.access.Can("orders:read") {
		return out, needsPermission("orders:read")
	}
	if err := sc.get(ctx, sc.up.Orders, orderCountsPath, url.Values{}, &out); err != nil {
		return out, err
	}
	return out, nil
}

// badges counts the queues that need someone (applications to review, open support cases, claims to decide). Each
// count is best effort: a failing upstream simply shows no badge.
func (s *staffShellImpl) badges(ctx context.Context, sc staffCtx) map[string]int {
	type probe struct {
		module, perm string
		up           port.StaffUpstream
		path         string
		q            url.Values
	}
	probes := []probe{
		// Paid orders that are not complete yet.
		{"orders", "orders:read", sc.up.Orders, orderCountsPath, url.Values{}},
		{"apps", "applications:review", sc.up.Seller, "/v1/applications", url.Values{"size": {"1"}}},
		{"support", "support:respond", sc.up.TrustOps, "/v1/support-cases", url.Values{"status": {"OPEN"}, "size": {"1"}}},
		{domain.DepartmentRequestsModule, "applications:review", sc.up.Seller, "/v1/department-requests", url.Values{"status": {"PENDING"}}},
		{"disputes", "disputes:manage", sc.up.TrustOps, "/v1/claims", url.Values{"status": {"UNDER_REVIEW"}, "size": {"1"}}},
		// Catalog review: what waits for a person is the moderation queue plus the sellers' change requests (counted together).
		{"catalog", "catalog:moderate", sc.up.TrustOps, "/v1/moderation/items", url.Values{"status": {"PENDING"}, "size": {"1"}}},
		{"catalog", "catalog:moderate", sc.up.Catalog, "/v1/change-requests", url.Values{"status": {"PENDING"}, "size": {"1"}}},
		// Held pictures wait in media-service (listed whole, not paged): counted by the length of the list.
		{"catalog", "catalog:moderate", sc.up.Media, "/v1/assets/held", url.Values{"limit": {"100"}}},
		// Delivery quotes nobody holds yet: a shopper asked for a price and is waiting.
		{domain.DeliveryQuotesModule, domain.PermQuotesView, sc.up.Orders, quotesPath, url.Values{"queue": {"UNASSIGNED"}, "page": {"0"}, "size": {"1"}}},
		{"tax", domain.PermTaxRead, sc.up.TaxReturns, "/v1/tax/variant-classifications", url.Values{"status": {"PENDING_REVIEW"}, "size": {"1"}}},
	}
	out := map[string]int{}
	var mu sync.Mutex
	var wg sync.WaitGroup
	cctx, cancel := context.WithTimeout(ctx, 1500*time.Millisecond)
	defer cancel()
	for _, p := range probes {
		if !sc.access.Can(p.perm) || !sc.access.Allows(p.module, domain.LevelView) || p.up == nil {
			continue
		}
		wg.Add(1)
		go func() {
			defer wg.Done()
			// A paged answer carries its total; a queue the service lists whole (department requests) is counted.
			var raw any
			if err := sc.get(cctx, p.up, p.path, p.q, &raw); err != nil {
				var pr *domain.Problem
				if !errors.As(err, &pr) || pr.Status >= 500 {
					s.r.d.Log.DebugContext(ctx, "staff badge unavailable", "module", p.module, "error", err.Error())
				}
				return
			}
			count := 0
			switch v := raw.(type) {
			case []any:
				count = len(v)
			case map[string]any:
				if n, ok := v["open"].(float64); ok {
					count = int(n)
				} else if t, ok := v["total"].(float64); ok {
					count = int(t)
				} else if a, ok := v["assets"].([]any); ok {
					count = len(a)
				}
			}
			mu.Lock()
			out[p.module] += count
			mu.Unlock()
		}()
	}
	wg.Wait()
	return out
}
