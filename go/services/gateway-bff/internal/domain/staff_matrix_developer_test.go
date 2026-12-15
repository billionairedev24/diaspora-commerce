package domain

import "testing"

func TestDeveloperDefaultMatrixOpensEveryStaffModule(t *testing.T) {
	access := StaffAccess{
		Roles:       []string{"platform.developer"},
		Matrix:      DefaultPlatformMatrix,
		Permissions: []string{"users:read", PermNotificationsRead, PermNotificationsTemplatesWrite, PermPlansManage, PermSellerBilling, PermApplicationsReview, PermQuotesView, PermTaxRead},
	}
	for _, g := range StaffNav {
		for _, m := range g.Modules {
			key := m.Key
			if key == "" || key == IdentityModule { // Identity & access follows the identity:admin permission (Super Admin), not the matrix
				continue
			}
			if lv := access.Level(key); lv == LevelNone {
				t.Errorf("developer should see module %q; got NONE", key)
			}
		}
	}
	if lv := access.Level("marketing"); lv != LevelEdit {
		t.Fatalf("developer marketing level: want EDIT for coupon fixes, got %q", lv)
	}
	// People > Remove role (and Add roles) for a developer: identity V56 sets the same level.
	if !access.Allows("rbac", LevelEdit) {
		t.Fatalf("developer Users & roles level: want EDIT to remove roles, got %q", access.Level("rbac"))
	}
}

func TestDeveloperToolsAreForDevelopersOnly(t *testing.T) {
	for _, role := range []string{"platform.super_admin", "platform.product_owner", "platform.auditor", "platform.operations_manager"} {
		a := StaffAccess{Roles: []string{role}, Matrix: DefaultPlatformMatrix}
		if got := a.Level("dev"); got != LevelNone {
			t.Errorf("%s sees the developer tools at %s", role, got)
		}
	}
	a := StaffAccess{Roles: []string{"platform.super_admin", "platform.developer"}, Matrix: DefaultPlatformMatrix}
	if got := a.Level("dev"); got != LevelFull {
		t.Errorf("a developer has %s on the developer tools, want FULL", got)
	}
}
