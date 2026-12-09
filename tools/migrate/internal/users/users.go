// Package users copies v1's Keycloak users into v2's identity schema so nobody has to reset a password or sign up again.
//
// It builds the whole profile identity needs, not just the login row: the account (names, email, phone), the customer
// role every sign-up gets, roles mapped from Keycloak roles (roles.v1.json), org memberships and social links (Google,
// Apple, Facebook). It keeps the Keycloak user id (it becomes the token sub and the key every service already stores),
// the email and its verified flag, the enabled flag and the password hash: identity verifies Keycloak's PBKDF2 hashes as
// {kc-pbkdf2-*} (KeycloakPbkdf2PasswordEncoder) and its argon2 hashes as the standard {argon2} PHC string.
//
// Addresses come from v1's user-profile tables (profile.addresses, owned through profile.user_profiles.keycloak_id),
// which may live in another database than Keycloak, so the two are read apart and matched here. v2 needs a full name, a
// postal code and an E.164 phone on every address and keeps states as codes: the name is the account's, US phones and
// state names are converted, and an address that cannot be (no postal code, a field longer than v2 keeps) is skipped and
// reported, never cut. With a geo Checker every US address is checked with Google through v2's geo service: a confirmed
// address is stored as Google standardized it, with its coordinates, and marked verified; one Google cannot find, or
// that could not be checked, moves as v1 had it, unverified, and is listed (the customer confirms it at checkout).
//
// Safe to run again (the delta before cut-over): see statements.
package users

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"os"
	"time"

	"github.com/billionairedev24/diaspora-commerce/tools/migrate/internal/db"
	"github.com/billionairedev24/diaspora-commerce/tools/migrate/internal/geo"
	"github.com/billionairedev24/diaspora-commerce/tools/migrate/internal/plan"
)

// Deps is what the users step reads from and writes to.
type Deps struct {
	Keycloak      db.Conn                 // v1 Keycloak, search_path set to its schema (or its own database): unqualified table names
	V1App         db.Conn                 // v1 application database: schema-qualified tables (profile.user_profiles, profile.addresses)
	Identity      db.Conn                 // v2 identity schema: unqualified table names
	Geo           geo.Checker             // nil = addresses are not checked with Google (the preview says "not checked")
	Realm         string                  // Keycloak realm; default "afrotransact"
	RoleMap       map[string]string       // v1 role -> v2 role key (LoadRoleMap)
	Memberships   map[string][]Membership // v1 user id -> org memberships (LoadMemberships); optional
	ProfileSchema string                  // v1 user-profile schema; default "profile"
}

// Importer is the users step: a preview of everything that would be written, a read-back after the caller applied the
// preview's batch to Identity, and undo.
type Importer interface {
	// Preview reads v1 (and Identity, for emails v2 already holds) and writes nothing.
	Preview(ctx context.Context) (plan.Preview, error)
	// Verify reads back every account and address the import should have written and lists each difference.
	Verify(ctx context.Context) (plan.Verification, error)
	// Undo deletes the accounts this import created: a v1 Keycloak id holding a role granted by 'keycloak-import'.
	Undo(ctx context.Context) (string, error)
}

type importerImpl struct {
	d Deps
}

var _ Importer = (*importerImpl)(nil)

// New is the users step over d, with the realm and profile schema defaulted.
func New(d Deps) Importer {
	if d.Realm == "" {
		d.Realm = "afrotransact"
	}
	if d.ProfileSchema == "" {
		d.ProfileSchema = "profile"
	}
	return &importerImpl{d: d}
}

// LoadRoleMap reads a role map file such as tools/migrate/roles.v1.json: {"kc-realm-role": "identity.role_key"}. An empty
// path is an empty map (every account is a customer, nothing more).
func LoadRoleMap(path string) (map[string]string, error) {
	out := map[string]string{}
	if err := readJSONFile(path, &out); err != nil {
		return nil, err
	}
	return out, nil
}

// LoadMemberships reads {"<v1 user id>": [{"orgId": "<uuid>", "role": "seller.owner"}]}. An empty path is none.
func LoadMemberships(path string) (map[string][]Membership, error) {
	out := map[string][]Membership{}
	if err := readJSONFile(path, &out); err != nil {
		return nil, err
	}
	return out, nil
}

func readJSONFile(path string, out any) error {
	if path == "" {
		return nil
	}
	raw, err := os.ReadFile(path) //nolint:gosec // the operator names the file
	if err != nil {
		return fmt.Errorf("read %s: %w", path, err)
	}
	if err := json.Unmarshal(raw, out); err != nil {
		return fmt.Errorf("%s is not the expected JSON: %w", path, err)
	}
	return nil
}

// loaded is everything read from v1 and converted, before it is shown or written.
type loaded struct {
	users            []keycloakUser // every exported Keycloak user, to name an address's owner
	accounts         []Account
	skipped          []Skipped
	addresses        []Address
	skippedAddresses []Skipped
	takenChecked     bool // Identity was asked which emails it already holds
	geoChecked       bool // addresses were checked with Google
}

func (i *importerImpl) load(ctx context.Context) (loaded, error) {
	if i.d.Keycloak == nil || i.d.V1App == nil {
		return loaded{}, errors.New("the users step needs the v1 Keycloak and v1 application databases")
	}
	if !schemaName.MatchString(i.d.ProfileSchema) {
		return loaded{}, fmt.Errorf("profile schema %q is not a plain schema name", i.d.ProfileSchema)
	}
	var out loaded
	if err := i.d.Keycloak.JSON(ctx, fmt.Sprintf(exportSQL, db.Str(i.d.Realm)), &out.users); err != nil {
		return loaded{}, fmt.Errorf("read Keycloak users: %w", err)
	}
	out.accounts, out.skipped = convertAll(out.users, i.d.RoleMap, i.d.Memberships)
	if i.d.Identity != nil {
		taken, err := i.taken(ctx, out.accounts)
		if err != nil {
			return loaded{}, err
		}
		var dropped []Skipped
		out.accounts, dropped = dropTaken(out.accounts, taken)
		out.skipped = append(out.skipped, dropped...)
		out.takenChecked = true
	}
	var rows []v1Address
	if err := i.d.V1App.JSON(ctx, fmt.Sprintf(addressSQL, i.d.ProfileSchema), &rows); err != nil {
		return loaded{}, fmt.Errorf("read v1 addresses: %w", err)
	}
	out.addresses, out.skippedAddresses = convertAddresses(rows, out.accounts, time.Now())
	if i.d.Geo != nil {
		for k := range out.addresses {
			if err := ctx.Err(); err != nil {
				return loaded{}, fmt.Errorf("checking addresses with geo: %w", err)
			}
			verifyAddress(ctx, &out.addresses[k], i.d.Geo)
		}
		out.geoChecked = true
	}
	return out, nil
}

// taken is lower(email) -> id of the v2 accounts holding one of these emails under ANOTHER id.
func (i *importerImpl) taken(ctx context.Context, accounts []Account) (map[string]string, error) {
	if len(accounts) == 0 {
		return map[string]string{}, nil
	}
	rows := map[string]string{}
	if err := i.d.Identity.JSON(ctx, takenSQL(accounts), &rows); err != nil {
		return nil, fmt.Errorf("read emails identity already holds: %w", err)
	}
	ours := make(map[string]bool, len(accounts))
	for _, a := range accounts {
		ours[a.ID] = true
	}
	out := map[string]string{}
	for email, id := range rows {
		if !ours[id] {
			out[email] = id
		}
	}
	return out, nil
}

func (i *importerImpl) Preview(ctx context.Context) (plan.Preview, error) {
	l, err := i.load(ctx)
	if err != nil {
		return plan.Preview{}, err
	}
	return buildPreview(l), nil
}

func (i *importerImpl) Verify(ctx context.Context) (plan.Verification, error) {
	if i.d.Identity == nil {
		return plan.Verification{}, errors.New("verify needs the v2 identity database")
	}
	l, err := i.load(ctx)
	if err != nil {
		return plan.Verification{}, err
	}
	var landed []landedAccount
	if len(l.accounts) > 0 {
		ids := make([]string, len(l.accounts))
		for k, a := range l.accounts {
			ids[k] = a.ID
		}
		if err := i.d.Identity.JSON(ctx, fmt.Sprintf(verifySQL, db.List(ids)), &landed); err != nil {
			return plan.Verification{}, fmt.Errorf("read back identity accounts: %w", err)
		}
	}
	return buildVerification(l.accounts, l.addresses, landed), nil
}

func (i *importerImpl) Undo(ctx context.Context) (string, error) {
	if i.d.Keycloak == nil || i.d.Identity == nil {
		return "", errors.New("undo needs the v1 Keycloak and v2 identity databases")
	}
	var ids []string
	if err := i.d.Keycloak.JSON(ctx, keycloakIDsSQL, &ids); err != nil {
		return "", fmt.Errorf("read Keycloak user ids: %w", err)
	}
	if err := i.d.Identity.Tx(ctx, []string{undoSQL(ids)}); err != nil {
		return "", fmt.Errorf("remove imported accounts, nothing was removed: %w", err)
	}
	return "removed the accounts this import created (a v1 Keycloak id holding the role it granted), with their " +
		"addresses, roles and social links; v2 accounts with their own ids stay", nil
}
