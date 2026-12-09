package users

import (
	"context"
	"crypto/pbkdf2"
	"crypto/sha256"
	"encoding/base64"
	"encoding/json"
	"errors"
	"path/filepath"
	"strconv"
	"strings"
	"testing"
	"time"

	"github.com/billionairedev24/diaspora-commerce/tools/migrate/internal/geo"
	"github.com/billionairedev24/diaspora-commerce/tools/migrate/internal/plan"
)

const adaID = "6f1d3c1e-0000-4000-8000-000000000001"

var (
	salt = base64.StdEncoding.EncodeToString([]byte("saltsaltsalt12"))
	key  = func() string {
		k, err := pbkdf2.Key(sha256.New, "correct horse", []byte("saltsaltsalt12"), 27500, 32)
		if err != nil {
			panic(err)
		}
		return base64.StdEncoding.EncodeToString(k)
	}()
)

// Verbatim from a Keycloak 26.6.4 credential row (base64 padded, as Keycloak stores it).
const (
	argon2Salt           = "crl5cpBzhvVCBJMKAVu/iQ=="
	argon2Value          = "8yFwnbwKPy1wXy/tDFOU/sB9q5gkLbvk1+Y9xH5KeJA="
	argon2CredentialData = `{"hashIterations": 5, "algorithm": "argon2", "additionalParameters": {"hashLength": ["32"], ` +
		`"memory": ["7168"], "type": ["id"], "version": ["1.3"], "parallelism": ["1"]}}`
)

func ptr[T any](v T) *T { return &v }

func secret(value, s string) *string {
	b, _ := json.Marshal(map[string]any{"value": value, "salt": s, "additionalParameters": map[string]any{}})
	return ptr(string(b))
}

// row is a Keycloak export row for Ada, changed by the given edits.
func row(edits ...func(*keycloakUser)) keycloakUser {
	u := keycloakUser{
		ID: adaID, Email: ptr("Ada@example.com"), EmailVerified: true, Enabled: ptr(true),
		FirstName: ptr("Ada"), LastName: ptr("Obi"), CreatedTimestamp: ptr(int64(1_700_000_000_000)),
		SecretData:     secret(key, salt),
		CredentialData: ptr(`{"hashIterations": 27500, "algorithm": "pbkdf2-sha256"}`),
		Attrs:          map[string]string{"phoneNumber": "+1 (806) 555-0100"},
		Links:          []keycloakLink{{Provider: "Google", Subject: "g-1", Email: ptr("ada@gmail.com")}},
	}
	for _, e := range edits {
		e(&u)
	}
	return u
}

func mustConvert(t *testing.T, u keycloakUser, roleMap map[string]string, memberships map[string][]Membership) Account {
	t.Helper()
	a, s := convert(u, roleMap, memberships)
	if s != nil {
		t.Fatalf("skipped: %s", s.Reason)
	}
	return a
}

func sqlOf(accounts []Account, addresses []Address) string {
	return strings.Join(statements(accounts, addresses), "\n")
}

func TestConvertKeepsIDEmailHashPhoneAndLinks(t *testing.T) {
	a := mustConvert(t, row(), nil, nil)
	if a.ID != adaID {
		t.Errorf("id %s", a.ID)
	}
	if want := "{kc-pbkdf2-sha256}27500$" + salt + "$" + key; a.PasswordHash != want {
		t.Errorf("hash %s, want %s", a.PasswordHash, want)
	}
	if a.Phone != "+18065550100" {
		t.Errorf("phone %s", a.Phone)
	}
	if len(a.Links) != 1 || a.Links[0].Provider != "google" || a.Links[0].Subject != "g-1" || *a.Links[0].Email != "ada@gmail.com" {
		t.Errorf("links %+v", a.Links)
	}
	if !a.EmailVerified || !a.Enabled {
		t.Errorf("verified %v enabled %v", a.EmailVerified, a.Enabled)
	}
	if a.CreatedAt != "2023-11-14T22:13:20+00:00" {
		t.Errorf("created %s", a.CreatedAt)
	}
}

func TestHashIsTheOneIdentityVerifies(t *testing.T) {
	// identity splits on $ and re-derives with PBKDF2WithHmacSHA256; same derivation as here
	u := row()
	_, rest, _ := strings.Cut(passwordHash(*u.SecretData, *u.CredentialData), "}")
	parts := strings.Split(rest, "$")
	if len(parts) != 3 {
		t.Fatalf("hash %q", rest)
	}
	iterations, _ := strconv.Atoi(parts[0])
	s, _ := base64.StdEncoding.DecodeString(parts[1])
	derived, err := pbkdf2.Key(sha256.New, "correct horse", s, iterations, 32)
	if err != nil {
		t.Fatal(err)
	}
	if base64.StdEncoding.EncodeToString(derived) != parts[2] {
		t.Error("derived key differs")
	}
}

func TestPasswordHash(t *testing.T) {
	// The real Keycloak 26.6.4 credential: Spring's stock Argon2PasswordEncoder reads the parameters out of the string,
	// so the salt and hash lose their base64 padding and version 1.3 becomes v=19.
	realArgon2 := "{argon2}$argon2id$v=19$m=7168,t=5,p=1$crl5cpBzhvVCBJMKAVu/iQ$8yFwnbwKPy1wXy/tDFOU/sB9q5gkLbvk1+Y9xH5KeJA"
	argon2Secret := `{"value": "` + argon2Value + `", "salt": "` + argon2Salt + `"}`
	cases := []struct {
		name, secret, credential, want string
	}{
		{"argon2 becomes the standard PHC string", *secret(argon2Value, argon2Salt), argon2CredentialData, realArgon2},
		{"argon2 falls back to Keycloak defaults", argon2Secret, `{"hashIterations": 5, "algorithm": "argon2"}`,
			"{argon2}$argon2id$v=19$m=7168,t=5,p=1$crl5cpBzhvVCBJMKAVu/iQ$8yFwnbwKPy1wXy/tDFOU/sB9q5gkLbvk1+Y9xH5KeJA"},
		{"argon2i version 1.0", argon2Secret, `{"hashIterations": 3, "algorithm": "argon2", "additionalParameters": ` +
			`{"type": ["i"], "version": ["1.0"], "memory": ["65536"], "parallelism": ["2"]}}`,
			"{argon2}$argon2i$v=16$m=65536,t=3,p=2$crl5cpBzhvVCBJMKAVu/iQ$8yFwnbwKPy1wXy/tDFOU/sB9q5gkLbvk1+Y9xH5KeJA"},
		{"pbkdf2 is sha1", *secret(key, salt), `{"hashIterations": 1000, "algorithm": "pbkdf2"}`, "{kc-pbkdf2-sha1}1000$" + salt + "$" + key},
		{"pbkdf2-sha512", *secret(key, salt), `{"hashIterations": 210000, "algorithm": "PBKDF2-SHA512"}`, "{kc-pbkdf2-sha512}210000$" + salt + "$" + key},
		{"unsupported algorithm", *secret(key, salt), `{"hashIterations": 5, "algorithm": "scrypt"}`, ""},
		{"value is not base64", `{"value": "***", "salt": "` + salt + `"}`, `{"hashIterations": 27500, "algorithm": "pbkdf2-sha256"}`, ""},
		{"no secret", "", `{"hashIterations": 27500, "algorithm": "pbkdf2-sha256"}`, ""},
		{"no iterations", *secret(key, salt), `{"algorithm": "pbkdf2-sha256"}`, ""},
		{"iterations not a whole number", *secret(key, salt), `{"hashIterations": 5.5, "algorithm": "pbkdf2-sha256"}`, ""},
		{"zero iterations", *secret(key, salt), `{"hashIterations": 0, "algorithm": "pbkdf2-sha256"}`, ""},
		{"credential not JSON", *secret(key, salt), `nope`, ""},
	}
	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			if got := passwordHash(c.secret, c.credential); got != c.want {
				t.Errorf("got %q, want %q", got, c.want)
			}
		})
	}
}

func TestUnsupportedOrBrokenCredentialsBecomeNoPassword(t *testing.T) {
	cases := map[string]keycloakUser{
		"scrypt":     row(func(u *keycloakUser) { u.CredentialData = ptr(`{"hashIterations": 5, "algorithm": "scrypt"}`) }),
		"bad base64": row(func(u *keycloakUser) { u.SecretData = ptr(`{"value": "***", "salt": "` + salt + `"}`) }),
		"no secret":  row(func(u *keycloakUser) { u.SecretData = nil }),
	}
	for name, u := range cases {
		if a := mustConvert(t, u, nil, nil); a.PasswordHash != "" || passwordKind(a.PasswordHash) != "none" {
			t.Errorf("%s: hash %q", name, a.PasswordHash)
		}
	}
}

func TestUsersWithoutEmailAreSkippedAndNamesFallBack(t *testing.T) {
	for _, email := range []*string{nil, ptr("  "), ptr("not-an-email")} {
		if _, s := convert(row(func(u *keycloakUser) { u.Email = email }), nil, nil); s == nil || s.Reason != "no email address" {
			t.Errorf("email %v not skipped: %+v", email, s)
		}
	}
	a := mustConvert(t, row(func(u *keycloakUser) { u.FirstName, u.LastName = nil, nil }), nil, nil)
	if a.FirstName != "Ada" || a.LastName != "" {
		t.Errorf("names %q %q", a.FirstName, a.LastName)
	}
}

func TestBadPhoneAndUnknownProviderAreDropped(t *testing.T) {
	a := mustConvert(t, row(func(u *keycloakUser) {
		u.Attrs = map[string]string{"phone": "555-0100"}
		u.Links = []keycloakLink{{Provider: "github", Subject: "x"}}
	}), nil, nil)
	if a.Phone != "" || len(a.Links) != 0 {
		t.Errorf("phone %q links %+v", a.Phone, a.Links)
	}
}

func TestPhoneOf(t *testing.T) {
	cases := []struct {
		attrs map[string]string
		want  string
	}{
		{map[string]string{"phoneNumber": "+1 (806) 555-0100"}, "+18065550100"},
		{map[string]string{"phone": "555-0100"}, ""},                                               // no country code: not guessed
		{map[string]string{"phoneNumber": "+0 123 4567"}, ""},                                      // E.164 never starts with 0
		{map[string]string{"phoneNumber": "+12", "mobile": "+234 803 123 4567"}, "+2348031234567"}, // first usable wins
		{map[string]string{"mobile": " +44 20 7946 0958 "}, "+442079460958"},
		{nil, ""},
	}
	for _, c := range cases {
		if got := phoneOf(c.attrs); got != c.want {
			t.Errorf("phoneOf(%v) = %q, want %q", c.attrs, got, c.want)
		}
	}
}

func TestSQLIsIdempotentAndNeverOverwritesAChangedPassword(t *testing.T) {
	a := mustConvert(t, row(func(u *keycloakUser) { u.Email = ptr("o'brien@example.com") }), nil, nil)
	sql := sqlOf([]Account{a}, nil)
	for _, want := range []string{"on conflict (id) do update", "like '{kc-pbkdf2-%'", "'o''brien@example.com'", "insert into federated_identity"} {
		if !strings.Contains(sql, want) {
			t.Errorf("sql lacks %q", want)
		}
	}
	// No begin/commit inside the batch: plan.SQL adds them around it.
	if strings.Contains(sql, "begin;") || strings.Contains(sql, "commit;") {
		t.Error("statements carry their own transaction")
	}
	script := plan.Preview{Batches: []plan.Batch{{Target: "identity", Statements: statements([]Account{a}, nil)}}}.SQL()
	if !strings.HasPrefix(script, "-- v2 identity (one transaction)\nbegin;\n") || !strings.HasSuffix(script, "commit;\n\n") {
		t.Errorf("script %q", script)
	}
}

func TestRolesOf(t *testing.T) {
	cases := []struct {
		name               string
		kc                 []string
		roleMap            map[string]string
		wantRoles, unknown []string
	}{
		{"nothing is still a customer", nil, nil, []string{"account.customer"}, nil},
		{"mapped roles add, built-ins are ignored", []string{"default-roles-afrotransact", "offline_access", "uma_authorization", "seller-admin", "mystery"},
			map[string]string{"seller-admin": "seller.admin"}, []string{"account.customer", "seller.admin"}, []string{"mystery"}},
		{"a role mapped to customer is not doubled", []string{"buyer", "admin"}, map[string]string{"admin": "platform.super_admin", "buyer": "account.customer"},
			[]string{"account.customer", "platform.super_admin"}, nil},
	}
	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			roles, unmapped := rolesOf(c.kc, c.roleMap)
			if strings.Join(roles, ",") != strings.Join(c.wantRoles, ",") || strings.Join(unmapped, ",") != strings.Join(c.unknown, ",") {
				t.Errorf("roles %v unmapped %v", roles, unmapped)
			}
		})
	}
}

func TestEveryAccountIsACustomerAndMappedRolesAreAdded(t *testing.T) {
	a := mustConvert(t, row(func(u *keycloakUser) { u.Roles = []string{"default-roles-afrotransact", "seller-admin", "mystery"} }),
		map[string]string{"seller-admin": "seller.admin"}, nil)
	if strings.Join(a.Roles, ",") != "account.customer,seller.admin" || strings.Join(a.UnmappedRoles, ",") != "mystery" {
		t.Errorf("roles %v unmapped %v", a.Roles, a.UnmappedRoles)
	}
	sql := sqlOf([]Account{a}, nil)
	for _, want := range []string{"insert into user_role", "'keycloak-import'", "where exists (select 1 from role where key = 'seller.admin')"} {
		if !strings.Contains(sql, want) {
			t.Errorf("sql lacks %q", want)
		}
	}
}

func TestMembershipsOnlyAttachToOrganisationsThatExist(t *testing.T) {
	a := mustConvert(t, row(), nil, map[string][]Membership{adaID: {{OrgID: "0a0a0a0a-0000-4000-8000-000000000009", Role: "seller.owner"}}})
	sql := sqlOf([]Account{a}, nil)
	for _, want := range []string{"insert into org_membership", "exists (select 1 from organization where id = '0a0a0a0a-0000-4000-8000-000000000009'::uuid)"} {
		if !strings.Contains(sql, want) {
			t.Errorf("sql lacks %q", want)
		}
	}
}

func TestARerunRefreshesArgon2AndPbkdf2HashesButNeverOneIdentityWrote(t *testing.T) {
	sql := sqlOf([]Account{mustConvert(t, row(), nil, nil)}, nil)
	for _, want := range []string{"like '{argon2}%'", "like '{kc-pbkdf2-%'"} {
		if !strings.Contains(sql, want) {
			t.Errorf("sql lacks %q", want)
		}
	}
	if strings.Contains(sql, "%%") {
		t.Error("sql has %%")
	}
	values, conflict, _ := strings.Cut(sql, "on conflict (id)")
	_, afterValues, _ := strings.Cut(values, "values")
	if strings.Contains(afterValues, "user_account.password_hash") {
		t.Error("the insert values read the existing hash")
	}
	if !strings.Contains(conflict, "password_hash = case when (user_account.password_hash is null") {
		t.Error("conflict does not guard the hash")
	}
}

func TestDuplicateEmailsKeepTheFirst(t *testing.T) {
	accounts, skipped := convertAll([]keycloakUser{
		row(),
		row(func(u *keycloakUser) { u.ID, u.Email = "6f1d3c1e-0000-4000-8000-000000000002", ptr("ADA@example.com") }),
		row(func(u *keycloakUser) { u.ID, u.Email = "6f1d3c1e-0000-4000-8000-000000000003", nil }),
	}, nil, nil)
	if len(accounts) != 1 || accounts[0].ID != adaID {
		t.Fatalf("accounts %+v", accounts)
	}
	if len(skipped) != 2 || skipped[0].Reason != "email ADA@example.com already belongs to "+adaID || skipped[1].Reason != "no email address" {
		t.Errorf("skipped %+v", skipped)
	}
}

func TestAnEmailV2AlreadyHasUnderAnotherIDIsSkippedNotFatal(t *testing.T) {
	a := mustConvert(t, row(), nil, nil)
	b := mustConvert(t, row(func(u *keycloakUser) { u.ID, u.Email = "6f1d3c1e-0000-4000-8000-000000000002", ptr("b@example.com") }), nil, nil)
	kept, skipped := dropTaken([]Account{a, b}, map[string]string{"ada@example.com": "99999999-0000-4000-8000-000000000000"})
	if len(kept) != 1 || kept[0].ID != b.ID {
		t.Fatalf("kept %+v", kept)
	}
	if len(skipped) != 1 || !strings.Contains(skipped[0].Reason, "already belongs to v2 account 99999999-0000-4000-8000-000000000000, left as it is") ||
		skipped[0].Email != "Ada@example.com" {
		t.Errorf("skipped %+v", skipped)
	}
}

var now = time.Date(2026, 12, 4, 0, 0, 0, 0, time.UTC)

func address(edits ...func(*v1Address)) v1Address {
	lat, lng := 32.7767, -96.797
	r := v1Address{
		ID: "ad000000-0000-4000-8000-000000000001", UserID: ptr(adaID), Label: ptr("home"), Line1: ptr("12 Main St"),
		City: ptr("Dallas"), State: ptr("Texas"), PostalCode: ptr("75201"), CountryCode: ptr("us"),
		Phone: ptr("(214) 555-0123"), Lat: flexFloat{&lat}, Lng: flexFloat{&lng}, IsDefault: true,
		CreatedAt: ptr("2026-01-02T03:04:05+00:00"), UpdatedAt: ptr("2026-01-02T03:04:05+00:00"),
	}
	for _, e := range edits {
		e(&r)
	}
	return r
}

func ada(t *testing.T) Account { return mustConvert(t, row(), nil, nil) }

func TestAddressConvertsToV2ShapeWithTheAccountName(t *testing.T) {
	out, skipped := convertAddresses([]v1Address{address()}, []Account{ada(t)}, now)
	if len(skipped) != 0 || len(out) != 1 {
		t.Fatalf("out %+v skipped %+v", out, skipped)
	}
	d := out[0]
	if d.FullName != "Ada Obi" || d.State != "TX" || d.Country != "US" || d.Phone != "+12145550123" || *d.Latitude != 32.7767 {
		t.Errorf("address %+v", d)
	}
	sql := sqlOf([]Account{ada(t)}, out)
	_, insert, ok := strings.Cut(sql, "insert into customer_address")
	if !ok {
		t.Fatal("no customer_address insert")
	}
	_, conflict, _ := strings.Cut(insert, "on conflict (id)")
	if !strings.Contains(conflict, "where excluded.verified and not customer_address.verified and customer_address.updated_at = excluded.updated_at") {
		t.Errorf("conflict %q", conflict)
	}
	if !strings.Contains(insert, "32.7767, -96.797, false, true and not exists") {
		t.Errorf("insert %q", insert)
	}
}

func TestLatitudeArrivesAsNumberOrString(t *testing.T) {
	var rows []v1Address
	if err := json.Unmarshal([]byte(`[{"id":"a","lat":"32.776700","lng":-96.797},{"id":"b","lat":null}]`), &rows); err != nil {
		t.Fatal(err)
	}
	if *rows[0].Lat.v != 32.7767 || *rows[0].Lng.v != -96.797 || rows[1].Lat.v != nil || rows[1].Lng.v != nil {
		t.Errorf("rows %+v", rows)
	}
}

func TestAddressFallsBackToTheAccountPhoneAndDropsOneThatIsNotANumber(t *testing.T) {
	out, _ := convertAddresses([]v1Address{address(func(r *v1Address) { r.Phone = ptr("call me") })}, []Account{ada(t)}, now)
	if out[0].Phone != "+18065550100" {
		t.Errorf("phone %q", out[0].Phone)
	}
}

func TestAddressPhoneAndState(t *testing.T) {
	phones := []struct{ raw, country, want string }{
		{"(214) 555-0123", "US", "+12145550123"},
		{"1-214-555-0123", "US", "+12145550123"},
		{"+44 20 7946 0958", "GB", "+442079460958"},
		{"020 7946 0958", "GB", ""}, // no country code outside the US: not guessed
		{"555-0123", "US", ""},
		{"  ", "US", ""},
	}
	for _, c := range phones {
		if got := addressPhone(c.raw, c.country); got != c.want {
			t.Errorf("addressPhone(%q, %s) = %q, want %q", c.raw, c.country, got, c.want)
		}
	}
	states := []struct{ raw, country, want string }{
		{"Texas", "US", "TX"}, {" new york ", "US", "NY"}, {"tx", "US", "TX"}, {"Lagos", "NG", "LAGOS"}, {"", "US", ""},
	}
	for _, c := range states {
		if got := addressState(c.raw, c.country); got != c.want {
			t.Errorf("addressState(%q, %s) = %q, want %q", c.raw, c.country, got, c.want)
		}
	}
}

func TestAddressIsNeverShortened(t *testing.T) {
	out, skipped := convertAddresses([]v1Address{address(func(r *v1Address) { r.Line2 = ptr(strings.Repeat("x", 61)) })}, []Account{ada(t)}, now)
	if len(out) != 0 || len(skipped) != 1 || !strings.Contains(skipped[0].Reason, "line2 is 61 characters, v2 keeps 60") {
		t.Errorf("out %+v skipped %+v", out, skipped)
	}
	if skipped[0].Email != "Ada@example.com" {
		t.Errorf("owner not named: %+v", skipped[0])
	}
}

func TestAddressWithoutPostalCodeOrImportedOwnerIsSkipped(t *testing.T) {
	_, skipped := convertAddresses([]v1Address{
		address(func(r *v1Address) { r.PostalCode = nil }),
		address(func(r *v1Address) { r.ID, r.UserID = "ad2", ptr("nobody") }),
		address(func(r *v1Address) { r.ID, r.CountryCode = "ad3", ptr("USA") }),
	}, []Account{ada(t)}, now)
	want := []string{"no postal code (v2 requires it)", "its owner is not imported (no Keycloak user, or the user was skipped)",
		"country 'USA' is not a 2-letter code"}
	if len(skipped) != len(want) {
		t.Fatalf("skipped %+v", skipped)
	}
	for k, s := range skipped {
		if s.Reason != want[k] {
			t.Errorf("reason %q, want %q", s.Reason, want[k])
		}
	}
	if skipped[1].Owner != "nobody" {
		t.Errorf("owner %q", skipped[1].Owner)
	}
}

func TestOneDefaultPerUser(t *testing.T) {
	out, _ := convertAddresses([]v1Address{address(), address(func(r *v1Address) { r.ID = "ad000000-0000-4000-8000-000000000002" })}, []Account{ada(t)}, now)
	if len(out) != 2 || !out[0].IsDefault || out[1].IsDefault {
		t.Errorf("defaults %v %v", out[0].IsDefault, out[1].IsDefault)
	}
}

// fakeChecker answers every address with result, or err.
type fakeChecker struct {
	result geo.Result
	err    error
	asked  []geo.Address
}

func (f *fakeChecker) Validate(_ context.Context, a geo.Address) (geo.Result, error) {
	f.asked = append(f.asked, a)
	return f.result, f.err
}

func TestAGoogleConfirmedAddressIsStoredStandardizedAndVerified(t *testing.T) {
	out, _ := convertAddresses([]v1Address{address(func(r *v1Address) { r.Line1, r.City = ptr("12 main street"), ptr("dallas") })}, []Account{ada(t)}, now)
	d := &out[0]
	f := &fakeChecker{result: geo.Result{Status: "VALID", Standardized: &geo.Standardized{Line1: "12 Main St", City: "Dallas",
		State: "TX", PostalCode: "75201-1234", Lat: 32.78, Lon: -96.8}}}
	verifyAddress(context.Background(), d, f)
	if d.Line1 != "12 Main St" || d.City != "Dallas" || d.PostalCode != "75201-1234" || !d.Verified || *d.Latitude != 32.78 || d.Check != "verified" {
		t.Errorf("address %+v", d)
	}
	if f.asked[0].Line1 != "12 main street" || f.asked[0].State != "TX" || f.asked[0].Country != "US" {
		t.Errorf("asked %+v", f.asked[0])
	}
	if !strings.Contains(sqlOf([]Account{ada(t)}, out), ", true, true and not exists") {
		t.Error("verified address not written verified")
	}
}

func TestNotFoundOrUncheckedMovesAsV1HadItUnverified(t *testing.T) {
	cases := []struct {
		name      string
		checker   geo.Checker
		wantCheck string
	}{
		{"not found", &fakeChecker{result: geo.Result{Status: "NOT_FOUND", Messages: []string{"We couldn't find this address."}}}, "not found"},
		// geo answers VALID without coordinates when Google could not be asked: never verified
		{"valid without coordinates", &fakeChecker{result: geo.Result{Status: "VALID", Standardized: &geo.Standardized{Line1: "12 Main St", PostalCode: "75201"}}},
			"not checked (geo answered VALID without coordinates)"},
		{"no answer", &fakeChecker{}, "not checked (geo answered nothing without coordinates)"},
		{"geo down", &fakeChecker{err: errors.New("connection refused")}, "not checked (geo: connection refused)"},
		{"Google's form too long", &fakeChecker{result: geo.Result{Status: "VALID", Standardized: &geo.Standardized{
			Line1: strings.Repeat("y", 121), PostalCode: "75201", Lat: 1, Lon: 1}}}, "not checked (Google's form is longer than v2 keeps)"},
	}
	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			out, _ := convertAddresses([]v1Address{address()}, []Account{ada(t)}, now)
			d := &out[0]
			verifyAddress(context.Background(), d, c.checker)
			if d.Line1 != "12 Main St" || d.Verified || d.Check != c.wantCheck || *d.Latitude != 32.7767 {
				t.Errorf("address %+v", d)
			}
		})
	}
	out, _ := convertAddresses([]v1Address{address(func(r *v1Address) { r.CountryCode = ptr("ng"); r.State = ptr("Lagos") })}, []Account{ada(t)}, now)
	f := &fakeChecker{}
	verifyAddress(context.Background(), &out[0], f)
	if out[0].Check != "not checked (outside the US)" || len(f.asked) != 0 {
		t.Errorf("outside the US: %+v asked %d", out[0], len(f.asked))
	}
}

func TestPreview(t *testing.T) {
	social := mustConvert(t, row(func(u *keycloakUser) {
		u.ID, u.Email, u.FirstName, u.LastName = "6f1d3c1e-0000-4000-8000-000000000002", ptr("bo@example.com"), ptr("Bo"), ptr("Ade")
		u.SecretData = nil
		u.Roles = []string{"mystery"}
	}), nil, nil)
	l := loaded{
		users:    []keycloakUser{row()},
		accounts: []Account{ada(t), social},
		skipped:  []Skipped{{ID: "6f1d3c1e-0000-4000-8000-000000000003", Reason: "no email address"}},
		skippedAddresses: []Skipped{{ID: "ad9", Owner: adaID, Address: "1 Long Rd, Dallas, TX, US", Reason: "no postal code (v2 requires it)"},
			{ID: "ad8", Owner: "gone", Address: "2 Elm St", Reason: "its owner is not imported (no Keycloak user, or the user was skipped)"}},
		takenChecked: true,
		geoChecked:   true,
	}
	l.addresses, _ = convertAddresses([]v1Address{address(), address(func(r *v1Address) { r.ID = "ad2"; r.Line1 = ptr("9 Oak Ave") })}, l.accounts, now)
	l.addresses[0].Verified, l.addresses[0].Check = true, "verified"
	l.addresses[1].Check = "not found"

	p := buildPreview(l)
	if p.Step != "users" || len(p.Batches) != 1 || p.Batches[0].Target != "identity" || len(p.Batches[0].Statements) == 0 {
		t.Fatalf("preview %+v", p)
	}
	if strings.Join(p.Columns, "|") != "Email|Name|Password|Roles|Addresses" {
		t.Errorf("columns %v", p.Columns)
	}
	stats := map[string]string{}
	for _, s := range p.Summary {
		stats[s.Label] = s.Value
	}
	for label, want := range map[string]string{"users to import": "2", "with a portable password": "1", "social-only or no password": "1",
		"users skipped": "1", "addresses to import": "2", "addresses verified by Google": "1", "addresses not verified": "1", "addresses skipped": "2"} {
		if stats[label] != want {
			t.Errorf("%s = %q, want %q", label, stats[label], want)
		}
	}
	want := []struct {
		cells   string
		outcome plan.Outcome
	}{
		{"Ada@example.com|Ada Obi|PBKDF2|account.customer|2 (1 verified)", plan.Moves},
		{"bo@example.com|Bo Ade|none|account.customer|0", plan.Moves},
		{"|Keycloak user 6f1d3c1e-0000-4000-8000-000000000003|||", plan.Skipped},
		{"Ada@example.com|Ada Obi|||1 Long Rd, Dallas, TX, US", plan.Skipped},
		{"|v1 user gone|||2 Elm St", plan.Skipped},
		{"Ada@example.com|Ada Obi|||9 Oak Ave, Dallas, TX 75201, US", plan.Note},
	}
	if len(p.Rows) != len(want) {
		t.Fatalf("rows %+v", p.Rows)
	}
	for k, w := range want {
		if got := strings.Join(p.Rows[k].Cells, "|"); got != w.cells || p.Rows[k].Outcome != w.outcome {
			t.Errorf("row %d: %q %s, want %q %s", k, got, p.Rows[k].Outcome, w.cells, w.outcome)
		}
	}
	if !strings.Contains(p.Rows[5].Reason, "not found") {
		t.Errorf("reason %q", p.Rows[5].Reason)
	}
	if !strings.Contains(strings.Join(p.Notes, "\n"), "Keycloak roles with no mapping (add them to roles.v1.json, or ignore them): mystery") {
		t.Errorf("notes %v", p.Notes)
	}

	l.geoChecked = false
	p = buildPreview(l)
	for _, s := range p.Summary {
		if s.Label == "addresses verified by Google" && s.Value != "not checked" {
			t.Errorf("unchecked addresses show %q", s.Value)
		}
	}
	if p.Rows[0].Cells[4] != "2 (not checked)" {
		t.Errorf("address cell %q", p.Rows[0].Cells[4])
	}
}

func TestVerification(t *testing.T) {
	a := ada(t)
	b := mustConvert(t, row(func(u *keycloakUser) {
		u.ID, u.Email, u.SecretData = "6f1d3c1e-0000-4000-8000-000000000002", ptr("bo@example.com"), nil
	}), nil, nil)
	c := mustConvert(t, row(func(u *keycloakUser) { u.ID, u.Email = "6f1d3c1e-0000-4000-8000-000000000003", ptr("cy@example.com") }), nil, nil)
	addresses, _ := convertAddresses([]v1Address{address()}, []Account{a}, now)
	addresses[0].Verified = true
	format := "kc-pbkdf2-sha256"
	v := buildVerification([]Account{a, b, c}, addresses, []landedAccount{
		{ID: a.ID, Email: "ada@example.com", HasPassword: true, HashFormat: &format, Roles: []string{"account.customer"}, Links: 1, Addresses: 1, VerifiedAddresses: 1},
		{ID: b.ID, Email: "bo@example.com", HasPassword: true, HashFormat: &format, Roles: nil, Links: 0},
	})
	stats := map[string]string{}
	for _, s := range v.Summary {
		stats[s.Label] = s.Value
	}
	if stats["accounts in identity"] != "2 of 3" || stats["password formats"] != "kc-pbkdf2-sha256 2" ||
		stats["addresses in identity"] != "1 of 1" || stats["verified addresses"] != "1 of 1" {
		t.Errorf("summary %v", stats)
	}
	want := []string{
		"bo@example.com: password present in identity, none in Keycloak",
		"bo@example.com: roles missing account.customer (is the role key defined in identity?)",
		"bo@example.com: 0 social links, expected 1",
		"cy@example.com: not in identity",
	}
	if strings.Join(v.Problems, "\n") != strings.Join(want, "\n") {
		t.Errorf("problems:\n%s", strings.Join(v.Problems, "\n"))
	}
	if v.OK() {
		t.Error("verification with problems is OK")
	}
	if ok := buildVerification(nil, nil, nil); !ok.OK() || ok.Summary[0].Value != "0 of 0" {
		t.Errorf("empty verification %+v", ok)
	}
}

func TestUndoRemovesOnlyImportedKeycloakIDs(t *testing.T) {
	got := undoSQL([]string{adaID, "o'x"})
	want := "delete from user_account where id::text = any(array['" + adaID + "','o''x']) and exists (select 1 from user_role r " +
		"where r.user_id = user_account.id and r.granted_by = 'keycloak-import');"
	if got != want {
		t.Errorf("got %s", got)
	}
	if !strings.Contains(undoSQL(nil), "any(array[null])") {
		t.Errorf("no ids: %s", undoSQL(nil))
	}
}

func TestTakenSQLAsksForLowerCaseEmails(t *testing.T) {
	if got := takenSQL([]Account{ada(t)}); !strings.HasSuffix(got, "where lower(email) = any(array['ada@example.com'])") {
		t.Errorf("got %s", got)
	}
}

func TestLoadRoleMap(t *testing.T) {
	m, err := LoadRoleMap(filepath.Join("..", "..", "roles.v1.json"))
	if err != nil {
		t.Fatal(err)
	}
	if m["admin"] != "platform.super_admin" || m["buyer"] != "account.customer" {
		t.Errorf("role map %v", m)
	}
	if m, err := LoadRoleMap(""); err != nil || len(m) != 0 {
		t.Errorf("empty path: %v %v", m, err)
	}
	if _, err := LoadRoleMap("does-not-exist.json"); err == nil {
		t.Error("a missing file is not an error")
	}
}
