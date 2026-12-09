package httpapi_test

import (
	"net/http"
	"strings"
	"sync"
	"testing"
)

// A developer (platform.developer holds access:admin) removes a role from a person in People, for example the Super Admin
// a migrated v1 admin arrives with, and identity gets the removal with the reason. A role without access:admin cannot.
func TestDeveloperRemovesARoleFromAPerson(t *testing.T) {
	const person = "0b0b0b0b-0000-4000-8000-000000000001"
	var mu sync.Mutex
	var removed []string
	f := &fakePlatform{payoutSt: "REQUESTED"}
	f.override = func(w http.ResponseWriter, r *http.Request, _ map[string]any) bool {
		mu.Lock()
		defer mu.Unlock()
		token := strings.TrimPrefix(r.Header.Get("Authorization"), "Bearer ")
		switch {
		case r.URL.Path == "/v1/me" && token == "developer":
			writeJ(w, 200, map[string]any{"id": "stf-dev", "firstName": "Dami", "lastName": "Developer", "email": "dami@afrotransact.com", "principalType": "STAFF",
				"roles": []string{"platform.developer"}, "permissions": []string{"access:read", "access:admin", "users:read"}})
		case r.URL.Path == "/v1/admin/users/"+person+"/roles/platform.super_admin" && r.Method == http.MethodDelete:
			removed = append(removed, r.URL.Query().Get("reason"))
			writeJ(w, 200, map[string]any{"id": person})
		case r.URL.Path == "/v1/admin/users/"+person:
			writeJ(w, 200, map[string]any{"id": person, "name": "Ayo Admin", "email": "ayo@example.com", "enabled": true, "emailVerified": true, "principalType": "STAFF",
				"roles": []string{"account.customer", "platform.super_admin"}, "effectivePermissions": []string{}})
		default:
			return false
		}
		return true
	}
	do := staffBFF(t, f)
	path := "/v1/staff/resources/users/" + person + "/actions/remove-role"
	body := map[string]any{"values": map[string]any{"roleKey": "platform.super_admin", "reason": "Migrated v1 admin: give the right staff role instead"}}

	if rec := do("support", "POST", path, body); rec.Code != http.StatusForbidden {
		t.Fatalf("customer support removed a role: %d %s", rec.Code, rec.Body.String())
	}
	if rec := do("developer", "POST", path, body); rec.Code != http.StatusOK {
		t.Fatalf("developer remove-role = %d: %s", rec.Code, rec.Body.String())
	}
	mu.Lock()
	defer mu.Unlock()
	if len(removed) != 1 || removed[0] != "Migrated v1 admin: give the right staff role instead" {
		t.Fatalf("identity removals = %v", removed)
	}
}
