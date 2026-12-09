package app

import (
	"slices"
	"testing"

	"github.com/billionairedev24/diaspora-commerce/go/services/gateway-bff/internal/domain"
)

// Every table gets the same row menu: Edit when the record has an edit form the staff member may use, then the
// record's allowed actions (not the "more" ones); applications and selling approvals keep their decisions in the sheet.
func TestRowMenuDefaultsToEditAndAllowedActions(t *testing.T) {
	r := &staffResource{
		key: "things", module: "markets",
		edit: &staffEdit{permission: "things:write"},
		actions: []staffAction{
			{key: "end", label: "End", permission: "things:write"},
			{key: "flag", label: "Flag", permission: "things:write", more: true},
			{key: "purge", label: "Delete", permission: "things:purge"},
		},
	}
	sc := staffCtx{access: domain.StaffAccess{Roles: []string{"platform.super_admin"}, Permissions: []string{"things:write"}, Matrix: domain.DefaultPlatformMatrix}}
	var keys []string
	for _, a := range r.rowMenu(sc, jobj{}) {
		keys = append(keys, a.Key)
	}
	if !slices.Equal(keys, []string{"edit", "end"}) {
		t.Fatalf("menu = %v, want edit and end (flag is a more action, delete needs another permission)", keys)
	}
	ro := staffCtx{access: domain.StaffAccess{Roles: []string{"platform.auditor"}, Permissions: []string{}, Matrix: domain.DefaultPlatformMatrix}}
	if got := r.rowMenu(ro, jobj{}); len(got) != 0 {
		t.Fatalf("a read-only member got %v", got)
	}
	r.noRowMenu = true
	if got := r.rowMenu(sc, jobj{}); len(got) != 0 {
		t.Fatalf("noRowMenu table got %v", got)
	}
}
