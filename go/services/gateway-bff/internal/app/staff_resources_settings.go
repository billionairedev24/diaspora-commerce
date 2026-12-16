package app

import (
	"context"
	"net/http"
	"net/url"
	"sort"
	"strconv"
	"strings"

	"github.com/billionairedev24/diaspora-commerce/go/services/gateway-bff/internal/domain"
	"github.com/billionairedev24/diaspora-commerce/go/services/gateway-bff/internal/port"
)

// ---------------------------------------------------------------- markets (content)

func marketsResource() *staffResource {
	load := func(ctx context.Context, sc staffCtx, q staffQuery) ([]jobj, error) {
		var raw any
		if err := sc.get(ctx, sc.up.Content, "/v1/markets/draft/countries", nil, &raw); err != nil {
			return nil, err
		}
		out := []jobj{}
		for _, c := range jpage(raw).items {
			if q.Status == "" || jstr(c, "status") == q.Status {
				out = append(out, c)
			}
		}
		return out, nil
	}
	return &staffResource{
		key: "markets", module: "markets", title: "Countries", statusKey: "status",
		columns: []domain.Column{col("code", "Code", "mono", 10), col("name", "Country", "strong", 30), col("liveRegions", "Live states", "number", 15),
			col("regionCount", "States", "number", 12), col("status", "Status", "status", 33)},
		facets:     domain.StaffFacets("LIVE", "COMING_SOON", "PLANNED", "PAUSED"),
		idOf:       func(o jobj) string { return jstr(o, "code") },
		list:       listAll(load),
		get:        getByPath("/v1/markets/draft/countries/", upContent),
		titleOf:    func(o jobj) string { return jstr(o, "name") },
		subtitleOf: func(o jobj) string { return jstr(o, "liveRegions") + " states live · draft" },
		sections:   func(o jobj) []domain.DetailSection { return autoSections(o, "status", "regions") },
		tables: func(o jobj) []domain.DetailTable {
			rows := objs(o, "regions")
			for _, r := range rows {
				on := []string{}
				if caps, ok := r["capabilities"].(map[string]any); ok {
					for k, v := range caps {
						if b, _ := v.(bool); b {
							on = append(on, domain.Humanize(k))
						}
					}
				}
				r["switchedOn"] = strings.Join(on, ", ")
			}
			return []domain.DetailTable{tableOf("States and provinces", rows, []domain.Column{col("code", "Code", "mono", 12), col("name", "Name", "strong", 28), col("kind", "Kind", "text", 15), col("switchedOn", "Switched on", "text", 45)}, "code")}
		},
		actions: []staffAction{
			{key: "publish", label: "Publish markets", tone: "primary", permission: "content:markets.edit", form: noteForm("Publish the draft as a new version", "Publish", false),
				run: func(ctx context.Context, sc staffCtx, _ jobj, v jobj) error {
					return sc.post(ctx, sc.up.Content, "/v1/markets/publications", omitEmpty(jobj{"note": vs(v, "note")}), nil)
				}},
			{key: "activate-all", label: "Activate every state", tone: "neutral", permission: "content:markets.edit", confirm: "Switch on every capability in every state (draft)?",
				run: func(ctx context.Context, sc staffCtx, o jobj, _ jobj) error {
					return sc.post(ctx, sc.up.Content, "/v1/markets/draft/countries/"+url.PathEscape(jstr(o, "code"))+"/activate-all", jobj{}, nil)
				}},
			{key: "deactivate-all", label: "Deactivate every state", tone: "danger", permission: "content:markets.edit", confirm: "Switch off every capability in every state (draft)?",
				run: func(ctx context.Context, sc staffCtx, o jobj, _ jobj) error {
					return sc.post(ctx, sc.up.Content, "/v1/markets/draft/countries/"+url.PathEscape(jstr(o, "code"))+"/deactivate-all", jobj{}, nil)
				}},
		},
		edit: &staffEdit{permission: "content:markets.edit",
			form: func(o jobj) domain.Form {
				return domain.Form{Title: "Edit country (draft)", SubmitLabel: "Save draft", Fields: []domain.FormField{
					withValue(withOptions(ff("status", "Status", "select", true), domain.StaffOptions("LIVE", "PAUSED", "COMING_SOON", "PLANNED")), jstr(o, "status")),
					withValue(withMax(ff("launchNote", "Launch note", "text", false), 200), jstr(o, "launchNote"))}}
			},
			save: func(ctx context.Context, sc staffCtx, o jobj, v jobj, _ string) error {
				return sc.call(ctx, sc.up.Content, port.StaffCall{Method: http.MethodPatch, Path: "/v1/markets/draft/countries/" + url.PathEscape(jstr(o, "code")),
					Body: jobj{"status": vs(v, "status"), "launchNote": vs(v, "launchNote")}}, nil)
			}},
	}
}

// ---------------------------------------------------------------- site settings (content)

var staffSocials = []string{"instagram", "facebook", "tiktok", "x", "youtube", "linkedin", "whatsapp"}

// withPlaceholder sets the grey example text of a form field.
func withPlaceholder(f domain.FormField, p string) domain.FormField {
	f.Placeholder = p
	return f
}

// staffSocialSlots is how many social links the form offers.
const staffSocialSlots = 6

func staffSocialLabel(n string) string {
	switch n {
	case "x":
		return "X"
	case "tiktok":
		return "TikTok"
	case "youtube":
		return "YouTube"
	case "linkedin":
		return "LinkedIn"
	case "whatsapp":
		return "WhatsApp channel"
	}
	return domain.Humanize(n)
}

// phoneInput shows a stored +E.164 number the way staff type it.
func phoneInput(e164 string) string {
	if _, display, ok := normalisePhone(e164); ok {
		return display
	}
	return e164
}

// normalisePhone reads a phone number as typed and returns it in E.164 plus the way it is shown to customers. A number with no country
// code is a US number. "(512) 508-8885" becomes +15125088885 and "+1 (512) 508-8885".
func normalisePhone(in string) (e164, display string, ok bool) {
	in = strings.TrimSpace(in)
	if in == "" {
		return "", "", false
	}
	plus := strings.HasPrefix(in, "+")
	digits := strings.Map(func(r rune) rune {
		if r >= '0' && r <= '9' {
			return r
		}
		return -1
	}, in)
	switch {
	case !plus && len(digits) == 10:
		digits = "1" + digits
	case !plus && len(digits) == 11 && digits[0] == '1':
	case !plus:
		return "", "", false
	}
	if len(digits) < 8 || len(digits) > 15 || digits[0] == '0' {
		return "", "", false
	}
	e164 = "+" + digits
	if len(digits) == 11 && digits[0] == '1' {
		return e164, "+1 (" + digits[1:4] + ") " + digits[4:7] + "-" + digits[7:], true
	}
	return e164, "+" + digits[:len(digits)-10] + " " + digits[len(digits)-10:len(digits)-7] + " " + digits[len(digits)-7:len(digits)-4] + " " + digits[len(digits)-4:], true
}

func siteAddressLine(o jobj) string {
	name := jstr(o, "contacts.address.name")
	line1 := jstr(o, "contacts.address.line1")
	line2 := jstr(o, "contacts.address.line2")
	city := jstr(o, "contacts.address.city")
	region := jstr(o, "contacts.address.region")
	postal := jstr(o, "contacts.address.postalCode")
	if name == "" && line1 == "" && city == "" && region == "" && postal == "" {
		return ""
	}
	street := line1
	if line2 != "" {
		if street != "" {
			street += ", " + line2
		} else {
			street = line2
		}
	}
	var locality string
	switch {
	case city != "" && region != "":
		locality = strings.TrimSpace(city + ", " + region + " " + postal)
	case city != "":
		locality = strings.TrimSpace(city + " " + postal)
	case region != "":
		locality = strings.TrimSpace(region + " " + postal)
	default:
		locality = postal
	}
	parts := []string{}
	for _, p := range []string{name, street, locality} {
		if p != "" {
			parts = append(parts, p)
		}
	}
	return strings.Join(parts, " · ")
}

func siteSettingsResource() *staffResource {
	get := func(ctx context.Context, sc staffCtx, _ string) (jobj, error) {
		var o jobj
		if err := sc.get(ctx, sc.up.Content, "/v1/site-config/settings", nil, &o); err != nil {
			return nil, err
		}
		o["id"] = "site"
		o["addressSummary"] = siteAddressLine(o)
		for _, s := range objs(o, "socials") {
			o["social."+jstr(s, "network")] = jstr(s, "url")
		}
		return o, nil
	}
	return &staffResource{
		key: "site-settings", module: "siteCfg", title: "Site settings",
		columns: []domain.Column{col("contacts.supportPhoneDisplay", "Support phone", "text", 18), col("contacts.emails.support", "Support email", "text", 22),
			col("addressSummary", "Address", "text", 28), col("smsProgramName", "SMS program", "text", 14), col("revision", "Revision", "number", 8), col("updatedAt", "Updated", "datetime", 10)},
		list: func(ctx context.Context, sc staffCtx, _ staffQuery) (staffList, error) {
			o, err := get(ctx, sc, "site")
			if err != nil {
				return staffList{}, err
			}
			one := int64(1)
			return staffList{items: []jobj{o}, total: &one}, nil
		},
		get:        get,
		names:      []nameRef{personRef("updatedBy", "Updated by")},
		titleOf:    func(jobj) string { return "Contacts & social links" },
		subtitleOf: func(o jobj) string { return "Revision " + jstr(o, "revision") + " · " + jstr(o, "updatedByName") },
		sections: func(o jobj) []domain.DetailSection {
			links := domain.DetailSection{Title: "Social links", Fields: []domain.DetailField{}}
			for _, s := range objs(o, "socials") {
				links.Fields = append(links.Fields, domain.DetailField{Label: domain.Humanize(jstr(s, "network")), Value: jstr(s, "url"), Kind: "link", Href: jstr(s, "url")})
			}
			out := autoSections(o, "", "socials", "identityProviders", "locales", "contacts", "addressSummary")
			for i, sec := range out {
				if sec.Title == "Details" {
					kept := []domain.DetailField{}
					for _, f := range sec.Fields {
						if !strings.HasPrefix(f.Label, "Social ") {
							kept = append(kept, f)
						}
					}
					out[i].Fields = kept
				}
			}
			contacts := domain.DetailSection{
				Title: "Contacts",
				Fields: []domain.DetailField{
					{Label: "Support phone", Value: displayValue(at(o, "contacts.supportPhone")), Kind: "text"},
					{Label: "Support phone display", Value: displayValue(at(o, "contacts.supportPhoneDisplay")), Kind: "text"},
					{Label: "Support email", Value: displayValue(at(o, "contacts.emails.support")), Kind: "text"},
				},
			}
			address := domain.DetailSection{
				Title: "Company address",
				Fields: []domain.DetailField{
					{Label: "Formatted address", Value: displayValue(siteAddressLine(o)), Kind: "text"},
					{Label: "Company name", Value: displayValue(at(o, "contacts.address.name")), Kind: "text"},
					{Label: "Street line 1", Value: displayValue(at(o, "contacts.address.line1")), Kind: "text"},
					{Label: "Suite / unit", Value: displayValue(at(o, "contacts.address.line2")), Kind: "text"},
					{Label: "City", Value: displayValue(at(o, "contacts.address.city")), Kind: "text"},
					{Label: "State / region", Value: displayValue(at(o, "contacts.address.region")), Kind: "text"},
					{Label: "Postal code", Value: displayValue(at(o, "contacts.address.postalCode")), Kind: "text"},
					{Label: "Country", Value: displayValue(at(o, "contacts.address.country")), Kind: "text"},
				},
			}
			out = append(out, contacts, address)
			return append(out, links)
		},
		version: func(o jobj) string { return jstr(o, "revision") },
		edit: &staffEdit{permission: "content:site.edit",
			form: func(o jobj) domain.Form {
				fields := []domain.FormField{
					inSection(withValue(withPlaceholder(ff("supportPhone", "Support phone", "text", true), "(512) 508-8885"), phoneInput(jstr(o, "contacts.supportPhone"))), "Contact"),
					inSection(withHelp(withValue(ff("supportEmail", "Support email", "email", true), jstr(o, "contacts.emails.support")), "Shown in the footer and the Help centre."), "Contact"),
					inSection(withValue(withMax(ff("smsProgramName", "SMS program name", "text", true), 60), jstr(o, "smsProgramName")), "Contact"),
					inSection(withValue(withPattern(ff("whatsappCommunityUrl", "WhatsApp community link (email footers)", "text", false),
						`^https://(chat\.whatsapp\.com/|(www\.)?whatsapp\.com/channel/)`, "Use the invite link, like https://chat.whatsapp.com/AbCdEf123456"),
						jstr(o, "whatsappCommunityUrl")), "Contact"),
					inSection(withValue(withMax(ff("addressName", "Company / legal name", "text", true), 120), jstr(o, "contacts.address.name")), "Company address"),
					inSection(withValue(withMax(ff("addressLine1", "Street address", "text", true), 160), jstr(o, "contacts.address.line1")), "Company address"),
					inSection(withValue(withMax(ff("addressLine2", "Suite / unit", "text", false), 120), jstr(o, "contacts.address.line2")), "Company address"),
					inSection(withValue(withMax(ff("addressCity", "City", "text", true), 100), jstr(o, "contacts.address.city")), "Company address"),
					inSection(withValue(withMax(ff("addressRegion", "State / region", "text", true), 60), jstr(o, "contacts.address.region")), "Company address"),
					inSection(withValue(withMax(ff("addressPostalCode", "Postal code", "text", true), 20), jstr(o, "contacts.address.postalCode")), "Company address"),
					inSection(withValue(withPattern(withMax(ff("addressCountry", "Country (ISO 2-letter)", "text", true), 2), `^[A-Z]{2}$`, "Use the 2-letter uppercase country code, e.g. US."), jstr(o, "contacts.address.country")), "Company address"),
				}
				// Social links: up to six, in the order shown in the footer. Choosing the network chooses its icon.
				opts := []domain.FieldOption{{Value: "", Label: "None"}}
				for _, n := range staffSocials {
					opts = append(opts, domain.FieldOption{Value: n, Label: staffSocialLabel(n)})
				}
				current := objs(o, "socials")
				for i := 0; i < staffSocialSlots; i++ {
					network, link := "", ""
					if i < len(current) {
						network, link = jstr(current[i], "network"), jstr(current[i], "url")
					}
					k := strconv.Itoa(i + 1)
					fields = append(fields,
						inSection(withValue(withOptions(ff("socialNetwork."+k, "Link "+k+": network", "select", false), opts), network), "Social links (footer icons, in this order)"),
						inSection(withValue(withPattern(withPlaceholder(ff("socialUrl."+k, "Link "+k+": address", "text", false), "https://www.instagram.com/afrotransact"), `^https://`, "Links start with https://"), link), "Social links (footer icons, in this order)"))
				}
				fields = append(fields, inSection(withValue(withMax(ff("summary", "What changed", "text", true), 200), ""), "Publish"))
				return domain.Form{Title: "Edit contacts & social links", SubmitLabel: "Publish", Fields: fields}
			},
			save: func(ctx context.Context, sc staffCtx, o jobj, v jobj, _ string) error {
				contacts, _ := o["contacts"].(map[string]any)
				if contacts == nil {
					contacts = jobj{}
				}
				emails, _ := contacts["emails"].(map[string]any)
				if emails == nil {
					emails = jobj{}
				}
				e164, display, ok := normalisePhone(vs(v, "supportPhone"))
				if !ok {
					return domain.ValidationProblem(map[string]string{"supportPhone": "Enter a phone number WhatsApp can message, like (512) 508-8885 or +234 803 123 4567."})
				}
				emails["support"] = vs(v, "supportEmail")
				addr, _ := contacts["address"].(map[string]any)
				if addr == nil {
					addr = jobj{}
				}
				addr["name"] = vs(v, "addressName")
				addr["line1"] = vs(v, "addressLine1")
				if l2 := vs(v, "addressLine2"); l2 != "" {
					addr["line2"] = l2
				} else {
					addr["line2"] = nil
				}
				addr["city"] = vs(v, "addressCity")
				addr["region"] = vs(v, "addressRegion")
				addr["postalCode"] = vs(v, "addressPostalCode")
				addr["country"] = strings.ToUpper(vs(v, "addressCountry"))
				contacts["emails"], contacts["address"], contacts["supportPhone"], contacts["supportPhoneDisplay"] = emails, addr, e164, display
				socials := []jobj{}
				seen := map[string]bool{}
				problems := map[string]string{}
				for i := 0; i < staffSocialSlots; i++ {
					k := strconv.Itoa(i + 1)
					n, u := vs(v, "socialNetwork."+k), vs(v, "socialUrl."+k)
					switch {
					case n == "" && u == "":
						continue
					case n == "":
						problems["socialNetwork."+k] = "Choose the network for this link."
					case u == "":
						problems["socialUrl."+k] = "Add the address of your " + staffSocialLabel(n) + " page."
					case seen[n]:
						problems["socialNetwork."+k] = staffSocialLabel(n) + " is already listed above."
					default:
						seen[n] = true
						socials = append(socials, jobj{"network": n, "url": u, "visible": true, "order": len(socials)})
					}
				}
				if len(problems) > 0 {
					return domain.ValidationProblem(problems)
				}
				body := jobj{"expectedRevision": int(num(o, "revision")), "summary": vs(v, "summary"), "contacts": contacts, "socials": socials,
					"smsProgramName": vs(v, "smsProgramName"), "whatsappCommunityUrl": vs(v, "whatsappCommunityUrl")}
				for _, k := range []string{"appLinks", "paymentMethods", "identityProviders", "locales", "market"} {
					if val, ok := o[k]; ok {
						body[k] = val
					}
				}
				if err := sc.call(ctx, sc.up.Content, port.StaffCall{Method: http.MethodPut, Path: "/v1/site-config", Body: body}, nil); err != nil {
					return err
				}
				sc.invalidateCache("content:site-config")
				return nil
			}},
	}
}

// ---------------------------------------------------------------- legal documents (content)

// legalOrder is a document's place in the legal center (unknown keys last), so the staff table reads like the public index.
func legalOrder(key string) int {
	for i, g := range domain.LegalGroups {
		for j, k := range g.Documents {
			if k == key {
				return i*100 + j
			}
		}
	}
	return 1 << 20
}

func legalResource() *staffResource {
	load := func(ctx context.Context, sc staffCtx, _ staffQuery) ([]jobj, error) {
		var idx jobj
		if err := sc.get(ctx, sc.up.Content, "/v1/legal", nil, &idx); err != nil {
			return nil, err
		}
		docs := objs(idx, "documents")
		sort.SliceStable(docs, func(i, j int) bool { return legalOrder(jstr(docs[i], "key")) < legalOrder(jstr(docs[j], "key")) })
		for _, d := range docs {
			d["group"] = domain.LegalGroupTitle(jstr(d, "key"))
			d["path"] = "/legal/" + jstr(d, "key")
			d["href"] = sc.storefrontLink(jstr(d, "path"))
			d["state"] = "In force"
			if boolean(d, "draftBanner") {
				d["state"] = "Draft for counsel"
			}
		}
		return docs, nil
	}
	list := listAll(load)
	return &staffResource{
		key: "legal-documents", module: "siteCfg", title: "Legal documents",
		columns: []domain.Column{col("title", "Document", "strong", 28), col("group", "Group", "text", 18), col("key", "Key", "mono", 18), col("version", "Version", "text", 10),
			col("effectiveDate", "Effective", "date", 12), col("state", "Status", "text", 14)},
		idOf: func(o jobj) string { return jstr(o, "key") },
		list: list,
		get: func(ctx context.Context, sc staffCtx, id string) (jobj, error) {
			o, err := findIn(list, "key")(ctx, sc, id)
			if err != nil {
				return nil, err
			}
			var versions any
			if sc.get(ctx, sc.up.Content, "/v1/legal/"+url.PathEscape(id)+"/versions", nil, &versions) == nil {
				o["versions"] = jpage(versions).items
			}
			return o, nil
		},
		titleOf: func(o jobj) string { return jstr(o, "title") },
		subtitleOf: func(o jobj) string {
			return "Version " + jstr(o, "version") + " · effective " + jstr(o, "effectiveDate")
		},
		sections: func(o jobj) []domain.DetailSection { return autoSections(o, "", "versions", "path") },
		tables: func(o jobj) []domain.DetailTable {
			rows, _ := o["versions"].([]jobj)
			return []domain.DetailTable{tableOf("Versions", rows, []domain.Column{col("version", "Version", "text", 15), col("effectiveDate", "Effective", "date", 20),
				col("status", "Status", "status", 20), col("changeSummary", "What changed", "text", 45)}, "version")}
		},
		links: func(o jobj) []domain.RecordLink {
			if p := jstr(o, "path"); p != "" {
				return []domain.RecordLink{
					{Label: "Preview, edit and publish", Href: "/settings/pages/legal/" + jstr(o, "key")},
					{Label: "Open the live page", Href: p, Storefront: true}}
			}
			return nil
		},
		actions: []staffAction{
			{key: "raise-version", label: "New version", tone: "primary", permission: "content:legal.edit",
				form: func(context.Context, staffCtx, jobj) *domain.Form {
					return &domain.Form{Title: "Raise the version (the current one is archived)", SubmitLabel: "Publish version", Fields: []domain.FormField{
						withPattern(ff("version", "Version", "text", true), `^[0-9]+\.[0-9]+$`, "Major.minor, e.g. 3.3"), ff("effectiveDate", "Effective date", "date", true),
						withMax(ff("changeSummary", "What changed", "textarea", true), 1000), ff("body", "Document (Markdown, English, binding)", "textarea", true),
						ff("bodyFr", "Français (optional)", "textarea", false), ff("bodyEs", "Español (optional)", "textarea", false),
						ff("bodyAr", "العربية (optional)", "textarea", false), ff("bodyYo", "Yorùbá (optional)", "textarea", false),
						ff("draftBanner", "Show the draft banner", "toggle", false)}}
				},
				run: func(ctx context.Context, sc staffCtx, o jobj, v jobj) error {
					bodies := jobj{"en": vs(v, "body")}
					for _, loc := range domain.LegalLocales {
						if t := strings.TrimSpace(vs(v, "body"+strings.ToUpper(loc[:1])+loc[1:])); t != "" {
							bodies[loc] = t
						}
					}
					return sc.post(ctx, sc.up.Content, "/v1/legal/"+url.PathEscape(jstr(o, "key"))+"/versions", jobj{"version": vs(v, "version"), "effectiveDate": vs(v, "effectiveDate"),
						"changeSummary": vs(v, "changeSummary"), "bodies": bodies, "draftBanner": vb(v, "draftBanner")}, nil)
				}},
		},
		edit: &staffEdit{permission: "content:legal.edit",
			form: func(o jobj) domain.Form {
				return domain.Form{Title: "Amend the current version", SubmitLabel: "Save", Fields: []domain.FormField{
					withValue(ff("effectiveDate", "Effective date", "date", true), jstr(o, "effectiveDate")),
					withValue(ff("draftBanner", "Show the draft banner", "toggle", false), boolean(o, "draftBanner"))}}
			},
			save: func(ctx context.Context, sc staffCtx, o jobj, v jobj, _ string) error {
				return sc.call(ctx, sc.up.Content, port.StaffCall{Method: http.MethodPatch, Path: "/v1/legal/" + url.PathEscape(jstr(o, "key")) + "/current",
					Body: jobj{"effectiveDate": vs(v, "effectiveDate"), "draftBanner": vb(v, "draftBanner")}}, nil)
			}},
	}
}

// ---------------------------------------------------------------- announcements, placements and ads (content)

func placementStaffActions(key string, act func(string, func(jobj) jobj) func(context.Context, staffCtx, jobj, jobj) error) []staffAction {
	actions := []staffAction{
		{key: "submit", label: "Send for review", tone: "primary", permission: "content:placements.edit", confirm: "Send this placement for review?", when: inState("DRAFT", "REJECTED"), run: act("/submit", func(jobj) jobj { return nil })},
		{key: "approve", label: "Approve", tone: "primary", permission: "content:placements.approve", level: domain.LevelApprove, confirm: "Approve and schedule?", when: inState("IN_REVIEW", "SUBMITTED"), run: act("/approve", func(jobj) jobj { return nil })},
		{key: "reject", label: "Reject", tone: "danger", permission: "content:placements.approve", level: domain.LevelApprove, form: noteForm("Reject back to draft", "Reject", true), when: inState("IN_REVIEW", "SUBMITTED"),
			run: act("/reject", func(v jobj) jobj { return jobj{"note": vs(v, "note")} })},
		{key: "end", label: "End now", tone: "danger", permission: "content:placements.edit", also: []string{"content:placements.approve"}, confirm: "End this placement now?", when: inState("SCHEDULED", "LIVE"),
			run: act("/end", func(jobj) jobj { return nil })},
	}
	if key != "placements" {
		return actions
	}
	actions = append(actions, staffAction{
		key: "delete", label: "Delete", tone: "danger", permission: "advert:delete", confirm: "Permanently delete this advert?",
		when: func(sc staffCtx, o jobj) string {
			if !boolean(o, "paid") {
				return "Only paid adverts can be deleted."
			}
			return inState("DRAFT", "ENDED")(sc, o)
		}, removes: true,
		run: func(ctx context.Context, sc staffCtx, o jobj, _ jobj) error {
			return sc.call(ctx, sc.up.Content, port.StaffCall{Method: http.MethodDelete, Path: "/v1/placements/" + url.PathEscape(jstr(o, "id"))}, nil)
		},
	})
	return actions
}

func placementsResource(key string) *staffResource {
	announcements := key == "announcements"
	title := "Placements & ads"
	if announcements {
		title = "Announcements"
	}
	act := func(path string, body func(v jobj) jobj) func(context.Context, staffCtx, jobj, jobj) error {
		return func(ctx context.Context, sc staffCtx, o jobj, v jobj) error {
			return sc.post(ctx, sc.up.Content, "/v1/placements/"+url.PathEscape(jstr(o, "id"))+path, body(v), nil)
		}
	}
	headline := func(o jobj) string {
		return firstNonEmpty(jstr(o, "payload.text"), jstr(o, "payload.title"), jstr(o, "payload.headline"))
	}
	payloadOf := func(slot string, v jobj, prev jobj) jobj {
		p := jobj{}
		if prev != nil {
			if m, ok := prev["payload"].(map[string]any); ok {
				for k, val := range m {
					p[k] = val
				}
			}
		}
		if slot == "announcement_bar" {
			p["text"] = vs(v, "text")
			if st := vs(v, "style"); st == "ticker" || st == "popup" || st == "bar" {
				p["style"] = st
			}
			if em := strings.TrimSpace(vs(v, "everyMinutes")); em != "" {
				if n, err := strconv.Atoi(em); err == nil && n >= 0 && n <= 1440 {
					p["everyMinutes"] = n
				}
			}
		} else {
			p["title"] = vs(v, "text")
		}
		if h := vs(v, "href"); h != "" {
			p["href"] = h
		}
		return p
	}
	slots := slotChoices()
	baseFields := func(o jobj, create bool) []domain.FormField {
		fields := []domain.FormField{
			withValue(withMax(ff("name", "Name", "text", true), 120), jstr(o, "name")),
			withValue(withMax(ff("text", "Text or headline", "text", true), 140), headline(o)),
			withValue(withPattern(ff("href", "Link", "text", false), `^/`, "A storefront path starting with /"), jstr(o, "payload.href")),
			withValue(ff("startsAt", "Starts", "datetime", true), jstr(o, "schedule.startsAt")),
			withValue(ff("endsAt", "Ends", "datetime", false), jstr(o, "schedule.endsAt")),
		}
		slot := jstr(o, "slot")
		if announcements || slot == "announcement_bar" {
			fields = append(fields, announcementStyleFields(o)...)
		}
		if create || slot != "announcement_bar" {
			fields = append(fields, ctaField(o, create)...)
			fields = append(fields, adFields(o, create)...)
		}
		switch {
		case create:
			fields = append(fields, heroFields(o, true)...)
			fields = append(fields, tileFields(o, true)...)
		case slot == slotHomeTiles || slot == slotHomeBlock && jstr(o, "payload.type") == domain.BlockOccasions:
			fields = append(fields, tileFields(o, false)...)
		case slot == slotHeroCarousel:
			fields = append(fields, heroFields(o, false)...)
		}
		return fields
	}
	return &staffResource{
		key: key, module: "marketing", title: title, statusKey: "status", exportable: true,
		columns: []domain.Column{col("name", "Name", "strong", 28), col("slot", "Slot", "mono", 18), col("advertiser", "Advertiser", "text", 16),
			col("schedule.startsAt", "Starts", "date", 12), col("schedule.endsAt", "Ends", "date", 12), col("status", "Status", "status", 14)},
		facets: domain.StaffFacets("DRAFT", "IN_REVIEW", "SCHEDULED", "LIVE", "ENDED", "REJECTED"),
		list: listAll(func(ctx context.Context, sc staffCtx, q staffQuery) ([]jobj, error) {
			v := url.Values{}
			if q.Status != "" {
				v.Set("status", q.Status)
			}
			if announcements {
				v.Set("slot", "announcement_bar")
			}
			var raw any
			if err := sc.get(ctx, sc.up.Content, "/v1/placements", v, &raw); err != nil {
				return nil, err
			}
			return jpage(raw).items, nil
		}),
		get:     getByPath("/v1/placements/", upContent),
		names:   []nameRef{personRef("createdBy", "Created by"), personRef("submittedBy", "Submitted by"), personRef("approvedBy", "Approved by")},
		titleOf: func(o jobj) string { return jstr(o, "name") },
		subtitleOf: func(o jobj) string {
			s := jstr(o, "slot")
			if boolean(o, "paid") {
				s += " · paid by " + jstr(o, "advertiser")
			}
			return s
		},
		version: func(o jobj) string { return jstr(o, "version") },
		actions: placementStaffActions(key, act),
		edit: &staffEdit{permission: "content:placements.edit",
			form: func(o jobj) domain.Form {
				return domain.Form{Title: "Edit draft", SubmitLabel: "Save draft", Fields: baseFields(o, false)}
			},
			save: func(ctx context.Context, sc staffCtx, o jobj, v jobj, _ string) error {
				schedule := omitEmpty(jobj{"startsAt": vs(v, "startsAt"), "endsAt": vs(v, "endsAt")})
				payload := payloadOf(jstr(o, "slot"), v, o)
				errs := applySlotFields(jstr(o, "slot"), v, payload)
				for k, m := range applyAdFields(jstr(o, "slot"), jstr(o, "payload.type"), v, payload, jstr(o, "advertiser")) {
					errs = mergeErr(errs, k, m)
				}
				targeting, zipErrs := targetingFrom(v, o["targeting"])
				for k, m := range zipErrs {
					errs = mergeErr(errs, k, m)
				}
				if len(errs) > 0 {
					return domain.ValidationProblem(errs)
				}
				body := jobj{"slot": jstr(o, "slot"), "name": vs(v, "name"), "payload": payload, "schedule": schedule, "targeting": targeting,
					"priority": priorityFrom(v, int(num(o, "priority"))), "paid": boolean(o, "paid"), "expectedVersion": int64(num(o, "version"))}
				if val, ok := o["frequencyCap"]; ok && val != nil {
					body["frequencyCap"] = val
				}
				if a := jstr(o, "advertiser"); a != "" {
					body["advertiser"] = a
				}
				return sc.call(ctx, sc.up.Content, port.StaffCall{Method: http.MethodPut, Path: "/v1/placements/" + url.PathEscape(jstr(o, "id")), Body: body}, nil)
			}},
		create: &staffCreate{permission: "content:placements.edit",
			form: func(context.Context, staffCtx) domain.Form {
				fields := baseFields(jobj{}, !announcements)
				if !announcements {
					fields = append([]domain.FormField{withOptions(ff("slot", "Slot", "select", true), slots)}, fields...)
					fields = append(fields, withMax(ff("advertiser", "Advertiser (paid ads)", "text", false), 80))
				}
				t := "New announcement"
				if !announcements {
					t = "New placement or ad"
				}
				return domain.Form{Title: t, SubmitLabel: "Create draft", Fields: fields}
			},
			create: func(ctx context.Context, sc staffCtx, v jobj) (string, error) {
				slot, blockType := "announcement_bar", ""
				if !announcements {
					slot, blockType = splitSlot(vs(v, "slot"))
				}
				payload := payloadOf(slot, v, nil)
				errs := applySlotFields(slot, v, payload)
				for k, m := range applyAdFields(slot, blockType, v, payload, vs(v, "advertiser")) {
					errs = mergeErr(errs, k, m)
				}
				targeting, zipErrs := targetingFrom(v, nil)
				for k, m := range zipErrs {
					errs = mergeErr(errs, k, m)
				}
				if len(errs) > 0 {
					return "", domain.ValidationProblem(errs)
				}
				body := jobj{"slot": slot, "name": vs(v, "name"), "payload": payload,
					"schedule": omitEmpty(jobj{"startsAt": vs(v, "startsAt"), "endsAt": vs(v, "endsAt")}), "priority": priorityFrom(v, 10),
					"paid": vs(v, "advertiser") != "", "targeting": targeting}
				if a := vs(v, "advertiser"); a != "" {
					body["advertiser"] = a
				}
				var out jobj
				if err := sc.post(ctx, sc.up.Content, "/v1/placements", body, &out); err != nil {
					return "", err
				}
				return jstr(out, "id"), nil
			}},
	}
}

// ---------------------------------------------------------------- identity providers (identity)

func identityProvidersResource() *staffResource {
	load := func(ctx context.Context, sc staffCtx, _ staffQuery) ([]jobj, error) {
		var raw any
		if err := sc.get(ctx, sc.up.Identity, "/v1/admin/identity-providers", nil, &raw); err != nil {
			return nil, err
		}
		return jpage(raw).items, nil
	}
	list := listAll(load)
	status := func(o jobj) string {
		if boolean(o, "enabled") {
			return "ENABLED"
		}
		return "DISABLED"
	}
	set := func(on bool) func(context.Context, staffCtx, jobj, jobj) error {
		return func(ctx context.Context, sc staffCtx, o jobj, _ jobj) error {
			return sc.call(ctx, sc.up.Identity, port.StaffCall{Method: http.MethodPut, Path: "/v1/admin/identity-providers/" + url.PathEscape(jstr(o, "id")), Body: jobj{"enabled": on}}, nil)
		}
	}
	return &staffResource{
		key: "identity-providers", module: "dev", title: "Identity providers", status: status,
		columns: []domain.Column{col("displayName", "Provider", "strong", 30), col("configured", "Configured", "text", 20), col("updatedByName", "Changed by", "text", 25), col("status", "Sign-in button", "status", 25)},
		names:   []nameRef{personRef("updatedBy", "Changed by")},
		cells:   func(o jobj) map[string]any { return map[string]any{"status": status(o)} },
		list:    list, get: findIn(list, "id"),
		titleOf: func(o jobj) string { return jstr(o, "displayName") },
		subtitleOf: func(o jobj) string {
			if boolean(o, "enabled") {
				return "Shown on sign-in and sign-up"
			}
			return "Hidden from sign-in and sign-up"
		},
		banner: func(o jobj) *domain.RecordBanner {
			if boolean(o, "configured") {
				return nil
			}
			prefix := strings.ToUpper(jstr(o, "id"))
			return &domain.RecordBanner{Tone: "warning", Title: "Not set up yet",
				Text: "No client ID and secret are set for " + jstr(o, "displayName") + ", so its button can't be shown. A developer adds " + prefix + "_CLIENT_ID and " + prefix +
					"_CLIENT_SECRET to the core service's secrets (infra/ovh-vps/secrets.sh) and restarts identity. After that, Show button works here. Steps: docs/engineering/secrets-and-configuration.md, \"Social sign-in\"."}
		},
		actions: []staffAction{
			{key: "enable", label: "Show button", tone: "primary", permission: "access:admin", confirm: "Show this social login on the storefront?",
				when: func(_ staffCtx, o jobj) string {
					switch {
					case boolean(o, "enabled"):
						return "Already shown."
					case !boolean(o, "configured"):
						return "Not set up yet: a developer must add its client ID and secret first (see the note above)."
					}
					return ""
				}, run: set(true)},
			{key: "disable", label: "Hide button", tone: "danger", permission: "access:admin", confirm: "Hide this social login? People who use it must sign in another way.",
				when: func(_ staffCtx, o jobj) string {
					if !boolean(o, "enabled") {
						return "Already hidden."
					}
					return ""
				}, run: set(false)},
		},
	}
}

// ---------------------------------------------------------------- privacy requests (content)

func privacyRequestsResource() *staffResource {
	load := func(ctx context.Context, sc staffCtx, q staffQuery) ([]jobj, error) {
		var raw any
		var query url.Values
		if q.Status != "" {
			query = url.Values{"status": {q.Status}}
		}
		if err := sc.get(ctx, sc.up.Content, "/v1/privacy/requests", query, &raw); err != nil {
			return nil, err
		}
		return jpage(raw).items, nil
	}
	resolve := func(outcome string) func(context.Context, staffCtx, jobj, jobj) error {
		return func(ctx context.Context, sc staffCtx, o jobj, v jobj) error {
			return sc.post(ctx, sc.up.Content, "/v1/privacy/requests/"+url.PathEscape(jstr(o, "reference"))+"/resolution",
				omitEmpty(jobj{"outcome": outcome, "note": vs(v, "note")}), nil)
		}
	}
	open := func(_ staffCtx, o jobj) string {
		if jstr(o, "status") != "RECEIVED" {
			return "This request is already " + strings.ToLower(jstr(o, "status")) + "."
		}
		return ""
	}
	return &staffResource{
		key: "privacy-requests", module: "siteCfg", title: "Privacy requests", statusKey: "status",
		columns: []domain.Column{col("reference", "Reference", "mono", 14), col("type", "Request", "strong", 14), col("email", "Email", "text", 26),
			col("state", "State", "text", 8), col("dueAt", "Due", "date", 14), col("submittedAt", "Received", "datetime", 14), col("status", "Status", "status", 10)},
		facets:  domain.StaffFacets("RECEIVED", "COMPLETED", "DENIED"),
		idOf:    func(o jobj) string { return jstr(o, "reference") },
		list:    listAll(load),
		get:     getByPath("/v1/privacy/requests/", upContent),
		names:   []nameRef{personRef("resolvedBy", "Resolved by")},
		titleOf: func(o jobj) string { return jstr(o, "reference") + " · " + domain.Humanize(jstr(o, "type")) },
		subtitleOf: func(o jobj) string {
			return jstr(o, "email") + " · " + jstr(o, "state") + " · due " + jstr(o, "dueAt")
		},
		sections: func(o jobj) []domain.DetailSection { return autoSections(o, "status", "id", "version") },
		actions: []staffAction{
			{key: "complete", label: "Mark completed", tone: "primary", permission: "content:legal.edit", when: open,
				form: noteForm("What was done (kept with the request)", "Mark completed", false), run: resolve("COMPLETED")},
			{key: "deny", label: "Deny", tone: "danger", permission: "content:legal.edit", when: open,
				form: noteForm("Why the request is denied (the requester can appeal)", "Deny request", true), run: resolve("DENIED")},
		},
	}
}

// announcementStyleFields: how an announcement is shown. A popup comes back at the interval set here until the shopper stops it.
func announcementStyleFields(o jobj) []domain.FormField {
	style := firstNonEmpty(jstr(o, "payload.style"), "bar")
	every := "30"
	if v, ok := o["payload"].(map[string]any); ok {
		if n, ok := v["everyMinutes"]; ok {
			every = strconv.Itoa(int(num(map[string]any{"n": n}, "n")))
		}
	}
	return []domain.FormField{
		withValue(withOptions(ff("style", "How it is shown", "select", false), []domain.FieldOption{
			{Value: "bar", Label: "Bar (thin strip above the header)"}, {Value: "ticker", Label: "Ticker (scrolls across the page)"}, {Value: "popup", Label: "Popup (a window that comes back until the shopper stops it)"}}), style),
		withValue(numberField(ff("everyMinutes", "Popup comes back every (minutes; 0 = once per visit)", "number", false), 0, 1440), every),
	}
}
