package app

import (
	"context"
	"net/http"
	"net/url"
	"slices"
	"strings"

	"github.com/billionairedev24/diaspora-commerce/go/services/gateway-bff/internal/domain"
	"github.com/billionairedev24/diaspora-commerce/go/services/gateway-bff/internal/port"
)

// staffResources is the registry of every table of the console.
func staffResources() map[string]*staffResource {
	all := []*staffResource{
		usersResource(), customersResource(), rolesResource(), applicationsResource(),
	}
	all = append(all, sellingResources()...)
	all = append(all, partnersResources()...)
	all = append(all, ledgerResources()...)
	all = append(all, creditResources()...)
	all = append(all, membershipResources()...)
	all = append(all, referralResources()...)
	all = append(all, platformSettingsResources()...)
	all = append(all, identityAdminResources()...)
	all = append(all, catalogReviewResources()...)
	all = append(all,
		supportCasesResource(), auditResource(),
		ordersResource(), productsResource(), categoryRequestsResource(), moderationResource(), productReviewsResource(), inventoryResource(), purchaseOrdersResource(), routesResource(),
		dispatchShipmentsResource(), sosAlertsResource(), vehicleDefectsResource(), driverEventsResource(), pickupLocationsResource(),
		claimsResource(), returnsResource(), payoutsResource(), feeSchedulesResource(), taxRatesResource(),
		marketsResource(), serviceAreaRulesResource(), serviceZonesResource(), deliveryReachResource(), geoZonesResource(), siteSettingsResource(), maintenanceResource(), taxFilingsResource(), taxNexusResource(), taxNexusResource(), legalResource(), helpArticlesResource(), careersJobsResource(), cookieDefinitionsResource(), privacyRequestsResource(), placementsResource("announcements"), placementsResource("placements"), homeLayoutResource(), couponsResource(),
		identityProvidersResource(), exchangeRatesResource(), applicationReviewSettingsResource(), deliveryQuotesResource(), deliveryQuoteSettingsResource(),
	)
	out := make(map[string]*staffResource, len(all))
	for _, r := range all {
		out[r.key] = r.withNames()
	}
	return out
}

func platformRoleOptions() []domain.FieldOption {
	out := []domain.FieldOption{}
	for _, r := range domain.DefaultPlatformRoles {
		out = append(out, domain.FieldOption{Value: r, Label: domain.PlatformRoleLabel(r)})
	}
	return out
}

// ---------------------------------------------------------------- users (identity)

// customersResource is Customers in the sidebar: the people table restricted to shoppers (identity's audience=customers),
// with the account actions and without staff roles.
func customersResource() *staffResource {
	r := usersResource()
	r.key, r.module, r.title = "customers", domain.CustomersModule, "Customers"
	r.columns = []domain.Column{col("name", "Name", "strong", 28), col("email", "Email", "text", 34), col("status", "Status", "status", 12)}
	r.list = listPaged("/v1/admin/users", upIdentity, func(q staffQuery, v url.Values) {
		v.Del("status")
		if q.Q != "" {
			v.Set("q", q.Q)
		}
		v.Set("audience", "customers")
	})
	actions := []staffAction{}
	for _, a := range r.actions {
		if a.key != "assign-role" && a.key != "remove-role" {
			actions = append(actions, a)
		}
	}
	r.actions = actions
	return r
}

func usersResource() *staffResource {
	userStatus := func(o jobj) string {
		if boolean(o, "enabled") {
			return "ACTIVE"
		}
		return "DISABLED"
	}
	reasonQ := func(v jobj) url.Values { return url.Values{"reason": {vs(v, "reason")}} }
	return &staffResource{
		key: "users", module: "rbac", title: "People", exportable: true, searchPlaceholder: "Search by name or email",
		columns: []domain.Column{col("name", "Name", "strong", 24), col("email", "Email", "text", 30), col("principalType", "Type", "text", 12),
			col("roles", "Roles", "text", 22), col("status", "Status", "status", 12)},
		status: userStatus,
		cells:  func(o jobj) map[string]any { return map[string]any{"status": userStatus(o)} },
		finds:  true,
		// Staff accounts list the people who work at AfroTransact; customers have their own tab (Customer support ›
		// Customers, status CUSTOMERS).
		list: listPaged("/v1/admin/users", upIdentity, func(q staffQuery, v url.Values) {
			v.Del("status")
			findParams(q, v)
			switch strings.ToUpper(q.Status) {
			case "CUSTOMERS":
				v.Set("audience", "customers")
			case "ALL":
			default:
				v.Set("audience", "staff")
			}
		}),
		get:        getByPath("/v1/admin/users/", upIdentity),
		titleOf:    func(o jobj) string { return jstr(o, "name") },
		subtitleOf: func(o jobj) string { return jstr(o, "email") },
		activity: func(ctx context.Context, sc staffCtx, o jobj) []domain.ActivityEntry {
			var page jobj
			if sc.get(ctx, sc.up.Identity, "/v1/admin/access-log", url.Values{"userId": {jstr(o, "id")}, "size": {"20"}}, &page) != nil {
				return nil
			}
			out := []domain.ActivityEntry{}
			nameAll(ctx, sc, objs(page, "items"), personRef("actorId", "Actor"))
			for _, e := range objs(page, "items") {
				text := strings.TrimSpace(domain.Humanize(jstr(e, "action")) + " " + firstNonEmpty(jstr(e, "targetRole"), jstr(e, "subject")) + " " + jstr(e, "detail"))
				out = append(out, domain.ActivityEntry{At: timeOf(e, "at"), Actor: jstr(e, "actorName"), Text: text})
			}
			return out
		},
		actions: []staffAction{
			// Give a person more roles at once (each role unlocks more of the console); the roles they hold are not offered.
			{key: "assign-role", label: "Add roles", tone: "primary", permission: "access:admin",
				form: func(_ context.Context, _ staffCtx, o jobj) *domain.Form {
					held := strs(o, "roles")
					opts := []domain.FieldOption{}
					for _, opt := range platformRoleOptions() {
						if !slices.Contains(held, opt.Value) {
							opts = append(opts, opt)
						}
					}
					return &domain.Form{Title: "Add roles", SubmitLabel: "Add", Intro: "Each role unlocks more of the console; they take effect the next time the person signs in.", Fields: []domain.FormField{
						withOptions(ff("roleKeys", "Roles", "multiselect", true), opts), withMax(ff("reason", "Reason", "text", true), 300)}}
				},
				run: func(ctx context.Context, sc staffCtx, o jobj, v jobj) error {
					keys := vlist(v, "roleKeys")
					if k := vs(v, "roleKey"); k != "" && !slices.Contains(keys, k) {
						keys = append(keys, k) // an older console sends one role
					}
					if len(keys) == 0 {
						return domain.ValidationProblem(map[string]string{"roleKeys": "Choose at least one role"})
					}
					for _, k := range keys {
						if err := sc.call(ctx, sc.up.Identity, port.StaffCall{Method: http.MethodPut, Path: "/v1/admin/users/" + url.PathEscape(jstr(o, "id")) + "/roles/" + url.PathEscape(k), Query: reasonQ(v)}, nil); err != nil {
							return err
						}
					}
					return nil
				}},
			{key: "remove-role", label: "Remove role", tone: "neutral", permission: "access:admin",
				form: func(_ context.Context, _ staffCtx, o jobj) *domain.Form {
					opts := []domain.FieldOption{}
					for _, r := range strs(o, "roles") {
						opts = append(opts, domain.FieldOption{Value: r, Label: domain.PlatformRoleLabel(r)})
					}
					return &domain.Form{Title: "Remove a role (takes effect on the next token)", SubmitLabel: "Remove", Fields: []domain.FormField{
						withOptions(ff("roleKey", "Role", "select", true), opts), withMax(ff("reason", "Reason", "text", true), 300)}}
				},
				when: func(_ staffCtx, o jobj) string {
					if len(strs(o, "roles")) == 0 {
						return "This person has no roles."
					}
					return ""
				},
				run: func(ctx context.Context, sc staffCtx, o jobj, v jobj) error {
					return sc.call(ctx, sc.up.Identity, port.StaffCall{Method: http.MethodDelete, Path: "/v1/admin/users/" + url.PathEscape(jstr(o, "id")) + "/roles/" + url.PathEscape(vs(v, "roleKey")), Query: reasonQ(v)}, nil)
				}},
			{key: "disable", label: "Disable account", tone: "danger", permission: "access:admin", form: reasonForm("Disable the account (all sessions end)", "Disable"),
				when: func(_ staffCtx, o jobj) string {
					if !boolean(o, "enabled") {
						return "Already disabled."
					}
					return ""
				},
				run: func(ctx context.Context, sc staffCtx, o jobj, v jobj) error {
					return sc.post(ctx, sc.up.Identity, "/v1/admin/users/"+url.PathEscape(jstr(o, "id"))+"/disable", jobj{"reason": vs(v, "reason")}, nil)
				}},
			{key: "enable", label: "Enable account", tone: "neutral", permission: "access:admin", confirm: "Re-enable this account?",
				when: func(_ staffCtx, o jobj) string {
					if boolean(o, "enabled") {
						return "Already enabled."
					}
					return ""
				},
				run: func(ctx context.Context, sc staffCtx, o jobj, _ jobj) error {
					return sc.post(ctx, sc.up.Identity, "/v1/admin/users/"+url.PathEscape(jstr(o, "id"))+"/enable", jobj{}, nil)
				}},
		},
		// No create: staff accounts are made by invitation (Settings > Staff accounts, internal/app/staff_invitations.go), so
		// nobody picks a temporary password for another person.
	}
}

// ---------------------------------------------------------------- roles (identity)

func rolesResource() *staffResource {
	load := func(ctx context.Context, sc staffCtx, _ staffQuery) ([]jobj, error) {
		var raw any
		if err := sc.get(ctx, sc.up.Identity, "/v1/admin/roles", url.Values{"portal": {"platform"}}, &raw); err != nil {
			return nil, err
		}
		return jpage(raw).items, nil
	}
	list := listAll(load)
	permPath := func(o jobj, v jobj) port.StaffCall {
		return port.StaffCall{Path: "/v1/admin/roles/" + url.PathEscape(jstr(o, "key")) + "/permissions/" + url.PathEscape(vs(v, "permissionKey")),
			Query: url.Values{"reason": {vs(v, "reason")}}}
	}
	permForm := func(title, submit string) func(context.Context, staffCtx, jobj) *domain.Form {
		return func(context.Context, staffCtx, jobj) *domain.Form {
			return &domain.Form{Title: title, SubmitLabel: submit, Fields: []domain.FormField{
				withPattern(ff("permissionKey", "Permission", "text", true), `^[a-z]+:[a-z.:-]+$`, "A permission key, e.g. refunds:issue"),
				withMax(ff("reason", "Reason", "text", true), 300)}}
		}
	}
	return &staffResource{
		key: "roles", module: "rbac", title: "Roles",
		columns: []domain.Column{col("name", "Role", "strong", 24), col("key", "Key", "mono", 26), col("description", "What it can do", "text", 38), col("permissionCount", "Permissions", "number", 12)},
		cells: func(o jobj) map[string]any {
			return map[string]any{"permissionCount": float64(len(strs(o, "permissions")))}
		},
		idOf: func(o jobj) string { return jstr(o, "key") },
		list: list, get: findIn(list, "key"),
		titleOf: func(o jobj) string { return jstr(o, "name") }, subtitleOf: func(o jobj) string { return jstr(o, "key") },
		sections: func(o jobj) []domain.DetailSection {
			return []domain.DetailSection{
				{Title: "Role", Fields: []domain.DetailField{{Label: "Key", Value: jstr(o, "key"), Kind: "mono"}, {Label: "Portal", Value: jstr(o, "portal"), Kind: "text"},
					{Label: "Description", Value: jstr(o, "description"), Kind: "text"}}},
				{Title: "Permissions", Fields: []domain.DetailField{{Label: "Granted", Value: strings.Join(strs(o, "permissions"), ", "), Kind: "text"}}},
			}
		},
		actions: []staffAction{
			{key: "add-permission", label: "Add permission", tone: "neutral", permission: "access:admin", form: permForm("Add a permission to the role", "Add"),
				run: func(ctx context.Context, sc staffCtx, o jobj, v jobj) error {
					c := permPath(o, v)
					c.Method = http.MethodPut
					return sc.call(ctx, sc.up.Identity, c, nil)
				}},
			{key: "remove-permission", label: "Remove permission", tone: "danger", permission: "access:admin", form: permForm("Remove a permission (holders lose it on their next token)", "Remove"),
				run: func(ctx context.Context, sc staffCtx, o jobj, v jobj) error {
					c := permPath(o, v)
					c.Method = http.MethodDelete
					return sc.call(ctx, sc.up.Identity, c, nil)
				}},
		},
	}
}

// ---------------------------------------------------------------- applications (seller, two-step review)

// staffBFFPath is where each web app proxies the BFF (config.Web.BFFPath default): document links are same-origin URLs
// that the browser opens with the staff session.
const staffBFFPath = "/api/bff"

func applicationsResource() *staffResource {
	// A reason fits some decisions only: seller seeds each code for APPROVE, REJECT or ANY, so Approve offers "checks
	// passed", Reject adds sanctions and duplicates, and the rest offer what can go wrong.
	fits := func(appliesTo, action string) bool {
		approval := action == "APPROVE" || action == "FINAL_APPROVE"
		switch appliesTo {
		case "APPROVE":
			return approval
		case "REJECT":
			return action == "REJECT"
		default:
			return !approval || appliesTo == ""
		}
	}
	reasonOptions := func(ctx context.Context, sc staffCtx, action string) []domain.FieldOption {
		var codes []jobj
		opts := []domain.FieldOption{}
		if sc.get(ctx, sc.up.Seller, "/v1/review-reason-codes", nil, &codes) == nil {
			for _, c := range codes {
				if !fits(jstr(c, "appliesTo"), action) {
					continue
				}
				opts = append(opts, domain.FieldOption{Value: jstr(c, "code"), Label: firstNonEmpty(jstr(c, "label"), domain.Humanize(jstr(c, "code")))})
			}
		}
		if len(opts) == 0 {
			opts = domain.StaffOptions("ALL_CHECKS_PASSED", "TIN_MISMATCH", "DOCUMENT_UNREADABLE", "PROHIBITED_CATEGORY", "OTHER")
		}
		return opts
	}
	decision := func(path, action, title, submit, intro string, noteRequired bool, extra ...domain.FormField) (func(context.Context, staffCtx, jobj) *domain.Form, func(context.Context, staffCtx, jobj, jobj) error) {
		noteLabel := "Note (internal: the applicant does not see it)"
		if action == "REQUEST_INFO" || action == "REJECT" {
			noteLabel = "Message to the applicant"
		}
		form := func(ctx context.Context, sc staffCtx, _ jobj) *domain.Form {
			reason := withOptions(ff("reasonCode", "Reason", "select", true), reasonOptions(ctx, sc, action))
			if len(reason.Options) == 1 {
				reason.Value = reason.Options[0].Value // Approve has one reason: it is already chosen
			}
			fields := []domain.FormField{reason}
			fields = append(fields, extra...)
			fields = append(fields, withMax(ff("note", noteLabel, "textarea", noteRequired), 2000))
			return &domain.Form{Title: title, SubmitLabel: submit, Intro: intro, Fields: fields}
		}
		// The console's Idempotency-Key is relayed: seller replays a retried decision instead of refusing it. Slow: a
		// final approval activates the Stripe subscription before it answers.
		run := func(ctx context.Context, sc staffCtx, o jobj, v jobj) error {
			body := jobj{"action": action, "reasonCode": vs(v, "reasonCode"), "note": vs(v, "note"),
				"actorName": firstNonEmpty(strings.TrimSpace(sc.me.FirstName+" "+sc.me.LastName), sc.me.Email)}
			if l := vlist(v, "failedChecks"); len(l) > 0 {
				body["failedChecks"] = l
			}
			if items := vs(v, "requestedItems"); items != "" {
				body["requestedItems"] = strings.Split(items, "\n")
			}
			return sc.call(ctx, sc.up.Seller, port.StaffCall{Method: http.MethodPost, Path: "/v1/applications/" + url.PathEscape(jstr(o, "id")) + path,
				Body: omitEmpty(body), IdempotencyKey: sc.idem, Slow: true}, nil)
		}
		return form, run
	}
	approveForm, approveRun := decision("/review", "APPROVE", "Approve (step 1 of 2)", "Approve",
		"The documents and details check out. The application goes to a different person for the final approval; the applicant is not told yet.", false)
	flagForm, flagRun := decision("/review", "FLAG", "Flag for senior review", "Flag",
		"Something does not check out and needs a senior decision. The application moves to the final approver with the failed checks and your note. The applicant is not told, and cannot change anything until someone uses Return to applicant (you can, even though you flagged it).", false,
		withOptions(ff("failedChecks", "Failed checks", "multiselect", true), domain.StaffOptions("TIN_MISMATCH", "IDENTITY_UNVERIFIED", "DOCUMENT_UNREADABLE", "PROHIBITED_CATEGORY", "ADDRESS_UNVERIFIED")))
	infoForm, infoRun := decision("/review", "REQUEST_INFO", "Return to the applicant", "Return to applicant",
		"The applicant is emailed what is missing, with your message, and can edit and resubmit. The review pauses until they do; then it starts again at step 1. You can use this on a flagged application too, including one you flagged: a failed check the applicant can fix (a tax ID that does not match, an unreadable document) is best sent back to them.", true,
		domain.FormField{Key: "requestedItems", Label: "What is missing (one per line)", Type: "textarea", Required: true})
	finalForm, finalRun := decision("/decision", "FINAL_APPROVE", "Give final approval (step 2)", "Approve",
		"Approves the seller or provider: their account opens and their plan starts. This cannot be undone here.", false)
	finalInfoForm, finalInfoRun := decision("/decision", "REQUEST_INFO", "Return to the applicant", "Return to applicant",
		"Use this when a flagged or reviewed application needs the applicant to fix or add something. They are emailed what is missing, with your message, and can edit and resubmit; it then starts again at step 1.", true,
		domain.FormField{Key: "requestedItems", Label: "What is missing (one per line)", Type: "textarea", Required: true})
	backForm, backRun := decision("/decision", "SEND_BACK", "Send back to step 1", "Send back",
		"Returns the application to the reviewer to check again; your note tells them what to look at.", true)
	rejectForm, rejectRun := decision("/decision", "REJECT", "Reject the application", "Reject",
		"Declines the application and tells the applicant, with the reason you pick.", true)
	// Step 2 (final approve, send back, reject) follows seller's state machine: awaiting final approval or flagged,
	// never by the step-one reviewer.
	finalStep := func(sc staffCtx, o jobj) string {
		if r := stateReason(jstr(o, "status"), "AWAITING_FINAL_APPROVAL", "FLAGGED"); r != "" {
			return r
		}
		if rid := jstr(o, "reviewerId"); rid != "" && rid == sc.me.ID {
			return "You reviewed step 1 — a different approver must decide step 2."
		}
		return ""
	}
	// past: the application already went past the action; seller answers a repeat idempotently and names who decided.
	past := func(statuses ...string) func(jobj) bool {
		return func(o jobj) bool { return slices.Contains(statuses, strings.ToUpper(jstr(o, "status"))) }
	}
	stepOneDone := past("AWAITING_FINAL_APPROVAL", "FLAGGED", "INFO_REQUESTED", "APPROVED", "REJECTED")
	decided := past("APPROVED", "REJECTED")
	return &staffResource{
		key: "applications", module: "apps", title: "Applications", statusKey: "status", exportable: true, onlyAvailable: true, noRowMenu: true,
		columns: []domain.Column{col("reference", "Reference", "mono", 11), col("displayName", "Business", "strong", 16), col("kind", "Kind", "text", 7),
			col("with", "With", "text", 12), col("waiting", "Waiting", "duration", 8), col("sla", "SLA", "text", 8), col("escalation", "Escalation", "text", 9),
			col("planCode", "Plan", "text", 7), col("submittedAt", "Submitted", "date", 10), col("status", "Status", "status", 12)},
		facets: applicationQueues(),
		list:   listPaged("/v1/applications", upSeller, func(q staffQuery, v url.Values) { applicationQueueParams(q.Status, v) }),
		get: func(ctx context.Context, sc staffCtx, id string) (jobj, error) {
			o, err := getByPath("/v1/applications/", upSeller)(ctx, sc, id)
			if err == nil && o != nil {
				nameFromTimeline(o)
			}
			return o, err
		},
		names: []nameRef{personRef("reviewerId", "Reviewer"), personRef("finalApproverId", "Final approver"), orgRef("orgId")},
		cells: func(o jobj) map[string]any {
			cells := workflowCells(o)
			cells["displayName"] = cellValue(firstNonEmpty(jstr(o, "displayName"), jstr(o, "business.storeName"), jstr(o, "businessDetails.legalName")))
			return cells
		},
		banner:   returnedBanner,
		activity: func(_ context.Context, _ staffCtx, o jobj) []domain.ActivityEntry { return timelineActivity(o) },
		sections: func(o jobj) []domain.DetailSection {
			// What a reviewer reads: the business, its owners and documents. Internal bookkeeping (ids, wizard steps,
			// prefilled field names) stays out; the documents are links at the top of the sheet.
			skip := []string{"workflow", "timeline", "accessLog", "reviewerId", "reviewerName", "finalApproverId", "finalApproverName",
				"id", "orgId", "prefilledFields", "steps", "completedSteps", "currentStep", "submissionCount", "documents", "updatedAt", "createdAt"}
			return append(append(workflowSections(o), autoSections(o, "status", skip...)...), applicationImages(o)...)
		},
		// The documents the applicant uploaded open in a new tab for the reviewer; seller logs each opening.
		file: func(ctx context.Context, sc staffCtx, id, assetID string) (string, error) {
			var doc jobj
			if err := sc.get(ctx, sc.up.Seller, "/v1/applications/"+url.PathEscape(id)+"/documents/"+url.PathEscape(assetID), nil, &doc); err != nil {
				return "", err
			}
			u := jstr(doc, "url")
			if u == "" {
				return "", domain.NewProblem(http.StatusNotFound, domain.CodeNotFound, "Not found", "That document is not available.")
			}
			return u, nil
		},
		links: func(o jobj) []domain.RecordLink {
			docs, _ := o["documents"].([]any)
			out := make([]domain.RecordLink, 0, len(docs))
			for _, d := range docs {
				doc, ok := d.(map[string]any)
				if !ok || jstr(doc, "assetId") == "" {
					continue
				}
				out = append(out, domain.RecordLink{Label: "View " + firstNonEmpty(jstr(doc, "label"), domain.Humanize(jstr(doc, "kind"))),
					Href: staffBFFPath + "/v1/staff/resources/applications/" + url.PathEscape(jstr(o, "id")) + "/files/" + url.PathEscape(jstr(doc, "assetId")), External: true})
			}
			return out
		},
		titleOf: func(o jobj) string {
			return firstNonEmpty(jstr(o, "displayName"), jstr(o, "business.storeName"), jstr(o, "reference"))
		},
		subtitleOf: func(o jobj) string {
			return strings.TrimSpace(jstr(o, "reference") + " · " + domain.Humanize(jstr(o, "kind")) + " · " + stageLine(o))
		},
		// Two people, two steps: a reviewer approves (or returns it to the applicant), then a different person gives
		// the final approval, returns it, sends it back to the reviewer or rejects it. Only the step's own decisions
		// show as buttons; claiming and reassigning sit under More.
		actions: append([]staffAction{
			{key: "review-approve", label: "Approve", tone: "primary", permission: "applications:review", level: domain.LevelApprove, form: approveForm, when: inState("PENDING_REVIEW"), settled: stepOneDone, run: approveRun},
			{key: "review-request-info", label: "Return to applicant", tone: "neutral", permission: "applications:review", level: domain.LevelApprove, form: infoForm, when: inState("PENDING_REVIEW"), settled: past("INFO_REQUESTED", "AWAITING_FINAL_APPROVAL", "APPROVED", "REJECTED"), run: infoRun},
			{key: "final-approve", label: "Final approval", tone: "primary", permission: "applications:approve", level: domain.LevelApprove, form: finalForm, when: finalStep, settled: decided, run: finalRun},
			{key: "final-request-info", label: "Return to applicant", tone: "neutral", permission: "applications:approve", level: domain.LevelApprove, form: finalInfoForm, when: finalStep, settled: past("INFO_REQUESTED", "APPROVED", "REJECTED"), run: finalInfoRun},
			{key: "send-back", label: "Send back to reviewer", tone: "neutral", permission: "applications:approve", level: domain.LevelApprove, form: backForm, when: finalStep, settled: decided, run: backRun},
			{key: "reject", label: "Reject", tone: "danger", permission: "applications:approve", level: domain.LevelApprove, form: rejectForm, when: finalStep, settled: decided, run: rejectRun},
			{key: "review-flag", label: "Flag for senior review", tone: "neutral", more: true, permission: "applications:review", level: domain.LevelApprove, form: flagForm, when: inState("PENDING_REVIEW"), settled: stepOneDone, run: flagRun},
			{key: "delete", label: "Delete", tone: "danger", more: true, permission: "applications:assign",
				when: func(_ staffCtx, o jobj) string {
					if jstr(o, "deletedAt") != "" {
						return "Already deleted."
					}
					return stateReason(jstr(o, "status"), "DRAFT", "REJECTED")
				},
				form: func(context.Context, staffCtx, jobj) *domain.Form {
					return &domain.Form{Title: "Delete the application (you can restore it)", SubmitLabel: "Delete", Fields: []domain.FormField{withMax(ff("reason", "Reason", "textarea", true), 300)}}
				},
				run: func(ctx context.Context, sc staffCtx, o jobj, v jobj) error {
					return sc.post(ctx, sc.up.Seller, "/v1/applications/"+url.PathEscape(jstr(o, "id"))+"/delete", jobj{"reason": vs(v, "reason")}, nil)
				}},
			{key: "restore", label: "Restore", tone: "primary", permission: "applications:assign", confirm: "Restore this application?",
				when: func(_ staffCtx, o jobj) string {
					if jstr(o, "deletedAt") == "" {
						return "Not deleted."
					}
					return ""
				},
				run: func(ctx context.Context, sc staffCtx, o jobj, _ jobj) error {
					return sc.post(ctx, sc.up.Seller, "/v1/applications/"+url.PathEscape(jstr(o, "id"))+"/restore", jobj{}, nil)
				}},
		}, applicationAssignmentActions()...),
	}
}

// ---------------------------------------------------------------- support cases (trust-ops, Lola hand-offs)

func supportCasesResource() *staffResource {
	return &staffResource{
		key: "support-cases", module: "support", title: "Support cases", statusKey: "status", exportable: true,
		columns: []domain.Column{col("reference", "Case", "mono", 12), col("customerName", "Customer", "text", 18), col("reason", "Reason", "text", 22),
			col("assigneeName", "Assignee", "text", 16), col("openedAt", "Opened", "datetime", 16), col("status", "Status", "status", 16)},
		facets:  domain.StaffFacets("OPEN", "IN_PROGRESS", "RESOLVED", "DELETED"),
		list:    listPaged("/v1/support-cases", upTrustOps, findByWords),
		finds:   true,
		also:    peopleIDs,
		get:     getByPath("/v1/support-cases/", upTrustOps),
		names:   []nameRef{customerRef("customerId"), personRef("assignee", "Assignee")},
		titleOf: func(o jobj) string { return strings.TrimSpace(jstr(o, "reference") + " · " + jstr(o, "reason")) },
		subtitleOf: func(o jobj) string {
			return "Customer " + jstr(o, "customerName") + " · " + domain.Humanize(jstr(o, "source"))
		},
		links: func(o jobj) []domain.RecordLink {
			return []domain.RecordLink{{Label: "Open customer 360", Href: "/support?customer=" + url.QueryEscape(jstr(o, "customerId")) + "&case=" + url.QueryEscape(jstr(o, "id"))}}
		},
		actions: []staffAction{
			{key: "assign", label: "Assign to me", tone: "neutral", permission: "support:respond", confirm: "Take this case?", when: inState("OPEN", "IN_PROGRESS"),
				run: func(ctx context.Context, sc staffCtx, o jobj, _ jobj) error {
					return sc.post(ctx, sc.up.TrustOps, "/v1/support-cases/"+url.PathEscape(jstr(o, "id"))+"/assign", jobj{}, nil)
				}},
			{key: "resolve", label: "Resolve", tone: "primary", permission: "support:respond", when: inState("OPEN", "IN_PROGRESS"),
				form: func(context.Context, staffCtx, jobj) *domain.Form {
					return &domain.Form{Title: "Resolve the case", SubmitLabel: "Resolve", Fields: []domain.FormField{withMax(ff("resolution", "Resolution", "textarea", true), 2000)}}
				},
				run: func(ctx context.Context, sc staffCtx, o jobj, v jobj) error {
					return sc.post(ctx, sc.up.TrustOps, "/v1/support-cases/"+url.PathEscape(jstr(o, "id"))+"/resolve", jobj{"resolution": vs(v, "resolution")}, nil)
				}},
			{key: "delete", label: "Delete", tone: "danger", permission: "support:respond", when: inState("OPEN", "IN_PROGRESS", "RESOLVED"),
				form: func(context.Context, staffCtx, jobj) *domain.Form {
					return &domain.Form{Title: "Delete the case (you can restore it)", SubmitLabel: "Delete", Fields: []domain.FormField{withMax(ff("reason", "Reason", "textarea", true), 300)}}
				},
				run: func(ctx context.Context, sc staffCtx, o jobj, v jobj) error {
					return sc.post(ctx, sc.up.TrustOps, "/v1/support-cases/"+url.PathEscape(jstr(o, "id"))+"/delete", jobj{"reason": vs(v, "reason")}, nil)
				}},
			{key: "restore", label: "Restore", tone: "primary", permission: "support:respond", confirm: "Restore this case?", when: inState("DELETED"),
				run: func(ctx context.Context, sc staffCtx, o jobj, _ jobj) error {
					return sc.post(ctx, sc.up.TrustOps, "/v1/support-cases/"+url.PathEscape(jstr(o, "id"))+"/restore", jobj{}, nil)
				}},
		},
		rowActions: []string{"delete", "restore"},
	}
}

// ---------------------------------------------------------------- audit log (trust-ops)

func auditResource() *staffResource {
	return &staffResource{
		key: "audit", module: "audit", title: "Audit log", exportable: true, searchPlaceholder: "Search action, entity, id or person",
		columns: []domain.Column{col("seq", "#", "number", 8), col("occurredAt", "When", "datetime", 16), col("actorName", "Actor", "strong", 16),
			col("action", "Action", "mono", 18), col("entityType", "Entity", "text", 12), col("summary", "Summary", "text", 30)},
		idOf:   func(o jobj) string { return jstr(o, "seq") },
		names:  []nameRef{personRef("actorId", "Actor"), sellerRef("orgId")},
		search: []string{"entityId"},
		finds:  true,
		also:   peopleIDs,
		list: listPaged("/v1/audit/entries", upTrustOps, func(q staffQuery, v url.Values) {
			v.Del("status")
			findParams(q, v)
		}),
		get:     getByPath("/v1/audit/entries/", upTrustOps),
		titleOf: func(o jobj) string { return jstr(o, "action") + " #" + jstr(o, "seq") },
		subtitleOf: func(o jobj) string {
			return jstr(o, "actorName") + " · " + domain.Humanize(jstr(o, "entityType"))
		},
	}
}

// applicationImages shows what the applicant uploaded as pictures in the sheet itself (the reviewer should not have to open each
// one): every document that is not a PDF, through the same logged file route the "View" links use.
func applicationImages(o jobj) []domain.DetailSection {
	var fields []domain.DetailField
	for _, d := range objs(o, "documents") {
		id := jstr(d, "assetId")
		if id == "" {
			continue
		}
		mime := strings.ToLower(firstNonEmpty(jstr(d, "contentType"), jstr(d, "mimeType"), jstr(d, "mime")))
		name := strings.ToLower(firstNonEmpty(jstr(d, "fileName"), jstr(d, "filename"), jstr(d, "name")))
		if strings.Contains(mime, "pdf") || strings.HasSuffix(name, ".pdf") {
			continue
		}
		fields = append(fields, domain.DetailField{
			Label: firstNonEmpty(jstr(d, "label"), domain.Humanize(jstr(d, "kind")), "Document"),
			Value: staffBFFPath + "/v1/staff/resources/applications/" + url.PathEscape(jstr(o, "id")) + "/files/" + url.PathEscape(id),
			Kind:  "image",
		})
	}
	if logo := jstr(o, "business.branding.logoUrl"); strings.HasPrefix(logo, "https://") {
		fields = append(fields, domain.DetailField{Label: "Store logo", Value: logo, Kind: "image"})
	}
	if len(fields) == 0 {
		return nil
	}
	return []domain.DetailSection{{Title: "Uploaded pictures", Fields: fields}}
}
