package users

import (
	"context"
	"fmt"
	"strconv"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/billionairedev24/diaspora-commerce/tools/migrate/internal/geo"
)

// usStates turns a US state written out into the code v2 keeps.
var usStates = map[string]string{
	"alabama": "AL", "alaska": "AK", "arizona": "AZ", "arkansas": "AR", "california": "CA", "colorado": "CO",
	"connecticut": "CT", "delaware": "DE", "district of columbia": "DC", "florida": "FL", "georgia": "GA", "hawaii": "HI",
	"idaho": "ID", "illinois": "IL", "indiana": "IN", "iowa": "IA", "kansas": "KS", "kentucky": "KY", "louisiana": "LA",
	"maine": "ME", "maryland": "MD", "massachusetts": "MA", "michigan": "MI", "minnesota": "MN", "mississippi": "MS",
	"missouri": "MO", "montana": "MT", "nebraska": "NE", "nevada": "NV", "new hampshire": "NH", "new jersey": "NJ",
	"new mexico": "NM", "new york": "NY", "north carolina": "NC", "north dakota": "ND", "ohio": "OH", "oklahoma": "OK",
	"oregon": "OR", "pennsylvania": "PA", "rhode island": "RI", "south carolina": "SC", "south dakota": "SD",
	"tennessee": "TN", "texas": "TX", "utah": "UT", "vermont": "VT", "virginia": "VA", "washington": "WA",
	"west virginia": "WV", "wisconsin": "WI", "wyoming": "WY", "puerto rico": "PR"}

// addressLimit is one customer_address column size (identity V3__address_book.sql), in the order they are checked.
type addressLimit struct {
	field string
	max   int
}

var addressLimits = []addressLimit{{"label", 30}, {"line1", 120}, {"line2", 60}, {"city", 60}, {"state", 10}, {"postal code", 12}}

// v1Address is one row of addressSQL: a v1 profile address with its owner's Keycloak id. lat and lng are numeric, which
// arrive as JSON numbers (or strings, when read through text).
type v1Address struct {
	ID          string    `json:"id"`
	UserID      *string   `json:"user_id"`
	Label       *string   `json:"label"`
	Line1       *string   `json:"line1"`
	Line2       *string   `json:"line2"`
	City        *string   `json:"city"`
	State       *string   `json:"state"`
	PostalCode  *string   `json:"postal_code"`
	CountryCode *string   `json:"country_code"`
	Phone       *string   `json:"phone"`
	Lat         flexFloat `json:"lat"`
	Lng         flexFloat `json:"lng"`
	IsDefault   bool      `json:"is_default"`
	CreatedAt   *string   `json:"created_at"`
	UpdatedAt   *string   `json:"updated_at"`
}

// oneLine is the v1 address as a person reads it: "12 Main St, Apt 4, Dallas, Texas 75201, US".
func (r v1Address) oneLine() string {
	return joinAddress(deref(r.Line1), deref(r.Line2), deref(r.City), deref(r.State), deref(r.PostalCode), deref(r.CountryCode))
}

// flexFloat is a number that may arrive as a JSON number or a numeric string; nil when null or absent.
type flexFloat struct{ v *float64 }

func (f *flexFloat) UnmarshalJSON(b []byte) error {
	s := strings.Trim(strings.TrimSpace(string(b)), `"`)
	if s == "" || s == "null" {
		f.v = nil
		return nil
	}
	n, err := strconv.ParseFloat(s, 64)
	if err != nil {
		return fmt.Errorf("not a number: %s: %w", s, err)
	}
	f.v = &n
	return nil
}

// Address is one v1 address as an identity customer_address. Label, Phone, Line2 and State are "" when there is none.
type Address struct {
	ID         string
	UserID     string
	Label      string
	FullName   string
	Phone      string
	Line1      string
	Line2      string
	City       string
	State      string
	PostalCode string
	Country    string
	Latitude   *float64
	Longitude  *float64
	IsDefault  bool
	CreatedAt  string
	UpdatedAt  string
	Verified   bool
	Check      string // verified | not found | not checked (why)
}

// OneLine is the address as a person reads it.
func (d Address) OneLine() string {
	return joinAddress(d.Line1, d.Line2, d.City, d.State, d.PostalCode, d.Country)
}

func joinAddress(line1, line2, city, state, postal, country string) string {
	var parts []string
	for _, p := range []string{line1, line2, city, strings.TrimSpace(state + " " + postal), country} {
		if p = strings.TrimSpace(p); p != "" {
			parts = append(parts, p)
		}
	}
	return strings.Join(parts, ", ")
}

// addressPhone is a phone in E.164 as v2 stores it: a +number as it is, a 10-digit (or 1 + 10-digit) number in the US
// as +1; otherwise "".
func addressPhone(raw, country string) string {
	if strings.TrimSpace(raw) == "" {
		return ""
	}
	digits := nonDigit.ReplaceAllString(raw, "")
	var out string
	switch {
	case strings.HasPrefix(strings.TrimSpace(raw), "+"):
		out = "+" + digits
	case country == "US" && len(digits) == 10:
		out = "+1" + digits
	case country == "US" && len(digits) == 11 && strings.HasPrefix(digits, "1"):
		out = "+" + digits
	default:
		return ""
	}
	if !e164.MatchString(out) {
		return ""
	}
	return out
}

// addressState is the state as v2 keeps it: a US state name becomes its code, anything else is upper-cased.
func addressState(raw, country string) string {
	v := strings.TrimSpace(raw)
	if v == "" {
		return ""
	}
	if country == "US" {
		if code, ok := usStates[strings.ToLower(v)]; ok {
			return code
		}
	}
	return strings.ToUpper(v)
}

// convertAddress is one v1 address as a v2 customer_address, or why it cannot move. Nothing is shortened: v2's limits
// are smaller than v1's, and a cut street or postal code would send a parcel to the wrong door.
func convertAddress(r v1Address, accounts map[string]*Account, now time.Time) (Address, *Skipped) {
	skip := func(reason string) (Address, *Skipped) { //nolint:unparam // reads as the function's own two results
		return Address{}, &Skipped{ID: r.ID, Owner: deref(r.UserID), Address: r.oneLine(), Reason: reason}
	}
	owner := accounts[deref(r.UserID)]
	if owner == nil {
		return skip("its owner is not imported (no Keycloak user, or the user was skipped)")
	}
	country := strings.ToUpper(strings.TrimSpace(deref(r.CountryCode)))
	if utf8.RuneCountInString(country) != 2 {
		shown := "none"
		if r.CountryCode != nil {
			shown = "'" + *r.CountryCode + "'"
		}
		a, s := skip(fmt.Sprintf("country %s is not a 2-letter code", shown))
		s.Email, s.Name = owner.Email, owner.Name()
		return a, s
	}
	fields := map[string]string{
		"label": strings.TrimSpace(deref(r.Label)), "line1": strings.TrimSpace(deref(r.Line1)),
		"line2": strings.TrimSpace(deref(r.Line2)), "city": strings.TrimSpace(deref(r.City)),
		"state": addressState(deref(r.State), country), "postal code": strings.TrimSpace(deref(r.PostalCode)),
	}
	ownerSkip := func(reason string) (Address, *Skipped) {
		a, s := skip(reason)
		s.Email, s.Name = owner.Email, owner.Name()
		return a, s
	}
	for _, name := range []string{"line1", "city", "postal code"} {
		if fields[name] == "" {
			return ownerSkip(fmt.Sprintf("no %s (v2 requires it)", name))
		}
	}
	for _, l := range addressLimits {
		if n := utf8.RuneCountInString(fields[l.field]); n > l.max {
			return ownerSkip(fmt.Sprintf("%s is %d characters, v2 keeps %d: shorten it by hand", l.field, n, l.max))
		}
	}
	phone := addressPhone(deref(r.Phone), country)
	if phone == "" {
		phone = owner.Phone
	}
	fullName := truncate(owner.Name(), 100)
	if fullName == "" {
		fullName, _, _ = strings.Cut(owner.Email, "@")
	}
	created := deref(r.CreatedAt)
	if created == "" {
		created = isoTime(now)
	}
	updated := deref(r.UpdatedAt)
	if updated == "" {
		updated = created
	}
	return Address{
		ID: r.ID, UserID: owner.ID, Label: fields["label"], FullName: fullName, Phone: phone,
		Line1: fields["line1"], Line2: fields["line2"], City: fields["city"], State: fields["state"],
		PostalCode: fields["postal code"], Country: country, Latitude: r.Lat.v, Longitude: r.Lng.v,
		IsDefault: r.IsDefault, CreatedAt: created, UpdatedAt: updated, Check: "not checked",
	}, nil
}

// convertAddresses converts every v1 address of an imported account. v2 allows one default address per user: the first
// default per user wins (rows come default first, newest first).
func convertAddresses(rows []v1Address, accounts []Account, now time.Time) ([]Address, []Skipped) {
	byID := make(map[string]*Account, len(accounts))
	for i := range accounts {
		byID[accounts[i].ID] = &accounts[i]
	}
	var out []Address
	var skipped []Skipped
	hasDefault := map[string]bool{}
	for _, r := range rows {
		d, s := convertAddress(r, byID, now)
		if s != nil {
			skipped = append(skipped, *s)
			continue
		}
		if d.IsDefault {
			if hasDefault[d.UserID] {
				d.IsDefault = false
			}
			hasDefault[d.UserID] = true
		}
		out = append(out, d)
	}
	return out, skipped
}

// verifyAddress marks d verified, in Google's standard form, only when Google confirmed it with coordinates. geo answers
// VALID without coordinates when it could not ask Google; that is "not checked", never verified. An address that is not
// verified moves as v1 had it and the customer confirms it at checkout.
func verifyAddress(ctx context.Context, d *Address, checker geo.Checker) {
	if d.Country != "US" {
		d.Check = "not checked (outside the US)"
		return
	}
	v, err := checker.Validate(ctx, geo.Address{Line1: d.Line1, Line2: d.Line2, City: d.City, State: d.State,
		PostalCode: d.PostalCode, Country: d.Country})
	if err != nil {
		d.Check = fmt.Sprintf("not checked (geo: %v)", err)
		return
	}
	if v.Status == "NOT_FOUND" {
		d.Check = "not found"
		return
	}
	std := v.Standardized
	if std == nil {
		std = &geo.Standardized{}
	}
	hasCoordinates := std.Lat != 0 || std.Lon != 0
	if v.Status != "VALID" || !hasCoordinates || std.Line1 == "" || std.PostalCode == "" {
		status := v.Status
		if status == "" {
			status = "nothing"
		}
		d.Check = fmt.Sprintf("not checked (geo answered %s without coordinates)", status)
		return
	}
	fields := map[string]string{"line1": std.Line1, "line2": or(std.Line2, d.Line2), "city": or(std.City, d.City),
		"state": or(std.State, d.State), "postal code": std.PostalCode}
	for _, l := range addressLimits {
		if v, ok := fields[l.field]; ok && utf8.RuneCountInString(v) > l.max {
			d.Check = "not checked (Google's form is longer than v2 keeps)"
			return
		}
	}
	d.Line1, d.Line2, d.City, d.State, d.PostalCode = fields["line1"], fields["line2"], fields["city"], fields["state"], fields["postal code"]
	lat, lon := std.Lat, std.Lon
	d.Latitude, d.Longitude = &lat, &lon
	d.Verified, d.Check = true, "verified"
}

func or(s, fallback string) string {
	if s != "" {
		return s
	}
	return fallback
}
