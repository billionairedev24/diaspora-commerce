package app

import (
	"context"
	"crypto/sha1" //nolint:gosec // an id derived from a name, not a secret
	"fmt"
	"net/http"
	"net/url"
	"sort"
	"strconv"
	"strings"

	"github.com/billionairedev24/diaspora-commerce/go/services/gateway-bff/internal/domain"
)

// Delivery reach: how far AfroTransact goes, set where the places are (Settings > Markets & locations), not in a table of its own.
//
//   - A state that covers every city: one distance from AfroTransact's depots (its fulfilment centres and hubs).
//   - A listed city: its own distance from that city.
//
// The engine underneath is geo's DELIVERY zones (shoppers' "too far" check and sellers' "AfroTransact collects from here" both read them);
// each place owns the zones it makes, named by the place, so saving a distance never makes a duplicate and clearing it switches them off.
const (
	reachOwnerState  = "reach:state"
	reachOwnerCity   = "reach:city"
	reachDefaultHint = "Most places use 50 miles."
	reachMaxMiles    = 200
)

// reachID is a stable UUID for a place's zone (geo ids are UUIDs): the same place always saves over the same zone.
func reachID(parts ...string) string {
	h := sha1.Sum([]byte("afrotransact-reach|" + strings.ToLower(strings.Join(parts, "|")))) //nolint:gosec
	b := h[:16]
	b[6] = (b[6] & 0x0f) | 0x50
	b[8] = (b[8] & 0x3f) | 0x80
	return fmt.Sprintf("%x-%x-%x-%x-%x", b[0:4], b[4:6], b[6:8], b[8:10], b[10:16])
}

type reachZone struct {
	ID          string  `json:"id"`
	OwnerID     string  `json:"ownerId"`
	Name        string  `json:"name"`
	RadiusMiles float64 `json:"radiusMiles"`
	CenterLat   float64 `json:"centerLat"`
	CenterLon   float64 `json:"centerLon"`
	Active      bool    `json:"active"`
}

func (s staffCtx) reachZones(ctx context.Context) ([]reachZone, error) {
	var out struct {
		Zones []reachZone `json:"zones"`
	}
	if err := s.get(ctx, s.up.Geo, "/v1/zones", url.Values{"type": {"DELIVERY"}}, &out); err != nil {
		return nil, err
	}
	return out.Zones, nil
}

// reachRow is one place of the tree with the distance now set for it (0 = none).
type reachRow struct {
	key, kind, place, from string
	country, state, city   string
	miles                  float64
}

// reachRows lists the live places of the Markets tree and the distance set for each, then any older zone that is not tied to a place.
func reachRows(ctx context.Context, sc staffCtx) ([]jobj, error) {
	var tree []any
	if err := sc.get(ctx, sc.up.Content, marketsDraftPath, nil, &tree); err != nil {
		return nil, err
	}
	zones, err := sc.reachZones(ctx)
	if err != nil {
		return nil, err
	}
	milesOf := map[string]float64{}
	known := map[string]bool{}
	for _, z := range zones {
		known[z.ID] = true
		if z.Active && z.RadiusMiles > milesOf[z.OwnerID+"|"+z.Name] {
			milesOf[z.OwnerID+"|"+z.Name] = z.RadiusMiles
		}
	}
	rows := []jobj{}
	add := func(r reachRow) {
		miles := ""
		if r.miles > 0 {
			miles = strconv.FormatFloat(r.miles, 'f', -1, 64)
		}
		status := "Not set"
		if r.miles > 0 {
			status = "Set"
		}
		rows = append(rows, jobj{"id": r.key, "kind": r.kind, "place": r.place, "from": r.from, "miles": miles, "state": status, "country": r.country, "regionCode": r.state,
			"city": r.city})
	}
	for _, c := range tree {
		summary, _ := c.(map[string]any)
		cc := jstr(summary, "code")
		if cc == "" || num(summary, "liveRegions") == 0 {
			continue
		}
		var country jobj
		if err := sc.get(ctx, sc.up.Content, marketsDraftPath+"/"+url.PathEscape(cc), nil, &country); err != nil {
			return nil, err
		}
		for _, region := range objs(country, "regions") {
			if jstr(region, "status") != "LIVE" {
				continue
			}
			code, name := jstr(region, "code"), jstr(region, "name")
			if boolean(region, "everyCity") {
				add(reachRow{key: "state:" + cc + ":" + code, kind: "State", place: name + " · every city", from: "our depots", country: cc, state: code,
					miles: milesOf[reachOwnerState+"|"+name]})
			}
			for _, city := range objs(region, "cities") {
				if jstr(city, "status") != "LIVE" {
					continue
				}
				label := jstr(city, "name") + ", " + code
				add(reachRow{key: "city:" + cc + ":" + code + ":" + jstr(city, "name"), kind: "City", place: label, from: "the city centre", country: cc, state: code,
					city: jstr(city, "name"), miles: milesOf[reachOwnerCity+"|"+label]})
			}
		}
	}
	// Zones made before reach lived in the tree stay visible so nothing keeps covering a place unseen.
	for _, z := range zones {
		if strings.HasPrefix(z.OwnerID, "reach:") {
			continue
		}
		status := "Not set"
		miles := ""
		if z.Active {
			status, miles = "Set", strconv.FormatFloat(z.RadiusMiles, 'f', -1, 64)
		}
		rows = append(rows, jobj{"id": "zone:" + z.ID, "kind": "Older setup", "place": z.Name, "from": "its centre", "miles": miles, "state": status})
	}
	sort.SliceStable(rows, func(i, j int) bool {
		return jstr(rows[i], "kind")+jstr(rows[i], "place") < jstr(rows[j], "kind")+jstr(rows[j], "place")
	})
	return rows, nil
}

// depotCentres are the points a state's distance is measured from: AfroTransact's own active fulfilment centres, hubs and warehouses (Delivery
// dispatch), placed by their coordinates, else by their ZIP.
func depotCentres(ctx context.Context, sc staffCtx) ([][3]string, error) {
	var centres []jobj
	if err := sc.get(ctx, sc.up.Fulfilment, "/v1/centres", nil, &centres); err != nil {
		return nil, err
	}
	out := [][3]string{}
	for _, l := range centres {
		if active, ok := l["active"].(bool); ok && !active {
			continue
		}
		lat, lng := num(l, "lat"), num(l, "lon")
		if lat == 0 && lng == 0 {
			zip := strings.TrimSpace(jstr(l, "postalCode"))
			if len(zip) < 5 {
				continue
			}
			var z struct {
				Lat float64 `json:"lat"`
				Lon float64 `json:"lon"`
			}
			if sc.get(ctx, sc.up.Geo, "/v1/zip/"+url.PathEscape(zip[:5]), nil, &z) != nil || (z.Lat == 0 && z.Lon == 0) {
				continue
			}
			lat, lng = z.Lat, z.Lon
		}
		out = append(out, [3]string{jstr(l, "id"), strconv.FormatFloat(lat, 'f', 6, 64), strconv.FormatFloat(lng, 'f', 6, 64)})
	}
	return out, nil
}

// cityCentre is the middle of a city: geo's ZIP table knows each city's ZIPs and the representative one.
func cityCentre(ctx context.Context, sc staffCtx, city, state string) (float64, float64, error) {
	var by struct {
		Zip string `json:"zip"`
	}
	notFound := domain.ValidationProblem(map[string]string{"miles": "We can't place " + city + ", " + state + " on the map yet"})
	if err := sc.get(ctx, sc.up.Geo, "/v1/zips/by-city", url.Values{"city": {city}, "state": {state}}, &by); err != nil || by.Zip == "" {
		return 0, 0, notFound
	}
	var z struct {
		Lat float64 `json:"lat"`
		Lon float64 `json:"lon"`
	}
	if err := sc.get(ctx, sc.up.Geo, "/v1/zip/"+url.PathEscape(by.Zip), nil, &z); err != nil || (z.Lat == 0 && z.Lon == 0) {
		return 0, 0, notFound
	}
	return z.Lat, z.Lon, nil
}

func (s staffCtx) saveZone(ctx context.Context, id, owner, name string, lat, lon, miles float64, active bool) error {
	return s.post(ctx, s.up.Geo, "/v1/zones", jobj{"id": id, "type": "DELIVERY", "ownerId": owner, "name": name, "centerLat": lat, "centerLon": lon, "radiusMiles": miles,
		"active": active}, nil)
}

// setReach saves the distance for one place; 0 switches its zones off.
func setReach(ctx context.Context, sc staffCtx, row jobj, miles float64) error {
	id := jstr(row, "id")
	active := miles > 0
	radius := miles
	if radius <= 0 {
		radius = 1 // a switched-off zone keeps a valid shape
	}
	switch {
	case strings.HasPrefix(id, "zone:"):
		zones, err := sc.reachZones(ctx)
		if err != nil {
			return err
		}
		for _, z := range zones {
			if "zone:"+z.ID == id {
				return sc.saveZone(ctx, z.ID, z.OwnerID, z.Name, z.CenterLat, z.CenterLon, radius, active)
			}
		}
		return domain.NewProblem(http.StatusNotFound, domain.CodeNotFound, "Not found", "No such place.")
	case jstr(row, "kind") == "City":
		city, state, country := jstr(row, "city"), jstr(row, "regionCode"), jstr(row, "country")
		lat, lon, err := cityCentre(ctx, sc, city, state)
		if err != nil {
			return err
		}
		return sc.saveZone(ctx, reachID("city", country, state, city), reachOwnerCity, city+", "+state, lat, lon, radius, active)
	default:
		state, country := jstr(row, "regionCode"), jstr(row, "country")
		name := strings.TrimSuffix(jstr(row, "place"), " · every city")
		depots, err := depotCentres(ctx, sc)
		if err != nil {
			return err
		}
		if len(depots) == 0 && active {
			return domain.ValidationProblem(map[string]string{"miles": "A state-wide distance is not available yet. Open a city under this state and set its distance there"})
		}
		saved := map[string]bool{}
		if active {
			for _, d := range depots {
				lat, _ := strconv.ParseFloat(d[1], 64)
				lon, _ := strconv.ParseFloat(d[2], 64)
				zid := reachID("state", country, state, d[0])
				if err := sc.saveZone(ctx, zid, reachOwnerState, name, lat, lon, radius, true); err != nil {
					return err
				}
				saved[zid] = true
			}
		}
		// Whatever else this state had (a centre that was removed, or all of it when the distance is cleared) is switched off.
		zones, err := sc.reachZones(ctx)
		if err != nil {
			return err
		}
		for _, z := range zones {
			if z.OwnerID == reachOwnerState && z.Name == name && z.Active && !saved[z.ID] {
				if err := sc.saveZone(ctx, z.ID, z.OwnerID, z.Name, z.CenterLat, z.CenterLon, z.RadiusMiles, false); err != nil {
					return err
				}
			}
		}
		return nil
	}
}

func deliveryReachResource() *staffResource {
	load := func(ctx context.Context, sc staffCtx, q staffQuery) ([]jobj, error) {
		rows, err := reachRows(ctx, sc)
		if err != nil {
			return nil, err
		}
		if q.Q == "" {
			return rows, nil
		}
		out := rows[:0:0]
		for _, r := range rows {
			if strings.Contains(strings.ToLower(jstr(r, "place")), strings.ToLower(q.Q)) {
				out = append(out, r)
			}
		}
		return out, nil
	}
	get := func(ctx context.Context, sc staffCtx, id string) (jobj, error) {
		rows, err := reachRows(ctx, sc)
		if err != nil {
			return nil, err
		}
		for _, r := range rows {
			if jstr(r, "id") == id {
				return r, nil
			}
		}
		return nil, domain.NewProblem(http.StatusNotFound, domain.CodeNotFound, "Not found", "No such place.")
	}
	return &staffResource{
		key: "delivery-reach", module: "markets", title: "How far AfroTransact goes", statusKey: "state", searchPlaceholder: "Place",
		columns: []domain.Column{col("place", "Place", "strong", 28), col("miles", "Miles", "number", 10), col("from", "Measured from", "text", 20), col("state", "Reach", "status", 10)},
		facets:  domain.StaffFacets("Set", "Not set"),
		list:    listAll(load), get: get,
		idOf:       func(o jobj) string { return jstr(o, "id") },
		titleOf:    func(o jobj) string { return jstr(o, "place") },
		subtitleOf: func(o jobj) string { return firstNonEmpty(jstr(o, "miles"), "No") + " miles from " + jstr(o, "from") },
		sections: func(o jobj) []domain.DetailSection {
			return []domain.DetailSection{{Title: "Reach", Fields: []domain.DetailField{fieldOf("Place", jstr(o, "place"), "text"), fieldOf("Miles", firstNonEmpty(jstr(o, "miles"), "Not set"), "text"),
				fieldOf("Measured from", jstr(o, "from"), "text")}}}
		},
		edit: &staffEdit{permission: permMarketsEdit,
			form: func(o jobj) domain.Form {
				return domain.Form{Title: "How far we go: " + jstr(o, "place"), SubmitLabel: "Save",
					Intro:  "AfroTransact delivers and collects up to this many miles from " + jstr(o, "from") + ". Beyond it a shopper is offered a quote or a call. Leave it empty for no reach. " + reachDefaultHint,
					Fields: []domain.FormField{withValue(withMax(ff("miles", "Miles", "text", false), 3), jstr(o, "miles"))}}
			},
			save: func(ctx context.Context, sc staffCtx, o jobj, v jobj, _ string) error {
				raw := strings.TrimSpace(vs(v, "miles"))
				miles := 0.0
				if raw != "" {
					m, err := strconv.ParseFloat(raw, 64)
					if err != nil || m < 1 || m > reachMaxMiles {
						return domain.ValidationProblem(map[string]string{"miles": "Use a whole number of miles from 1 to 200, or leave it empty"})
					}
					miles = float64(int(m))
				}
				return setReach(ctx, sc, o, miles)
			}},
	}
}
