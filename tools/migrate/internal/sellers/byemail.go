package sellers

import (
	"context"
	"fmt"
	"sort"
	"strings"

	"github.com/billionairedev24/diaspora-commerce/tools/migrate/internal/db"
)

// Account is a v2 identity account.
type Account struct {
	ID    string `json:"id"`
	Email string `json:"email"`
}

// ByEmail finds, for v1 people who are not in v2 under their v1 id, the v2 account with their email: v1 id -> account.
// The Users step leaves such a person alone, so what was theirs belongs to that account.
func ByEmail(ctx context.Context, keycloak, identity db.Conn, ids []string) (map[string]Account, error) {
	out := map[string]Account{}
	if keycloak == nil || len(ids) == 0 {
		return out, nil
	}
	emails := map[string]string{}
	if err := keycloak.JSON(ctx, fmt.Sprintf("select coalesce(json_object_agg(id, lower(email)), '{}'::json) from user_entity "+
		"where email is not null and id = any(array[%s])", db.List(ids)), &emails); err != nil {
		return nil, fmt.Errorf("v1 accounts: %w", err)
	}
	if len(emails) == 0 {
		return out, nil
	}
	list := make([]string, 0, len(emails))
	for _, e := range emails {
		list = append(list, e)
	}
	sort.Strings(list)
	var users []Account
	if err := identity.JSON(ctx, fmt.Sprintf("select coalesce(json_agg(json_build_object('id', id::text, 'email', email)), '[]'::json) "+
		"from user_account where lower(email) = any(array[%s])", db.List(list)), &users); err != nil {
		return nil, fmt.Errorf("v2 accounts by email: %w", err)
	}
	for id, email := range emails {
		for _, u := range users {
			if strings.EqualFold(u.Email, email) {
				out[id] = u
			}
		}
	}
	return out, nil
}
