package app

import (
	"context"
	"net/url"
	"strconv"
	"strings"

	"github.com/billionairedev24/diaspora-commerce/go/services/gateway-bff/internal/domain"
)

// withListing adds the product behind a moderation item (when it has one) so the sheet shows what a reviewer needs: the photos, what the seller
// wrote and why the listing is waiting. Best effort: an item still opens when the catalog does not answer.
func withListing(next func(context.Context, staffCtx, string) (jobj, error)) func(context.Context, staffCtx, string) (jobj, error) {
	return func(ctx context.Context, sc staffCtx, id string) (jobj, error) {
		o, err := next(ctx, sc, id)
		if err != nil || o == nil {
			return o, err
		}
		pid := jstr(o, "productId")
		if pid == "" || sc.up.Catalog == nil {
			return o, nil
		}
		var p jobj
		if sc.get(ctx, sc.up.Catalog, "/v1/products/"+url.PathEscape(pid), nil, &p) == nil && p != nil {
			o["listing"] = p
		}
		return o, nil
	}
}

// listingSections is what a reviewer reads first: the photos, the listing itself and, in plain words, why it is in the queue.
func listingSections(o jobj) []domain.DetailSection {
	p, _ := o["listing"].(map[string]any)
	secs := []domain.DetailSection{}
	photos := domain.DetailSection{Title: "Photos", Fields: []domain.DetailField{}}
	for i, img := range objs(p, "images") {
		if u := jstr(img, "url"); strings.HasPrefix(u, "https://") || strings.HasPrefix(u, "http://") {
			photos.Fields = append(photos.Fields, domain.DetailField{Label: "Photo " + strconv.Itoa(i+1), Value: u, Kind: "image"})
		}
	}
	if len(photos.Fields) == 0 {
		photos.Fields = append(photos.Fields, fieldOf("Photos", "None are visible yet: a photo may still be checked", "text"))
	}
	secs = append(secs, photos)

	listing := domain.DetailSection{Title: "The listing", Fields: []domain.DetailField{fieldOf("Title", firstNonEmpty(jstr(p, "title"), jstr(o, "title")), "text")}}
	add := func(label, value, kind string) {
		if strings.TrimSpace(value) != "" {
			listing.Fields = append(listing.Fields, fieldOf(label, value, kind))
		}
	}
	add("Seller", firstNonEmpty(jstr(o, "sellerOrgName"), jstr(p, "ownerOrgName")), "text")
	add("Type", domain.Humanize(firstNonEmpty(jstr(p, "productTypeCode"), jstr(o, "productTypeCode"))), "text")
	add("Brand", firstNonEmpty(jstr(p, "attributes.brand"), jstr(p, "brand")), "text")
	add("Description", firstNonEmpty(jstr(p, "attributes.description"), jstr(p, "description")), "text")
	if vs := objs(p, "variants"); len(vs) > 0 {
		lo, hi := num(vs[0], "priceMinor"), num(vs[0], "priceMinor")
		for _, v := range vs {
			if x := num(v, "priceMinor"); x < lo {
				lo = x
			} else if x > hi {
				hi = x
			}
		}
		add("Price", moneyRange(lo, hi), "text")
		add("Variants", strconv.Itoa(len(vs)), "text")
	}
	secs = append(secs, listing)

	why := reviewReason(o, p)
	secs = append(secs, domain.DetailSection{Title: "Why it is here", Fields: []domain.DetailField{fieldOf("Reason", why, "text")}})
	return secs
}

func moneyRange(lo, hi float64) string {
	f := func(m float64) string { return "$" + strconv.FormatFloat(m/100, 'f', 2, 64) }
	if lo == hi {
		return f(lo)
	}
	return f(lo) + " to " + f(hi)
}

// reviewReason says in plain words why a listing is waiting: the catalog's own note when it has one, else what the item is.
func reviewReason(o, p jobj) string {
	note := strings.TrimSpace(jstr(p, "moderationNote"))
	switch {
	case note == domainTaxHold:
		return "Its tax details are still being checked. It goes live by itself once they are clear; you do not need to act unless it stays here."
	case note == domainImageHold:
		return "One of its photos is being checked. It goes live by itself once the photo is cleared."
	case note != "":
		return note
	}
	if t := jstr(o, "triage.summary"); t != "" {
		return "AI hint: " + t
	}
	switch jstr(o, "type") {
	case "FLAGGED_LISTING":
		return "A shopper or a rule flagged this live listing."
	}
	return "A new listing waits for a person's look before it goes live: its category is set to be reviewed, or a check (tax or photo) has not finished."
}

const (
	domainTaxHold   = "We are checking the tax details for this item."
	domainImageHold = "We are checking your photo."
)
