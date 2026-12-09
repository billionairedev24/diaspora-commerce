package app

import (
	"testing"

	"github.com/billionairedev24/diaspora-commerce/go/services/gateway-bff/internal/domain"
	"github.com/billionairedev24/diaspora-commerce/go/services/gateway-bff/internal/port"
)

// The staff product builder acts as AfroTransact Retail for staff holding catalog:retail, and refuses everyone else.
func TestRetailStaffContextActsAsAfroTransactRetailOnlyWithCatalogRetail(t *testing.T) {
	r := newResolver(SellerDeps{RetailStaffOrg: "org_afrotransact_retail"})

	sc, err := r.retailStaffContext(port.Member{ID: "staff-1", Permissions: []string{"inventory:read", RetailPermission}})
	if err != nil {
		t.Fatalf("staff with catalog:retail: %v", err)
	}
	if sc.org.ID != "org_afrotransact_retail" || !sc.approved || sc.kind() != domain.OrgKindSeller {
		t.Fatalf("context = %+v", sc.org)
	}
	if !sc.access.Allows("listings", domain.LevelEdit) {
		t.Fatal("the builder needs listings edit")
	}

	if _, err := r.retailStaffContext(port.Member{ID: "staff-2", Permissions: []string{"inventory:read"}}); err == nil {
		t.Fatal("staff without catalog:retail must be refused")
	}
	// A seller member never acts as AfroTransact Retail, whatever organisation it belongs to.
	if _, err := r.retailStaffContext(port.Member{ID: "u1", OrgID: "org_lagos", Orgs: []port.MemberOrg{{ID: "org_lagos", Kind: "SELLER"}}}); err == nil {
		t.Fatal("a seller member must be refused")
	}
}
