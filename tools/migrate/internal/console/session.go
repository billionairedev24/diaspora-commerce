// Package console is the migration in a browser on the operator's own computer: one session holds the environment, the
// open databases (memory only) and each step's last preview and verification, and runs the steps in order.
package console

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"os"
	"path/filepath"
	"sort"
	"strings"
	"sync"
	"time"

	"github.com/billionairedev24/diaspora-commerce/tools/migrate/internal/carrier"
	"github.com/billionairedev24/diaspora-commerce/tools/migrate/internal/coupons"
	"github.com/billionairedev24/diaspora-commerce/tools/migrate/internal/db"
	"github.com/billionairedev24/diaspora-commerce/tools/migrate/internal/dryrun"
	"github.com/billionairedev24/diaspora-commerce/tools/migrate/internal/geo"
	"github.com/billionairedev24/diaspora-commerce/tools/migrate/internal/orders"
	"github.com/billionairedev24/diaspora-commerce/tools/migrate/internal/plan"
	"github.com/billionairedev24/diaspora-commerce/tools/migrate/internal/reviews"
	sellerimport "github.com/billionairedev24/diaspora-commerce/tools/migrate/internal/sellers"
	"github.com/billionairedev24/diaspora-commerce/tools/migrate/internal/users"
)

// Environments a migration runs against; prod is shown in red and every apply asks for the name typed.
var Environments = []string{"local", "uat", "prod"}

// The database cards on the Connect step.
const (
	CardKeycloak = "v1-keycloak"
	CardV1App    = "v1-app"
	CardV2       = "v2"
	CardServices = "v2-services"
)

// The steps, in order.
const (
	StepUsers   = "users"
	StepSellers = "sellers"
	// StepAccounts creates the v1 sellers in v2; StepSellers then matches their stores for the orders.
	StepAccounts = "accounts"
	StepOrders   = "orders"
	StepReviews  = "reviews"
	StepCoupons  = coupons.Step
)

// V2Schemas are the v2 module schemas the migration writes or reads, with their default names on release-1 (one core
// database, a schema per module).
var V2Schemas = []string{"identity", "orders", "payments", "catalog", "seller", "offers"}

// CardState is what the page shows for a database card: never its password.
type CardState struct {
	Connected bool     `json:"connected"`
	Where     string   `json:"where,omitempty"`
	Found     []string `json:"found,omitempty"`
	Error     string   `json:"error,omitempty"`
}

// StepState is a step's last preview and verification.
type StepState struct {
	Preview      *plan.Preview      `json:"preview,omitempty"`
	PreviewedAt  string             `json:"previewedAt,omitempty"`
	AppliedAt    string             `json:"appliedAt,omitempty"`
	Verification *plan.Verification `json:"verification,omitempty"`
	Message      string             `json:"message,omitempty"`
	Error        string             `json:"error,omitempty"`
}

// V2Card is the v2 database: one login, a schema per module.
type V2Card struct {
	db.Config
	Schemas map[string]string `json:"schemas"`
}

// ServicesCard is v2's address check and pickup points (through kubectl port-forward in UAT and prod).
type ServicesCard struct {
	Geo     string `json:"geo"`
	Carrier string `json:"carrier"`
}

// Session is one operator's migration. Connection details live only here, in memory.
type Session struct {
	mu       sync.Mutex
	root     string
	env      string
	cards    map[string]*CardState
	conns    map[string]db.Conn // v1-keycloak, v1-app, and each v2 schema by name
	schemas  map[string]string  // v2 module -> its schema in the connected database
	geo      geo.Checker
	carrier  carrier.PickupPoints
	geoURL   string
	steps    map[string]*StepState
	sellers  orders.Sellers
	products reviews.ProductMap
	charges  []orders.Charge // Stripe's successful payments, from the operator's export; kept in memory only
	running  string
	log      []string
	http     *http.Client
}

// NewSession starts an empty session that keeps its record files under root/.local/migrate/<environment>/.
func NewSession(root string) *Session {
	s := &Session{root: root, cards: map[string]*CardState{}, conns: map[string]db.Conn{}, steps: map[string]*StepState{},
		http: &http.Client{Timeout: 20 * time.Second}}
	for _, c := range []string{CardKeycloak, CardV1App, CardV2, CardServices} {
		s.cards[c] = &CardState{}
	}
	for _, st := range []string{StepUsers, StepAccounts, StepSellers, StepOrders, StepCoupons, StepReviews} {
		s.steps[st] = &StepState{}
	}
	return s
}

// SetEnvironment chooses local, uat or prod. Changing it closes every database: details are entered again.
func (s *Session) SetEnvironment(env string) error {
	if !contains(Environments, env) {
		return fmt.Errorf("choose local, uat or prod")
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	if env == s.env {
		return nil
	}
	s.closeAllLocked()
	s.env = env
	s.sellers, s.products = s.loadSellers(), s.loadProducts()
	s.sayLocked("Environment: %s. Connect each database.", strings.ToUpper(env))
	return nil
}

// ConnectKeycloak opens v1's Keycloak (its schema, or its own database) and reports what it finds.
func (s *Session) ConnectKeycloak(ctx context.Context, c db.Config, realm string) error {
	if c.Schema == "" {
		c.Schema = "keycloak"
	}
	if realm == "" {
		realm = "afrotransact"
	}
	conn, err := db.Open(ctx, c)
	if err != nil {
		return s.cardFailed(CardKeycloak, err)
	}
	var users int64
	if err := conn.Scalar(ctx, "select count(*) from user_entity u join realm r on r.id = u.realm_id where r.name = "+db.Str(realm)+
		" and u.service_account_client_link is null", &users); err != nil {
		conn.Close()
		return s.cardFailed(CardKeycloak, fmt.Errorf("this is not Keycloak's schema (no realm %q): %w", realm, err))
	}
	return s.cardOK(CardKeycloak, map[string]db.Conn{CardKeycloak: conn}, conn.Where(),
		[]string{fmt.Sprintf("%d users in realm %s", users, realm)})
}

// ConnectV1App opens v1's application database (profile, orders, payment, review, catalog, seller schemas).
func (s *Session) ConnectV1App(ctx context.Context, c db.Config) error {
	c.Schema = ""
	conn, err := db.Open(ctx, c)
	if err != nil {
		return s.cardFailed(CardV1App, err)
	}
	var found []string
	for _, t := range []struct{ label, table string }{{"profiles", "profile.user_profiles"}, {"addresses", "profile.addresses"},
		{"orders", "orders.orders"}, {"payments", "payment.payments"}, {"reviews", "review.reviews"}} {
		var n int64
		if err := conn.Scalar(ctx, "select count(*) from "+t.table, &n); err != nil {
			conn.Close()
			return s.cardFailed(CardV1App, fmt.Errorf("no %s table: is this v1's application database?", t.table))
		}
		found = append(found, fmt.Sprintf("%d %s", n, t.label))
	}
	return s.cardOK(CardV1App, map[string]db.Conn{CardV1App: conn}, conn.Where(), []string{strings.Join(found, ", ")})
}

// ConnectV2 opens one connection per v2 module schema with the same login.
func (s *Session) ConnectV2(ctx context.Context, card V2Card) error {
	probe := map[string]string{"identity": "user_account", "orders": "customer_order", "payments": "payment",
		"catalog": "product", "seller": "organisation", "offers": "coupon"}
	opened := map[string]db.Conn{}
	closeAll := func() {
		for _, c := range opened {
			c.Close()
		}
	}
	var found []string
	schemas := map[string]string{}
	for _, name := range V2Schemas {
		schema := strings.TrimSpace(card.Schemas[name])
		if schema == "" {
			schema = name
		}
		conn, err := db.Open(ctx, card.WithSchema(schema))
		if err != nil {
			closeAll()
			return s.cardFailed(CardV2, err)
		}
		opened[name] = conn
		schemas[name] = schema
		var one int64
		if err := conn.Scalar(ctx, "select count(*) from "+probe[name], &one); err != nil {
			closeAll()
			return s.cardFailed(CardV2, fmt.Errorf("schema %q has no %s table: check the schema name for %s", schema, probe[name], name))
		}
		found = append(found, schema)
	}
	s.mu.Lock()
	s.schemas = schemas
	s.mu.Unlock()
	return s.cardOK(CardV2, opened, card.Config.WithSchema("").Where(), []string{"schemas " + strings.Join(found, ", ")})
}

// ConnectServices checks v2's address check answers with Google and lists the pickup points.
func (s *Session) ConnectServices(ctx context.Context, card ServicesCard) error {
	var found []string
	var g geo.Checker
	var pts carrier.PickupPoints
	if u := strings.TrimSpace(card.Geo); u != "" {
		g = geo.New(u, s.http)
		r, err := g.Validate(ctx, geo.Address{Line1: "1600 Pennsylvania Ave NW", City: "Washington", State: "DC", PostalCode: "20500", Country: "US"})
		switch {
		case err != nil:
			return s.cardFailed(CardServices, fmt.Errorf("address check: %w", err))
		case r.Status != "VALID" || r.Standardized == nil || (r.Standardized.Lat == 0 && r.Standardized.Lon == 0):
			found = append(found, "address check answers, but not with Google (no key?): addresses will move unverified")
		default:
			found = append(found, "address check answers with Google")
		}
	} else {
		found = append(found, "addresses will not be checked")
	}
	if u := strings.TrimSpace(card.Carrier); u != "" {
		pts = carrier.New(u, s.http)
		list, err := pts.List(ctx)
		if err != nil {
			return s.cardFailed(CardServices, fmt.Errorf("pickup points: %w", err))
		}
		found = append(found, fmt.Sprintf("%d pickup points", len(list)))
	}
	s.mu.Lock()
	s.geo, s.carrier, s.geoURL = g, pts, card.Geo
	s.cards[CardServices] = &CardState{Connected: true, Found: found}
	s.sayLocked("v2 services: %s.", strings.Join(found, "; "))
	s.mu.Unlock()
	return nil
}

// Disconnect closes one card's databases and forgets its details.
func (s *Session) Disconnect(card string) {
	s.mu.Lock()
	defer s.mu.Unlock()
	switch card {
	case CardKeycloak, CardV1App:
		if c := s.conns[card]; c != nil {
			c.Close()
			delete(s.conns, card)
		}
	case CardV2:
		for _, name := range V2Schemas {
			if c := s.conns[name]; c != nil {
				c.Close()
				delete(s.conns, name)
			}
		}
	case CardServices:
		s.geo, s.carrier, s.geoURL = nil, nil, ""
	}
	s.cards[card] = &CardState{}
	s.sayLocked("Disconnected %s: its details are forgotten.", card)
}

// Close forgets everything (the console stopping).
func (s *Session) Close() {
	s.mu.Lock()
	defer s.mu.Unlock()
	s.closeAllLocked()
}

func (s *Session) closeAllLocked() {
	for k, c := range s.conns {
		c.Close()
		delete(s.conns, k)
	}
	s.geo, s.carrier, s.geoURL = nil, nil, ""
	for k := range s.cards {
		s.cards[k] = &CardState{}
	}
	for k := range s.steps {
		s.steps[k] = &StepState{}
	}
}

func (s *Session) cardOK(card string, conns map[string]db.Conn, where string, found []string) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	for k, c := range conns {
		if old := s.conns[k]; old != nil {
			old.Close()
		}
		s.conns[k] = c
	}
	s.cards[card] = &CardState{Connected: true, Where: where, Found: found}
	s.sayLocked("Connected %s (%s): %s.", card, where, strings.Join(found, "; "))
	return nil
}

func (s *Session) cardFailed(card string, err error) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	s.cards[card] = &CardState{Error: err.Error()}
	return err
}

// ---- steps --------------------------------------------------------------------------------------------------------

// ErrBusy is returned while another step runs.
var ErrBusy = errors.New("another step is still running")

func (s *Session) need(names ...string) error {
	var missing []string
	for _, n := range names {
		if s.conns[n] == nil {
			missing = append(missing, map[string]string{CardKeycloak: "v1 Keycloak", CardV1App: "v1 application database",
				"identity": "v2 database", "orders": "v2 database", "payments": "v2 database", "catalog": "v2 database",
				"seller": "v2 database"}[n])
		}
	}
	if len(missing) > 0 {
		return fmt.Errorf("connect the %s first", strings.Join(dedupe(missing), " and the "))
	}
	return nil
}

func (s *Session) usersImporter() (users.Importer, error) {
	if err := s.need(CardKeycloak, CardV1App, "identity"); err != nil {
		return nil, err
	}
	roles, err := users.LoadRoleMap(filepath.Join(s.root, "tools", "migrate", "roles.v1.json"))
	if err != nil {
		return nil, fmt.Errorf("roles: %w", err)
	}
	return users.New(users.Deps{Keycloak: s.conns[CardKeycloak], V1App: s.conns[CardV1App], Identity: s.conns["identity"],
		Geo: s.geo, RoleMap: roles}), nil
}

func (s *Session) ordersImporter() (orders.Importer, error) {
	if err := s.need(CardV1App, "orders", "payments", "identity"); err != nil {
		return nil, err
	}
	if len(s.sellers) == 0 {
		return nil, errors.New("match the v1 stores to v2 sellers first (the Sellers step)")
	}
	return orders.New(orders.Deps{V1: s.conns[CardV1App], Orders: s.conns["orders"], Payments: s.conns["payments"],
		Identity: s.conns["identity"], Sellers: s.sellers, Charges: s.charges,
		Keycloak: s.conns[CardKeycloak]}), nil
}

func (s *Session) reviewsImporter() (reviews.Importer, error) {
	if err := s.need(CardV1App, "catalog", "orders", "identity"); err != nil {
		return nil, err
	}
	orgs := map[string]reviews.SellerOrg{}
	for store, sl := range s.sellers {
		orgs[store] = reviews.SellerOrg{OrgID: sl.OrgID, Name: sl.Name}
	}
	return reviews.New(reviews.Deps{V1: s.conns[CardV1App], Catalog: s.conns["catalog"], Orders: s.conns["orders"],
		Identity: s.conns["identity"], Sellers: orgs, Edited: s.products}), nil
}

type stepRunner interface {
	Preview(ctx context.Context) (plan.Preview, error)
	Verify(ctx context.Context) (plan.Verification, error)
	Undo(ctx context.Context) (string, error)
}

func (s *Session) runner(step string) (stepRunner, error) {
	switch step {
	case StepUsers:
		return s.usersImporter()
	case StepAccounts:
		if err := s.need(CardV1App, "seller", "identity", "payments"); err != nil {
			return nil, err
		}
		return sellerimport.New(sellerimport.Deps{V1: s.conns[CardV1App], Seller: s.conns["seller"], Identity: s.conns["identity"],
			Payment: s.conns["payments"], Keycloak: s.conns[CardKeycloak]}), nil
	case StepOrders:
		return s.ordersImporter()
	case StepCoupons:
		if err := s.need(CardV1App, "offers", "orders", "identity"); err != nil {
			return nil, err
		}
		return coupons.New(coupons.Deps{V1: s.conns[CardV1App], Offers: s.conns["offers"], Orders: s.conns["orders"],
			Identity: s.conns["identity"], Keycloak: s.conns[CardKeycloak]}), nil
	case StepReviews:
		return s.reviewsImporter()
	}
	return nil, fmt.Errorf("unknown step %q", step)
}

// Start runs action (preview, apply, verify, undo) of a step in the background. confirm must be the environment's name
// to apply and "undo <environment>" to undo.
func (s *Session) Start(step, action, confirm string) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	if s.env == "" {
		return errors.New("choose the environment first")
	}
	if s.running != "" {
		return ErrBusy
	}
	r, err := s.runner(step)
	if err != nil {
		return err
	}
	st := s.steps[step]
	if step == StepOrders && action == "apply" && len(s.charges) == 0 {
		return errors.New("check the Stripe export first: every payment must be recorded before orders move")
	}
	switch action {
	case "preview", "verify":
	case "apply":
		if st.Preview == nil {
			return errors.New("preview first: you apply what you have read")
		}
		if strings.TrimSpace(confirm) != s.env {
			return fmt.Errorf("type %s to apply", s.env)
		}
	case "undo":
		if strings.TrimSpace(confirm) != "undo "+s.env {
			return fmt.Errorf("type undo %s to undo", s.env)
		}
	default:
		return fmt.Errorf("unknown action %q", action)
	}
	s.running = step + ": " + action
	go s.run(step, action, r)
	return nil
}

func (s *Session) run(step, action string, r stepRunner) {
	ctx, cancel := context.WithTimeout(context.Background(), time.Hour)
	defer cancel()
	defer func() {
		s.mu.Lock()
		s.running = ""
		s.mu.Unlock()
	}()
	s.say("%s: %s ...", title(step), action)
	st := s.step(step)
	var err error
	switch action {
	case "preview":
		var p plan.Preview
		if p, err = r.Preview(ctx); err == nil {
			s.mu.Lock()
			st.Preview, st.PreviewedAt, st.Verification, st.Error = &p, now(), nil, ""
			s.mu.Unlock()
			s.record(step+"-preview.txt", p.Text())
			s.record(step+".sql", p.SQL())
			s.say("%s: preview ready (%d records; %d move).", title(step), len(p.Rows), p.Count(plan.Moves)+p.Count(plan.Note))
		}
	case "apply":
		err = s.apply(ctx, step, r)
	case "verify":
		var v plan.Verification
		if v, err = r.Verify(ctx); err == nil {
			s.mu.Lock()
			st.Verification, st.Error = &v, ""
			s.mu.Unlock()
			s.record(step+"-verify.txt", v.Text())
			s.say("%s: verify %s.", title(step), map[bool]string{true: "passed", false: fmt.Sprintf("found %d problems", len(v.Problems))}[v.OK()])
		}
	case "undo":
		var msg string
		if msg, err = r.Undo(ctx); err == nil {
			s.mu.Lock()
			st.Preview, st.Verification, st.AppliedAt, st.Message, st.Error = nil, nil, "", msg, ""
			s.mu.Unlock()
			s.say("%s: %s", title(step), msg)
		}
	}
	if err != nil {
		s.mu.Lock()
		st.Error = err.Error()
		s.mu.Unlock()
		s.say("%s: %s failed: %v", title(step), action, err)
	}
}

// apply previews again (so what runs is current), runs each batch in its own transaction, then verifies.
func (s *Session) apply(ctx context.Context, step string, r stepRunner) error {
	p, err := r.Preview(ctx)
	if err != nil {
		return fmt.Errorf("preview: %w", err)
	}
	if importer, ok := r.(orders.Importer); ok && step == StepOrders {
		s.mu.Lock()
		charges := s.charges
		s.mu.Unlock()
		check, err := importer.Reconcile(ctx, charges)
		if err != nil {
			return fmt.Errorf("stripe check: %w", err)
		}
		if !check.Complete() {
			return fmt.Errorf("nothing written: %s of %s paid in Stripe is not accounted for (see Check against Stripe)",
				check.Missing, check.Stripe)
		}
	}
	s.record(step+"-applied.sql", p.SQL())
	for _, b := range p.Batches {
		s.mu.Lock()
		conn := s.conns[b.Target]
		s.mu.Unlock()
		if conn == nil {
			return fmt.Errorf("no connection to v2 %s", b.Target)
		}
		if len(b.Statements) == 0 {
			continue
		}
		if err := conn.Tx(ctx, b.Statements); err != nil {
			return fmt.Errorf("write v2 %s: %w", b.Target, err)
		}
		s.say("%s: wrote %d statements to v2 %s.", title(step), len(b.Statements), b.Target)
	}
	v, err := r.Verify(ctx)
	if err != nil {
		return fmt.Errorf("verify: %w", err)
	}
	if step == StepAccounts {
		if err := s.matchStores(ctx); err != nil {
			return fmt.Errorf("match stores to sellers: %w", err)
		}
	}
	st := s.step(step)
	s.mu.Lock()
	st.Preview, st.AppliedAt, st.Verification, st.Error = &p, now(), &v, ""
	s.mu.Unlock()
	s.record(step+"-verify.txt", v.Text())
	s.say("%s: applied; verify %s.", title(step), map[bool]string{true: "passed", false: fmt.Sprintf("found %d problems", len(v.Problems))}[v.OK()])
	return nil
}

// ---- dry run ------------------------------------------------------------------------------------------------------

// placeholderSeller stands in for a v1 store nobody has matched yet, so its orders can be seen in a dry run.
const placeholderSeller = "org_dry_run_placeholder"

// DryRun runs every step against v2 inside one transaction, reads the result back next to v1, and rolls it all back.
func (s *Session) DryRun(ctx context.Context) (dryrun.Report, error) {
	s.mu.Lock()
	err := s.need(CardKeycloak, CardV1App, "identity", "orders", "payments", "catalog", "seller", "offers")
	if err == nil && s.running != "" {
		err = ErrBusy
	}
	if err != nil {
		s.mu.Unlock()
		return dryrun.Report{}, err
	}
	base, ok := s.conns["identity"].(db.Sandboxer)
	keycloak, v1, saved, products, checker := s.conns[CardKeycloak], s.conns[CardV1App], s.sellers, s.products, s.geo
	charges := s.charges
	schemas := map[string]string{}
	for name, schema := range s.schemas {
		schemas[name] = schema
	}
	if !ok {
		s.mu.Unlock()
		return dryrun.Report{}, errors.New("this v2 connection cannot do a dry run")
	}
	s.running = "dry run"
	s.mu.Unlock()
	defer func() {
		s.mu.Lock()
		s.running = ""
		s.mu.Unlock()
	}()
	s.say("Dry run: running every step in one transaction that is rolled back ...")

	box, err := base.Sandbox(ctx)
	if err != nil {
		return dryrun.Report{}, fmt.Errorf("dry run: %w", err)
	}
	defer func() { _ = box.Rollback(context.WithoutCancel(ctx)) }()
	v2 := map[string]db.Conn{}
	for name, schema := range schemas {
		v2[name] = box.Schema(schema)
	}

	sellers := orders.Sellers{}
	for store, sl := range saved {
		sellers[store] = sl
	}
	found, err := orders.Suggest(ctx, v1, v2["seller"], nil)
	if err != nil {
		return dryrun.Report{}, fmt.Errorf("v1 stores: %w", err)
	}
	eligible, err := sellerimport.Eligible(ctx, v1)
	if err != nil {
		return dryrun.Report{}, fmt.Errorf("dry run: %w", err)
	}
	var unmatched []string
	for _, f := range found {
		if _, have := sellers[f.StoreID]; have {
			continue
		}
		if f.House {
			sellers[f.StoreID] = orders.Seller{OrgID: orders.RetailOrg, Name: "AfroTransact Retail", Fulfilment: "RETAIL_1P"}
			continue
		}
		if eligible[f.SellerID] {
			sellers[f.StoreID] = orders.Seller{OrgID: sellerimport.OrgID(f.SellerID), Name: f.StoreName, Fulfilment: "SELLER_FULFILLED"}
			continue
		}
		sellers[f.StoreID] = orders.Seller{OrgID: placeholderSeller, Name: "Your v2 seller (not matched yet)", Fulfilment: "SELLER_FULFILLED"}
		unmatched = append(unmatched, f.StoreName)
	}
	roles, err := users.LoadRoleMap(filepath.Join(s.root, "tools", "migrate", "roles.v1.json"))
	if err != nil {
		return dryrun.Report{}, fmt.Errorf("roles: %w", err)
	}
	orgs := map[string]reviews.SellerOrg{}
	for store, sl := range sellers {
		orgs[store] = reviews.SellerOrg{OrgID: sl.OrgID, Name: sl.Name}
	}
	report, err := dryrun.Run(ctx, dryrun.Deps{Keycloak: keycloak, V1App: v1, V2: v2, Steps: []dryrun.Step{
		{Name: "Users and addresses", Preview: users.New(users.Deps{Keycloak: keycloak, V1App: v1, Identity: v2["identity"],
			Geo: checker, RoleMap: roles}).Preview},
		{Name: "Sellers", Preview: sellerimport.New(sellerimport.Deps{V1: v1, Seller: v2["seller"], Identity: v2["identity"],
			Payment: v2["payments"], Keycloak: keycloak}).Preview},
		{Name: "Orders, payments and refunds", Preview: orders.New(orders.Deps{V1: v1, Orders: v2["orders"],
			Payments: v2["payments"], Identity: v2["identity"], Sellers: sellers, Charges: charges,
			Keycloak: keycloak}).Preview},
		{Name: "Coupons", Preview: coupons.New(coupons.Deps{V1: v1, Offers: v2["offers"], Orders: v2["orders"],
			Identity: v2["identity"], Keycloak: keycloak}).Preview},
		{Name: "Reviews", Preview: reviews.New(reviews.Deps{V1: v1, Catalog: v2["catalog"], Orders: v2["orders"],
			Identity: v2["identity"], Sellers: orgs, Edited: products}).Preview},
	}})
	if err != nil {
		s.say("Dry run: failed: %v", err)
		return report, fmt.Errorf("dry run: %w", err)
	}
	if len(unmatched) > 0 && len(report.Steps) > 2 {
		report.Steps[2].Skipped = append(report.Steps[2].Skipped, "Not matched to a v2 seller yet, shown with a placeholder: "+strings.Join(unmatched, ", "))
	}
	s.say("Dry run: done and rolled back; v2 is unchanged.")
	return report, nil
}

// StripeCheck accounts for every successful payment of a Stripe export against the orders that would move. The file is
// read in memory and not kept.
func (s *Session) StripeCheck(ctx context.Context, file string) (orders.Reconciliation, error) {
	charges, err := orders.ReadStripeCSV(file)
	if err != nil {
		return orders.Reconciliation{}, fmt.Errorf("stripe export: %w", err)
	}
	s.mu.Lock()
	if s.running != "" {
		s.mu.Unlock()
		return orders.Reconciliation{}, ErrBusy
	}
	// Previews and imports from now on record what Stripe took, so an older preview no longer holds.
	s.charges, s.steps[StepOrders].Preview = charges, nil
	importer, err := s.ordersImporter()
	s.mu.Unlock()
	if err != nil {
		return orders.Reconciliation{}, err
	}
	out, err := importer.Reconcile(ctx, charges)
	if err != nil {
		return orders.Reconciliation{}, fmt.Errorf("stripe check: %w", err)
	}
	s.say("Stripe check: %d payments, %s in Stripe, %s moving.", out.Payments, out.Stripe, out.Moving)
	return out, nil
}

// ---- sellers and products -----------------------------------------------------------------------------------------

// matchStores matches every v1 store to the v2 seller it just became, keeping any match the operator already made.
func (s *Session) matchStores(ctx context.Context) error {
	s.mu.Lock()
	v1, v2, saved, pts := s.conns[CardV1App], s.conns["seller"], s.sellers, s.carrier
	s.mu.Unlock()
	var points []carrier.PickupPoint
	if pts != nil {
		points, _ = pts.List(ctx)
	}
	found, err := orders.Suggest(ctx, v1, v2, points)
	if err != nil {
		return fmt.Errorf("v1 stores: %w", err)
	}
	merged := orders.Sellers{}
	for store, sl := range saved {
		merged[store] = sl
	}
	for _, f := range found {
		if _, have := merged[f.StoreID]; !have && f.Seller.OrgID != "" {
			merged[f.StoreID] = f.Seller
		}
	}
	if len(merged) == 0 {
		return nil
	}
	return s.SaveSellers(merged)
}

// SellersView is the Sellers step: each v1 store with the v2 seller and pickup point it maps to.
type SellersView struct {
	Suggestions []orders.Suggestion `json:"suggestions"`
	Saved       orders.Sellers      `json:"saved"`
}

// Sellers suggests the mapping (matched by name and pickup address) next to what is saved.
func (s *Session) Sellers(ctx context.Context) (SellersView, error) {
	s.mu.Lock()
	if err := s.need(CardV1App, "seller"); err != nil {
		s.mu.Unlock()
		return SellersView{}, err
	}
	v1, seller, pts, saved := s.conns[CardV1App], s.conns["seller"], s.carrier, s.sellers
	s.mu.Unlock()
	var points []carrier.PickupPoint
	if pts != nil {
		list, err := pts.List(ctx)
		if err != nil {
			return SellersView{}, fmt.Errorf("pickup points: %w", err)
		}
		points = list
	}
	sug, err := orders.Suggest(ctx, v1, seller, points)
	if err != nil {
		return SellersView{}, fmt.Errorf("sellers: %w", err)
	}
	return SellersView{Suggestions: sug, Saved: saved}, nil
}

// SaveSellers keeps the operator's mapping (and writes it to the environment's record folder).
func (s *Session) SaveSellers(m orders.Sellers) error {
	for store, sl := range m {
		if strings.TrimSpace(sl.OrgID) == "" {
			delete(m, store)
			continue
		}
		if sl.Fulfilment == "" {
			sl.Fulfilment = "SELLER_FULFILLED"
			m[store] = sl
		}
	}
	s.mu.Lock()
	s.sellers = m
	s.steps[StepSellers] = &StepState{AppliedAt: now(), Message: fmt.Sprintf("%d stores matched", len(m))}
	s.mu.Unlock()
	b, _ := json.MarshalIndent(m, "", "  ")
	s.record("sellers.json", string(b)+"\n")
	s.say("Sellers: %d v1 stores matched to v2 sellers.", len(m))
	return nil
}

// ProductsView is the product matching of the Reviews step, with each seller's v2 products to choose from.
type ProductsView struct {
	Map     reviews.ProductMap             `json:"map"`
	Choices map[string][]reviews.Candidate `json:"choices"` // v2 seller org -> its products
}

// Products matches every reviewed v1 product to a v2 product, with the choices for a person to correct it.
func (s *Session) Products(ctx context.Context) (ProductsView, error) {
	s.mu.Lock()
	r, err := s.reviewsImporter()
	catalog := s.conns["catalog"]
	s.mu.Unlock()
	if err != nil {
		return ProductsView{}, err
	}
	m, err := r.Match(ctx)
	if err != nil {
		return ProductsView{}, fmt.Errorf("match products: %w", err)
	}
	choices := map[string][]reviews.Candidate{}
	for _, match := range m {
		if match.OrgID == "" || choices[match.OrgID] != nil {
			continue
		}
		list, err := reviews.Products(ctx, catalog, match.OrgID)
		if err != nil {
			return ProductsView{}, fmt.Errorf("products of %s: %w", match.OrgID, err)
		}
		choices[match.OrgID] = list
	}
	return ProductsView{Map: m, Choices: choices}, nil
}

// SaveProducts keeps the operator's corrections (a ProductID per v1 product, "" = not re-uploaded yet).
func (s *Session) SaveProducts(m reviews.ProductMap) {
	s.mu.Lock()
	s.products = m
	s.mu.Unlock()
	b, _ := json.MarshalIndent(m, "", "  ")
	s.record("product-map.json", string(b)+"\n")
	s.say("Reviews: product matching saved (%d v1 products).", len(m))
}

// ---- state, record, log -------------------------------------------------------------------------------------------

// State is everything the page shows, without any secret.
type State struct {
	Env     string               `json:"env"`
	Cards   map[string]CardState `json:"cards"`
	Steps   map[string]StepState `json:"steps"`
	Running string               `json:"running"`
	Log     []string             `json:"log"`
	Folder  string               `json:"folder"`
	Files   []string             `json:"files"`
	Sellers int                  `json:"sellers"`
}

// Snapshot is the current state.
func (s *Session) Snapshot() State {
	s.mu.Lock()
	defer s.mu.Unlock()
	st := State{Env: s.env, Cards: map[string]CardState{}, Steps: map[string]StepState{}, Running: s.running,
		Log: append([]string(nil), s.log...), Sellers: len(s.sellers)}
	for k, v := range s.cards {
		st.Cards[k] = *v
	}
	for k, v := range s.steps {
		st.Steps[k] = *v
	}
	if s.env != "" {
		st.Folder = s.folder()
		entries, _ := os.ReadDir(st.Folder)
		for _, e := range entries {
			if !e.IsDir() {
				st.Files = append(st.Files, e.Name())
			}
		}
		sort.Strings(st.Files)
	}
	return st
}

// File reads one record file (never anything outside the environment's folder).
func (s *Session) File(name string) (string, error) {
	s.mu.Lock()
	dir := s.folder()
	s.mu.Unlock()
	if s.env == "" || name != filepath.Base(name) || strings.HasPrefix(name, ".") {
		return "", errors.New("no such file")
	}
	b, err := os.ReadFile(filepath.Join(dir, name)) //nolint:gosec // name is checked to be a plain file name in the environment's folder
	if err != nil {
		return "", errors.New("no such file")
	}
	return string(b), nil
}

func (s *Session) folder() string { return filepath.Join(s.root, ".local", "migrate", s.env) }

func (s *Session) record(name, body string) {
	s.mu.Lock()
	dir := s.folder()
	s.mu.Unlock()
	if err := os.MkdirAll(dir, 0o700); err != nil {
		return
	}
	_ = os.WriteFile( //nolint:gosec // record names are fixed by the console, never typed
		filepath.Join(dir, name), []byte(body), 0o600)
}

func (s *Session) loadSellers() orders.Sellers {
	var m orders.Sellers
	if b, err := os.ReadFile(filepath.Join(s.folder(), "sellers.json")); err == nil && json.Unmarshal(b, &m) == nil {
		return m
	}
	return nil
}

func (s *Session) loadProducts() reviews.ProductMap {
	var m reviews.ProductMap
	if b, err := os.ReadFile(filepath.Join(s.folder(), "product-map.json")); err == nil && json.Unmarshal(b, &m) == nil {
		return m
	}
	return nil
}

func (s *Session) step(name string) *StepState {
	s.mu.Lock()
	defer s.mu.Unlock()
	return s.steps[name]
}

func (s *Session) say(format string, a ...any) {
	s.mu.Lock()
	defer s.mu.Unlock()
	s.sayLocked(format, a...)
}

func (s *Session) sayLocked(format string, a ...any) {
	line := time.Now().Format("15:04:05") + "  " + fmt.Sprintf(format, a...)
	s.log = append(s.log, line)
	if len(s.log) > 500 {
		s.log = s.log[len(s.log)-500:]
	}
}

func title(step string) string {
	return map[string]string{StepUsers: "Users", StepAccounts: "Sellers", StepSellers: "Sellers", StepOrders: "Orders", StepCoupons: "Coupons", StepReviews: "Reviews"}[step]
}

func now() string { return time.Now().Format(time.RFC3339) }

func contains(list []string, v string) bool {
	for _, x := range list {
		if x == v {
			return true
		}
	}
	return false
}

func dedupe(list []string) []string {
	seen := map[string]bool{}
	var out []string
	for _, v := range list {
		if !seen[v] {
			seen[v] = true
			out = append(out, v)
		}
	}
	return out
}

// ---- the command line ---------------------------------------------------------------------------------------------

// Do runs a step now, for the command line (the local rehearsal): preview returns the report, apply applies and
// verifies, verify and undo as named. ok is false when verify found problems.
func (s *Session) Do(ctx context.Context, step, action string) (out string, ok bool, err error) {
	s.mu.Lock()
	r, err := s.runner(step)
	s.mu.Unlock()
	if err != nil {
		return "", false, err
	}
	switch action {
	case "preview":
		p, err := r.Preview(ctx)
		if err != nil {
			return "", false, fmt.Errorf("preview: %w", err)
		}
		s.record(step+"-preview.txt", p.Text())
		s.record(step+".sql", p.SQL())
		return p.Text(), true, nil
	case "sql":
		p, err := r.Preview(ctx)
		if err != nil {
			return "", false, fmt.Errorf("preview: %w", err)
		}
		return p.SQL(), true, nil
	case "apply":
		if err := s.apply(ctx, step, r); err != nil {
			return "", false, err
		}
		v := s.step(step).Verification
		return v.Text(), v.OK(), nil
	case "verify":
		v, err := r.Verify(ctx)
		if err != nil {
			return "", false, fmt.Errorf("verify: %w", err)
		}
		return v.Text(), v.OK(), nil
	case "undo":
		msg, err := r.Undo(ctx)
		if err != nil {
			return "", false, fmt.Errorf("undo: %w", err)
		}
		return msg, true, nil
	}
	return "", false, fmt.Errorf("unknown action %q (preview, sql, apply, verify, undo)", action)
}

// SetSellers uses a saved mapping without writing it again (the command line's --sellers file).
func (s *Session) SetSellers(m orders.Sellers) {
	s.mu.Lock()
	defer s.mu.Unlock()
	s.sellers = m
}

// SetProducts uses a saved product matching (the command line's --products file).
func (s *Session) SetProducts(m reviews.ProductMap) {
	s.mu.Lock()
	defer s.mu.Unlock()
	s.products = m
}
