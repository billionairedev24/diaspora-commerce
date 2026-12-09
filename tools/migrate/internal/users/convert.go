package users

import (
	"encoding/base64"
	"encoding/json"
	"fmt"
	"regexp"
	"slices"
	"strconv"
	"strings"
	"time"
	"unicode/utf8"
)

// customerRole is the role every sign-up gets in identity, so every imported account gets it too.
const customerRole = "account.customer"

// importedBy marks the roles this import grants; undo removes only accounts holding one.
const importedBy = "keycloak-import"

// keycloakHashSQL is true while an identity account still holds a hash in a Keycloak format: a re-run refreshes it (the
// user changed their password in Keycloak since), never a hash identity wrote itself ({bcrypt}: changed in v2).
const keycloakHashSQL = "(user_account.password_hash is null or user_account.password_hash like '{kc-pbkdf2-%' or user_account.password_hash like '{argon2}%')"

// pbkdf2Algorithms maps Keycloak's PBKDF2 algorithm names to the digest identity's KeycloakPbkdf2PasswordEncoder uses.
var pbkdf2Algorithms = map[string]string{"pbkdf2": "sha1", "pbkdf2-sha256": "sha256", "pbkdf2-sha512": "sha512"}

// providers are the social sign-ins identity links; any other Keycloak identity provider is dropped.
var providers = map[string]string{"google": "google", "apple": "apple", "facebook": "facebook"}

// phoneAttrs are the Keycloak user attributes a phone number was kept under, the first usable one wins.
var phoneAttrs = []string{"phoneNumber", "phone_number", "phone", "mobile"}

var (
	e164     = regexp.MustCompile(`^\+[1-9][0-9]{6,14}$`)
	nonDigit = regexp.MustCompile(`[^0-9]`)
)

// keycloakUser is one row of exportSQL: a Keycloak user with its password credential, phone attributes, realm roles
// and social links. secret_data and credential_data are JSON kept as text, as Keycloak stores them.
type keycloakUser struct {
	ID               string            `json:"id"`
	Email            *string           `json:"email"`
	EmailVerified    bool              `json:"email_verified"`
	Enabled          *bool             `json:"enabled"`
	FirstName        *string           `json:"first_name"`
	LastName         *string           `json:"last_name"`
	CreatedTimestamp *int64            `json:"created_timestamp"`
	SecretData       *string           `json:"secret_data"`
	CredentialData   *string           `json:"credential_data"`
	Attrs            map[string]string `json:"attrs"`
	Roles            []string          `json:"roles"`
	Links            []keycloakLink    `json:"links"`
}

type keycloakLink struct {
	Provider string  `json:"provider"`
	Subject  string  `json:"subject"`
	Email    *string `json:"email"`
}

// Membership is one organisation role a v1 user holds in identity; the organisation must already exist there (it
// arrives from seller-service approval events), or the row is left out.
type Membership struct {
	OrgID string `json:"orgId"`
	Role  string `json:"role"`
}

// Link is one social sign-in identity keeps: provider, the provider's subject and the email it reported.
type Link struct {
	Provider string
	Subject  string
	Email    *string
}

// Account is one Keycloak user as identity stores it. Phone and PasswordHash are "" when there is none.
type Account struct {
	ID            string
	FirstName     string
	LastName      string
	Email         string
	EmailVerified bool
	Phone         string
	PasswordHash  string
	Enabled       bool
	CreatedAt     string
	Links         []Link
	Roles         []string
	UnmappedRoles []string
	Memberships   []Membership
}

// Name is the account's full name as a person reads it.
func (a Account) Name() string { return strings.TrimSpace(a.FirstName + " " + a.LastName) }

// Skipped is a v1 record that does not move. Email and Name say whose it is (or, for an address, Email and Name are its
// owner's and Address is the address on one line); ID is shown only when nothing else names it.
type Skipped struct {
	ID      string
	Email   string
	Name    string
	Owner   string // an address's v1 owner (Keycloak id)
	Address string
	Reason  string
}

// param is one of Keycloak's credential additionalParameters, which it stores as single-element lists.
func param(cd map[string]any, name, fallback string) string {
	params, _ := cd["additionalParameters"].(map[string]any)
	v, ok := params[name]
	if !ok || v == nil {
		return fallback
	}
	if list, isList := v.([]any); isList {
		if len(list) == 0 || list[0] == nil {
			return fallback
		}
		v = list[0]
	}
	switch x := v.(type) {
	case string:
		return x
	case json.Number:
		return x.String()
	default:
		return fmt.Sprint(x)
	}
}

// argon2PHC is Keycloak's argon2 credential as the standard PHC string Spring's Argon2PasswordEncoder reads. Keycloak
// keeps the parameters apart from the hash and pads its base64; the PHC form inlines the parameters and is unpadded, so
// the padding is stripped here or the encoder rejects the string.
func argon2PHC(cd map[string]any, iterations int64, salt, value string) string {
	variant, ok := map[string]string{"id": "argon2id", "i": "argon2i", "d": "argon2d"}[param(cd, "type", "id")]
	if !ok {
		variant = "argon2id"
	}
	// Keycloak writes the argon2 version in dotted hex ("1.3"); the PHC form wants it decimal (19).
	version, ok := map[string]int{"1.3": 19, "1.0": 16}[param(cd, "version", "1.3")]
	if !ok {
		version = 19
	}
	return fmt.Sprintf("$%s$v=%d$m=%s,t=%d,p=%s$%s$%s", variant, version, param(cd, "memory", "7168"), iterations,
		param(cd, "parallelism", "1"), strings.TrimRight(salt, "="), strings.TrimRight(value, "="))
}

// passwordHash is the hash as identity stores it: {kc-pbkdf2-*}iterations$salt$key, {argon2}$argon2id$…, or "" when the
// credential is missing, unreadable or in an algorithm identity cannot verify (the user signs in with their provider or
// uses Forgot password).
func passwordHash(secretData, credentialData string) string {
	if secretData == "" || credentialData == "" {
		return ""
	}
	var sd struct {
		Salt  string `json:"salt"`
		Value string `json:"value"`
	}
	if json.Unmarshal([]byte(secretData), &sd) != nil {
		return ""
	}
	dec := json.NewDecoder(strings.NewReader(credentialData))
	dec.UseNumber()
	var cd map[string]any
	if dec.Decode(&cd) != nil {
		return ""
	}
	rawAlg, _ := cd["algorithm"].(string)
	rawAlg = strings.ToLower(rawAlg)
	alg, isPbkdf2 := pbkdf2Algorithms[rawAlg]
	if !isPbkdf2 && rawAlg != "argon2" {
		return ""
	}
	// hashIterations must be a whole number of at least 1 (5.0 is not, as in Keycloak's own reader).
	n, _ := cd["hashIterations"].(json.Number)
	iterations, err := strconv.ParseInt(n.String(), 10, 64)
	if err != nil || iterations < 1 || sd.Salt == "" || sd.Value == "" {
		return ""
	}
	if _, err := base64.StdEncoding.DecodeString(sd.Salt); err != nil {
		return ""
	}
	if _, err := base64.StdEncoding.DecodeString(sd.Value); err != nil {
		return ""
	}
	if rawAlg == "argon2" {
		return "{argon2}" + argon2PHC(cd, iterations, sd.Salt, sd.Value)
	}
	return fmt.Sprintf("{kc-pbkdf2-%s}%d$%s$%s", alg, iterations, sd.Salt, sd.Value)
}

// passwordKind names a stored hash for the preview: argon2, PBKDF2 or none.
func passwordKind(hash string) string {
	switch {
	case strings.HasPrefix(hash, "{argon2}"):
		return "argon2"
	case strings.HasPrefix(hash, "{kc-pbkdf2-"):
		return "PBKDF2"
	default:
		return "none"
	}
}

// phoneOf is the first phone attribute written as an international +number that is valid E.164, or "". A number
// without its country code is not guessed at.
func phoneOf(attrs map[string]string) string {
	for _, name := range phoneAttrs {
		raw := attrs[name]
		if raw == "" || !strings.HasPrefix(strings.TrimSpace(raw), "+") {
			continue
		}
		if digits := "+" + nonDigit.ReplaceAllString(raw, ""); e164.MatchString(digits) {
			return digits
		}
	}
	return ""
}

// rolesOf is the identity roles for a user's Keycloak roles: every account is a customer and mapped roles add to that.
// Keycloak's built-in roles are ignored; any other role without a mapping is returned to be reported.
func rolesOf(keycloakRoles []string, roleMap map[string]string) (roles, unmapped []string) {
	roles = []string{customerRole}
	for _, name := range keycloakRoles {
		if key := roleMap[name]; key != "" {
			if !slices.Contains(roles, key) {
				roles = append(roles, key)
			}
			continue
		}
		if !strings.HasPrefix(name, "default-roles-") && !strings.HasPrefix(name, "offline_access") &&
			!strings.HasPrefix(name, "uma_authorization") {
			unmapped = append(unmapped, name)
		}
	}
	return roles, unmapped
}

// convert is one Keycloak user as an identity account, or why it cannot move (identity signs in by email).
func convert(u keycloakUser, roleMap map[string]string, memberships map[string][]Membership) (Account, *Skipped) {
	email := strings.TrimSpace(deref(u.Email))
	if email == "" || !strings.Contains(email, "@") {
		return Account{}, &Skipped{ID: u.ID, Name: strings.TrimSpace(deref(u.FirstName) + " " + deref(u.LastName)), Reason: "no email address"}
	}
	local, _, _ := strings.Cut(email, "@")
	firstName := deref(u.FirstName)
	if firstName == "" {
		firstName = local
	}
	var ms int64
	if u.CreatedTimestamp != nil {
		ms = *u.CreatedTimestamp
	}
	var links []Link
	for _, l := range u.Links {
		if p, ok := providers[strings.ToLower(l.Provider)]; ok && l.Subject != "" {
			links = append(links, Link{Provider: p, Subject: l.Subject, Email: l.Email})
		}
	}
	roles, unmapped := rolesOf(u.Roles, roleMap)
	return Account{
		ID: u.ID, FirstName: truncate(firstName, 80), LastName: truncate(deref(u.LastName), 80), Email: truncate(email, 254),
		EmailVerified: u.EmailVerified, Phone: phoneOf(u.Attrs),
		PasswordHash: passwordHash(deref(u.SecretData), deref(u.CredentialData)),
		Enabled:      u.Enabled == nil || *u.Enabled, CreatedAt: isoTime(time.UnixMilli(ms)),
		Links: links, Roles: roles, UnmappedRoles: unmapped, Memberships: memberships[u.ID],
	}, nil
}

// convertAll converts every exported user. identity keeps one account per email: a second user with the same email
// (in any case) is skipped and listed with the first one's id.
func convertAll(rows []keycloakUser, roleMap map[string]string, memberships map[string][]Membership) ([]Account, []Skipped) {
	var accounts []Account
	var skipped []Skipped
	seen := map[string]string{}
	for _, row := range rows {
		a, s := convert(row, roleMap, memberships)
		if s != nil {
			skipped = append(skipped, *s)
			continue
		}
		key := strings.ToLower(a.Email)
		if first, dup := seen[key]; dup {
			skipped = append(skipped, Skipped{ID: a.ID, Email: a.Email, Name: a.Name(),
				Reason: fmt.Sprintf("email %s already belongs to %s", a.Email, first)})
			continue
		}
		seen[key] = a.ID
		accounts = append(accounts, a)
	}
	return accounts, skipped
}

// dropTaken skips accounts whose email v2 already holds under another id (taken: lower(email) -> that v2 id). That is
// a test sign-up on a test environment; production v2 has no accounts before the import. The v2 account is left alone.
func dropTaken(accounts []Account, taken map[string]string) (kept []Account, skipped []Skipped) {
	for _, a := range accounts {
		if other := taken[strings.ToLower(a.Email)]; other != "" {
			skipped = append(skipped, Skipped{ID: a.ID, Email: a.Email, Name: a.Name(), Reason: fmt.Sprintf(
				"email already belongs to v2 account %s, left as it is (a test sign-up; not expected in production)", other)})
			continue
		}
		kept = append(kept, a)
	}
	return kept, skipped
}

// isoTime is t in UTC the way Python's isoformat() writes it: microseconds only when there are any, offset +00:00.
func isoTime(t time.Time) string {
	t = t.UTC()
	if t.Nanosecond()/1000 == 0 {
		return t.Format("2006-01-02T15:04:05-07:00")
	}
	return t.Format("2006-01-02T15:04:05.000000-07:00")
}

// truncate keeps the first n characters (not bytes) of s.
func truncate(s string, n int) string {
	if utf8.RuneCountInString(s) <= n {
		return s
	}
	return string([]rune(s)[:n])
}

func deref(s *string) string {
	if s == nil {
		return ""
	}
	return *s
}
