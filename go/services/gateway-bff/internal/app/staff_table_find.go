package app

import (
	"context"
	"net/url"
	"strconv"
	"strings"
)

// A resource that finds in its own database gets the search words and the sort. Names live in other services, so the
// words are also turned into the ids behind them: a claim is then found by its customer's or seller's name.

// tableFind fills the search of a request for a resource that finds.
func tableFind(ctx context.Context, sc staffCtx, r *staffResource, q staffQuery) staffQuery {
	if r.also != nil && strings.TrimSpace(q.Q) != "" {
		q.Also = r.also(ctx, sc, strings.TrimSpace(q.Q))
	}
	return q
}

// findParams puts the search on an upstream request.
func findParams(q staffQuery, v url.Values) {
	if q.Q != "" {
		v.Set("q", q.Q)
	}
	if q.Sort != "" {
		v.Set("sort", q.Sort)
	}
	for _, id := range q.Also {
		v.Add("also", id)
	}
}

// findByWords is the extra of a listPaged table that finds.
func findByWords(q staffQuery, v url.Values) { findParams(q, v) }

const peopleSearchMax = 50

// peopleIDs are the ids of the people whose name or email contains the text. A caller identity refuses finds none.
func peopleIDs(ctx context.Context, sc staffCtx, text string) []string {
	var p jobj
	if err := sc.get(ctx, sc.up.Identity, "/v1/admin/users", url.Values{"q": {text}, "size": {"50"}}, &p); err != nil {
		return nil
	}
	var ids []string
	for _, u := range objs(p, "items") {
		if id := jstr(u, "id"); id != "" && len(ids) < peopleSearchMax {
			ids = append(ids, id)
		}
	}
	return ids
}

// peopleAndSellerIDs is for tables that show both.
func peopleAndSellerIDs(ctx context.Context, sc staffCtx, text string) []string {
	return append(peopleIDs(ctx, sc, text), sc.names.orgIDsNamed(ctx, sc, text)...)
}

// returnsPageMax is one less than the most tax-returns answers in one call: the extra row says there is another page.
const returnsPageMax = 199

// listByOffset calls an upstream that returns a bare array and takes limit and offset (the cursor is the offset).
func listByOffset(path string, upstream func(staffCtx) staffUp) func(context.Context, staffCtx, staffQuery) (staffList, error) {
	return func(ctx context.Context, sc staffCtx, q staffQuery) (staffList, error) {
		offset, _ := strconv.Atoi(q.Cursor)
		size := min(q.Size, returnsPageMax)
		v := url.Values{"limit": {strconv.Itoa(size + 1)}, "offset": {strconv.Itoa(offset)}}
		if q.Status != "" {
			v.Set("status", q.Status)
		}
		findParams(q, v)
		var raw any
		if err := sc.get(ctx, upstream(sc), path, v, &raw); err != nil {
			return staffList{}, err
		}
		items := jpage(raw).items
		out := staffList{items: items}
		if len(items) > size {
			next := strconv.Itoa(offset + size)
			out = staffList{items: items[:size], next: &next}
		}
		return out, nil
	}
}
