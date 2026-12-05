package reviews

import (
	"strings"
	"testing"

	"github.com/billionairedev24/diaspora-commerce/tools/migrate/internal/plan"
)

const (
	store    = "cf16a2cb-0000-4000-8000-000000000001"
	customer = "6a9d85b6-0000-4000-8000-000000000001"
	orderID  = "0e000000-0000-4000-8000-000000000001"
	basmati  = "pp000000-0000-4000-8000-000000000001"
	chips2   = "pp000000-0000-4000-8000-000000000003"
)

var (
	sellers = map[string]SellerOrg{store: {OrgID: "org_manupa", Name: "Manupa Stores"}}
	catalog = map[string][]product{"org_manupa": {
		{ID: basmati, ATIN: "ATBASMATI1", Title: "Basmati Rice", Org: "org_manupa"},
		{ID: "pp000000-0000-4000-8000-000000000002", ATIN: "ATPLANTN01", Title: "Plantain Chips", Org: "org_manupa"},
		{ID: chips2, ATIN: "ATPLANTN02", Title: "Plantain chips!", Org: "org_manupa"},
	}}
	people = map[string]person{customer: {First: "Kemi", Last: "shopper"}}
	orders = map[string]order{orderID: {ID: orderID, Number: "QFJB771"}}
)

func ptr[T any](v T) *T { return &v }

// v1 is the Python test's review(**kw): a five-star basmati review with a seller reply, changed by edit.
func v1(edit func(*v1Review)) v1Review {
	r := v1Review{ID: "rv000000-0000-4000-8000-000000000001", ProductID: "v1p-1", UserID: customer, Rating: ptr(5),
		Title: ptr("Tastes like home"), Body: ptr("Well packed."), CreatedAt: ptr("2026-06-05T10:00:00+00:00"),
		SellerReply: ptr("Thank you!"), SellerReplyAt: ptr("2026-06-06T10:00:00+00:00"), ProductTitle: "  basmati RICE ",
		StoreID: store, Orders: []string{orderID}}
	if edit != nil {
		edit(&r)
	}
	return r
}

func TestMatchesBySellerAndTitle(t *testing.T) {
	cases := []struct {
		name      string
		title     string
		edited    ProductMap
		wantHow   string
		wantATIN  string
		wantCands int
	}{
		{"ignoring case, spacing and punctuation", "  basmati RICE ", nil, "title", "ATBASMATI1", 0},
		{"two v2 products with the same title need a person", "Plantain Chips", nil, "ambiguous", "", 2},
		{"a person's productId wins", "Plantain Chips", ProductMap{"v1p-1": {ProductID: chips2}}, "by hand", "ATPLANTN02", 0},
		{"a person's productId that is not in v2", "Plantain Chips", ProductMap{"v1p-1": {ProductID: "gone"}},
			"by hand, but that product is not in v2", "", 0},
		{"no v2 product of that title", "Gone", nil, "none", "", 0},
	}
	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			pmap := buildMap([]v1Review{v1(func(r *v1Review) { r.ProductTitle = c.title })}, sellers, catalog, c.edited)
			m := pmap["v1p-1"]
			if !strings.HasPrefix(m.How, c.wantHow) || m.ATIN != c.wantATIN || len(m.Candidates) != c.wantCands {
				t.Fatalf("got match %q, atin %q, %d candidates", m.How, m.ATIN, len(m.Candidates))
			}
		})
	}
}

func TestStoreNotInSellers(t *testing.T) {
	pmap := buildMap([]v1Review{v1(func(r *v1Review) { r.StoreID = "other" })}, sellers, catalog, nil)
	if got := pmap["v1p-1"].How; got != "store not in sellers.json" {
		t.Fatalf("got %q", got)
	}
}

func TestNormTitle(t *testing.T) {
	cases := map[string]string{
		"  basmati RICE ":   "basmati rice",
		"Plantain chips!":   "plantain chips",
		"Café  Ñoño (500g)": "cafe nono 500g",
		"ﬁne—Ugu leaves":    "fineugu leaves", // the dash is not ASCII and goes, as in Python
		"":                  "",
	}
	for in, want := range cases {
		if got := normTitle(in); got != want {
			t.Errorf("normTitle(%q) = %q, want %q", in, got, want)
		}
	}
}

func TestInitials(t *testing.T) {
	cases := []struct{ first, last, want string }{
		{"Kemi", "shopper", "Kemi S."},
		{" Ada ", "", "Ada"},
		{"", "", "AfroTransact customer"},
		{"Ọlá", "ọkàn", "Ọlá Ọ."},
	}
	for _, c := range cases {
		if got := initials(c.first, c.last); got != c.want {
			t.Errorf("initials(%q, %q) = %q, want %q", c.first, c.last, got, c.want)
		}
	}
}

func TestAMatchedReviewLandsPublishedWithTheReplyAndRebuildsTheRating(t *testing.T) {
	pmap := buildMap([]v1Review{v1(nil)}, sellers, catalog, nil)
	v, wait := convert(v1(nil), pmap, people, orders, map[string]string{"org_manupa": "Manupa Stores"}, nil)
	if wait != "" {
		t.Fatalf("waits: %s", wait)
	}
	if v.ReviewerName != "Kemi S." || v.OrderNumber != "QFJB771" || v.ReplyBy == nil || *v.ReplyBy != "Manupa Stores" || v.ATIN != "ATBASMATI1" {
		t.Fatalf("got %+v", v)
	}
	if *v.ReplyAt != "2026-06-06T10:00:00+00:00" || v.ProductTitle != "Basmati Rice" || *v.Title != "Tastes like home" {
		t.Fatalf("got %+v", v)
	}
	sql := strings.Join(statements([]review{v}), "\n")
	for _, want := range []string{"'PUBLISHED'", "on conflict do nothing", "insert into product_rating",
		"round(sum(rating)::numeric / count(*), 2)", "'Manupa Stores'"} {
		if !strings.Contains(sql, want) {
			t.Errorf("sql has no %s", want)
		}
	}
	if strings.Contains(sql, "begin;") || strings.Contains(sql, "commit;") {
		t.Error("a batch runs in one transaction: no begin or commit in its statements")
	}
}

func TestConvertTrimsAndDefaults(t *testing.T) {
	pmap := buildMap([]v1Review{v1(nil)}, sellers, catalog, nil)
	long := strings.Repeat("é", 130)
	v, wait := convert(v1(func(r *v1Review) {
		r.Title, r.Body, r.SellerReplyAt = ptr("  "+long+"  "), ptr("   "), nil
	}), pmap, people, orders, map[string]string{}, nil)
	if wait != "" {
		t.Fatalf("waits: %s", wait)
	}
	if len([]rune(*v.Title)) != 120 || v.Body != nil || v.ReplyBy != nil || *v.ReplyAt != "2026-06-05T10:00:00+00:00" {
		t.Fatalf("got title %d chars, body %v, reply by %v, at %v", len([]rune(*v.Title)), v.Body, v.ReplyBy, *v.ReplyAt)
	}
	noReply, _ := convert(v1(func(r *v1Review) { r.SellerReply = ptr(" ") }), pmap, people, orders, map[string]string{"org_manupa": "M"}, nil)
	if noReply.ReplyText != nil || noReply.ReplyBy != nil || noReply.ReplyAt != nil {
		t.Fatalf("an empty reply is no reply: %+v", noReply)
	}
}

func TestWhatCannotLandWaitsWithItsReason(t *testing.T) {
	pmap := buildMap([]v1Review{v1(nil), v1(func(r *v1Review) { r.ProductID, r.ProductTitle = "v1p-2", "Gone" })}, sellers, catalog, nil)
	cases := []struct {
		want    string
		r       v1Review
		already map[key]bool
	}{
		{"not matched", v1(func(r *v1Review) { r.ProductID = "v1p-2" }), nil},
		{"not in v2", v1(func(r *v1Review) { r.UserID = "nobody" }), nil},
		{"no imported order", v1(func(r *v1Review) { r.Orders = []string{"other"} }), nil},
		{"already reviewed", v1(nil), map[key]bool{{basmati, customer}: true}},
		{"not 1 to 5", v1(func(r *v1Review) { r.Rating = ptr(0) }), nil},
		{"not 1 to 5", v1(func(r *v1Review) { r.Rating = nil }), nil},
	}
	for _, c := range cases {
		t.Run(c.want, func(t *testing.T) {
			_, wait := convert(c.r, pmap, people, orders, map[string]string{}, c.already)
			if !strings.Contains(wait, c.want) {
				t.Fatalf("got %q", wait)
			}
		})
	}
}

func TestTwoV1ReviewsOfOneV2ProductTheSecondWaits(t *testing.T) {
	rows := []v1Review{v1(nil), v1(func(r *v1Review) { r.ID, r.ProductID = "rv-2", "v1p-3" })}
	pmap := buildMap(rows, sellers, catalog, nil)
	got := assemble(rows, pmap, people, orders, map[string]string{}, nil)
	if got[0].Review == nil || got[1].Review != nil || !strings.Contains(got[1].Wait, "maps to the same v2 product") {
		t.Fatalf("got %+v", got)
	}
}

func TestPreview(t *testing.T) {
	rows := []v1Review{v1(nil), v1(func(r *v1Review) { r.ID, r.ProductID, r.ProductTitle, r.Rating = "rv-2", "v1p-2", "Gone", ptr(4) })}
	pmap := buildMap(rows, sellers, catalog, nil)
	results := assemble(rows, pmap, people, orders, map[string]string{"org_manupa": "Manupa Stores"}, nil)
	p := buildPreview(rows, pmap, results, people, orders)
	if p.Step != "reviews" || len(p.Batches) != 1 || p.Batches[0].Target != "catalog" || len(p.Batches[0].Statements) != 2 {
		t.Fatalf("got %+v", p.Batches)
	}
	if p.Count(plan.Moves) != 1 || p.Count(plan.Waits) != 1 {
		t.Fatalf("got %d moves, %d waits", p.Count(plan.Moves), p.Count(plan.Waits))
	}
	want := []string{"  basmati RICE  → Basmati Rice", "Kemi S.", "★★★★★", "QFJB771", "yes"}
	if strings.Join(p.Rows[0].Cells, "|") != strings.Join(want, "|") {
		t.Fatalf("got %q", p.Rows[0].Cells)
	}
	if p.Rows[1].Cells[2] != "★★★★☆" || !strings.Contains(p.Rows[1].Reason, "not matched") {
		t.Fatalf("got %+v", p.Rows[1])
	}
	if p.Summary[1].Value != "2 (1 matched to a v2 product)" || p.Summary[4].Tone != "warn" {
		t.Fatalf("got %+v", p.Summary)
	}
	if len(p.Notes) == 0 || !strings.Contains(p.Notes[0], `"Gone"`) {
		t.Fatalf("got notes %q", p.Notes)
	}
}

func TestStars(t *testing.T) {
	cases := []struct {
		r    *int
		want string
	}{{ptr(4), "★★★★☆"}, {ptr(1), "★☆☆☆☆"}, {ptr(7), "7/5"}, {nil, "?/5"}}
	for _, c := range cases {
		if got := stars(c.r); got != c.want {
			t.Errorf("stars = %q, want %q", got, c.want)
		}
	}
}

func TestUndoRebuildsOrDeletesTheRating(t *testing.T) {
	sql := strings.Join(undoStatements([]string{"rv-1", "it's"}), "\n")
	for _, want := range []string{"array['rv-1','it''s']::uuid[]", "delete from product_review", "delete from product_rating",
		"update product_rating", "on commit drop"} {
		if !strings.Contains(sql, want) {
			t.Errorf("undo has no %s", want)
		}
	}
	if !strings.Contains(strings.Join(undoStatements(nil), "\n"), "array[null]::uuid[]") {
		t.Error("no v1 reviews removes nothing")
	}
}

func TestVerification(t *testing.T) {
	reviews := []review{{ID: "a", ProductID: "p", Rating: 5}, {ID: "b", ProductID: "p", Rating: 3}}
	ok := verification(reviews, []string{"p"},
		map[string]storedReview{"a": {5, "PUBLISHED", "p"}, "b": {3, "PUBLISHED", "p"}}, map[string]storedRating{"p": {2, 2}})
	if !ok.OK() {
		t.Fatalf("got %q", ok.Problems)
	}
	bad := verification(reviews, []string{"p"}, map[string]storedReview{"a": {4, "PUBLISHED", "p"}}, map[string]storedRating{"p": {3, 2}})
	if len(bad.Problems) != 3 {
		t.Fatalf("got %q", bad.Problems)
	}
}
