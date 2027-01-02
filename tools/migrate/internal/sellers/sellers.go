// Package sellers moves every v1 seller to v2: the organisation, its owner, its approval status, its store address and
// its Stripe account. Ids are worked out from v1's, so a second run writes nothing twice and orders find their seller.
package sellers

import (
	"context"
	"fmt"
	"regexp"
	"strings"

	"github.com/billionairedev24/diaspora-commerce/tools/migrate/internal/db"
	"github.com/billionairedev24/diaspora-commerce/tools/migrate/internal/plan"
)

// Step is this step's name in a preview or verification.
const Step = "accounts"

// OrgID is the v2 organisation id of a v1 seller.
func OrgID(v1SellerID string) string {
	return "org_v1_" + strings.ReplaceAll(strings.ToLower(v1SellerID), "-", "")
}

// Deps is what the importer reads and writes.
type Deps struct {
	V1                        db.Conn // v1 application database: seller.*, profile.*
	Seller, Identity, Payment db.Conn // v2 schemas, unqualified tables
}

// Importer previews, verifies and undoes the sellers import. Applying is running the preview's batches.
type Importer interface {
	Preview(ctx context.Context) (plan.Preview, error)
	Verify(ctx context.Context) (plan.Verification, error)
	Undo(ctx context.Context) (string, error)
}

type importerImpl struct{ d Deps }

var _ Importer = (*importerImpl)(nil)

// New is the sellers importer over d.
func New(d Deps) Importer { return &importerImpl{d: d} }

const exportSQL = `select coalesce(json_agg(row_to_json(t) order by t.created_at, t.id), '[]'::json) from (
  select s.id::text, coalesce(p.keycloak_id, s.user_id::text) as owner_id, s.business_name, s.dba_name, s.status,
         s.onboarding_status, s.approved_at, s.suspended_at, s.reinstated_at, s.test_account, s.business_country,
         s.stripe_connect_country, s.stripe_account_id, s.charges_enabled, s.payouts_enabled, s.contact_phone,
         s.business_address_line1, s.business_address_line2, s.business_city, s.business_state, s.business_zip,
         s.created_at, s.updated_at,
         (select pl.name from seller.seller_subscriptions sub join seller.subscription_plans pl on pl.id = sub.plan_id
            where sub.seller_id = s.id order by sub.created_at desc limit 1) as plan_name,
         (select coalesce(json_agg(row_to_json(st) order by st.created_at, st.id), '[]'::json) from (
            select x.id::text, x.name, x.slug, x.created_at, x.ship_from_same_as_business, x.ship_from_line1,
                   x.ship_from_city, x.ship_from_state, x.ship_from_zip, x.ship_from_country, x.latitude, x.longitude,
                   x.address_line1, x.address_city, x.address_state, x.address_zip, x.address_country,
                   x.pickup_line1, x.pickup_line2, x.pickup_city, x.pickup_state, x.pickup_zip, x.pickup_country
            from seller.stores x where x.seller_id = s.id) st) as stores
  from seller.sellers s left join profile.user_profiles p on p.id = s.user_id
) t`

type v1Store struct {
	ID             string   `json:"id"`
	Name           string   `json:"name"`
	Slug           string   `json:"slug"`
	SameAsBusiness bool     `json:"ship_from_same_as_business"`
	Line1          string   `json:"ship_from_line1"`
	City           string   `json:"ship_from_city"`
	State          string   `json:"ship_from_state"`
	Zip            string   `json:"ship_from_zip"`
	Country        string   `json:"ship_from_country"`
	AddressLine1   string   `json:"address_line1"`
	AddressCity    string   `json:"address_city"`
	AddressState   string   `json:"address_state"`
	AddressZip     string   `json:"address_zip"`
	AddressCountry string   `json:"address_country"`
	PickupLine1    string   `json:"pickup_line1"`
	PickupLine2    string   `json:"pickup_line2"`
	PickupCity     string   `json:"pickup_city"`
	PickupState    string   `json:"pickup_state"`
	PickupZip      string   `json:"pickup_zip"`
	PickupCountry  string   `json:"pickup_country"`
	Latitude       *float64 `json:"latitude"`
	Longitude      *float64 `json:"longitude"`
}

type v1Seller struct {
	ID            string    `json:"id"`
	OwnerID       string    `json:"owner_id"`
	BusinessName  string    `json:"business_name"`
	DBAName       string    `json:"dba_name"`
	Status        string    `json:"status"`
	Onboarding    string    `json:"onboarding_status"`
	ApprovedAt    string    `json:"approved_at"`
	SuspendedAt   string    `json:"suspended_at"`
	ReinstatedAt  string    `json:"reinstated_at"`
	Test          bool      `json:"test_account"`
	Country       string    `json:"business_country"`
	StripeCountry string    `json:"stripe_connect_country"`
	StripeAccount string    `json:"stripe_account_id"`
	Charges       bool      `json:"charges_enabled"`
	Payouts       bool      `json:"payouts_enabled"`
	Phone         string    `json:"contact_phone"`
	Line1         string    `json:"business_address_line1"`
	Line2         string    `json:"business_address_line2"`
	City          string    `json:"business_city"`
	State         string    `json:"business_state"`
	Zip           string    `json:"business_zip"`
	CreatedAt     string    `json:"created_at"`
	UpdatedAt     string    `json:"updated_at"`
	Plan          string    `json:"plan_name"`
	Stores        []v1Store `json:"stores"`
}

type address struct {
	id, label, line1, line2, city, state, zip, country string
	lat, lng                                           *float64
}

// completeAddress is the first choice with a street, city, state and postal code.
func completeAddress(choices []address) (address, bool) {
	for _, a := range choices {
		if first(a.line1) != "" && first(a.city) != "" && first(a.state) != "" && first(a.zip) != "" {
			return a, true
		}
	}
	return address{}, false
}

// seller is one v1 seller as it will be in v2, or why it cannot move.
type seller struct {
	v1                                v1Seller
	org, name, legal, status, country string
	email, slug                       string
	addresses                         []address
	notes                             []string
	reason                            string // set = skipped
}

func status(s v1Seller) string {
	switch {
	case s.SuspendedAt != "" && s.ReinstatedAt < s.SuspendedAt:
		return "SUSPENDED"
	case strings.EqualFold(s.Status, "approved") || s.ApprovedAt != "":
		return "APPROVED"
	case strings.EqualFold(s.Status, "rejected"):
		return "REJECTED"
	}
	return "DRAFT"
}

var countryRE = regexp.MustCompile(`^[A-Z]{2}$`)

func country(values ...string) string {
	for _, v := range values {
		if c := strings.ToUpper(strings.TrimSpace(v)); countryRE.MatchString(c) {
			return c
		}
	}
	return "US"
}

func first(values ...string) string {
	for _, v := range values {
		if v = strings.TrimSpace(v); v != "" {
			return v
		}
	}
	return ""
}

func clip(s string, n int) string {
	r := []rune(strings.TrimSpace(s))
	if len(r) > n {
		r = r[:n]
	}
	return string(r)
}

var notSlug = regexp.MustCompile(`[^a-z0-9]+`)

func slug(s string) string {
	return strings.Trim(clip(notSlug.ReplaceAllString(strings.ToLower(s), "-"), 80), "-")
}

// convert turns one v1 seller into what v2 will hold. emails holds the v2 accounts; owns is the organisation each of
// them already owns in v2.
func convert(v v1Seller, emails, owns map[string]string) seller {
	s := seller{v1: v, org: OrgID(v.ID), status: status(v), country: country(v.Country, v.StripeCountry)}
	store := v1Store{}
	if len(v.Stores) > 0 {
		store = v.Stores[0]
	}
	s.legal = clip(first(v.BusinessName, v.DBAName, store.Name), 200)
	s.name = clip(first(v.DBAName, store.Name, v.BusinessName), 120)
	if s.name == "" {
		s.name, s.legal = "Unnamed business", "Unnamed business"
		s.notes = append(s.notes, "v1 has no business name")
	}
	email, ok := emails[v.OwnerID]
	if !ok {
		s.reason = "its owner is not in v2: run the Users step first (or the Users step skipped them)"
		return s
	}
	s.email = email
	if other := owns[v.OwnerID]; other != "" && other != s.org {
		s.reason = "its owner already has the business " + other + " in v2: remove it or link this store by hand"
		return s
	}
	if s.status == "APPROVED" {
		s.slug = slug(first(store.Slug, s.name))
	}
	for _, st := range v.Stores {
		// v1 keeps a store's address in several places; the first complete one wins, ship-from before the others.
		business := address{line1: v.Line1, line2: v.Line2, city: v.City, state: v.State, zip: v.Zip, country: v.Country}
		choices := []address{
			{line1: st.Line1, city: st.City, state: st.State, zip: st.Zip, country: st.Country},
			business,
			{line1: st.AddressLine1, city: st.AddressCity, state: st.AddressState, zip: st.AddressZip, country: st.AddressCountry},
			{line1: st.PickupLine1, line2: st.PickupLine2, city: st.PickupCity, state: st.PickupState, zip: st.PickupZip,
				country: st.PickupCountry},
		}
		if st.SameAsBusiness {
			choices[0] = business
		}
		a, found := completeAddress(choices)
		if !found {
			s.notes = append(s.notes, "no complete address for store "+first(st.Name, st.ID)+": add their ship-from address in v2")
			continue
		}
		a.id, a.label = st.ID, clip(first(st.Name, "Main"), 60)
		a.country, a.lat, a.lng = country(a.country, v.Country), st.Latitude, st.Longitude
		s.addresses = append(s.addresses, a)
	}
	switch s.status {
	case "DRAFT":
		s.notes = append(s.notes, "had not finished signing up: lands as a draft to finish in v2")
	case "SUSPENDED":
		s.notes = append(s.notes, "suspended in v1: stays suspended")
	}
	if v.StripeAccount == "" {
		s.notes = append(s.notes, "no Stripe account in v1")
	} else if s.status == "APPROVED" {
		s.notes = append(s.notes, "Stripe account kept: check a payout reaches it before launch")
	}
	if v.Plan != "" {
		s.notes = append(s.notes, "v1 plan "+v.Plan+": assign their v2 plan in the admin console")
	}
	if v.Test {
		s.notes = append(s.notes, "marked as a test account in v1")
	}
	return s
}

func (m *importerImpl) load(ctx context.Context) ([]seller, error) {
	if m.d.V1 == nil || m.d.Seller == nil || m.d.Identity == nil || m.d.Payment == nil {
		return nil, fmt.Errorf("sellers import: connect the v1 application and v2 databases first")
	}
	var rows []v1Seller
	if err := m.d.V1.JSON(ctx, exportSQL, &rows); err != nil {
		return nil, fmt.Errorf("v1 sellers: %w", err)
	}
	owners := make([]string, 0, len(rows))
	for _, r := range rows {
		owners = append(owners, r.OwnerID)
	}
	emails, owns := map[string]string{}, map[string]string{}
	if len(owners) > 0 {
		if err := m.d.Identity.JSON(ctx, "select coalesce(json_object_agg(id::text, email), '{}'::json) from user_account "+
			"where id::text = any(array["+db.List(owners)+"])", &emails); err != nil {
			return nil, fmt.Errorf("v2 owners: %w", err)
		}
		if err := m.d.Seller.JSON(ctx, "select coalesce(json_object_agg(user_id, org_id), '{}'::json) from org_member "+
			"where role_key = 'seller.owner' and user_id = any(array["+db.List(owners)+"])", &owns); err != nil {
			return nil, fmt.Errorf("v2 organisations: %w", err)
		}
	}
	out := make([]seller, len(rows))
	for i, r := range rows {
		out[i] = convert(r, emails, owns)
	}
	return out, nil
}

// statements is the SQL of the sellers that move, for v2's seller, identity and payments schemas.
func statements(list []seller) (sellerSQL, identitySQL, paymentSQL []string) {
	for _, s := range list {
		if s.reason != "" {
			continue
		}
		v := s.v1
		org, created, updated := db.Str(s.org), db.Str(first(v.CreatedAt, v.UpdatedAt, "now")), db.Str(first(v.UpdatedAt, v.CreatedAt, "now"))
		sellerSQL = append(sellerSQL,
			fmt.Sprintf("insert into organisation (id, kind, legal_name, display_name, country, offering, status, created_at, "+
				"updated_at, version) values (%s, 'SELLER', %s, %s, %s, 'PRODUCTS', %s, %s::timestamptz, %s::timestamptz, 0) "+
				"on conflict do nothing;", org, db.Str(s.legal), db.Str(s.name), db.Str(s.country), db.Str(s.status), created, updated),
			fmt.Sprintf("insert into org_member (org_id, user_id, role_key, created_at, updated_at) values (%s, %s, 'seller.owner', "+
				"%s::timestamptz, %s::timestamptz) on conflict do nothing;", org, db.Str(v.OwnerID), created, updated))
		if s.status == "DRAFT" {
			sellerSQL = append(sellerSQL, fmt.Sprintf("insert into application (id, reference, org_id, applicant_user_id, applicant_email, "+
				"kind, status, current_step, data, created_at, updated_at, version) values (%s, %s, %s, %s, %s, 'SELLER', 'DRAFT', "+
				"'BUSINESS', '{}'::jsonb, %s::timestamptz, %s::timestamptz, 0) on conflict do nothing;",
				db.Str("app_v1_"+strings.TrimPrefix(s.org, "org_v1_")[:24]), db.Str("V1-"+strings.ToUpper(strings.TrimPrefix(s.org, "org_v1_")[:12])),
				org, db.Str(v.OwnerID), db.Str(s.email), created, updated))
		}
		if v.StripeAccount != "" {
			state := "VERIFYING"
			if v.Charges && v.Payouts {
				state = "COMPLIANT"
			}
			sellerSQL = append(sellerSQL, fmt.Sprintf("insert into connect_account (account_id, org_id, charges_enabled, payouts_enabled, "+
				"details_submitted, status, updated_at) values (%s, %s, %s, %s, %s, %s, %s::timestamptz) on conflict do nothing;",
				db.Str(v.StripeAccount), org, db.Bool(v.Charges), db.Bool(v.Payouts), db.Bool(v.Charges && v.Payouts), db.Str(state), updated))
			paymentSQL = append(paymentSQL, fmt.Sprintf("insert into connected_account (org_id, stripe_account_id, updated_at) "+
				"values (%s, %s, %s::timestamptz) on conflict do nothing;", org, db.Str(v.StripeAccount), updated))
		}
		if s.slug != "" {
			sellerSQL = append(sellerSQL, fmt.Sprintf("insert into business_page (org_id, slug, created_at) values (%s, %s, "+
				"%s::timestamptz) on conflict do nothing;", org, db.Str(s.slug), created))
		}
		for i, a := range s.addresses {
			sellerSQL = append(sellerSQL, fmt.Sprintf("insert into ship_from_address (id, org_id, label, name, company, phone, line1, "+
				"line2, city, state, postal_code, country, latitude, longitude, is_default, created_at, updated_at) values (%s::uuid, "+
				"%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s::timestamptz, %s::timestamptz) on conflict do nothing;",
				db.Str(a.id), org, db.Str(a.label), db.Str(s.name), db.Str(clip(s.legal, 120)), db.StrOrNull(clip(v.Phone, 40)),
				db.Str(clip(a.line1, 120)), db.StrOrNull(clip(a.line2, 120)), db.Str(clip(a.city, 80)), db.Str(clip(a.state, 40)),
				db.Str(clip(a.zip, 12)), db.Str(a.country), db.Float(a.lat), db.Float(a.lng), db.Bool(i == 0), created, updated))
		}
		identityStatus := map[string]string{"APPROVED": "APPROVED", "SUSPENDED": "SUSPENDED", "REJECTED": "REJECTED", "DRAFT": "PENDING"}[s.status]
		identitySQL = append(identitySQL,
			fmt.Sprintf("insert into organization (id, kind, name, status, updated_at, market) values (%s, 'SELLER', %s, %s, "+
				"%s::timestamptz, %s) on conflict do nothing;", org, db.Str(s.name), db.Str(identityStatus), updated, db.Str(s.country)),
			fmt.Sprintf("insert into org_membership (org_id, user_id, role_key) values (%s, %s::uuid, 'seller.owner') "+
				"on conflict do nothing;", org, db.Str(v.OwnerID)))
	}
	return sellerSQL, identitySQL, paymentSQL
}

// usersFirst says plainly that sellers wait only for their owners' accounts.
func usersFirst(list []seller) []string {
	waiting := 0
	for _, s := range list {
		if s.email == "" {
			waiting++
		}
	}
	if waiting == 0 {
		return nil
	}
	return []string{fmt.Sprintf("%d of %d sellers wait for their owners' accounts. Go to Users and press Migrate (a preview "+
		"writes nothing), then preview the sellers again.", waiting, len(list))}
}

func (m *importerImpl) Preview(ctx context.Context) (plan.Preview, error) {
	list, err := m.load(ctx)
	if err != nil {
		return plan.Preview{}, err
	}
	p := plan.Preview{Step: Step, Columns: []string{"Business", "Owner", "v1 status", "v2 status", "Stripe account", "Ship-from"}}
	moving, approved, drafts, stripe := 0, 0, 0, 0
	for _, s := range list {
		row := plan.Row{Cells: []string{s.name, first(s.email, s.v1.OwnerID), first(s.v1.Status, "-") + " / " + first(s.v1.Onboarding, "-"),
			s.status, first(s.v1.StripeAccount, "none"), fmt.Sprintf("%d of %d stores", len(s.addresses), len(s.v1.Stores))}, Outcome: plan.Moves}
		switch {
		case s.reason != "":
			row.Outcome, row.Reason = plan.Skipped, s.reason
		case len(s.notes) > 0:
			row.Outcome, row.Reason = plan.Note, strings.Join(s.notes, "; ")
		}
		if s.reason == "" {
			moving++
			if s.status == "APPROVED" {
				approved++
			}
			if s.status == "DRAFT" {
				drafts++
			}
			if s.v1.StripeAccount != "" {
				stripe++
			}
		}
		p.Rows = append(p.Rows, row)
	}
	num := func(n int) string { return fmt.Sprint(n) }
	p.Summary = []plan.Stat{{Label: "v1 sellers", Value: num(len(list))}, {Label: "will move", Value: num(moving), Tone: "ok"},
		{Label: "approved", Value: num(approved)}, {Label: "drafts to finish", Value: num(drafts)},
		{Label: "with a Stripe account", Value: num(stripe)}, {Label: "skipped", Value: num(len(list) - moving)}}
	p.Notes = append(usersFirst(list), "Not copied: v1 onboarding answers, documents, tax and identity numbers, invites and leads.")
	sellerSQL, identitySQL, paymentSQL := statements(list)
	p.Batches = []plan.Batch{{Target: "seller", Statements: sellerSQL}, {Target: "identity", Statements: identitySQL},
		{Target: "payments", Statements: paymentSQL}}
	return p, nil
}

// imported is a seller read back from v2.
type imported struct {
	Status string `json:"status"`
	Owner  bool   `json:"owner"`
	Stripe string `json:"stripe"`
}

func (m *importerImpl) Verify(ctx context.Context) (plan.Verification, error) {
	v := plan.Verification{Step: Step}
	list, err := m.load(ctx)
	if err != nil {
		return v, err
	}
	ok := 0
	for _, s := range list {
		if s.reason != "" {
			continue
		}
		var got *imported
		if err := m.d.Seller.JSON(ctx, "select (select row_to_json(t) from (select o.status, exists(select 1 from org_member m "+
			"where m.org_id = o.id and m.user_id = "+db.Str(s.v1.OwnerID)+") as owner, (select account_id from connect_account c "+
			"where c.org_id = o.id) as stripe from organisation o where o.id = "+db.Str(s.org)+") t)", &got); err != nil {
			return v, fmt.Errorf("read back %s: %w", s.name, err)
		}
		switch {
		case got == nil:
			v.Problems = append(v.Problems, s.name+": not in v2")
		case !got.Owner:
			v.Problems = append(v.Problems, s.name+": its owner is not linked")
		case got.Stripe != s.v1.StripeAccount:
			v.Problems = append(v.Problems, s.name+": Stripe account differs from v1")
		default:
			ok++
		}
	}
	v.Summary = []plan.Stat{{Label: "sellers verified", Value: fmt.Sprint(ok), Tone: "ok"}}
	return v, nil
}

func (m *importerImpl) Undo(ctx context.Context) (string, error) {
	var ids []string
	if err := m.d.V1.JSON(ctx, "select coalesce(json_agg(id::text), '[]'::json) from seller.sellers", &ids); err != nil {
		return "", fmt.Errorf("v1 sellers: %w", err)
	}
	if len(ids) == 0 {
		return "v1 has no sellers", nil
	}
	orgs := make([]string, len(ids))
	for i, id := range ids {
		orgs[i] = OrgID(id)
	}
	in := "(" + db.List(orgs) + ")"
	if err := m.d.Payment.Tx(ctx, []string{"delete from connected_account where org_id in " + in + ";"}); err != nil {
		return "", fmt.Errorf("undo payments: %w", err)
	}
	if err := m.d.Identity.Tx(ctx, []string{"delete from organization where id in " + in + ";"}); err != nil {
		return "", fmt.Errorf("undo identity: %w", err)
	}
	var sql []string
	for _, t := range []string{"connect_account", "business_page", "ship_from_address", "application", "org_member"} {
		sql = append(sql, "delete from "+t+" where org_id in "+in+";")
	}
	sql = append(sql, "delete from organisation where id in "+in+";")
	if err := m.d.Seller.Tx(ctx, sql); err != nil {
		return "", fmt.Errorf("undo sellers (a seller already used in v2 cannot be removed): %w", err)
	}
	return fmt.Sprintf("removed the %d v1 sellers from v2", len(ids)), nil
}
