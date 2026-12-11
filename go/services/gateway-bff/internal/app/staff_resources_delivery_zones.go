package app

import (
	"context"
	"fmt"
	"net/http"
	"net/url"
	"strconv"
	"strings"

	"github.com/billionairedev24/diaspora-commerce/go/services/gateway-bff/internal/domain"
)

const deliveryZoneOwner = "platform"

// deliveryZonesResource is where AfroTransact says where it is present: the places its delivery collects from. A seller location can switch
// on "AfroTransact collects from here" when it is inside a zone here, or within the pickup radius of one. A zone is a centre and a radius.
func deliveryZonesResource() *staffResource {
	row := func(z jobj) jobj {
		active := "Off"
		if b, _ := z["active"].(bool); b {
			active = "On"
		}
		z["state"] = active
		z["coverage"] = fmt.Sprintf("%s miles around %s", strconv.FormatFloat(num(z, "radiusMiles"), 'f', -1, 64), firstNonEmpty(jstr(z, "centre"), "its centre"))
		return z
	}
	load := func(ctx context.Context, sc staffCtx, q staffQuery) ([]jobj, error) {
		var out struct {
			Zones []jobj `json:"zones"`
		}
		if err := sc.get(ctx, sc.up.Geo, "/v1/zones", url.Values{"type": {"DELIVERY"}}, &out); err != nil {
			return nil, err
		}
		rows := make([]jobj, 0, len(out.Zones))
		for _, z := range out.Zones {
			r := row(z)
			if q.Q == "" || strings.Contains(strings.ToLower(jstr(r, "name")), strings.ToLower(q.Q)) {
				rows = append(rows, r)
			}
		}
		return rows, nil
	}
	get := func(ctx context.Context, sc staffCtx, id string) (jobj, error) {
		rows, err := load(ctx, sc, staffQuery{})
		if err != nil {
			return nil, err
		}
		for _, r := range rows {
			if jstr(r, "id") == id {
				return r, nil
			}
		}
		return nil, domain.NewProblem(http.StatusNotFound, domain.CodeNotFound, "Not found", "No such delivery zone.")
	}
	save := func(ctx context.Context, sc staffCtx, id, name string, lat, lon, radius float64, active bool) (string, error) {
		var saved jobj
		body := jobj{"id": id, "type": "DELIVERY", "ownerId": deliveryZoneOwner, "name": strings.TrimSpace(name), "centerLat": lat, "centerLon": lon,
			"radiusMiles": radius, "active": active}
		if err := sc.post(ctx, sc.up.Geo, "/v1/zones", body, &saved); err != nil {
			return "", err
		}
		return jstr(saved, "id"), nil
	}
	radiusOf := func(v jobj) (float64, error) {
		r, err := strconv.ParseFloat(strings.TrimSpace(vs(v, "radiusMiles")), 64)
		if err != nil || r <= 0 || r > 200 {
			return 0, domain.ValidationProblem(map[string]string{"radiusMiles": "Use a radius between 1 and 200 miles"})
		}
		return r, nil
	}
	yesNo := []domain.FieldOption{{Value: "yes", Label: "On: sellers here can switch AfroTransact collection on"}, {Value: "no", Label: "Off"}}
	return &staffResource{
		key: "delivery-zones", module: "markets", title: "Where AfroTransact delivers", statusKey: "state", searchPlaceholder: "Zone name",
		columns: []domain.Column{col("name", "Place", "strong", 24), col("coverage", "Coverage", "text", 36), col("state", "Collection", "status", 12)},
		facets:  domain.StaffFacets("On", "Off"),
		list:    listAll(load), get: get,
		idOf:       func(o jobj) string { return jstr(o, "id") },
		titleOf:    func(o jobj) string { return jstr(o, "name") },
		subtitleOf: func(o jobj) string { return jstr(o, "coverage") },
		sections: func(o jobj) []domain.DetailSection {
			return []domain.DetailSection{{Title: "Where", Fields: []domain.DetailField{fieldOf("Place", jstr(o, "name"), "text"), fieldOf("Radius (miles)", jstr(o, "radiusMiles"), "text"),
				fieldOf("Collection by AfroTransact", jstr(o, "state"), "text")}}}
		},
		edit: &staffEdit{permission: dispatchPermission,
			form: func(o jobj) domain.Form {
				on := "no"
				if b, _ := o["active"].(bool); b {
					on = "yes"
				}
				return domain.Form{Title: "Edit " + jstr(o, "name"), SubmitLabel: "Save",
					Intro: "Sellers whose location is inside this zone, or within the pickup radius of it, can switch on AfroTransact collection.",
					Fields: []domain.FormField{withValue(withMax(ff("name", "Place", "text", true), 80), jstr(o, "name")),
						withValue(withMax(ff("radiusMiles", "Radius (miles)", "text", true), 6), strconv.FormatFloat(num(o, "radiusMiles"), 'f', -1, 64)),
						withValue(withOptions(ff("active", "Collection", "select", true), yesNo), on)}}
			},
			save: func(ctx context.Context, sc staffCtx, o jobj, v jobj, _ string) error {
				r, err := radiusOf(v)
				if err != nil {
					return err
				}
				_, err = save(ctx, sc, jstr(o, "id"), vs(v, "name"), num(o, "centerLat"), num(o, "centerLon"), r, vs(v, "active") == "yes")
				return err
			}},
		create: &staffCreate{permission: dispatchPermission,
			form: func(context.Context, staffCtx) domain.Form {
				return domain.Form{Title: "Add a place where AfroTransact delivers", SubmitLabel: "Add place",
					Intro: "Type a ZIP code in the place. We find the city and its centre; sellers within the radius of it can switch AfroTransact collection on.",
					Fields: []domain.FormField{withPattern(withMax(ff("zip", "ZIP code", "text", true), 5), "^[0-9]{5}$", "Five digits, like 78626"),
						withValue(withMax(ff("radiusMiles", "Radius (miles)", "text", true), 6), "30")}}
			},
			create: func(ctx context.Context, sc staffCtx, v jobj) (string, error) {
				zip := strings.TrimSpace(vs(v, "zip"))
				if len(zip) != 5 || strings.Trim(zip, "0123456789") != "" {
					return "", domain.ValidationProblem(map[string]string{"zip": "Five digits, like 78626"})
				}
				r, err := radiusOf(v)
				if err != nil {
					return "", err
				}
				var at struct {
					City  string  `json:"city"`
					State string  `json:"state"`
					Lat   float64 `json:"lat"`
					Lon   float64 `json:"lon"`
				}
				if err := sc.get(ctx, sc.up.Geo, "/v1/zip/"+url.PathEscape(zip), nil, &at); err != nil {
					return "", domain.ValidationProblem(map[string]string{"zip": "We could not find that ZIP code"})
				}
				if at.Lat == 0 && at.Lon == 0 {
					return "", domain.ValidationProblem(map[string]string{"zip": "We could not place that ZIP code"})
				}
				return save(ctx, sc, "", strings.TrimSpace(at.City+", "+at.State), at.Lat, at.Lon, r, true)
			}},
		actions: []staffAction{
			{key: "switch-off", label: "Switch collection off", tone: "danger", permission: dispatchPermission, when: inState("On"),
				confirm: "Switch AfroTransact collection off here? Sellers already collected from keep their setting until they next save it.",
				run: func(ctx context.Context, sc staffCtx, o jobj, _ jobj) error {
					_, err := save(ctx, sc, jstr(o, "id"), jstr(o, "name"), num(o, "centerLat"), num(o, "centerLon"), num(o, "radiusMiles"), false)
					return err
				}},
			{key: "switch-on", label: "Switch collection on", tone: "primary", permission: dispatchPermission, when: inState("Off"),
				run: func(ctx context.Context, sc staffCtx, o jobj, _ jobj) error {
					_, err := save(ctx, sc, jstr(o, "id"), jstr(o, "name"), num(o, "centerLat"), num(o, "centerLon"), num(o, "radiusMiles"), true)
					return err
				}},
		},
	}
}
