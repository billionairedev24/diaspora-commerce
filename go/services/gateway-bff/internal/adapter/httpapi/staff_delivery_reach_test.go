package httpapi_test

import (
	"net/http/httptest"
	"testing"
)

// Settings > Markets & locations: how far AfroTransact goes is set on the places of the tree (a state that covers every city, a listed city),
// never typed into a table of zones; saving it writes geo's delivery zones, clearing it switches them off.
func TestStaffDeliveryReach(t *testing.T) {
	f := &fakePlatform{payoutSt: "REQUESTED"}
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

	// A state that covers every city: one number, measured from where the order starts (the seller's address); no depots needed.
	do("PATCH", "/v1/staff/resources/delivery-reach/"+"state:US:TX", map[string]any{"values": map[string]any{"miles": "70"}}, 200)
	st := f.bodies["POST /v1/zones"]
	if st["radiusMiles"].(float64) != 70 || st["active"] != true || st["type"] != "SERVICE_AREA" || st["name"] != "US:TX" || st["ownerId"] != "reach:state" {
		t.Fatalf("state zone = %v", st)
	}
	do("PATCH", "/v1/staff/resources/delivery-reach/"+"state:US:TX", map[string]any{"values": map[string]any{"miles": ""}}, 200)
	if off := f.bodies["POST /v1/zones"]; off["active"] != false || off["id"] != st["id"] {
		t.Fatalf("state cleared = %v", off)
	}

	// Empty switches it off.
	do("PATCH", "/v1/staff/resources/delivery-reach/"+"city:US:TX:Houston", map[string]any{"values": map[string]any{"miles": ""}}, 200)
	if off := f.bodies["POST /v1/zones"]; off["active"] != false {
		t.Fatalf("cleared = %v", off)
	}
}

func TestStaffGeoZonesDeveloperOnly(t *testing.T) {
	f := &fakePlatform{payoutSt: "REQUESTED"}
	raw := staffBFF(t, f)

	// Non-developer admin cannot list, inspect, or delete raw geo zones.
	if res := raw("admin", "GET", "/v1/staff/resources/geo-zones", nil); res.Code != 403 {
		t.Fatalf("non-developer GET geo-zones = %d, want 403: %s", res.Code, res.Body.String())
	}
	if res := raw("admin", "POST", "/v1/staff/resources/geo-zones/zone-austin/actions/delete", map[string]any{}); res.Code != 403 {
		t.Fatalf("non-developer DELETE geo-zones = %d, want 403: %s", res.Code, res.Body.String())
	}

	// Developer lists all geo zones and can deactivate / delete them.
	list := raw("developer", "GET", "/v1/staff/resources/geo-zones", nil)
	if list.Code != 200 {
		t.Fatalf("developer GET geo-zones = %d: %s", list.Code, list.Body.String())
	}
	rows := jsonOf(t, list)["rows"].([]any)
	if len(rows) == 0 || rows[0].(map[string]any)["id"] != "zone-austin" {
		t.Fatalf("expected zone-austin in geo-zones rows, got %v", rows)
	}

	deact := raw("developer", "POST", "/v1/staff/resources/geo-zones/zone-austin/actions/deactivate", map[string]any{})
	if deact.Code != 200 {
		t.Fatalf("developer deactivate = %d: %s", deact.Code, deact.Body.String())
	}
	if f.bodies["POST /v1/zones"]["active"] != false {
		t.Fatalf("expected deactivated zone body active=false, got %v", f.bodies["POST /v1/zones"])
	}

	del := raw("developer", "POST", "/v1/staff/resources/geo-zones/zone-austin/actions/delete", map[string]any{})
	if del.Code != 200 {
		t.Fatalf("developer delete = %d: %s", del.Code, del.Body.String())
	}
}
