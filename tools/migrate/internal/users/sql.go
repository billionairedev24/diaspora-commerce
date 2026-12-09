package users

import (
	"fmt"
	"regexp"
	"strings"

	"github.com/billionairedev24/diaspora-commerce/tools/migrate/internal/db"
)

// exportSQL reads every Keycloak user of one realm (service accounts left out) with its first password credential,
// phone attributes, realm roles and social links. %s is the realm name, already quoted.
const exportSQL = `
select coalesce(json_agg(row_to_json(t)), '[]'::json) from (
  select u.id, u.email, u.email_verified, u.enabled, u.first_name, u.last_name, u.created_timestamp,
         (select c.secret_data from credential c where c.user_id = u.id and c.type = 'password'
            order by c.priority limit 1) as secret_data,
         (select c.credential_data from credential c where c.user_id = u.id and c.type = 'password'
            order by c.priority limit 1) as credential_data,
         (select coalesce(json_object_agg(a.name, a.value), '{}'::json) from user_attribute a
            where a.user_id = u.id and a.name in ('phoneNumber','phone_number','phone','mobile')) as attrs,
         (select coalesce(json_agg(r.name), '[]'::json) from user_role_mapping m
            join keycloak_role r on r.id = m.role_id where m.user_id = u.id) as roles,
         (select coalesce(json_agg(json_build_object('provider', f.identity_provider, 'subject', f.federated_user_id,
                                                      'email', f.federated_username)), '[]'::json)
            from federated_identity f where f.user_id = u.id) as links
  from user_entity u
  where u.service_account_client_link is null and u.realm_id = (select id from realm where name = %s)
) t
`

// addressSQL reads v1's profile addresses with their owner's Keycloak id, default first and newest first per owner, so
// the first default per owner is the one v2 keeps. %[1]s is the profile schema, checked against schemaName.
const addressSQL = `
select coalesce(json_agg(row_to_json(t)), '[]'::json) from (
  select a.id, p.keycloak_id as user_id, a.label, a.line1, a.line2, a.city, a.state, a.postal_code, a.country_code,
         a.phone, a.lat, a.lng, coalesce(a.is_default, false) as is_default, a.created_at, a.updated_at
  from %[1]s.addresses a join %[1]s.user_profiles p on p.id = a.user_id
  order by p.keycloak_id, a.is_default desc nulls last, a.updated_at desc nulls last, a.id
) t
`

// verifySQL reads back what landed in identity for the given account ids.
const verifySQL = `
select coalesce(json_agg(row_to_json(t)), '[]'::json) from (
  select u.id::text, u.email, u.email_verified, u.enabled, u.password_hash is not null as has_password,
         split_part(substr(u.password_hash, 2), '}', 1) as hash_format,
         (select coalesce(json_agg(r.role_key order by r.role_key), '[]'::json) from user_role r where r.user_id = u.id) as roles,
         (select count(*) from federated_identity f where f.user_id = u.id) as links,
         (select count(*) from customer_address c where c.user_id = u.id) as addresses,
         (select count(*) from customer_address c where c.user_id = u.id and c.verified) as verified_addresses
  from user_account u where u.id = any(array[%s]::uuid[])
) t
`

// keycloakIDsSQL is every Keycloak user id, in every realm, for undo.
const keycloakIDsSQL = "select coalesce(json_agg(id), '[]'::json) from user_entity"

var schemaName = regexp.MustCompile(`^[a-z_][a-z0-9_]*$`)

// takenSQL finds the v2 accounts holding any of the emails: lower(email) -> id.
func takenSQL(accounts []Account) string {
	emails := make([]string, len(accounts))
	for i, a := range accounts {
		emails[i] = strings.ToLower(a.Email)
	}
	return "select coalesce(json_object_agg(lower(email), id::text), '{}'::json) from user_account " +
		"where lower(email) = any(array[" + db.List(emails) + "])"
}

// undoSQL deletes the accounts this import created: a v1 Keycloak id holding a role the import granted. Their roles,
// links and addresses go with them (on delete cascade); v2 accounts with their own ids stay.
func undoSQL(keycloakIDs []string) string {
	return "delete from user_account where id::text = any(array[" + db.List(keycloakIDs) + "]) and exists (select 1 from " +
		"user_role r where r.user_id = user_account.id and r.granted_by = '" + importedBy + "');"
}

// statements is the identity SQL for the accounts and their addresses, safe to run again (the delta before cut-over):
// an account is inserted once; a still-Keycloak password hash is refreshed so a password changed in Keycloak meanwhile
// carries over; a password already changed in identity is never overwritten. No begin/commit: the batch adds them.
func statements(accounts []Account, addresses []Address) []string {
	var out []string
	for _, a := range accounts {
		out = append(out, fmt.Sprintf(
			"insert into user_account (id, first_name, last_name, email, email_verified, phone_e164, password_hash, enabled, "+
				"created_at, updated_at, version) values (%s, %s, %s, %s, %s, %s, %s, %s, %s, now(), 0) "+
				"on conflict (id) do update set email_verified = user_account.email_verified or excluded.email_verified, "+
				"password_hash = case when %s then excluded.password_hash else user_account.password_hash end, updated_at = now() "+
				"where %s or not user_account.email_verified;",
			db.Str(a.ID)+"::uuid", db.Str(a.FirstName), db.Str(a.LastName), db.Str(a.Email), db.Bool(a.EmailVerified),
			db.StrOrNull(a.Phone), db.StrOrNull(a.PasswordHash), db.Bool(a.Enabled), db.Str(a.CreatedAt)+"::timestamptz",
			keycloakHashSQL, keycloakHashSQL))
		for _, role := range a.Roles {
			out = append(out, fmt.Sprintf("insert into user_role (user_id, role_key, granted_by) select %s::uuid, %s, '%s' "+
				"where exists (select 1 from role where key = %s) on conflict do nothing;", db.Str(a.ID), db.Str(role), importedBy, db.Str(role)))
		}
		for _, m := range a.Memberships {
			out = append(out, fmt.Sprintf("insert into org_membership (org_id, user_id, role_key) select %s::uuid, %s::uuid, %s "+
				"where exists (select 1 from organization where id = %s::uuid) and exists (select 1 from role where key = %s) "+
				"on conflict do nothing;", db.Str(m.OrgID), db.Str(a.ID), db.Str(m.Role), db.Str(m.OrgID), db.Str(m.Role)))
		}
		for _, l := range a.Links {
			out = append(out, fmt.Sprintf("insert into federated_identity (provider, subject, user_id, email, linked_at) "+
				"values (%s, %s, %s::uuid, %s, now()) on conflict do nothing;", db.Str(l.Provider), db.Str(l.Subject), db.Str(a.ID), db.Lit(l.Email)))
		}
	}
	for _, d := range addresses {
		// Inserted once; an address the customer has since edited or removed in v2 is left alone. A re-run only upgrades an
		// unverified copy nobody has touched since the import (same updated_at) to the Google-verified form. The default is
		// set only while the customer has none in v2, so a re-run never moves it.
		out = append(out, fmt.Sprintf(
			"insert into customer_address (id, user_id, label, full_name, phone, line1, line2, city, state, postal_code, country, "+
				"latitude, longitude, verified, is_default, created_at, updated_at) select %s::uuid, %s::uuid, %s, %s, %s, %s, %s, %s, %s, %s, %s, "+
				"%s, %s, %s, %s and not exists (select 1 from customer_address x where x.user_id = %s::uuid and x.is_default), "+
				"%s::timestamptz, %s::timestamptz on conflict (id) do update set line1 = excluded.line1, line2 = excluded.line2, "+
				"city = excluded.city, state = excluded.state, postal_code = excluded.postal_code, latitude = excluded.latitude, "+
				"longitude = excluded.longitude, verified = true where excluded.verified and not customer_address.verified "+
				"and customer_address.updated_at = excluded.updated_at;",
			db.Str(d.ID), db.Str(d.UserID), db.StrOrNull(d.Label), db.Str(d.FullName), db.StrOrNull(d.Phone), db.Str(d.Line1),
			db.StrOrNull(d.Line2), db.Str(d.City), db.StrOrNull(d.State), db.Str(d.PostalCode), db.Str(d.Country),
			db.Float(d.Latitude), db.Float(d.Longitude), db.Bool(d.Verified), db.Bool(d.IsDefault), db.Str(d.UserID),
			db.Str(d.CreatedAt), db.Str(d.UpdatedAt)))
	}
	return out
}
