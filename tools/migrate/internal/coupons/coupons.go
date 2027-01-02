// Package coupons moves v1 coupons and their uses into v2: each coupon, each redemption, and the coupon shown on each
// moved order, so every discount can be traced. A coupon v2 could not honour as v1 did (one tied to a single person, a
// part shipping discount) arrives paused, never spendable by someone else.
package coupons

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"fmt"
	"math"
	"regexp"
	"strconv"
	"strings"
	"time"

	"github.com/billionairedev24/diaspora-commerce/tools/migrate/internal/db"
	"github.com/billionairedev24/diaspora-commerce/tools/migrate/internal/plan"
	"github.com/billionairedev24/diaspora-commerce/tools/migrate/internal/sellers"
)

// Step is the console's name for this step.
const Step = "coupons"

// exportSQL reads every v1 coupon with its uses. The email a coupon is tied to is not read, only whether there is one.
const exportSQL = `
select coalesce(json_agg(row_to_json(t) order by t.created_at, t.id), '[]'::json) from (
  select c.id, c.code, c.type, c.value, c.min_order_cents, c.max_discount_cents, c.usage_limit, c.usage_count,
         c.per_user_limit, c.scope, c.seller_id, c.discount_target, c.bound_email is not null as tied, c.enabled,
         c.starts_at, c.expires_at, c.created_at, c.updated_at,
         (select coalesce(json_agg(row_to_json(u) order by u.used_at, u.id), '[]'::json) from (
            select cu.id, cu.user_id, cu.order_id, cu.discount_cents, cu.used_at, o.shipping_discount_cents
            from orders.coupon_usages cu left join orders.orders o on o.id = cu.order_id
            where cu.coupon_id = c.id) u) as uses
  from orders.coupons c
) t
`

type v1Coupon struct {
	ID        string  `json:"id"`
	Code      string  `json:"code"`
	Type      string  `json:"type"`
	Value     int64   `json:"value"`
	MinOrder  int64   `json:"min_order_cents"`
	MaxOff    int64   `json:"max_discount_cents"`
	Limit     int64   `json:"usage_limit"`
	Used      int64   `json:"usage_count"`
	PerUser   int64   `json:"per_user_limit"`
	Scope     string  `json:"scope"`
	SellerID  string  `json:"seller_id"`
	Target    string  `json:"discount_target"`
	Tied      bool    `json:"tied"`
	Enabled   bool    `json:"enabled"`
	StartsAt  string  `json:"starts_at"`
	ExpiresAt string  `json:"expires_at"`
	CreatedAt string  `json:"created_at"`
	UpdatedAt string  `json:"updated_at"`
	Uses      []v1Use `json:"uses"`
}

type v1Use struct {
	ID          string `json:"id"`
	UserID      string `json:"user_id"`
	OrderID     string `json:"order_id"`
	Cents       int64  `json:"discount_cents"`
	ShippingOff int64  `json:"shipping_discount_cents"`
	UsedAt      string `json:"used_at"`
}

// coupon is one v1 coupon as v2 will hold it.
type coupon struct {
	v1                                   v1Coupon
	code, kind, status, scope, funding   string
	value                                int64
	fundedBy, starts, ends, created, upd string
	notes                                []string
	reason                               string // set = skipped
}

// redemption is one use of a coupon on a moved order.
type redemption struct {
	c               *coupon
	id, customer    string
	order, at       string
	items, shipping int64
}

// utc reads a v1 time without a zone as UTC.
func utc(s string) string {
	if s == "" || strings.HasSuffix(s, "Z") || zoned.MatchString(s) {
		return s
	}
	return s + "Z"
}

var (
	zoned    = regexp.MustCompile(`[+-]\d\d(:?\d\d)?$`)
	notCode  = regexp.MustCompile(`[^A-Z0-9]`)
	okCode   = regexp.MustCompile(`^[A-Z0-9]{3,20}$`)
	knownAll = map[string]string{"site_wide": "SITEWIDE", "sitewide": "SITEWIDE", "first_order": "FIRST_ORDER"}
)

func expired(ends string, now time.Time) bool {
	t, err := time.Parse(time.RFC3339Nano, ends)
	return err == nil && !t.After(now)
}

// convert turns one v1 coupon into v2's. codes is the v2 codes already used, by code.
func convert(v v1Coupon, codes map[string]string, now time.Time) coupon {
	c := coupon{v1: v, funding: "PLATFORM", starts: utc(v.StartsAt), ends: utc(v.ExpiresAt), created: utc(v.CreatedAt),
		upd: utc(v.UpdatedAt)}
	c.code = notCode.ReplaceAllString(strings.ToUpper(v.Code), "")
	if other, used := codes[c.code]; !okCode.MatchString(c.code) || (used && other != v.ID) {
		hex := strings.ToUpper(strings.ReplaceAll(v.ID, "-", ""))
		c.code = "V1" + hex[:min(len(hex), 18)]
		c.notes = append(c.notes, "code "+v.Code+" cannot be used in v2: kept as "+c.code)
	}
	codes[c.code] = v.ID
	c.status = "ACTIVE"
	if !v.Enabled {
		c.status = "PAUSED"
	}
	over := expired(c.ends, now)
	// pause keeps a coupon v2 would honour differently from being spent.
	pause := func(why string) {
		if !over {
			c.status = "PAUSED"
			c.notes = append(c.notes, "arrives paused: "+why)
		}
	}
	shipping := strings.EqualFold(v.Target, "shipping")
	switch strings.ToLower(v.Type) {
	case "percentage":
		// v1 keeps hundredths of a percent.
		c.kind, c.value = "PERCENT", min(max(int64(math.Round(float64(v.Value)/100)), 1), 100)
		if v.Value%100 != 0 {
			pause(fmt.Sprintf("%s%% is not a whole percentage", strconv.FormatFloat(float64(v.Value)/100, 'f', 2, 64)))
		}
	case "fixed_amount":
		c.kind, c.value = "FIXED", v.Value
	case "free_shipping":
		c.kind, shipping = "FREE_SHIPPING", true
	default:
		c.reason = "v1 coupon type " + v.Type + " has no v2 equivalent"
		return c
	}
	if shipping {
		if c.kind != "FREE_SHIPPING" && (c.kind != "PERCENT" || v.Value != 10000) {
			pause("v2 only has free shipping, not a part discount on it")
		}
		c.kind, c.value = "FREE_SHIPPING", 0
	}
	if c.scope = knownAll[strings.ToLower(v.Scope)]; c.scope == "" {
		c.scope = "SITEWIDE"
		pause("its v1 scope " + v.Scope + " has no v2 target")
	}
	if v.SellerID != "" {
		c.funding, c.fundedBy = "SELLER", sellers.OrgID(v.SellerID)
	}
	if v.Tied {
		pause("v1 tied it to one person and v2 cannot: give that customer store credit instead")
	}
	if over {
		c.status = "EXPIRED"
	}
	return c
}

// describe keeps what v1 said, whatever v2's types can hold.
func (c coupon) describe() string {
	v := c.v1
	amount := decimal(v.Value)
	if strings.EqualFold(v.Type, "percentage") {
		amount += "%"
	}
	s := fmt.Sprintf("From AfroTransact v1: %s %s off %s, code %s", v.Type, amount, v.Target, v.Code)
	if v.Tied {
		s += ", tied to one person"
	}
	return clip(s, 300)
}

func clip(s string, n int) string {
	r := []rune(s)
	if len(r) > n {
		r = r[:n]
	}
	return string(r)
}

func decimal(minor int64) string { return fmt.Sprintf("%d.%02d", minor/100, minor%100) }

// redeem is the uses of c that belong to a moved order, and why each other one does not.
func redeem(c *coupon, orders map[string]bool, customers map[string]string) (out []redemption, left []string) {
	for _, u := range c.v1.Uses {
		customer, known := customers[u.UserID]
		switch {
		case !orders[u.OrderID]:
			left = append(left, "a use of "+c.code+" has no order in v2 (abandoned, or Orders not migrated yet)")
		case !known:
			left = append(left, "a use of "+c.code+" belongs to a customer who is not in v2")
		default:
			r := redemption{c: c, id: u.ID, customer: customer, order: u.OrderID, at: utc(u.UsedAt), items: u.Cents}
			if c.kind == "FREE_SHIPPING" {
				r.items, r.shipping = 0, u.Cents
				if r.shipping == 0 {
					r.shipping = u.ShippingOff
				}
			}
			out = append(out, r)
		}
	}
	return out, left
}

// statements is the SQL for v2's offers schema and for the coupon each v2 order shows.
func statements(list []*coupon, used []redemption) (offers, orders []string) {
	for _, c := range list {
		v := c.v1
		total, perUser, maxOff := max(v.Limit, 0), max(v.PerUser, 0), "null"
		if total > 0 {
			perUser = min(perUser, total)
		}
		if c.kind == "PERCENT" && v.MaxOff > 0 {
			maxOff = strconv.FormatInt(v.MaxOff, 10)
		}
		offers = append(offers, fmt.Sprintf("insert into coupon (id, code, description, type, value, currency, max_discount_minor, "+
			"scope, scope_ref, min_spend_minor, total_limit, per_customer_limit, clip_required, funding, funded_by_org, starts_at, "+
			"ends_at, status, redeemed_count, created_by, created_at, updated_at, version) values (%s::uuid, %s, %s, %s, %d, 'USD', "+
			"%s, %s, null, %d, %d, %d, false, %s, %s, %s::timestamptz, %s::timestamptz, %s, %d, 'v1-migration', %s::timestamptz, "+
			"%s::timestamptz, 0) on conflict (id) do nothing;", db.Str(v.ID), db.Str(c.code), db.Str(c.describe()), db.Str(c.kind),
			c.value, maxOff, db.Str(c.scope), max(v.MinOrder, 0), total, perUser, db.Str(c.funding), db.StrOrNull(c.fundedBy),
			db.Str(c.starts), db.StrOrNull(c.ends), db.Str(c.status), max(v.Used, 0), db.Str(c.created), db.Str(c.upd)))
	}
	byOrder := map[string]int{}
	var shown []redemption // one per order: v2 shows one coupon on an order, with everything that came off
	for _, r := range used {
		sum := sha256.Sum256([]byte("v1-coupon-use:" + r.id))
		offers = append(offers, fmt.Sprintf("insert into coupon_redemption (id, coupon_id, code, customer_id, order_id, "+
			"idempotency_key, fingerprint, currency, discount_minor, shipping_discount_minor, funding, funded_by_org, lines, status, "+
			"created_at) values (%s::uuid, %s::uuid, %s, %s, %s, %s, %s, 'USD', %d, %d, %s, %s, '[]'::jsonb, 'REDEEMED', "+
			"%s::timestamptz) on conflict (id) do nothing;", db.Str(r.id), db.Str(r.c.v1.ID), db.Str(r.c.code), db.Str(r.customer),
			db.Str(r.order), db.Str("v1-"+r.id), db.Str(hex.EncodeToString(sum[:])), r.items, r.shipping, db.Str(r.c.funding),
			db.StrOrNull(r.c.fundedBy), db.Str(r.at)))
		if i, ok := byOrder[r.order]; ok {
			shown[i].items += r.items
			shown[i].shipping += r.shipping
			continue
		}
		byOrder[r.order] = len(shown)
		shown = append(shown, r)
	}
	for _, r := range shown {
		orders = append(orders, fmt.Sprintf("insert into order_coupon (order_id, code, redemption_id, discount_minor, "+
			"shipping_discount_minor, funding, funded_by_org, status, created_at) values (%s::uuid, %s, %s, %d, %d, %s, %s, "+
			"'REDEEMED', %s::timestamptz) on conflict (order_id) do nothing;", db.Str(r.order), db.Str(r.c.code), db.Str(r.id),
			r.items, r.shipping, db.Str(r.c.funding), db.StrOrNull(r.c.fundedBy), db.Str(r.at)))
	}
	return offers, orders
}

// Deps is where the coupons are read and written.
type Deps struct {
	V1, Offers, Orders, Identity db.Conn
	// Keycloak matches by email a customer whose v2 account has another id (see sellers.ByEmail).
	Keycloak db.Conn
}

// Importer previews, verifies and undoes the coupons step.
type Importer interface {
	Preview(ctx context.Context) (plan.Preview, error)
	Verify(ctx context.Context) (plan.Verification, error)
	Undo(ctx context.Context) (string, error)
}

type importerImpl struct {
	d   Deps
	now func() time.Time
}

var _ Importer = (*importerImpl)(nil)

// New returns the importer.
func New(d Deps) Importer { return &importerImpl{d: d, now: time.Now} }

func (m *importerImpl) need() error {
	if m.d.V1 == nil || m.d.Offers == nil || m.d.Orders == nil || m.d.Identity == nil {
		return fmt.Errorf("coupons import: connect the v1 application and v2 databases first")
	}
	return nil
}

func (m *importerImpl) load(ctx context.Context) (list []*coupon, used []redemption, skipped []coupon, left []string, err error) {
	if err := m.need(); err != nil {
		return nil, nil, nil, nil, err
	}
	var rows []v1Coupon
	if err := m.d.V1.JSON(ctx, exportSQL, &rows); err != nil {
		return nil, nil, nil, nil, fmt.Errorf("v1 coupons: %w", err)
	}
	codes := map[string]string{}
	if err := m.d.Offers.JSON(ctx, "select coalesce(json_object_agg(code, id::text), '{}'::json) from coupon", &codes); err != nil {
		return nil, nil, nil, nil, fmt.Errorf("v2 coupon codes: %w", err)
	}
	var orderIDs, userIDs []string
	for _, r := range rows {
		for _, u := range r.Uses {
			orderIDs, userIDs = append(orderIDs, u.OrderID), append(userIDs, u.UserID)
		}
	}
	var moved []string
	var direct []sellers.Account
	if len(orderIDs) > 0 {
		if err := m.d.Orders.JSON(ctx, "select coalesce(json_agg(id::text), '[]'::json) from customer_order where id::text = any(array["+
			db.List(orderIDs)+"])", &moved); err != nil {
			return nil, nil, nil, nil, fmt.Errorf("v2 orders: %w", err)
		}
		if err := m.d.Identity.JSON(ctx, "select coalesce(json_agg(json_build_object('id', id::text, 'email', email)), '[]'::json) "+
			"from user_account where id::text = any(array["+db.List(userIDs)+"])", &direct); err != nil {
			return nil, nil, nil, nil, fmt.Errorf("v2 customers: %w", err)
		}
	}
	customers, orders := map[string]string{}, map[string]bool{}
	for _, a := range direct {
		customers[a.ID] = a.ID
	}
	var missing []string
	for _, id := range userIDs {
		if customers[id] == "" {
			missing = append(missing, id)
		}
	}
	byEmail, err := sellers.ByEmail(ctx, m.d.Keycloak, m.d.Identity, missing)
	if err != nil {
		return nil, nil, nil, nil, fmt.Errorf("v2 customers by email: %w", err)
	}
	for id, a := range byEmail {
		customers[id] = a.ID
	}
	for _, id := range moved {
		orders[id] = true
	}
	now := m.now()
	for _, r := range rows {
		c := convert(r, codes, now)
		if c.reason != "" {
			skipped = append(skipped, c)
			continue
		}
		list = append(list, &c)
		u, l := redeem(&c, orders, customers)
		used, left = append(used, u...), append(left, l...)
	}
	return list, used, skipped, left, nil
}

func (m *importerImpl) Preview(ctx context.Context) (plan.Preview, error) {
	list, used, skipped, left, err := m.load(ctx)
	if err != nil {
		return plan.Preview{}, err
	}
	return buildPreview(list, used, skipped, left), nil
}

func buildPreview(list []*coupon, used []redemption, skipped []coupon, left []string) plan.Preview {
	perCoupon, off := map[string]int64{}, int64(0)
	uses := map[string]int{}
	for _, r := range used {
		perCoupon[r.c.v1.ID] += r.items + r.shipping
		uses[r.c.v1.ID]++
		off += r.items + r.shipping
	}
	byStatus := map[string]int{}
	p := plan.Preview{Step: Step, Columns: []string{"Code", "Type", "Status", "Uses that move", "Came off"}}
	for _, c := range list {
		byStatus[c.status]++
		row := plan.Row{Outcome: plan.Moves, Cells: []string{c.code, c.kind, c.status, strconv.Itoa(uses[c.v1.ID]),
			"$" + decimal(perCoupon[c.v1.ID])}}
		if len(c.notes) > 0 {
			row.Outcome, row.Reason = plan.Note, strings.Join(c.notes, "; ")
		}
		p.Rows = append(p.Rows, row)
	}
	for _, c := range skipped {
		p.Rows = append(p.Rows, plan.Row{Outcome: plan.Skipped, Reason: c.reason, Cells: []string{c.v1.Code, c.v1.Type, "", "", ""}})
	}
	p.Summary = []plan.Stat{
		{Label: "coupons to import", Value: strconv.Itoa(len(list)), Tone: "ok"},
		{Label: "still spendable", Value: strconv.Itoa(byStatus["ACTIVE"])},
		{Label: "paused", Value: strconv.Itoa(byStatus["PAUSED"])},
		{Label: "expired", Value: strconv.Itoa(byStatus["EXPIRED"])},
		{Label: "uses to import", Value: strconv.Itoa(len(used)), Tone: "ok"},
		{Label: "came off orders", Value: "USD " + decimal(off)},
		{Label: "uses left out", Value: strconv.Itoa(len(left))},
	}
	p.Notes = left
	offers, orders := statements(list, used)
	p.Batches = []plan.Batch{{Target: "offers", Statements: offers}, {Target: "orders", Statements: orders}}
	return p
}

// Verify reads the coupons and uses back and compares counts and the money that came off.
func (m *importerImpl) Verify(ctx context.Context) (plan.Verification, error) {
	list, used, _, _, err := m.load(ctx)
	if err != nil {
		return plan.Verification{}, err
	}
	var ids, useIDs []string
	var off int64
	for _, c := range list {
		ids = append(ids, c.v1.ID)
	}
	for _, r := range used {
		useIDs = append(useIDs, r.id)
		off += r.items + r.shipping
	}
	var got struct{ Coupons, Uses, Off int64 }
	if err := m.d.Offers.JSON(ctx, fmt.Sprintf("select json_build_object('coupons', (select count(*) from coupon where id::text = "+
		"any(array[%s]::text[])), 'uses', (select count(*) from coupon_redemption where id::text = any(array[%s]::text[])), 'off', "+
		"(select coalesce(sum(discount_minor + shipping_discount_minor), 0) from coupon_redemption where id::text = "+
		"any(array[%s]::text[])))", db.List(ids), db.List(useIDs), db.List(useIDs)), &got); err != nil {
		return plan.Verification{}, fmt.Errorf("verify coupons: %w", err)
	}
	var v plan.Verification
	for _, c := range []struct {
		what      string
		got, want int64
	}{{"coupons", got.Coupons, int64(len(list))}, {"uses", got.Uses, int64(len(used))}, {"cents that came off", got.Off, off}} {
		v.Summary = append(v.Summary, plan.Stat{Label: c.what, Value: strconv.FormatInt(c.got, 10)})
		if c.got != c.want {
			v.Problems = append(v.Problems, fmt.Sprintf("%s: %d in v2, %d expected from v1", c.what, c.got, c.want))
		}
	}
	return v, nil
}

// Undo removes what has a v1 id: run it before undoing Orders.
func (m *importerImpl) Undo(ctx context.Context) (string, error) {
	if err := m.need(); err != nil {
		return "", err
	}
	var rows []v1Coupon
	if err := m.d.V1.JSON(ctx, exportSQL, &rows); err != nil {
		return "", fmt.Errorf("v1 coupons: %w", err)
	}
	var ids, useIDs []string
	for _, r := range rows {
		ids = append(ids, r.ID)
		for _, u := range r.Uses {
			useIDs = append(useIDs, u.ID)
		}
	}
	if len(ids) == 0 {
		return "v1 has no coupons", nil
	}
	if len(useIDs) > 0 {
		if err := m.d.Orders.Tx(ctx, []string{"delete from order_coupon where redemption_id in (" + db.List(useIDs) + ");"}); err != nil {
			return "", fmt.Errorf("undo order coupons: %w", err)
		}
	}
	var sql []string
	if len(useIDs) > 0 {
		sql = append(sql, "delete from coupon_redemption where id in ("+db.List(useIDs)+");")
	}
	sql = append(sql, "delete from coupon where id in ("+db.List(ids)+");")
	if err := m.d.Offers.Tx(ctx, sql); err != nil {
		return "", fmt.Errorf("undo coupons (a coupon used in v2 since cannot be removed): %w", err)
	}
	return fmt.Sprintf("removed the %d v1 coupons and their %d uses from v2", len(ids), len(useIDs)), nil
}
