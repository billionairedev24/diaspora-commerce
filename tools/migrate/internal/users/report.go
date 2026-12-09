package users

import (
	"fmt"
	"slices"
	"sort"
	"strconv"
	"strings"

	"github.com/billionairedev24/diaspora-commerce/tools/migrate/internal/plan"
)

// buildPreview is what the step would do, as counts, a table of every user (and every address a person should look
// at) and the identity SQL. It reads nothing.
func buildPreview(l loaded) plan.Preview {
	perUser := map[string][2]int{} // user id -> addresses, verified
	for _, d := range l.addresses {
		c := perUser[d.UserID]
		c[0]++
		if d.Verified {
			c[1]++
		}
		perUser[d.UserID] = c
	}
	var noPassword, social, staff, member, unverifiedEmail, disabled, noPhone, verified int
	unmapped := map[string]bool{}
	rows := make([]plan.Row, 0, len(l.accounts)+len(l.skipped)+len(l.skippedAddresses))
	for _, a := range l.accounts {
		row := plan.Row{Cells: []string{a.Email, a.Name(), passwordKind(a.PasswordHash), strings.Join(a.Roles, ", "),
			addressCell(perUser[a.ID], l.geoChecked)}, Outcome: plan.Moves}
		if a.PasswordHash == "" {
			noPassword++
			row.Reason = "no portable password: signs in with their provider, or uses Forgot password"
		}
		if len(a.Links) > 0 {
			social++
		}
		if len(a.Roles) > 1 {
			staff++
		}
		if len(a.Memberships) > 0 {
			member++
		}
		if !a.EmailVerified {
			unverifiedEmail++
		}
		if !a.Enabled {
			disabled++
		}
		for _, r := range a.UnmappedRoles {
			unmapped[r] = true
		}
		rows = append(rows, row)
	}
	for _, s := range l.skipped {
		name := s.Name
		if name == "" && s.Email == "" {
			name = "Keycloak user " + s.ID
		}
		rows = append(rows, plan.Row{Cells: []string{s.Email, name, "", "", ""}, Outcome: plan.Skipped, Reason: s.Reason})
	}

	// Addresses a person should look at: every skipped one, and every one that moves unverified.
	owners := map[string][2]string{} // Keycloak id -> email, name, for owners that are not imported
	for _, u := range l.users {
		owners[u.ID] = [2]string{strings.TrimSpace(deref(u.Email)), strings.TrimSpace(deref(u.FirstName) + " " + deref(u.LastName))}
	}
	accountByID := make(map[string]Account, len(l.accounts))
	for _, a := range l.accounts {
		accountByID[a.ID] = a
	}
	for _, s := range l.skippedAddresses {
		email, name := s.Email, s.Name
		if email == "" && name == "" {
			if o, ok := owners[s.Owner]; ok {
				email, name = o[0], o[1]
			}
			if email == "" && name == "" {
				name = "v1 user " + s.Owner
			}
		}
		rows = append(rows, plan.Row{Cells: []string{email, name, "", "", s.Address}, Outcome: plan.Skipped, Reason: s.Reason})
	}
	for _, d := range l.addresses {
		if d.Phone == "" {
			noPhone++
		}
		if d.Verified {
			verified++
			continue
		}
		owner := accountByID[d.UserID]
		rows = append(rows, plan.Row{Cells: []string{owner.Email, owner.Name(), "", "", d.OneLine()}, Outcome: plan.Note,
			Reason: "not verified (" + d.Check + "): moves as v1 had it, the customer confirms it at checkout"})
	}

	verifiedValue := strconv.Itoa(verified)
	if !l.geoChecked {
		verifiedValue = "not checked"
	}
	summary := []plan.Stat{
		{Label: "users to import", Value: strconv.Itoa(len(l.accounts)), Tone: "ok"},
		{Label: "with a portable password", Value: strconv.Itoa(len(l.accounts) - noPassword)},
		{Label: "social-only or no password", Value: strconv.Itoa(noPassword)},
		{Label: "with a social link", Value: strconv.Itoa(social)},
		{Label: "with staff, seller or provider roles", Value: strconv.Itoa(staff)},
	}
	if member > 0 {
		summary = append(summary, plan.Stat{Label: "with an org membership", Value: strconv.Itoa(member)})
	}
	summary = append(summary,
		plan.Stat{Label: "email not verified", Value: strconv.Itoa(unverifiedEmail)},
		plan.Stat{Label: "disabled", Value: strconv.Itoa(disabled)},
		plan.Stat{Label: "users skipped", Value: strconv.Itoa(len(l.skipped)), Tone: warnIf(len(l.skipped) > 0)},
		plan.Stat{Label: "addresses to import", Value: strconv.Itoa(len(l.addresses)), Tone: "ok"},
		plan.Stat{Label: "addresses without a phone", Value: strconv.Itoa(noPhone)},
		plan.Stat{Label: "addresses verified by Google", Value: verifiedValue},
		plan.Stat{Label: "addresses not verified", Value: strconv.Itoa(len(l.addresses) - verified), Tone: warnIf(len(l.addresses) > verified)},
		plan.Stat{Label: "addresses skipped", Value: strconv.Itoa(len(l.skippedAddresses)), Tone: warnIf(len(l.skippedAddresses) > 0)},
	)

	var notes []string
	if len(unmapped) > 0 {
		names := make([]string, 0, len(unmapped))
		for r := range unmapped {
			names = append(names, r)
		}
		sort.Strings(names)
		notes = append(notes, "Keycloak roles with no mapping (add them to roles.v1.json, or ignore them): "+strings.Join(names, ", "))
	}
	if noPassword > 0 {
		notes = append(notes, "users without a portable password sign in with their provider, or use Forgot password")
	}
	if noPhone > 0 {
		notes = append(notes, "addresses without a phone: v2 asks for one at the next checkout")
	}
	if !l.geoChecked {
		notes = append(notes, "addresses were not checked with Google (no geo service given): they move unverified and customers confirm them at checkout")
	}
	if !l.takenChecked {
		notes = append(notes, "identity was not asked which emails it already holds: an email v2 already has under another id would stop the apply")
	}
	return plan.Preview{
		Step:    "users",
		Summary: summary,
		Columns: []string{"Email", "Name", "Password", "Roles", "Addresses"},
		Rows:    rows,
		Notes:   notes,
		Batches: []plan.Batch{{Target: "identity", Statements: statements(l.accounts, l.addresses)}},
	}
}

func addressCell(c [2]int, geoChecked bool) string {
	switch {
	case c[0] == 0:
		return "0"
	case !geoChecked:
		return fmt.Sprintf("%d (not checked)", c[0])
	default:
		return fmt.Sprintf("%d (%d verified)", c[0], c[1])
	}
}

func warnIf(b bool) string {
	if b {
		return "warn"
	}
	return ""
}

// landedAccount is one row of verifySQL: what identity holds for an imported account.
type landedAccount struct {
	ID                string   `json:"id"`
	Email             string   `json:"email"`
	EmailVerified     bool     `json:"email_verified"`
	Enabled           bool     `json:"enabled"`
	HasPassword       bool     `json:"has_password"`
	HashFormat        *string  `json:"hash_format"`
	Roles             []string `json:"roles"`
	Links             int      `json:"links"`
	Addresses         int      `json:"addresses"`
	VerifiedAddresses int      `json:"verified_addresses"`
}

// buildVerification compares what should have landed (accounts, addresses) with what identity holds (landed).
func buildVerification(accounts []Account, addresses []Address, landed []landedAccount) plan.Verification {
	byID := make(map[string]landedAccount, len(landed))
	for _, r := range landed {
		byID[r.ID] = r
	}
	wantAddresses, wantVerified := map[string]int{}, map[string]int{}
	totalVerified := 0
	for _, d := range addresses {
		wantAddresses[d.UserID]++
		if d.Verified {
			wantVerified[d.UserID]++
			totalVerified++
		}
	}
	problems := []string{}
	for _, a := range accounts {
		r, ok := byID[a.ID]
		if !ok {
			problems = append(problems, a.Email+": not in identity")
			continue
		}
		if !strings.EqualFold(r.Email, a.Email) {
			problems = append(problems, fmt.Sprintf("%s (%s): email %s in identity, expected %s", a.Name(), a.ID, r.Email, a.Email))
		}
		if (a.PasswordHash != "") != r.HasPassword {
			problems = append(problems, fmt.Sprintf("%s: password %s in identity, %s in Keycloak", a.Email,
				pick(r.HasPassword, "present", "missing"), pick(a.PasswordHash != "", "present", "none")))
		}
		var missing []string
		for _, k := range a.Roles {
			if !slices.Contains(r.Roles, k) {
				missing = append(missing, k)
			}
		}
		if len(missing) > 0 {
			problems = append(problems, fmt.Sprintf("%s: roles missing %s (is the role key defined in identity?)", a.Email, strings.Join(missing, ", ")))
		}
		if r.Links < len(a.Links) {
			problems = append(problems, fmt.Sprintf("%s: %d social links, expected %d", a.Email, r.Links, len(a.Links)))
		}
		if r.Addresses < wantAddresses[a.ID] {
			problems = append(problems, fmt.Sprintf("%s: %d addresses, expected %d", a.Email, r.Addresses, wantAddresses[a.ID]))
		}
		if r.VerifiedAddresses < wantVerified[a.ID] {
			problems = append(problems, fmt.Sprintf("%s: %d verified addresses, expected %d", a.Email, r.VerifiedAddresses, wantVerified[a.ID]))
		}
	}
	formats := map[string]int{}
	gotAddresses, gotVerified := 0, 0
	for id, r := range byID {
		key := "(no password)"
		if r.HashFormat != nil && *r.HashFormat != "" {
			key = *r.HashFormat
		}
		formats[key]++
		gotAddresses += min(r.Addresses, wantAddresses[id])
		gotVerified += min(r.VerifiedAddresses, wantVerified[id])
	}
	keys := make([]string, 0, len(formats))
	for k := range formats {
		keys = append(keys, k)
	}
	sort.Strings(keys)
	parts := make([]string, len(keys))
	for k, f := range keys {
		parts[k] = fmt.Sprintf("%s %d", f, formats[f])
	}
	return plan.Verification{
		Step: "users",
		Summary: []plan.Stat{
			{Label: "accounts in identity", Value: fmt.Sprintf("%d of %d", len(byID), len(accounts)), Tone: okOrBad(len(byID) == len(accounts))},
			{Label: "password formats", Value: strings.Join(parts, ", ")},
			{Label: "addresses in identity", Value: fmt.Sprintf("%d of %d", gotAddresses, len(addresses)), Tone: okOrBad(gotAddresses == len(addresses))},
			{Label: "verified addresses", Value: fmt.Sprintf("%d of %d", gotVerified, totalVerified), Tone: okOrBad(gotVerified == totalVerified)},
		},
		Problems: problems,
	}
}

func okOrBad(ok bool) string {
	if ok {
		return "ok"
	}
	return "bad"
}

func pick(b bool, yes, no string) string {
	if b {
		return yes
	}
	return no
}
