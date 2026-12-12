package app

import "testing"

// A pickup order's email says pickup, shows no "Delivering to" address, and a zero tax is $0.00 (only the delivery row says Free).
func TestPickupOrderEmailWording(t *testing.T) {
	d := map[string]any{
		"currency": "USD", "itemsMinor": float64(8100), "shippingMinor": float64(0), "taxMinor": float64(0), "totalMinor": float64(8100),
		"shipToName": "Samuel", "shipToLine1": "214 Westinghouse Rd", "shipToCity": "Georgetown", "shipToState": "TX", "shipToPostalCode": "78626",
		"shipments": []any{map[string]any{"deliveryMethod": "PICKUP", "sellerName": "Ope Stores", "promisedBy": "2026-12-14"}},
	}
	if label, _ := packageLabel(d["shipments"].([]any)[0].(map[string]any)); label != "Pickup from Ope Stores" {
		t.Fatalf("label = %q", label)
	}
	if got := orderShipTo(d)["name"]; got != "" {
		t.Fatalf("a pickup-only order shows no delivery address, got %v", got)
	}
	rows := orderTotals(d)["rows"].([]any)
	values := map[string]string{}
	for _, r := range rows {
		m := r.(map[string]any)
		values[m["label"].(string)], _ = m["value"].(string)
	}
	if values["Delivery"] != "Free" || values["Tax"] != "$0.00" {
		t.Fatalf("totals = %v", values)
	}
	d["shipments"] = append(d["shipments"].([]any), map[string]any{"deliveryMethod": "AFROTRANSACT_DELIVERY", "sellerName": "Ope Stores"})
	if got := orderShipTo(d)["name"]; got == "" {
		t.Fatal("a mixed order keeps its delivery address")
	}
}
