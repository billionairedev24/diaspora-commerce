package httpapi

import (
	"strings"
	"testing"

	"github.com/getkin/kin-openapi/openapi3"

	"github.com/billionairedev24/diaspora-commerce/go/services/gateway-bff/internal/app"
)

// Every automatic payout operation the BFF serves is in the staff contract, and the contract names nothing more.
func TestStaffPayoutOpsMatchTheContract(t *testing.T) {
	doc, err := openapi3.NewLoader().LoadFromFile("../../../api/openapi-staff.yaml")
	if err != nil {
		t.Fatal(err)
	}
	documented := map[string]bool{}
	for path, item := range doc.Paths.Map() {
		for method, op := range item.Operations() {
			if len(op.Tags) > 0 && op.Tags[0] == "Payouts" {
				documented[strings.ToUpper(method)+" "+path] = true
			}
		}
	}
	for _, op := range app.StaffPayoutOps {
		if !documented[op.Route] {
			t.Errorf("%s is served but not in the contract", op.Route)
		}
		delete(documented, op.Route)
	}
	for route := range documented {
		t.Errorf("%s is in the contract but not served", route)
	}
}
