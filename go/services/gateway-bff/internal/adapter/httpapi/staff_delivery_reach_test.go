package httpapi_test

import (
	"net/http"
	"net/http/httptest"
	"testing"
)

// Settings > Markets & locations: how far AfroTransact goes is set on the places of the tree (a state that covers every city, a listed city),
// never typed into a table of zones; saving it writes geo's delivery zones, clearing it switches them off.
func TestStaffDeliveryReach(t *testing.T) {
	f := &fakePlatform{payoutSt: "REQUESTED"}
	centres := []any{map[string]any{"id": "HOU-FC1", "name": "Houston FC", "kind": "FULFILMENT_CENTRE", "lat": 29.76, "lon": -95.36, "active": true}}
	f.override = func(w http.ResponseWriter, r *http.Request, _ map[string]any) bool {
		if r.URL.Path == "/v1/centres" {
			writeJ(w, 200, centres)
			return true
		}
		return false
	}
	raw := staffBFF(t, f)
	do := func(method, path string, body any, want int) *httptest.ResponseRecorder {
		t.Helper()
		rec := raw("admin", method, path, body)
		if rec.Code != want {
			t.Fatalf("%s %s = %d, want %d: %s", method, path, rec.Code, want, rec.Body.String())
		}
		return rec
	}
	rows := jsonOf(t, do("GET", "/v1/staff/resources/delivery-reach", nil, 200))["rows"].([]any)
	byID := map[string]map[string]any{}
	for _, r := range rows {
		m := r.(map[string]any)
		byID[m["id"].(string)] = m["cells"].(map[string]any)
	}
	if byID["state:US:TX"]["place"] != "Texas · every city" || byID["city:US:TX:Houston"]["place"] != "Houston, TX" {
		t.Fatalf("rows come from the tree: %v", byID)
	}
	if byID["zone:zone-austin"]["place"] != "Austin, TX" {
		t.Fatalf("a zone made before keeps showing: %v", byID)
	}

	// A city: its own distance from its centre, one zone with a stable id; a bad distance is refused.
	do("PATCH", "/v1/staff/resources/delivery-reach/"+"city:US:TX:Houston", map[string]any{"values": map[string]any{"miles": "25"}}, 200)
	z := f.bodies["POST /v1/zones"]
	if z["type"] != "DELIVERY" || z["radiusMiles"].(float64) != 25 || z["active"] != true || z["name"] != "Houston, TX" || z["centerLat"].(float64) != 29.76 {
		t.Fatalf("city zone = %v", z)
	}
	first := z["id"]
	do("PATCH", "/v1/staff/resources/delivery-reach/"+"city:US:TX:Houston", map[string]any{"values": map[string]any{"miles": "30"}}, 200)
	if again := f.bodies["POST /v1/zones"]; again["id"] != first {
		t.Fatalf("the same place saves over the same zone: %v vs %v", again["id"], first)
	}
	do("PATCH", "/v1/staff/resources/delivery-reach/"+"city:US:TX:Houston", map[string]any{"values": map[string]any{"miles": "900"}}, 422)
	do("PATCH", "/v1/staff/resources/delivery-reach/"+"city:US:TX:Houston", map[string]any{"values": map[string]any{"miles": "abc"}}, 422)

	// A state that covers every city is measured from our fulfilment centres: one zone per centre, as wide as the distance.
	do("PATCH", "/v1/staff/resources/delivery-reach/"+"state:US:TX", map[string]any{"values": map[string]any{"miles": "70"}}, 200)
	st := f.bodies["POST /v1/zones"]
	if st["radiusMiles"].(float64) != 70 || st["active"] != true || st["centerLat"].(float64) != 29.76 || st["name"] != "Texas" || st["ownerId"] != "reach:state" {
		t.Fatalf("state zone = %v", st)
	}
	// With no centre there is nowhere to measure from: saying so beats saving nothing.
	centres = nil
	do("PATCH", "/v1/staff/resources/delivery-reach/"+"state:US:TX", map[string]any{"values": map[string]any{"miles": "70"}}, 422)

	// Empty switches it off.
	do("PATCH", "/v1/staff/resources/delivery-reach/"+"city:US:TX:Houston", map[string]any{"values": map[string]any{"miles": ""}}, 200)
	if off := f.bodies["POST /v1/zones"]; off["active"] != false {
		t.Fatalf("cleared = %v", off)
	}
}
