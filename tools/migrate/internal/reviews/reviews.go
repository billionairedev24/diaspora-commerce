// Package reviews copies v1 product reviews into v2, onto the products the seller re-uploaded, after the users and
// orders imports.
//
// v1 products are not migrated (they are re-uploaded and stay off sale until their tax review), so each v1 product is
// matched to its v2 product first: the same seller (through the sellers the orders import used) and the same title once
// case, accents, spacing and punctuation are ignored. A person checks that matching in the console; an edited entry
// with a ProductID wins (for a product that was renamed). A v2 review also names the order it came from: the reviewer's
// latest imported order that holds the product. Reviews whose product is not in v2 yet, or that have no imported order,
// wait and are listed; a later run, after the next re-upload, brings them. Nothing is invented: no product, no review.
//
// Reviews land PUBLISHED with their v1 date, rating, title, text and the seller's reply, under the reviewer's first
// name and initial as v2 shows them; each touched product's rating summary is rebuilt from its published reviews exactly
// as catalog does. A customer who already reviewed the product in v2 keeps that review. The storefront search keeps its
// old star counts until the products are next indexed.
package reviews

import (
	"context"
	"fmt"

	"github.com/billionairedev24/diaspora-commerce/tools/migrate/internal/db"
	"github.com/billionairedev24/diaspora-commerce/tools/migrate/internal/plan"
)

// exportSQL reads every v1 review, oldest first, with its product's title and store (from the v1 catalog, else from the
// v1 order lines when the catalog product is gone) and the reviewer's v1 orders holding the product, newest first.
const exportSQL = `
select coalesce(json_agg(row_to_json(t) order by t.created_at), '[]'::json) from (
  select r.id, r.product_id::text, r.user_id::text, r.rating, r.title, r.body, r.created_at, r.seller_reply, r.seller_reply_at,
         coalesce(cp.title, (select i.product_title from orders.order_items i where i.product_id = r.product_id
                             order by i.id desc limit 1)) as product_title,
         coalesce(cp.store_id, r.store_id, (select so.store_id from orders.order_items i join orders.sub_orders so on so.id = i.sub_order_id
                                           where i.product_id = r.product_id order by so.created_at desc limit 1))::text as store_id,
         (select coalesce(json_agg(o.id::text order by o.created_at desc), '[]'::json) from orders.orders o
            where o.buyer_id = r.user_id and exists (select 1 from orders.sub_orders so join orders.order_items i on i.sub_order_id = so.id
                                                      where so.order_id = o.id and i.product_id = r.product_id)) as orders
  from review.reviews r left join catalog.products cp on cp.id = r.product_id
) t`

// SellerOrg is the v2 seller org a v1 store became: its id and the name a seller reply is signed with.
type SellerOrg struct {
	OrgID string
	Name  string
}

// Match is one v1 product's v2 product, as a person confirms it in the console.
type Match struct {
	V1Title    string      `json:"v1Title"`
	Store      string      `json:"store"`
	OrgID      string      `json:"orgId"`
	ProductID  string      `json:"productId"`
	ATIN       string      `json:"atin"`
	Title      string      `json:"title"`
	How        string      `json:"match"` // "title", "by hand", "none", "ambiguous: ...", "store not in sellers.json", ...
	Candidates []Candidate `json:"candidates,omitempty"`
}

// Candidate is a v2 product a person can pick for a v1 product.
type Candidate struct {
	ProductID string `json:"productId"`
	ATIN      string `json:"atin"`
	Title     string `json:"title"`
}

// ProductMap is v1 product id to its match.
type ProductMap map[string]Match

// Deps is what the import reads and writes.
type Deps struct {
	V1                        db.Conn // v1 application database: schema-qualified review.reviews, catalog.products, orders.*
	Catalog, Orders, Identity db.Conn // v2 module schemas, unqualified tables
	Sellers                   map[string]SellerOrg
	Edited                    ProductMap // a person's corrections; entries with a ProductID win ("by hand")
}

// Importer is the reviews step.
type Importer interface {
	// Match is every reviewed v1 product's v2 product, for a person to check and correct.
	Match(ctx context.Context) (ProductMap, error)
	// Preview is what would land and what waits, with the SQL.
	Preview(ctx context.Context) (plan.Preview, error)
	// Verify reads the imported reviews and their products' rating summaries back from v2.
	Verify(ctx context.Context) (plan.Verification, error)
	// Undo removes every v2 review whose id is a v1 review id and rebuilds those products' ratings. It needs only V1 and
	// Catalog.
	Undo(ctx context.Context) (string, error)
}

type importerImpl struct {
	d Deps
}

var _ Importer = (*importerImpl)(nil)

// New is the reviews step over the given databases.
func New(d Deps) Importer { return &importerImpl{d: d} }

// Products lists an org's v2 products that are not deleted, by title, for a person picking a match by hand.
func Products(ctx context.Context, catalog db.Conn, orgID string) ([]Candidate, error) {
	var out []Candidate
	sql := "select coalesce(json_agg(json_build_object('productId', id::text, 'atin', atin, 'title', title) order by title, id), " +
		"'[]'::json) from product where owner_org = " + db.Str(orgID) + " and status <> 'DELETED'"
	if err := catalog.JSON(ctx, sql, &out); err != nil {
		return nil, fmt.Errorf("v2 products of %s: %w", orgID, err)
	}
	return out, nil
}

// matched is what matching reads: the v1 reviews and the product map.
type matched struct {
	rows []v1Review
	pmap ProductMap
}

func (i *importerImpl) match(ctx context.Context) (matched, error) {
	var rows []v1Review
	if err := i.d.V1.JSON(ctx, exportSQL, &rows); err != nil {
		return matched{}, fmt.Errorf("v1 reviews: %w", err)
	}
	orgSet := map[string]bool{}
	for _, s := range i.d.Sellers {
		if s.OrgID != "" {
			orgSet[s.OrgID] = true
		}
	}
	for _, e := range i.d.Edited {
		if e.OrgID != "" {
			orgSet[e.OrgID] = true
		}
	}
	orgs := make([]string, 0, len(orgSet))
	for o := range orgSet {
		orgs = append(orgs, o)
	}
	var products []product
	sql := "select coalesce(json_agg(json_build_object('id', id::text, 'atin', atin, 'title', title, 'org', owner_org)), '[]'::json) " +
		"from product where owner_org = any(array[" + db.List(orgs) + "]) and status <> 'DELETED'"
	if err := i.d.Catalog.JSON(ctx, sql, &products); err != nil {
		return matched{}, fmt.Errorf("v2 products: %w", err)
	}
	catalog := map[string][]product{}
	for _, p := range products {
		catalog[p.Org] = append(catalog[p.Org], p)
	}
	return matched{rows: rows, pmap: buildMap(rows, i.d.Sellers, catalog, i.d.Edited)}, nil
}

func (i *importerImpl) Match(ctx context.Context) (ProductMap, error) {
	m, err := i.match(ctx)
	if err != nil {
		return nil, err
	}
	return m.pmap, nil
}

// loaded is everything a preview needs, read from the four databases.
type loaded struct {
	matched
	people  map[string]person
	orders  map[string]order
	results []outcome
}

func (i *importerImpl) load(ctx context.Context) (loaded, error) {
	m, err := i.match(ctx)
	if err != nil {
		return loaded{}, err
	}
	l := loaded{matched: m, people: map[string]person{}, orders: map[string]order{}}
	var users, orderIDs, mine, productIDs []string
	seenUser, seenOrder := map[string]bool{}, map[string]bool{}
	for _, r := range m.rows {
		mine = append(mine, r.ID)
		if !seenUser[r.UserID] {
			seenUser[r.UserID] = true
			users = append(users, r.UserID)
		}
		for _, o := range r.Orders {
			if !seenOrder[o] {
				seenOrder[o] = true
				orderIDs = append(orderIDs, o)
			}
		}
	}
	for _, p := range m.pmap {
		if p.ProductID != "" {
			productIDs = append(productIDs, p.ProductID)
		}
	}
	if err := i.d.Identity.JSON(ctx, "select coalesce(json_object_agg(id::text, json_build_object('first', first_name, 'last', last_name)), "+
		"'{}'::json) from user_account where id::text = any(array["+db.List(users)+"])", &l.people); err != nil {
		return loaded{}, fmt.Errorf("v2 reviewers: %w", err)
	}
	if err := i.d.Orders.JSON(ctx, "select coalesce(json_object_agg(id::text, json_build_object('id', id::text, 'number', number)), "+
		"'{}'::json) from customer_order where id::text = any(array["+db.List(orderIDs)+"])", &l.orders); err != nil {
		return loaded{}, fmt.Errorf("v2 orders: %w", err)
	}
	var existing []struct {
		P string `json:"p"`
		C string `json:"c"`
	}
	if err := i.d.Catalog.JSON(ctx, "select coalesce(json_agg(json_build_object('p', product_id::text, 'c', customer_id)), '[]'::json) "+
		"from product_review where product_id::text = any(array["+db.List(productIDs)+"]) and status <> 'DELETED' "+
		"and id::text <> all(array["+db.List(mine)+"])", &existing); err != nil {
		return loaded{}, fmt.Errorf("v2 reviews: %w", err)
	}
	already := map[key]bool{}
	for _, e := range existing {
		already[key{e.P, e.C}] = true
	}
	l.results = assemble(m.rows, m.pmap, l.people, l.orders, sellersByOrg(i.d.Sellers), already)
	return l, nil
}

// sellersByOrg is the name each seller org signs its replies with: its name, or its id when it has none.
func sellersByOrg(sellers map[string]SellerOrg) map[string]string {
	out := map[string]string{}
	for _, s := range sellers {
		if s.OrgID == "" {
			continue
		}
		name := s.Name
		if name == "" {
			name = s.OrgID
		}
		out[s.OrgID] = name
	}
	return out
}

func (i *importerImpl) Preview(ctx context.Context) (plan.Preview, error) {
	l, err := i.load(ctx)
	if err != nil {
		return plan.Preview{}, err
	}
	return buildPreview(l.rows, l.pmap, l.results, l.people, l.orders), nil
}

func (i *importerImpl) Verify(ctx context.Context) (plan.Verification, error) {
	l, err := i.load(ctx)
	if err != nil {
		return plan.Verification{}, err
	}
	var reviews []review
	for _, o := range l.results {
		if o.Review != nil {
			reviews = append(reviews, *o.Review)
		}
	}
	var reviewIDs, productIDs []string
	seenProduct := map[string]bool{}
	for _, v := range reviews {
		reviewIDs = append(reviewIDs, v.ID)
		if !seenProduct[v.ProductID] {
			seenProduct[v.ProductID] = true
			productIDs = append(productIDs, v.ProductID)
		}
	}
	got := map[string]storedReview{}
	if err := i.d.Catalog.JSON(ctx, "select coalesce(json_object_agg(id::text, json_build_object('rating', rating, 'status', status, "+
		"'product', product_id::text)), '{}'::json) from product_review where id::text = any(array["+db.List(reviewIDs)+"])", &got); err != nil {
		return plan.Verification{}, fmt.Errorf("v2 reviews: %w", err)
	}
	rating := map[string]storedRating{}
	if err := i.d.Catalog.JSON(ctx, "select coalesce(json_object_agg(r.product_id::text, json_build_object('count', r.review_count, "+
		"'published', (select count(*) from product_review x where x.product_id = r.product_id and x.status = 'PUBLISHED'))), "+
		"'{}'::json) from product_rating r where r.product_id::text = any(array["+db.List(productIDs)+"])", &rating); err != nil {
		return plan.Verification{}, fmt.Errorf("v2 ratings: %w", err)
	}
	return verification(reviews, productIDs, got, rating), nil
}

// storedReview is a v2 review as verify reads it back.
type storedReview struct {
	Rating  int    `json:"rating"`
	Status  string `json:"status"`
	Product string `json:"product"`
}

// storedRating is a product's rating summary count next to its published reviews.
type storedRating struct {
	Count     int `json:"count"`
	Published int `json:"published"`
}

// verification compares what landed with what should have: every review there, PUBLISHED, with its rating and product,
// and every touched product's summary counting exactly its published reviews.
func verification(reviews []review, productIDs []string, got map[string]storedReview, rating map[string]storedRating) plan.Verification {
	var problems []string
	for _, v := range reviews {
		g, ok := got[v.ID]
		switch {
		case !ok:
			problems = append(problems, fmt.Sprintf("review %s: not in v2", v.ID))
		case g.Rating != v.Rating || g.Status != "PUBLISHED" || g.Product != v.ProductID:
			problems = append(problems, fmt.Sprintf("review %s: rating %d, %s, product %s in v2", v.ID, g.Rating, g.Status, g.Product))
		}
	}
	rebuilt := 0
	for _, pid := range productIDs {
		s, ok := rating[pid]
		if ok {
			rebuilt++
		}
		switch {
		case !ok:
			problems = append(problems, fmt.Sprintf("product %s: no rating summary", pid))
		case s.Count != s.Published:
			problems = append(problems, fmt.Sprintf("product %s: rating summary counts %d reviews, %d are published", pid, s.Count, s.Published))
		}
	}
	return plan.Verification{Step: "reviews", Problems: problems, Summary: []plan.Stat{
		{Label: "reviews in v2", Value: fmt.Sprintf("%d of %d", len(got), len(reviews))},
		{Label: "rating summaries rebuilt", Value: fmt.Sprintf("%d of %d", rebuilt, len(productIDs))},
	}}
}

func (i *importerImpl) Undo(ctx context.Context) (string, error) {
	var ids []string
	if err := i.d.V1.JSON(ctx, "select coalesce(json_agg(id::text), '[]'::json) from review.reviews", &ids); err != nil {
		return "", fmt.Errorf("v1 review ids: %w", err)
	}
	if err := i.d.Catalog.Tx(ctx, undoStatements(ids)); err != nil {
		return "", fmt.Errorf("undo reviews, nothing was removed: %w", err)
	}
	return fmt.Sprintf("removed from v2 every review whose id is a v1 id (%d v1 reviews); their products' ratings rebuilt", len(ids)), nil
}
