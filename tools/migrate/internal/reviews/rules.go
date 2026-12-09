package reviews

import (
	"fmt"
	"sort"
	"strings"
	"unicode"

	"golang.org/x/text/unicode/norm"

	"github.com/billionairedev24/diaspora-commerce/tools/migrate/internal/db"
	"github.com/billionairedev24/diaspora-commerce/tools/migrate/internal/plan"
)

// The rules of the import, as pure functions on plain values: matching v1 products to v2 products, turning a v1 review
// into a v2 one (or saying why it waits), and the SQL that writes them. The importer only reads the databases around them.

// v1Review is one row of exportSQL: a v1 review with its product's title and store (from the v1 catalog, or from the v1
// order lines when the catalog product is gone) and the reviewer's v1 orders holding that product, newest first.
type v1Review struct {
	ID            string   `json:"id"`
	ProductID     string   `json:"product_id"`
	UserID        string   `json:"user_id"`
	Rating        *int     `json:"rating"`
	Title         *string  `json:"title"`
	Body          *string  `json:"body"`
	CreatedAt     *string  `json:"created_at"`
	SellerReply   *string  `json:"seller_reply"`
	SellerReplyAt *string  `json:"seller_reply_at"`
	ProductTitle  string   `json:"product_title"`
	StoreID       string   `json:"store_id"`
	Orders        []string `json:"orders"`
}

// product is one v2 catalog product of a seller org.
type product struct {
	ID    string `json:"id"`
	ATIN  string `json:"atin"`
	Title string `json:"title"`
	Org   string `json:"org"`
}

// person is a v2 identity user's name.
type person struct {
	First string `json:"first"`
	Last  string `json:"last"`
}

// order is an imported v2 order: its id and the number customers see.
type order struct {
	ID     string `json:"id"`
	Number string `json:"number"`
}

// key is one customer's review of one v2 product: v2 keeps at most one.
type key struct{ product, customer string }

// review is a v2 product_review row to insert. Nil pointers are SQL nulls.
type review struct {
	ID           string
	ProductID    string
	ATIN         string
	ProductTitle string
	SellerOrgID  string
	CustomerID   string
	ReviewerName string
	OrderID      string
	OrderNumber  string
	Rating       int
	Title        *string
	Body         *string
	CreatedAt    *string
	ReplyText    *string
	ReplyBy      *string
	ReplyAt      *string
}

// outcome is what happens to one v1 review: it lands as Review, or waits for Wait.
type outcome struct {
	V1     v1Review
	Review *review
	Wait   string
}

// normTitle is a title with case, accents, spacing and punctuation ignored: "  Plantain chips!" and "plantain CHIPS" match.
func normTitle(title string) string {
	var b strings.Builder
	for _, r := range norm.NFKD.String(title) {
		switch {
		case r >= 'A' && r <= 'Z':
			b.WriteRune(r + ('a' - 'A'))
		case (r >= 'a' && r <= 'z') || (r >= '0' && r <= '9'):
			b.WriteRune(r)
		case r <= unicode.MaxASCII:
			b.WriteByte(' ')
		}
		// Anything else is not ASCII after NFKD (accents are already split off) and is dropped, as Python's
		// encode("ascii", "ignore") does.
	}
	return strings.Join(strings.Fields(b.String()), " ")
}

// buildMap matches each reviewed v1 product to its v2 product: the same seller org and the same normalised title. An
// edited entry with a ProductID wins when that product is in v2. Rows come oldest first; a product's first row names it.
func buildMap(rows []v1Review, sellers map[string]SellerOrg, catalog map[string][]product, edited ProductMap) ProductMap {
	out := ProductMap{}
	for _, r := range rows {
		if _, done := out[r.ProductID]; done {
			continue
		}
		hand := edited[r.ProductID]
		org := sellers[r.StoreID].OrgID
		m := Match{V1Title: r.ProductTitle, Store: r.StoreID, OrgID: org, How: "none"}
		switch {
		case hand.ProductID != "":
			if p, ok := findProduct(catalog, hand.ProductID); ok {
				m.How, m.ProductID, m.ATIN, m.Title, m.OrgID = "by hand", p.ID, p.ATIN, p.Title, p.Org
			} else {
				m.How = "by hand, but that product is not in v2"
			}
		case org == "":
			m.How = "store not in sellers.json"
		default:
			want := normTitle(r.ProductTitle)
			var hits []product
			for _, p := range catalog[org] {
				if normTitle(p.Title) == want {
					hits = append(hits, p)
				}
			}
			switch {
			case len(hits) == 1:
				m.How, m.ProductID, m.ATIN, m.Title = "title", hits[0].ID, hits[0].ATIN, hits[0].Title
			case len(hits) > 1:
				m.How = fmt.Sprintf("ambiguous: %d v2 products share the title, set productId", len(hits))
				for _, h := range hits {
					m.Candidates = append(m.Candidates, Candidate{ProductID: h.ID, ATIN: h.ATIN, Title: h.Title})
				}
			}
		}
		out[r.ProductID] = m
	}
	return out
}

func findProduct(catalog map[string][]product, id string) (product, bool) {
	for _, ps := range catalog {
		for _, p := range ps {
			if p.ID == id {
				return p, true
			}
		}
	}
	return product{}, false
}

// initials is the reviewer as v2 shows them: "Kemi S.", the first name alone, or "AfroTransact customer".
func initials(first, last string) string {
	first, last = strings.TrimSpace(first), strings.TrimSpace(last)
	name := first
	if last != "" {
		initial := []rune(last)[0]
		name = fmt.Sprintf("%s %s.", first, string(unicode.ToUpper(initial)))
	} else if first == "" {
		name = "AfroTransact customer"
	}
	return truncate(name, 120)
}

// truncate keeps the first n characters (not bytes), like a Python slice.
func truncate(s string, n int) string {
	r := []rune(s)
	if len(r) <= n {
		return s
	}
	return string(r[:n])
}

// trimmed is the text without surrounding space, or nil when nothing is left.
func trimmed(s *string) *string {
	if s == nil {
		return nil
	}
	t := strings.TrimSpace(*s)
	if t == "" {
		return nil
	}
	return &t
}

// convert turns one v1 review into a v2 review, or returns why it waits. already holds the v2 reviews that exist
// (product, customer) other than the ones this import wrote.
func convert(r v1Review, pmap ProductMap, people map[string]person, orders map[string]order,
	sellersByOrg map[string]string, already map[key]bool) (review, string) {
	m, ok := pmap[r.ProductID]
	if !ok {
		m.How = "none"
	}
	if m.ProductID == "" {
		return review{}, fmt.Sprintf("product %q is not matched to a v2 product (%s): re-upload it, or set productId in the map",
			r.ProductTitle, m.How)
	}
	who, ok := people[r.UserID]
	if !ok {
		return review{}, fmt.Sprintf("reviewer %s is not in v2 (not imported by the users import)", r.UserID)
	}
	o, ok := firstOrder(r.Orders, orders)
	if !ok {
		return review{}, fmt.Sprintf("no imported order of this reviewer holds %q (v2 reviews come from an order)", r.ProductTitle)
	}
	if already[key{m.ProductID, r.UserID}] {
		return review{}, "the reviewer already reviewed this product in v2; theirs stays"
	}
	if r.Rating == nil || *r.Rating < 1 || *r.Rating > 5 {
		return review{}, fmt.Sprintf("rating %s is not 1 to 5", ratingText(r.Rating))
	}
	title := m.Title
	if title == "" {
		title = r.ProductTitle
	}
	v := review{ID: r.ID, ProductID: m.ProductID, ATIN: m.ATIN, ProductTitle: truncate(title, 200), SellerOrgID: m.OrgID,
		CustomerID: r.UserID, ReviewerName: initials(who.First, who.Last), OrderID: o.ID, OrderNumber: o.Number,
		Rating: *r.Rating, Body: trimmed(r.Body), CreatedAt: r.CreatedAt}
	if t := trimmed(r.Title); t != nil {
		s := truncate(*t, 120)
		v.Title = &s
	}
	if reply := trimmed(r.SellerReply); reply != nil {
		v.ReplyText = reply
		if name, ok := sellersByOrg[m.OrgID]; ok {
			v.ReplyBy = &name
		}
		v.ReplyAt = r.CreatedAt
		if r.SellerReplyAt != nil {
			v.ReplyAt = r.SellerReplyAt
		}
	}
	return v, ""
}

// firstOrder is the reviewer's latest v1 order holding the product that the orders import brought into v2.
func firstOrder(ids []string, orders map[string]order) (order, bool) {
	for _, id := range ids {
		if o, ok := orders[id]; ok {
			return o, true
		}
	}
	return order{}, false
}

func ratingText(r *int) string {
	if r == nil {
		return "missing"
	}
	return fmt.Sprintf("%d", *r)
}

// assemble converts every v1 review in order. Two v1 products can become one v2 product; v2 keeps one review per
// customer and product, so a reviewer's second review of it waits.
func assemble(rows []v1Review, pmap ProductMap, people map[string]person, orders map[string]order,
	sellersByOrg map[string]string, already map[key]bool) []outcome {
	out := make([]outcome, 0, len(rows))
	seen := map[key]bool{}
	for _, r := range rows {
		v, wait := convert(r, pmap, people, orders, sellersByOrg, already)
		if wait == "" {
			k := key{v.ProductID, v.CustomerID}
			if seen[k] {
				wait = "the reviewer has another v1 review that maps to the same v2 product"
			} else {
				seen[k] = true
			}
		}
		o := outcome{V1: r, Wait: wait}
		if wait == "" {
			o.Review = &v
		}
		out = append(out, o)
	}
	return out
}

// ratingRebuild is catalog's rewriteRating as SQL: the product's summary from its published reviews, average rounded to
// two places half up (numeric round), written over any summary already there.
func ratingRebuild(productID, atin string) string {
	return "insert into product_rating (product_id, atin, average, review_count, star1, star2, star3, star4, star5, updated_at) " +
		"select " + db.Str(productID) + "::uuid, " + db.Str(atin) + ", round(sum(rating)::numeric / count(*), 2), count(*), " +
		"count(*) filter (where rating = 1), count(*) filter (where rating = 2), count(*) filter (where rating = 3), " +
		"count(*) filter (where rating = 4), count(*) filter (where rating = 5), now() from product_review where product_id = " +
		db.Str(productID) + "::uuid and status = 'PUBLISHED' having count(*) > 0 on conflict (product_id) do update set " +
		"average = excluded.average, review_count = excluded.review_count, star1 = excluded.star1, star2 = excluded.star2, " +
		"star3 = excluded.star3, star4 = excluded.star4, star5 = excluded.star5, updated_at = excluded.updated_at;"
}

// statements inserts the reviews (PUBLISHED, on conflict do nothing) and rebuilds the rating of every product they touch.
// The batch runs in one transaction, so there is no begin or commit here.
func statements(reviews []review) []string {
	out := make([]string, 0, len(reviews)*2)
	type pa struct{ product, atin string }
	touched := map[pa]bool{}
	for _, v := range reviews {
		out = append(out, "insert into product_review (id, product_id, atin, product_title, seller_org_id, customer_id, reviewer_name, "+
			"order_id, order_number, rating, title, body, photos, status, created_at, updated_at, reply_text, reply_by, reply_at) values ("+
			db.Str(v.ID)+"::uuid, "+db.Str(v.ProductID)+"::uuid, "+db.Str(v.ATIN)+", "+db.Str(v.ProductTitle)+", "+
			db.Str(v.SellerOrgID)+", "+db.Str(v.CustomerID)+", "+db.Str(v.ReviewerName)+", "+db.Str(v.OrderID)+", "+
			db.Str(v.OrderNumber)+", "+db.Int(int64(v.Rating))+", "+db.Lit(v.Title)+", "+db.Lit(v.Body)+", '[]'::jsonb, 'PUBLISHED', "+
			db.Lit(v.CreatedAt)+"::timestamptz, "+db.Lit(v.CreatedAt)+"::timestamptz, "+db.Lit(v.ReplyText)+", "+db.Lit(v.ReplyBy)+", "+
			db.Lit(v.ReplyAt)+"::timestamptz) on conflict do nothing;")
		touched[pa{v.ProductID, v.ATIN}] = true
	}
	pairs := make([]pa, 0, len(touched))
	for p := range touched {
		pairs = append(pairs, p)
	}
	sort.Slice(pairs, func(i, j int) bool {
		if pairs[i].product != pairs[j].product {
			return pairs[i].product < pairs[j].product
		}
		return pairs[i].atin < pairs[j].atin
	})
	for _, p := range pairs {
		out = append(out, ratingRebuild(p.product, p.atin))
	}
	return out
}

// undoStatements removes every v2 review whose id is a v1 review id, then deletes the rating of a product left with no
// published review and rebuilds the others from what remains. One transaction: the temp table drops on commit.
func undoStatements(v1IDs []string) []string {
	ids := db.List(v1IDs)
	return []string{
		"create temp table touched on commit drop as select distinct product_id, atin from product_review where id = any(array[" + ids + "]::uuid[]);",
		"delete from product_review where id = any(array[" + ids + "]::uuid[]);",
		"delete from product_rating r using touched t where r.product_id = t.product_id and not exists " +
			"(select 1 from product_review x where x.product_id = t.product_id and x.status = 'PUBLISHED');",
		"update product_rating r set average = s.average, review_count = s.n, star1 = s.s1, star2 = s.s2, star3 = s.s3, star4 = s.s4, " +
			"star5 = s.s5, updated_at = now() from (select product_id, round(sum(rating)::numeric / count(*), 2) as average, count(*) as n, " +
			"count(*) filter (where rating = 1) s1, count(*) filter (where rating = 2) s2, count(*) filter (where rating = 3) s3, " +
			"count(*) filter (where rating = 4) s4, count(*) filter (where rating = 5) s5 from product_review where status = 'PUBLISHED' " +
			"and product_id in (select product_id from touched) group by product_id) s where r.product_id = s.product_id;",
	}
}

// stars is a rating as the storefront draws it, or "n/5" when it is not 1 to 5.
func stars(r *int) string {
	if r == nil {
		return "?/5"
	}
	if *r < 1 || *r > 5 {
		return fmt.Sprintf("%d/5", *r)
	}
	return strings.Repeat("★", *r) + strings.Repeat("☆", 5-*r)
}

// buildPreview is the step a person reads: the counts of the Python report, one row per v1 review with names rather
// than ids, the products still to re-upload or match, and the SQL.
func buildPreview(rows []v1Review, pmap ProductMap, results []outcome, people map[string]person, orders map[string]order) plan.Preview {
	matched, moving, replies := 0, []review{}, 0
	for _, m := range pmap {
		if m.ProductID != "" {
			matched++
		}
	}
	p := plan.Preview{Step: "reviews", Columns: []string{"Product", "Reviewer", "Rating", "Order", "Reply"}}
	for _, o := range results {
		r := o.V1
		product := r.ProductTitle
		if m := pmap[r.ProductID]; m.ProductID != "" && m.Title != "" {
			product = r.ProductTitle + " → " + m.Title
		}
		reviewer := r.UserID
		if who, ok := people[r.UserID]; ok {
			reviewer = initials(who.First, who.Last)
		}
		number := "—"
		if ord, ok := firstOrder(r.Orders, orders); ok {
			number = ord.Number
		}
		reply := "no"
		if trimmed(r.SellerReply) != nil {
			reply = "yes"
		}
		row := plan.Row{Cells: []string{product, reviewer, stars(r.Rating), number, reply}, Outcome: plan.Moves}
		if o.Review == nil {
			row.Outcome, row.Reason = plan.Waits, o.Wait
		} else {
			moving = append(moving, *o.Review)
			if o.Review.ReplyText != nil {
				replies++
			}
		}
		p.Rows = append(p.Rows, row)
	}
	waiting := len(results) - len(moving)
	waitTone := "ok"
	if waiting > 0 {
		waitTone = "warn"
	}
	p.Summary = []plan.Stat{
		{Label: "v1 reviews", Value: fmt.Sprintf("%d", len(rows))},
		{Label: "v1 products reviewed", Value: fmt.Sprintf("%d (%d matched to a v2 product)", len(pmap), matched)},
		{Label: "reviews to import", Value: fmt.Sprintf("%d", len(moving)), Tone: "ok"},
		{Label: "with a seller reply", Value: fmt.Sprintf("%d", replies)},
		{Label: "waiting", Value: fmt.Sprintf("%d (run again after the next re-upload)", waiting), Tone: waitTone},
	}
	listed := map[string]bool{}
	for _, r := range rows {
		m := pmap[r.ProductID]
		if m.ProductID != "" || listed[r.ProductID] {
			continue
		}
		listed[r.ProductID] = true
		p.Notes = append(p.Notes, fmt.Sprintf("re-upload or match by hand: %q, v1 product %s (%s)", m.V1Title, r.ProductID, m.How))
	}
	if len(moving) > 0 {
		p.Notes = append(p.Notes, "the storefront search keeps its old star counts until these products are next indexed")
	}
	p.Batches = []plan.Batch{{Target: "catalog", Statements: statements(moving)}}
	return p
}
