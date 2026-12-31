// GENERATED from contracts/openapi/gateway-bff-staff.yaml by openapi-typescript — do not edit by hand.
// Regenerate with: pnpm --filter @afrotransact/api-client generate
/* eslint-disable */

export interface paths {
    "/v1/staff/orders/counts": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Orders in each state, and how many paid orders are not complete
         * @description orders `GET /v1/admin/orders/counts`.
         */
        get: operations["getStaffOrderCounts"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/payouts/automation": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Automatic payout settings, the change waiting and the next runs */
        get: operations["getPayoutAutomation"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/payouts/automation/mode": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        /** Switch automatic or on request */
        put: operations["setPayoutMode"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/payouts/automation/conditions": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        /** Change the conditions; looser ones wait for a second person */
        put: operations["setPayoutConditions"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/payouts/automation/schedule": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        /** Change the schedule (developers) */
        put: operations["setPayoutSchedule"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/payouts/automation/proposals/{id}/decision": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Approve or reject the change waiting */
        post: operations["decidePayoutChange"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/payouts/automation/history": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Who changed the settings */
        get: operations["getPayoutAutomationHistory"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/payouts/automation/runs/latest": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** The last automatic run */
        get: operations["getLatestPayoutRun"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/payouts/automation/preview": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** What a run would do now */
        get: operations["previewPayoutRun"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/payouts/sellers/{orgId}/automatic-block": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        /** Never pay this seller automatically */
        put: operations["blockAutomaticPayout"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/session": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Signed-in staff member, roles, effective permissions and the RBAC-filtered sidebar
         * @description Composes identity `GET /v1/me` (profile, principal type, platform roles and effective permissions) and identity's
         *     module matrix `GET /v1/admin/module-access?portal=platform` (cached; seeded defaults when it cannot be read).
         *     Modules the staff member's roles cannot open are not returned. The dashboard is the landing page.
         */
        get: operations["getStaffSession"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/dashboard": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Platform dashboard feed (KPIs and every chart)
         * @description One feed for every figure on the dashboard: sales and net sales by day and orders by department (orders
         *     `GET /v1/admin/orders/stats`, added up in orders' database), applications by status (seller `GET /v1/applications`), payouts
         *     (payments `GET /v1/payouts/requests`) versus claim refunds (trust-ops `GET /v1/claims?status=RESOLVED_REFUND`)
         *     by week. Each chart reports `available: false` when its upstream cannot answer. Chart exports (PDF, Excel with a
         *     native chart, CSV) are built from these rows. `modules` are the landing page's module summaries (orders, applications,
         *     payments, trust and safety, support, catalog, platform health), only for modules the staff member's permissions open.
         *     Needs VIEW on the dashboard module.
         */
        get: operations["getStaffDashboard"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/assistant": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Lola in the staff console - today's messages and the tools she has
         * @description Any staff member. One level for everyone (200 messages a day, UTC); she is read-only and works with the member's own module access and permissions.
         */
        get: operations["getStaffAssistant"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/assistant/chat": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Ask Lola one question (the console keeps the conversation and sends the earlier turns)
         * @description Lola looks things up through the console's own use cases (dashboard, tables, sheets) and ai-gateway
         *     `POST /v1/ai/staff-assistant/complete`; payouts and Connect account health are read for one organisation. Emails and
         *     phone numbers are partly hidden from the model. She cannot change anything: `links` are buttons that open a record.
         *     429 `ASSISTANT_LIMIT` after the day's messages.
         */
        post: operations["staffAssistantChat"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/lookups/{kind}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Find drivers or sellers by name for a form's picker
         * @description The searchable pickers of the console's forms (Assign driver, Stripe lookup): up to 20 matches by name, the id the
         *     form sends, and a second line (email, kind of seller). `drivers` needs Delivery dispatch at View and the people
         *     directory (users:read) upstream; `sellers` needs Payouts at View. Leave `q` out for the first matches.
         */
        get: operations["searchStaffLookup"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/home/settings": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Home module thresholds, caps, variety settings and department labels (Marketing > Home)
         * @description content `GET /v1/home-settings` through the staff session (marketing at VIEW or above). Defaults load when nothing is
         *     stored (`version: 0`) and equal the documented thresholds (communities: 3 communities with 8 products and 2 sellers each).
         *     Each module row is listed by its name, never an id. `effectiveDynamic` is what the page runs now: the stored `dynamic`
         *     value, else the environment default (on in local, dev, uat and trial, off in prod).
         */
        get: operations["getStaffHomeSettings"];
        /**
         * Save the home settings as a new version (marketing at EDIT); a reason is mandatory
         * @description content `PUT /v1/home-settings`. Rejected with a 422 problem (RFC 9457, `errors` by field) for a negative threshold, a
         *     weight outside 0 to 100, an unknown module or no reason. Audit-logged with who, old and new values. A stale
         *     `expectedVersion` is a 409. The gateway picks the change up within its cache TTL (60 s).
         */
        put: operations["saveStaffHomeSettings"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/home/settings/versions": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Who changed which home setting, when and why */
        get: operations["listStaffHomeSettingsVersions"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/home/settings/revert": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Make an earlier version current again (a new version; reason mandatory) */
        post: operations["revertStaffHomeSettings"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/home/communities": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Community registry plus the communities seen in products (with counts) that have no entry yet
         * @description Staff see each community as the shopper does: canonical key, labels in five locales, aliases and the editorial image
         *     (accepted only if it passes the real-photo check). `unregistered` lists raw product values (with eligible counts) that
         *     map to no entry, so staff can merge `nigerian` and `Nigerian` by adding an alias.
         */
        get: operations["listStaffHomeCommunities"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/home/communities/{key}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        /** Create or replace a community registry entry (reason mandatory, audit-logged) */
        put: operations["putStaffHomeCommunity"];
        post?: never;
        /** Remove a registry entry */
        delete: operations["deleteStaffHomeCommunity"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/home/preview": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * The home page for a chosen ZIP, signed-in state, language and date, with every module shown or hidden and why
         * @description Read only; no personal data. `blocks` is what shoppers see (same composition as `GET /v1/home`); `decisions` lists
         *     EVERY module by name with shown or hidden, a reason code, a sentence, and the live count against the threshold.
         *     `asOf` evaluates scheduled placements (starts, ends) and seasons at that instant, so it shows exactly what goes live
         *     then; staff pins win ties over automatic modules and the decision says so. `catalog` replays a fixture (0, 10, 100 or
         *     10000 eligible products) instead of the live catalogue. `seed` reproduces a visitor view (copy `debug.seed`);
         *     `deterministic=true` shows the default order shoppers' crawlers get.
         */
        get: operations["previewStaffHome"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/resources/{resource}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * One page of a server-driven table (columns, facets, rows)
         * @description Upstreams per resource — users: identity `GET /v1/admin/users`; roles: identity `GET /v1/admin/roles`;
         *     applications: seller `GET /v1/applications`; orders: orders `GET /v1/admin/orders`; products: catalog
         *     `GET /v1/products`; category-requests: catalog `GET /v1/category-requests` (actions approve, reject); change-requests, wrong-matches, duplicate-pages (S385): catalog `GET /v1/change-requests` (`contentOnly` for the first, `type` for the others; actions approve, reject, and for wrong matches correct, move and split; merge for duplicates; every decision needs a reason of 3 or more characters and `catalog:moderate`); gtin-exemptions (S387): catalog `GET /v1/gtin-exemptions` with duplicate hints; held-images (S390): media `GET /v1/assets/held` (the photo is shown through a link media signs for 5 minutes; actions release and reject, `POST /v1/assets/{id}/review`); moderation: trust-ops `GET /v1/moderation/items`; claims: trust-ops `GET /v1/claims`;
         *     returns: tax-returns `GET /v1/returns`; payouts: payments `GET /v1/payouts/requests`; recoveries (Payouts module): payments `GET /v1/transfer-recoveries` (refunds Stripe would not take back from a seller's paid-out transfer: seller and order by name; actions mark-recovered and write-off propose a resolution `POST /v1/transfer-recoveries/{id}/propose` (ledger:adjust), approve and reject decide it (ledger:approve, never the proposer)); inventory: inventory
         *     `GET /v1/lots`; purchase-orders: retail `GET /v1/purchase-orders`; routes: fulfilment `GET /v1/dispatch/routes` (create = the route builder
         *     `POST /v1/dispatch/routes/build`); dispatch-shipments: fulfilment `GET /v1/dispatch/shipments`; sos-alerts: fulfilment
         *     `GET /v1/dispatch/sos` (action acknowledge); vehicle-defects: fulfilment `GET /v1/dispatch/defects` (action resolve);
         *     driver-events: fulfilment `GET /v1/dispatch/events`; pickup-locations: carrier-gateway
         *     `GET /v1/pickup-locations?includeInactive=true` (create `POST`, edit `PUT /v1/pickup-locations/{id}`, shipping:admin:
         *     AfroTransact counters and lockers customers collect platform-fulfilled packages from; sellers' own locations are
         *     read-only here);
         *     support-cases: trust-ops `GET /v1/support-cases`; audit: trust-ops `GET /v1/audit/entries`; markets: content
         *     `GET /v1/markets/draft/countries`; site-settings: content `GET /v1/site-config/settings`; legal-documents: content
         *     `GET /v1/legal`; help-articles: content `GET /v1/help/admin/articles` (content:site.view); privacy-requests: content `GET /v1/privacy/requests` (content:legal.view); announcements and
         *     placements: content `GET /v1/placements`; identity-providers: identity
         *     `GET /v1/admin/identity-providers`; fee-schedules: payments `GET /v1/fee-schedules`; tax-rates: tax-returns
         *     `GET /v1/tax/rates`. Needs VIEW on the resource's module.
         *
         *     One search box, every column: `q` matches every column the table shows (ids, names, SKUs, statuses raw and
         *     humanised, amounts in currency units with or without separators, dates as ISO, "Oct 11, 2026" or "10/11/2026");
         *     every whitespace-separated term must match some column. `sort` orders by any column. Upstreams search few fields
         *     and sort by a fixed order, so with `q` or `sort` the BFF reads the table with the caller's token (up to 5,000
         *     rows, cached per caller for 20 seconds and dropped on any write through the BFF), filters, sorts and pages it
         *     itself; such pages are page-numbered (`total` set, `nextCursor` null) and say `partial: true` when the table had
         *     more rows than were read. Without `q` and `sort` the upstream's order and paging (page numbers or cursors) apply.
         */
        get: operations["listStaffResource"];
        put?: never;
        /**
         * Create a record from the table's create form (New)
         * @description users: identity `POST /v1/admin/users` (access:admin); help-articles: content `PUT /v1/help/articles/{slug}` for an
         *     unused address (content:site.edit); announcements and placements: content `POST /v1/placements`
         *     (content:placements.edit); fee-schedules: payments `POST /v1/fee-schedules` (payments:configure); tax-rates
         *     (local rate): tax-returns `PUT /v1/tax/rates/local/{state}/{zipPrefix}` (tax:configure). Fields are validated
         *     against the create form first (422 with per-field errors).
         */
        post: operations["createStaffRecord"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/resources/{resource}/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Detail sheet of one record (fields, nested tables, activity, RBAC-gated actions, edit form) */
        get: operations["getStaffRecord"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        /**
         * Save the edit form of a record (Edit)
         * @description markets: content `PATCH /v1/markets/draft/countries/{code}` (content:markets.edit); site-settings: content
         *     `PUT /v1/site-config` with the revision read last (content:site.edit); legal-documents: content
         *     `PATCH /v1/legal/{type}/current` (content:legal.edit); help-articles: content `PUT /v1/help/articles/{slug}` with
         *     `expectedVersion`, the page's Markdown split into sections at `## ` headings (content:site.edit); announcements and placements: content `PUT /v1/placements/{id}`
         *     with `expectedVersion` (content:placements.edit); tax-rates (state rule): tax-returns `PUT /v1/tax/rates/states/{state}`
         *     (tax:configure). A stale `version` answers 409 `CONFLICT`.
         */
        patch: operations["updateStaffRecord"];
        trace?: never;
    };
    "/v1/staff/resources/{resource}/{id}/actions/{action}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Run one action of a detail sheet (approve, hold, refund, cancel, …) and return the updated sheet
         * @description The action must be listed on the record's sheet with `allowed: true`; otherwise 403 `FORBIDDEN` (missing
         *     permission or module level) or 409 `CONFLICT` (not possible in the record's current state). Examples: applications
         *     `review-approve` / `review-flag` / `review-request-info` (seller `POST /v1/applications/{id}/review`,
         *     applications:review, while pending review) and `final-approve` / `send-back` / `reject` (seller
         *     `POST /v1/applications/{id}/decision`, applications:approve, awaiting final approval or flagged, never by the
         *     step-one reviewer). Review decisions are idempotent: a retry with the same `Idempotency-Key`, or the same person
         *     repeating the decision that put the application in its state, answers 200 with the current sheet and changes
         *     nothing; when the application already went past the action, 409 `ALREADY_DONE` says what was decided, by whom
         *     and when ("This application is already approved (by Ada Obi, 12 Oct 2026, 14:03 UTC)"); show it as
         *     information and refresh the sheet. Never retry a decision with a new key. Claims `refund` / `deny` (trust-ops
         *     `POST /v1/claims/{id}/decision`, disputes:manage, refunds capped by the role's refund limit); payouts `approve` /
         *     `hold` / `release` (payments, payouts:approve); orders `shipment-status` (orders `POST /v1/shipments/{id}/transitions`) and `shipment-override` (orders `POST /v1/shipments/{id}/override`, orders:override-shipment, reason required);
         *     privacy-requests `complete` / `deny` (content `POST /v1/privacy/requests/{reference}/resolution`, content:legal.edit;
         *     a denial needs a note).
         *     `Idempotency-Key` is relayed to upstreams that accept one.
         */
        post: operations["runStaffAction"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/resources/{resource}/{id}/files/{fileId}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Open a file attached to a record (an application's uploaded document)
         * @description Redirects (302) to a short-lived signed URL of the file; the upstream logs who opened it. Needs view access to
         *     the resource. Applications: `fileId` is the document's `assetId` from the record's `links`.
         */
        get: operations["openStaffRecordFile"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/resources/{resource}/{id}/notes": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Add an internal note to a record
         * @description No upstream stores internal notes on records yet, so this answers 503 `UPSTREAM_UNAVAILABLE` until one does
         *     (sheets report `notesEnabled: false` meanwhile).
         */
        post: operations["addStaffNote"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/exports": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** My export jobs, newest first (kept 24 hours after they finish) */
        get: operations["listStaffExports"];
        put?: never;
        /**
         * Export a table as CSV, Excel (with a Summary sheet of native charts) or PDF (with a summary page of charts)
         * @description A resource export covers the table's search and sort (or only the selected rows, `ids`) with the visible columns
         *     in order. Without search, sort or selection every page of the resource's upstream list is streamed with the
         *     caller's token; with them the BFF reads up to 50,000 rows, filters and sorts them. A client-side table sends its
         *     rows (`dataset`, at most 5,000, always built within the request). Up to 5,000 rows finish within the request
         *     (201 READY); larger exports are queued (202 QUEUED) and built in the background — poll
         *     `GET /v1/staff/exports/{id}`. Capped at 200,000 rows. Needs VIEW on the resource's module.
         */
        post: operations["createStaffExport"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/exports/{exportId}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Status of one export job (poll until READY or FAILED) */
        get: operations["getStaffExport"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/exports/{exportId}/download": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Redirect to the signed download URL of a ready export
         * @description 302 to the signed URL (valid until `expiresAt`); 409 while the job is not ready, 410 once it expired.
         */
        get: operations["downloadStaffExport"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/export-files/{exportId}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * The export file behind a signed link (no session needed; the signature and expiry are checked)
         * @description Served when exports are stored by the BFF itself (default). With media storage the signed URL points at the
         *     object store instead. 403 for a bad signature, 410 after `expires`.
         */
        get: operations["getStaffExportFile"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/support/customers": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Find a customer by name or email
         * @description identity `GET /v1/admin/users?q=` (users:read). Needs VIEW on the support module.
         */
        get: operations["searchSupportCustomers"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/support/customers/{customerId}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Customer 360 — account, orders with shipments, bookings, claims, returns, notifications, cases and audit
         * @description identity `GET /v1/admin/users/{id}`; orders `GET /v1/admin/orders?customer=`; trust-ops `GET /v1/claims?orderId=`
         *     and `GET /v1/support-cases`; tax-returns `GET /v1/returns?orderId=`; notifications `GET /v1/notifications?recipient=`;
         *     trust-ops `GET /v1/audit/entries?entityId=`. Bookings have no staff lookup by customer yet (listed in
         *     `unavailable`). Sections whose upstream fails are empty and named in `unavailable`; the rest still renders.
         */
        get: operations["getSupportCustomer"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/support/refunds": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Refund a customer within the role's refund limit (claim decision or a partial refund)
         * @description `via: CLAIM` decides the customer's open claim with a refund (trust-ops `POST /v1/claims/{id}/decision`,
         *     disputes:manage). `via: ORDER` issues a partial refund without a return (tax-returns `POST /v1/refunds`,
         *     refunds:issue), spread over the order's lines. Amounts above the role's limit answer 403 `REFUND_LIMIT`. Both
         *     upstreams write the decision to the trust-ops audit log.
         */
        post: operations["supportRefund"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/support/notifications/{notificationId}/resend": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Resend a notification to the customer
         * @description Failed notifications are replayed (notifications `POST /v1/dead-letters/{id}/replay`); delivered ones are queued
         *     again from the same template (notifications `POST /v1/notifications`, notifications:send). Needs EDIT on support.
         */
        post: operations["supportResendNotification"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/support/shipments/{shipmentId}/cancel": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Cancel a customer's shipment (until it is packed)
         * @description orders `POST /v1/shipments/{id}/transitions` to `CANCELLED` with the reason (orders:manage or orders:update-status).
         */
        post: operations["supportCancelShipment"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/billing/plans": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Every plan with its versions, entitlements, prices and subscribers
         * @description Needs VIEW on Plans & billing (plans:manage, billing:adjust, seller:billing or billing:usage). The seller service validates and authorises again.
         */
        get: operations["listStaffPlans"];
        put?: never;
        /**
         * Create a plan (draft, version 1 as a draft; plans:manage)
         * @description Needs EDIT on Plans & billing and `plans:manage`. The seller service validates and authorises again.
         */
        post: operations["createStaffPlan"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/billing/plans/{code}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * One plan
         * @description Needs VIEW on Plans & billing (plans:manage, billing:adjust, seller:billing or billing:usage). The seller service validates and authorises again.
         */
        get: operations["getStaffPlan"];
        /**
         * Edit name, tagline, features, limits, visibility and sort (no new version; expectedVersion = rowVersion)
         * @description Needs EDIT on Plans & billing and `plans:manage`. The seller service validates and authorises again.
         */
        put: operations["updateStaffPlan"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/billing/plans/{code}/draft": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        /**
         * Save the draft version's prices per cadence and default trial (a new version when they differ)
         * @description Needs EDIT on Plans & billing and `plans:manage`. The seller service validates and authorises again.
         */
        put: operations["saveStaffPlanDraft"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/billing/plans/{code}/publish": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Publish the draft version (subscribers stay on theirs until migrated)
         * @description Needs EDIT on Plans & billing and `plans:manage`. The seller service validates and authorises again.
         */
        post: operations["publishStaffPlan"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/billing/plans/{code}/retire": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Retire a plan: no new subscribers, existing ones keep it
         * @description Needs EDIT on Plans & billing and `plans:manage`. The seller service validates and authorises again.
         */
        post: operations["retireStaffPlan"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/billing/plans/{code}/invites": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        /**
         * Organisations invited to an invite-only plan
         * @description Needs EDIT on Plans & billing and `plans:manage`. The seller service validates and authorises again.
         */
        put: operations["setStaffPlanInvites"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/billing/plans/{code}/migration": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Subscribers on older versions and what the current version will charge them
         * @description Needs VIEW on Plans & billing (plans:manage, billing:adjust, seller:billing or billing:usage). The seller service validates and authorises again.
         */
        get: operations["previewStaffPlanMigration"];
        put?: never;
        /**
         * Move subscribers (all or orgIds) to the current version from their next renewal (no proration)
         * @description Needs EDIT on Plans & billing and `plans:manage`. The seller service validates and authorises again.
         */
        post: operations["migrateStaffPlan"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/billing/trial-campaigns": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Trial campaigns (promo codes and sign-up windows)
         * @description Needs VIEW on Plans & billing (plans:manage, billing:adjust, seller:billing or billing:usage). The seller service validates and authorises again.
         */
        get: operations["listStaffTrialCampaigns"];
        put?: never;
        /**
         * Create a trial campaign
         * @description Needs EDIT on Plans & billing and `plans:manage`. The seller service validates and authorises again.
         */
        post: operations["createStaffTrialCampaign"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/billing/trial-campaigns/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        /**
         * Edit a trial campaign (expectedVersion)
         * @description Needs EDIT on Plans & billing and `plans:manage`. The seller service validates and authorises again.
         */
        put: operations["updateStaffTrialCampaign"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/billing/trial-campaigns/{id}/status": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Activate, pause or end a trial campaign
         * @description Needs EDIT on Plans & billing and `plans:manage`. The seller service validates and authorises again.
         */
        post: operations["setStaffTrialCampaignStatus"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/billing/reward-rules": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Reward rules
         * @description Needs VIEW on Plans & billing (plans:manage, billing:adjust, seller:billing or billing:usage). The seller service validates and authorises again.
         */
        get: operations["listStaffRewardRules"];
        put?: never;
        /**
         * Create a reward rule (DRAFT unless a status is given)
         * @description Needs EDIT on Plans & billing and `plans:manage`. The seller service validates and authorises again.
         */
        post: operations["createStaffRewardRule"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/billing/reward-rules/preview": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Who qualifies now under a rule (unsaved or edited; nothing is granted)
         * @description Needs VIEW on Plans & billing (plans:manage, billing:adjust, seller:billing or billing:usage). The seller service validates and authorises again.
         */
        post: operations["previewStaffRewardRule"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/billing/reward-rules/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        /**
         * Edit a reward rule (expectedVersion)
         * @description Needs EDIT on Plans & billing and `plans:manage`. The seller service validates and authorises again.
         */
        put: operations["updateStaffRewardRule"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/billing/reward-rules/{id}/status": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Activate, pause or end a reward rule
         * @description Needs EDIT on Plans & billing and `plans:manage`. The seller service validates and authorises again.
         */
        post: operations["setStaffRewardRuleStatus"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/billing/grants": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Grants log: rewards and staff adjustments, newest first (server-paged)
         * @description Needs VIEW on Plans & billing (plans:manage, billing:adjust, seller:billing or billing:usage). The seller service validates and authorises again.
         */
        get: operations["listStaffBillingGrants"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/billing/disputes": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Plan-fee disputes (chargebacks, ACH unauthorised returns), newest first
         * @description Needs VIEW on Plans & billing. outcome OPEN (the work queue), WON or LOST; empty for all. A LOST dispute reopened the
         *     invoice and restarted dunning; a WON one changed nothing.
         */
        get: operations["listStaffPlanFeeDisputes"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/billing/reason-codes": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Reason codes for adjustments
         * @description Needs VIEW on Plans & billing (plans:manage, billing:adjust, seller:billing or billing:usage). The seller service validates and authorises again.
         */
        get: operations["listStaffBillingReasonCodes"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/billing/orgs": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Find an organisation by name or id for its billing panel
         * @description Needs VIEW on Plans & billing (plans:manage, billing:adjust, seller:billing or billing:usage). The seller service validates and authorises again.
         */
        get: operations["searchStaffBillingOrgs"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/billing/orgs/{orgId}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Per-seller billing panel: plan, trial, credit balance, grants, invoices, how the plan is paid and the invoices paid from earnings
         * @description Needs VIEW on Plans & billing (plans:manage, billing:adjust, seller:billing or billing:usage). The seller service validates and authorises again.
         */
        get: operations["getStaffBillingPanel"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/billing/orgs/{orgId}/credits": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Give platform credit the next invoices use first (billing:adjust, reason code)
         * @description Needs EDIT on Plans & billing and `billing:adjust`. The seller service validates and authorises again.
         */
        post: operations["creditStaffBillingOrg"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/billing/orgs/{orgId}/free-days": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Give free days: the first charge moves out (billing:adjust)
         * @description Needs EDIT on Plans & billing and `billing:adjust`. The seller service validates and authorises again.
         */
        post: operations["giveStaffBillingFreeDays"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/billing/orgs/{orgId}/free-months": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Give free calendar months: the first charge moves out (billing:adjust)
         * @description Needs EDIT on Plans & billing and `billing:adjust`. The seller service validates and authorises again.
         */
        post: operations["giveStaffBillingFreeMonths"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/billing/orgs/{orgId}/charge-gate": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        /**
         * Put a condition on the plan charges: start after X sales or listings, waive while X listings, or waive until a date (billing:adjust)
         * @description Needs EDIT on Plans & billing and `billing:adjust`. A reason code is required; the grant is in the grants log. The seller sees the condition and their progress on the Billing page.
         */
        put: operations["setStaffBillingChargeGate"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/billing/orgs/{orgId}/charge-gate/clear": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Remove the condition on the plan charges: they apply as normal again (billing:adjust)
         * @description Needs EDIT on Plans & billing and `billing:adjust`.
         */
        post: operations["clearStaffBillingChargeGate"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/billing/orgs/{orgId}/trial": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Override the trial: before activation its length, while trialing it ends N days after it started (billing:adjust)
         * @description Needs EDIT on Plans & billing and `billing:adjust`. The seller service validates and authorises again.
         */
        post: operations["overrideStaffBillingTrial"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/billing/orgs/{orgId}/invoices/{invoiceId}/waive": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Waive the rest of an open invoice (billing:adjust)
         * @description Needs EDIT on Plans & billing and `billing:adjust`. The seller service validates and authorises again.
         */
        post: operations["waiveStaffBillingInvoice"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/billing/orgs/{orgId}/invoices/{invoiceId}/refunds": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Refund a plan fee, full or partial, with a reason (billing:adjust)
         * @description Needs EDIT on Plans & billing and `billing:adjust`. seller `POST /v1/orgs/{orgId}/billing/invoices/{invoiceId}/refunds`
         *     refunds through Stripe (the Idempotency-Key makes a retry return the first refund), records a credit on the invoice
         *     and audits the staff member, reason code and note. 422 when the amount is more than what is left of the payment.
         */
        post: operations["refundStaffPlanFee"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/billing/orgs/{orgId}/invoices/{invoiceId}/adjustments": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Refunds (credits) and disputes of one plan invoice
         * @description Needs VIEW on Plans & billing. The seller service validates and authorises again.
         */
        get: operations["getStaffInvoiceAdjustments"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/billing/orgs/{orgId}/plan": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Move the organisation to a plan, including an invite-only (negotiated) one, with a reason (billing:adjust; S306)
         * @description Needs EDIT on Plans & billing and `billing:adjust`. seller `POST /v1/orgs/{orgId}/billing/staff-plan`: upgrades prorate
         *     now; downgrades and cadence changes apply at renewal. Recorded with the reason and shown in the seller billing panel.
         */
        post: operations["assignStaffPlan"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/billing/orgs/{orgId}/plan-fee-collection": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        /**
         * Override how the organisation pays its plan: from its sales first or always by card (billing:adjust, reason code; S298)
         * @description Needs EDIT on Plans & billing and `billing:adjust`. seller `PUT /v1/orgs/{orgId}/billing/plan-fee-collection/override`:
         *     audited with a billing reason code (OTHER needs a note) and applied from the organisation's next invoice. 409
         *     `seller.earnings-collection-off` while the kill switch COLLECT_PLAN_FEES_FROM_EARNINGS is off.
         */
        put: operations["overrideStaffPlanFeeCollection"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/billing/settings": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Platform billing settings: whether sellers may pay their plan from their sales (kill switch) and the default for new sellers (S298)
         * @description Needs VIEW on Plans & billing. seller `GET /v1/billing/settings`.
         */
        get: operations["getStaffBillingSettings"];
        /**
         * Set how new sellers pay their plan unless they choose (plans:manage; S298)
         * @description Needs EDIT on Plans & billing and `plans:manage`. seller `PUT /v1/billing/settings`; existing sellers keep their choice.
         */
        put: operations["updateStaffBillingSettings"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/fees": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Fee schedule versions (active, scheduled, past, cancelled), the base of a new version, categories and limits
         * @description payments `GET /v1/fee-schedules` (payments:read) and catalog `GET /v1/categories` (departments are the commission
         *     categories, lower-cased; `services` is always offered; categories schedules already use are added). Override
         *     organisations are named from seller `GET /v1/orgs/directory` (best effort; `orgNamesAvailable`). Needs VIEW on
         *     the fees module; `canConfigure` (payments:configure plus EDIT) unlocks creating and cancelling. Rates are basis
         *     points (1250 = 12.50 %): the console shows and takes percentages with two decimals.
         */
        get: operations["getStaffFees"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/fees/orgs": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Find a seller or provider organisation by name for a commission override
         * @description seller `GET /v1/orgs/directory` (pages of 200, up to 1,000 organisations), filtered by name or exact id. AfroTransact
         *     Retail is returned with `selectable: false` — it is the merchant of record and pays no commission and no fees.
         */
        get: operations["searchFeeOrgs"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/fees/schedules": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Publish a new fee schedule version (Super Admin / Finance)
         * @description payments `POST /v1/fee-schedules` (payments:configure). The BFF validates first: effective date in the future and
         *     not before the latest scheduled version (or `immediate: true`, refused while a version is scheduled), commission
         *     0–50 %, card fee 0–10 % + up to $10.00, FBA fee up to $100.00, a note of 3–500 characters, unique categories and
         *     (organisation, category) overrides, and no override for AfroTransact Retail. Errors are keyed by property
         *     (`categoryRates.2.commissionBps`). Versions are immutable; the new one applies to orders placed from its date.
         */
        post: operations["createFeeSchedule"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/fees/schedules/{scheduleId}/cancel": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Cancel a scheduled fee schedule version before it takes effect (Super Admin / Finance)
         * @description payments `POST /v1/fee-schedules/{id}/cancel` (payments:configure). Only scheduled versions (409 once in force or
         *     already cancelled). The version is kept and marked cancelled (who, when, why) — never deleted — and payments
         *     audits it.
         */
        post: operations["cancelFeeSchedule"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/fees/delivery-quote": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Price one AfroTransact Delivery trip under the live fee schedule (S255)
         * @description payments `POST /v1/delivery-pricing/quote` (staff payments:read): the customer charge and the seller's pickup-delivery
         *     fee for a seller organisation, a road distance and a number of packages, under the version in force at `at`
         *     (default now). `available: false` with `BEYOND_MAX_RADIUS` beyond the version's radius or `NOT_CONFIGURED` when it
         *     has no delivery pricing. Needs VIEW on the fees module. Drafts are previewed in the console with the same rules.
         */
        post: operations["quoteStaffDelivery"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/tax-rates/import": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Bulk upsert US state rules and local ZIP rates from CSV (USA pilot)
         * @description tax-returns `POST /v1/tax/rates/import` (tax:configure and EDIT on fees). Header row
         *     `kind,country,state,name,zipPrefix,generalRate,groceryRate,preparedFoodRate,shippingTaxable,facilitator,localRate,appliesToGrocery`
         *     with `kind=STATE|LOCAL`. Country column is stored for future markets; quotes today use US rules only.
         */
        post: operations["importStaffTaxRates"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/fees/negotiated-rates": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Negotiated commission and connection-fee rates (server-driven table)
         * @description payments `GET /v1/negotiated-rates` (staff payments:read), with organisation names from seller's directory. A
         *     negotiated rate wins over the organisation's plan rate, the category rate and the default while it is active
         *     (its category before `*`). Filters: one organisation (the seller billing panel lists its rates this way), type,
         *     status, and `q` over organisation, reason, reference and negotiator. Needs VIEW on the fees module.
         */
        get: operations["listNegotiatedRates"];
        put?: never;
        /**
         * Negotiate a commission or connection fee with an organisation (audited)
         * @description payments `POST /v1/negotiated-rates` (payments:configure and EDIT on fees). One category or every category, from
         *     `startsAt` (default now, never in the past) to `endsAt` (optional; a job records the expiry). The reason is required
         *     and kept in the audit trail with who negotiated it and the contract or ticket reference. 409 when another rate of the
         *     organisation, type and category overlaps; AfroTransact Retail never pays fees (422). Payments already created keep
         *     the rate snapshotted on their lines.
         */
        post: operations["createNegotiatedRate"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/fees/negotiated-rates/{rateId}/end": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * End a negotiated rate now, with a reason (audited)
         * @description payments `POST /v1/negotiated-rates/{id}/end` (payments:configure and EDIT on fees). 409 when it already ended or expired.
         */
        post: operations["endNegotiatedRate"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/fees/calculator": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Rate calculator: what one organisation pays on one kind and category now, and why
         * @description payments `GET /v1/fee-schedules/effective?kind=` (staff payments:read): kind PRODUCT is the commission, SERVICE the
         *     connection fee of a service category. The first match wins: an active negotiated rate (category, then `*`), the
         *     organisation's plan rate (category, then the plan's `*`), the category rate, the default; AfroTransact Retail pays
         *     none (RETAIL). Needs VIEW on the fees module.
         */
        get: operations["calculateFeeRate"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/fees/orgs/{orgId}/negotiated-plan": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Negotiate a plan price for one organisation (private, invite-only plan)
         * @description Over the seller service's plan catalogue (plans:manage and EDIT on plans): copies the base plan's kind, features,
         *     limits and trial into a new INVITE_ONLY plan `<base>_<org>` at the negotiated prices (quarterly and annual default
         *     to the catalogue's rule), invites the organisation and publishes it. The
         *     seller then chooses it in Plan & billing; it stays on its current plan until it does. 409 when that private plan
         *     already exists.
         */
        post: operations["negotiatePlanPrice"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/deliveries": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * The delivery queue (AfroTransact-delivered shipments)
         * @description orders `GET /v1/deliveries`. Only shipments AfroTransact delivers (Fulfilled by AfroTransact, or sellers who opted
         *     into delivery by AfroTransact); seller-shipped orders and pickups are never listed. Server-driven table: filters,
         *     search, sort and page are sent here. Default statuses: ready, picked_up, in_transit, out_for_delivery,
         *     delivery_failed. Needs VIEW on the Delivery module and delivery:read (or delivery:manage).
         */
        get: operations["listStaffDeliveries"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/deliveries/couriers": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Who can be assigned a delivery, by name
         * @description orders `GET /v1/deliveries/couriers`. Enabled staff holding delivery:manage. Needs VIEW and delivery:read.
         */
        get: operations["listStaffDeliveryCouriers"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/deliveries/uploads": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Sign a direct upload of a proof-of-delivery photo
         * @description media `POST /v1/uploads` with purpose `proof-photo`: a private bucket, JPEG, PNG or WebP up to 10 MB, served only
         *     through short-lived signed links. The console PUTs the file to `upload.url`, then sends `assetId` in
         *     `photoAssetIds` when it marks the delivery delivered. Needs EDIT and delivery:manage.
         */
        post: operations["requestStaffDeliveryPhotoUpload"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/deliveries/{shipmentId}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * One delivery with its job, proof and audit trail
         * @description orders `GET /v1/deliveries/{id}`. The street address, phone, delivery instructions, coordinates and audit notes
         *     come only with delivery:manage; readers see the name and city. Proof photos are short-lived signed links.
         */
        get: operations["getStaffDelivery"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/deliveries/{shipmentId}/take": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Take the delivery (assign it to yourself)
         * @description Needs EDIT and delivery:manage. Idempotent per `Idempotency-Key`; 409 when someone else has it or `version` is stale.
         */
        post: operations["takeStaffDelivery"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/deliveries/{shipmentId}/assign": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Assign the delivery to a named staff member or courier
         * @description The assignee must hold delivery:manage (orders reads their name from identity). Needs EDIT and delivery:manage.
         */
        post: operations["assignStaffDelivery"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/deliveries/{shipmentId}/picked-up": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Mark picked up from the seller or the warehouse
         * @description Needs EDIT and delivery:manage, and the delivery taken or assigned first (409 otherwise). Idempotent.
         */
        post: operations["markStaffDeliveryPickedUp"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/deliveries/{shipmentId}/in-transit": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Mark in transit (optional step between picked up and out for delivery)
         * @description Needs EDIT and delivery:manage. Idempotent. `expectedStatus` makes a stale screen get 409 instead of overruling another person.
         */
        post: operations["markStaffDeliveryInTransit"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/deliveries/{shipmentId}/returned": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Return a parcel to the seller after a failed delivery
         * @description Only from delivery failed; a reason is required and kept in the audit trail. Needs EDIT and delivery:manage. Idempotent.
         */
        post: operations["markStaffDeliveryReturned"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/deliveries/{shipmentId}/out-for-delivery": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Mark out for delivery (also the reattempt after a failed delivery)
         * @description Notifies the customer. Needs EDIT and delivery:manage. Idempotent.
         */
        post: operations["markStaffDeliveryOutForDelivery"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/deliveries/{shipmentId}/delivered": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Mark delivered with proof (at least one photo)
         * @description The BFF checks each photo with media (purpose proof-photo, JPEG/PNG/WebP, at most 10 MB, uploaded) before orders
         *     saves the proof once: photos, optional recipient name and note, the time and the staff member's name;
         *     coordinates only when sent. A second call changes nothing. Notifies the customer. 422 without a photo.
         *     Needs EDIT and delivery:manage.
         */
        post: operations["markStaffDeliveryDelivered"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/deliveries/{shipmentId}/failed": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Record a failed delivery attempt with a reason
         * @description The attempt is counted; it can be tried again with out-for-delivery. Needs EDIT and delivery:manage.
         */
        post: operations["markStaffDeliveryFailed"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/deliveries/{shipmentId}/proof": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        /**
         * Correct a saved proof of delivery (reason required, audited)
         * @description The only way a saved proof changes; the old values stay in the audit trail. Needs EDIT and delivery:manage.
         */
        put: operations["correctStaffDeliveryProof"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/dispatch/pickups": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Seller pickups waiting for a route (AfroTransact Delivery from the seller's store)
         * @description fulfilment `GET /v1/dispatch/shipments` (delivery:dispatch), keeping the SELLER-origin entries. Pickups already
         *     routed (auto-assigned to the nearest driver) are not in the pool; open them by shipment id. Needs VIEW on dispatch.
         */
        get: operations["listStaffPickups"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/dispatch/pickups/{shipmentId}/driver-suggestions": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Top 5 available drivers for a seller pickup, nearest first
         * @description fulfilment `GET /v1/dispatch/pickups/{id}/driver-suggestions`: fresh positions in the pickup's delivery zone,
         *     access active, an ASSIGNED or IN_PROGRESS route today, vehicle inspection passed, room left; ranked by geo road
         *     distance (straight line when geo is down — `distanceMethod: STRAIGHT_LINE`, `roadMiles: null`).
         */
        get: operations["getPickupDriverSuggestions"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/dispatch/pickups/{shipmentId}/assign": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Assign or override the route of a seller pickup (reason required)
         * @description fulfilment `POST /v1/dispatch/pickups/{id}/assign {routeId, reason}` (delivery:dispatch, EDIT on dispatch). The
         *     reason (5–500 characters) is logged as a DISPATCH_OVERRIDE. 409 `CONFLICT` when the pickup can't move any more
         *     (collected, or its drop-off carries other shipments).
         */
        post: operations["assignPickup"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/dispatch/pickups/{shipmentId}/assignments": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Assignment history of a seller pickup (automatic nearest-driver and dispatch overrides)
         * @description fulfilment `GET /v1/dispatch/pickups/{id}/assignments`, newest first.
         */
        get: operations["listPickupAssignments"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/dispatch/runs": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Delivery runs in dispatch, latest delivery day first (S264)
         * @description fulfilment `GET /v1/dispatch/runs` (delivery:dispatch or fulfilment:operate), with each run's lifecycle status from
         *     delivery-runs when it can be read. A run appears when delivery-runs confirms it (a closed pre-order window's paid
         *     orders). Needs VIEW on dispatch; `canManage` says whether the caller may plan or move a run.
         */
        get: operations["listStaffRuns"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/dispatch/runs/{runId}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * One run, its routes with every stop (seller pickups before drops) and how far it has got (S264)
         * @description fulfilment `GET /v1/dispatch/runs/{runId}` plus delivery-runs `GET /v1/runs/{id}` and `/progress` (the run's
         *     lifecycle status and its orders per stage, when readable). Needs VIEW on dispatch.
         */
        get: operations["getStaffRun"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/dispatch/runs/{runId}/plan": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Plan the run's routes (again) (S264)
         * @description fulfilment `POST /v1/dispatch/runs/{runId}/plan` (delivery:dispatch, EDIT on dispatch). Only shipments that are not
         *     on a live route get new routes, so planning twice is harmless. Use it when planning could not finish (the run says
         *     why in `planError`), after a route was cancelled, or for an order that arrived late.
         */
        post: operations["planStaffRun"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/dispatch/runs/{runId}/advance": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Move a run to its next step by hand when the drivers' events did not arrive (S264)
         * @description delivery-runs `POST /v1/runs/{id}/start-collecting`, `/out-for-delivery` or `/complete` (delivery-runs:manage, EDIT
         *     on dispatch). A run normally moves by itself from the drivers' shipment events (the first pickup, the last pickup,
         *     the last delivery); this is the override for when those did not arrive. It never marks packages delivered: those
         *     are delivered in the driver app or by staff in orders. 409 `CONFLICT` when the step does not follow the run's
         *     status; 422 for a step other than COLLECTING, OUT_FOR_DELIVERY or COMPLETED.
         */
        post: operations["advanceStaffRun"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/ship-from-locations/{locationId}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * A seller's ship-from / pickup location (address, geocoded position, pickup hours)
         * @description seller `GET /v1/ship-from-locations/{id}` (staff seller:ship-from). Needs VIEW on dispatch.
         */
        get: operations["getStaffShipFromLocation"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/notifications/templates": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Every notification template key with its channels, locales and latest version
         * @description notifications `GET /v1/templates` (latest version of every key, locale and channel) grouped by key; `q` filters
         *     by key, category or channel. Needs `notifications:read` (VIEW on the notifications module); `canEdit` says
         *     whether the staff member holds `notifications:templates:write`.
         */
        get: operations["listNotificationTemplates"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/notifications/templates/{key}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * A template key's versions per locale and channel, with its sample data
         * @description notifications `GET /v1/templates?key=` (every version, newest first per locale and channel) and
         *     `GET /v1/templates/{key}/sample`: the fields the key's event carries in production (a contract-shaped event run
         *     through the real ingest), used to prefill the preview. When the sample cannot be read the editor starts from
         *     empty data (`source: none`). Needs `notifications:read`.
         */
        get: operations["getNotificationTemplate"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/notifications/templates/{key}/preview": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Render a stored version or an unsaved draft with sample data
         * @description notifications `POST /v1/templates/{key}/preview` with the service's real renderer. `version` 0 renders the
         *     latest stored version (locale fallback fr-CA → fr → en); `draft` renders unsaved content (the editor's live
         *     preview). A template that does not compile, or reads a field the data lacks, is a 422 on the part that failed
         *     (`subject`, `bodyText`, `bodyHtml`, prefixed `draft.` for drafts, else `data`). SMS and WhatsApp previews carry
         *     the GSM-7 / UCS-2 segment count. Needs `notifications:read`.
         */
        post: operations["previewNotificationTemplate"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/notifications/templates/{key}/versions": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Create the next version of a template for one locale and channel
         * @description notifications `POST /v1/templates` (`notifications:templates:write`). Before storing, the BFF checks that every
         *     placeholder (`{{.field}}`, `{{if .field}}`, `{{$.field}}`) is a field of the key's sample data (keys without a
         *     sample are only render-checked), renders the draft with the sample data, and refuses SMS longer than 3
         *     segments. Emails need a subject and an HTML body; push notifications need a title; only emails have HTML.
         *     The new version is what every later send of the key uses.
         */
        post: operations["createNotificationTemplateVersion"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/notifications/templates/{key}/test-send": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Send a stored version or a draft to your own email or phone
         * @description notifications `POST /v1/templates/{key}/test-send` (`notifications:templates:write`). The destination is
         *     always the signed-in staff member's own email (email) or phone (SMS, WhatsApp) from their access token, never
         *     an address in the request; email subjects are prefixed `[TEST]`. Push cannot be test-sent (422 on `channel`);
         *     no address on the account is a 422 without field errors.
         */
        post: operations["testSendNotificationTemplate"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/identity/token-inspector": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Decode a JWT and check its signature and issuer
         * @description identity `POST /v1/admin/identity/token-inspector` (`identity:admin`). The pasted token is decoded and verified in
         *     memory at identity: it is never stored, cached or logged, it is not echoed back, and the audit trail records the
         *     subject and key id only. A bad token is a 200 that says what is wrong (`valid`, `problems`), not an error; empty or
         *     oversized input is a 422 on `token`.
         */
        post: operations["inspectIdentityToken"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/identity/documents": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * The OIDC discovery document and the JWKS
         * @description identity `GET /v1/admin/identity/discovery` (`identity:admin`). The JWKS holds public keys only.
         */
        get: operations["getIdentityDocuments"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/access/permissions": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * The permission catalogue
         * @description identity `GET /v1/admin/permissions` (access:read). Read from identity on every call, so a permission added by an identity migration appears here with no change in the console.
         */
        get: operations["listAccessPermissions"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/access/roles": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * The roles of one portal with their permissions
         * @description identity `GET /v1/admin/roles?portal=` (access:read). `canAdmin` is whether this staff member may change roles (access:admin and Edit on Users & roles).
         */
        get: operations["listAccessRoles"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/access/roles/{role}/members": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * The people who hold a role, by name
         * @description identity `GET /v1/admin/users?role=` (filtered and paged by identity, so `total` is exact). Server-driven paging.
         */
        get: operations["listAccessRoleMembers"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/access/roles/{role}/permissions/{permission}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        /**
         * Add a permission to a role
         * @description identity `PUT /v1/admin/roles/{role}/permissions/{permission}?reason=` (access:admin). Holders get it on their next access token.
         */
        put: operations["addAccessRolePermission"];
        post?: never;
        /**
         * Remove a permission from a role
         * @description identity `DELETE /v1/admin/roles/{role}/permissions/{permission}?reason=` (access:admin). Holders lose it on their next access token. Super Admin keeps access:admin and access:read (409 ACCESS_LOCKOUT).
         */
        delete: operations["removeAccessRolePermission"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/access/people": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Find people by name or email, with their access
         * @description identity `GET /v1/admin/users` (access:read).
         */
        get: operations["searchAccessPeople"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/access/people/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * One person's roles, direct grants and effective permissions
         * @description identity `GET /v1/admin/users/{id}` (access:read).
         */
        get: operations["getAccessPerson"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/access/people/{id}/permissions/{permission}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        /**
         * Grant a person a permission directly
         * @description identity `PUT /v1/admin/users/{id}/permissions/{permission}?reason=` (access:admin). Takes effect on their next access token.
         */
        put: operations["grantAccessPersonPermission"];
        post?: never;
        /**
         * Take a direct permission away from a person
         * @description identity `DELETE /v1/admin/users/{id}/permissions/{permission}?reason=` (access:admin). Permissions that come from a role stay until the role changes.
         */
        delete: operations["revokeAccessPersonPermission"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/access/modules": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * The module access matrix of a portal
         * @description identity `GET /v1/admin/module-access?portal=` (access:read). Rows are modules (by their staff-facing label), columns are roles (by name); each cell is a level, `none`, `view`, `edit`, `approve` or `full`. `locked` lists the cells that cannot be lowered below Edit (Super Admin on Users & roles and Access control). `canAdmin` says the caller may change cells.
         */
        get: operations["getAccessModules"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/access/modules/{portal}/{module}/{role}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        /**
         * Set one cell of the module access matrix
         * @description Needs Edit on Users & roles, access:admin and a reason of 3 to 300 characters, kept in the access change log with the staff member's name. 409 `ACCESS_LOCKOUT` when it would take Super Admin below Edit on Users & roles or Access control. The matrix reaches the staff console within about a minute (it is cached), and a person's next page load.
         */
        put: operations["setAccessModuleLevel"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/finance/ledger/summary": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * The period's money in, money held for others, costs and cash, from the ledger
         * @description payments `GET /v1/ledger/summary`. Needs payments:read and View on Payouts & ledger. `from` and `to` are UTC dates, both included (default the last 30 days). Money in is grouped by where it came from (own products, sellers' orders, delivery by AfroTransact, subscriptions and memberships). Held for others is owed onward and is not revenue. Not cached.
         */
        get: operations["getLedgerSummary"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/finance/ledger/lines": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * The ledger lines behind the summary, newest first, with store names and Stripe links
         * @description payments `GET /v1/ledger/lines`. Needs payments:read and View on Payouts & ledger. Filter by account code (four digits), seller id and order id. Every seller is named (never a bare id) and every order shows its number and opens its sheet; a Stripe reference links to the Stripe dashboard (test or live to match the key) and only ever to dashboard.stripe.com. Not cached.
         */
        get: operations["getLedgerLines"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/ai/spend-today": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Today's AI spend against the daily cap, by feature
         * @description ai-gateway `GET /v1/ai/usage/today`. Needs the ai:manage permission. Amounts are micro-dollars (1,000,000 = USD 1); `capMicros` is the cap in force (see `/v1/staff/ai/spend-cap`), 0 means AI is off. Not cached.
         */
        get: operations["getAiSpendToday"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/ai/spend-cap": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * The daily AI spend cap, where it comes from, the ceiling, today's spend and the history of changes
         * @description ai-gateway `GET /v1/ai/spend-cap`. Needs ai:manage or ai:cap.manage. `source` is `default` until a value is saved (then `saved`); `ceilingMicros` is the hard limit set on the deployment. People in the history are named, never shown as ids. The ETag is the version to send as If-Match when changing the cap. Not cached.
         */
        get: operations["getAiSpendCap"];
        /**
         * Change the daily AI spend cap
         * @description ai-gateway `PUT /v1/ai/spend-cap`. Needs the ai:cap.manage permission (403 otherwise). `capMicros` is whole cents from 0 (AI off) up to the ceiling; `reason` is 3 to 300 characters and is logged with who and when. `If-Match` is the version loaded (428 `VERSION_REQUIRED` without it, 412 `VERSION_CONFLICT` when someone else saved first). Takes effect within seconds; lowering below today's spend stops further AI calls at once. The answer is the new state, like the GET.
         */
        put: operations["setAiSpendCap"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/picture-rules": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * The picture rules in force, who changed them last, the profiles to compare and the audit trail
         * @description catalog `GET /v1/catalog/picture-rules`. Needs catalog:moderate or catalog:picture-rules.manage. People are named, never shown as ids. The ETag is the version to send as If-Match when changing. Not cached.
         */
        get: operations["getPictureRules"];
        /**
         * Change the picture rules profile and knobs
         * @description catalog `PUT /v1/catalog/picture-rules`. Needs the catalog:picture-rules.manage permission (403 otherwise). `profile` is strict (the documented standard), startup (relaxed launch) or testing (pictures optional); `overrides` change single knobs on top of it (an empty object returns every knob to the profile). `reason` is 3 to 300 characters and is logged with who and when. `If-Match` is the version loaded (428 `VERSION_REQUIRED` without it, 409 when someone else saved first). Reaches media, search, the storefront and Seller Center within 30 seconds. The answer is the new state, like the GET.
         */
        put: operations["setPictureRules"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/access/log": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * The access change log, newest first
         * @description identity `GET /v1/admin/access-log` (access:read, append-only). Identity filters by person, role and permission (exact, indexed) and pages the result; `total` is the number of matching entries. People are named, never shown as ids.
         */
        get: operations["listAccessLog"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/access/invitations": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Open staff invitations (pending, and expired ones never used), newest first
         * @description identity `GET /v1/admin/staff-invitations` (access:read). Names and emails; the token is never part of an answer. Server-driven paging with an exact `total`.
         */
        get: operations["listStaffInvitations"];
        put?: never;
        /**
         * Invite a person to be staff
         * @description Needs Edit on Users & roles and access:admin. Identity stores a pending invitation (single-use token, hashed, 72 hours by default) and the notifications service emails the link. Inviting an email that has an open invitation replaces it (the old link stops working). 409 when an account with the email already exists; 422 for a role that is not a staff role or an email outside the staff domains. Only a Super Admin can invite a Super Admin.
         */
        post: operations["inviteStaff"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/access/invitations/{id}/resend": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Send an invitation again with a new link and expiry
         * @description Needs Edit on Users & roles and access:admin. The previous link stops working. 409 when the invitation was accepted or revoked.
         */
        post: operations["resendStaffInvitation"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/access/invitations/{id}/revoke": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Revoke an open invitation (its link stops working at once)
         * @description Needs Edit on Users & roles and access:admin and a reason of 3 to 300 characters, kept in the access change log.
         */
        post: operations["revokeStaffInvitation"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/invitations/preview": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Who an invite link is for (no session)
         * @description The token is in the body, never the URL. Answers name, email, role and status (`PENDING`, `ACCEPTED`, `REVOKED`, `EXPIRED`) so the page can say what to do; 404 for a token that is not an invitation. Rate limited like sign-in; not cached.
         */
        post: operations["previewStaffInvitation"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/invitations/accept": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Choose a password and activate the account (no session)
         * @description Identity checks the token (single use, not expired, not revoked), applies the password policy and creates the account with the invited role. 422 with field errors for the password (`password`, `confirmPassword`, `phone`); 422 when the link expired, was withdrawn or was used (the page then offers to ask for a new one or to sign in); 404 for a token that is not an invitation. The token and the password are never logged or kept. Rate limited like sign-in; not cached.
         */
        post: operations["acceptStaffInvitation"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/preorders": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Pre-order windows (tabs All / Open / Scheduled / Closed / Drafts)
         * @description delivery-runs `GET /v1/preorders?status=&q=&page=&size=` (delivery-runs:read). Needs VIEW on preorders.
         */
        get: operations["listStaffPreorders"];
        put?: never;
        /**
         * Open a pre-order (saved as a draft)
         * @description delivery-runs `POST /v1/preorders` (preorders:manage, EDIT). `Idempotency-Key` is relayed.
         */
        post: operations["createStaffPreorder"];
        delete?: never;
        options?: never;
        head?: never;
        /**
         * Switch several pre-orders on or off (bulk), each on its own
         * @description delivery-runs `PATCH /v1/preorders {ids[], active}` (preorders:manage, EDIT). 1–100 ids. Each window's own
         *     switch only (the master switch is never touched); items[] say SWITCHED, UNCHANGED or SKIPPED (draft, delivered,
         *     unknown or failing its publish checks, with the reason).
         */
        patch: operations["switchStaffPreorders"];
        trace?: never;
    };
    "/v1/staff/preorders/settings": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Platform pre-order settings (master switch, fallback, placements, payment setup)
         * @description delivery-runs `GET /v1/preorder-settings`. Needs VIEW on preorders.
         */
        get: operations["getStaffPreorderSettings"];
        /**
         * Change the settings, including the payment setup (FULL only)
         * @description delivery-runs `PUT /v1/preorder-settings` (If-Match relayed; preorders:manage). Only FULL on preorders (Super
         *     Admin, Marketing) may change settings: Operations (EDIT) gets 403.
         */
        put: operations["updateStaffPreorderSettings"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/preorders/areas": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Coverage areas (country → region → city, on-count and window count)
         * @description delivery-runs `GET /v1/preorder-areas?country=&region=&q=&page=&size=`.
         */
        get: operations["listStaffPreorderAreas"];
        put?: never;
        /**
         * Add a coverage area ("US/TX" or "US/TX/Lubbock")
         * @description delivery-runs `POST /v1/preorder-areas {key}` (preorders:manage, EDIT).
         */
        post: operations["addStaffPreorderArea"];
        delete?: never;
        options?: never;
        head?: never;
        /**
         * Turn areas on or off in bulk (a country or region at once)
         * @description delivery-runs `PATCH /v1/preorder-areas {keys[], on}` (preorders:manage, EDIT). 1 to 500 keys.
         */
        patch: operations["toggleStaffPreorderAreas"];
        trace?: never;
    };
    "/v1/staff/preorders/areas/{key}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        /**
         * Remove a coverage area
         * @description delivery-runs `DELETE /v1/preorder-areas/{key}` (preorders:manage, EDIT). The key is one path segment with its
         *     slashes encoded (`US%2FTX%2FLubbock`). Answers the refreshed area page.
         */
        delete: operations["deleteStaffPreorderArea"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/preorders/areas/regions/{country}/{region}": {
        parameters: {
            query?: never;
            header?: never;
            path: {
                country: string;
                region: string;
            };
            cookie?: never;
        };
        /**
         * One state's / province's coverage for the in-place editor
         * @description delivery-runs `GET /v1/preorder-areas/regions/{country}/{region}` (VIEW): the "Every city" row (or null), every
         *     listed city with its switch and the live pre-orders selling there, and `version` (also the ETag) to send back
         *     as If-Match.
         */
        get: operations["getStaffPreorderRegion"];
        /**
         * Edit a state's / province's cities in place (If-Match)
         * @description delivery-runs `PUT /v1/preorder-areas/regions/{country}/{region}` (preorders:manage, EDIT). Full replacement:
         *     listed cities are added or switched, cities left out are removed, everyCity adds / switches / (null) removes the
         *     "Every city" row. 412 when anyone changed the region since the version sent; 409 `delivery-runs.area-in-use`
         *     when a removal would leave a live pre-order's place uncovered (switch it off instead).
         */
        put: operations["updateStaffPreorderRegion"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/preorders/places/search": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Country / region / city suggestions for the area picker
         * @description delivery-runs `GET /v1/places/search?country=&region=&q=` (geo-service backed, built-in list fallback) → {items, regionLabel}.
         */
        get: operations["searchStaffPreorderPlaces"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/preorders/address-check": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Check that Google Maps finds a new late-add address (geo)
         * @description geo `POST /v1/addresses/validate`. `found` when Google Maps validates the address; `placeId` is geo's place id,
         *     else a stable reference of the standardised address (delivery-runs checks it again). Needs the late-add ability.
         */
        post: operations["checkStaffPreorderAddress"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/preorders/uploads": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Sign a direct media upload for a creative
         * @description media `POST /v1/uploads` (purpose storefront; JPEG, PNG or WebP up to 10 MB). The console PUTs the file to
         *     `upload.url`, then sets the slot (`PUT /v1/staff/preorders/{id}/creatives/{slot} {assetId}`), where the BFF
         *     finalises the asset with media and delivery-runs verifies it. Needs EDIT and preorders:manage.
         */
        post: operations["requestStaffPreorderUpload"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/preorders/{preorderId}/products": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * The window's products (late-add item list)
         * @description delivery-runs `GET /v1/preorders/{id}/products` → items [{atin, name, price (minor units), sellerName}].
         */
        get: operations["listStaffPreorderProducts"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/preorders/{preorderId}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * One window (detail header, wizard)
         * @description delivery-runs `GET /v1/preorders/{id}`.
         */
        get: operations["getStaffPreorder"];
        /**
         * Edit a window (If-Match)
         * @description delivery-runs `PUT /v1/preorders/{id}` (If-Match relayed; preorders:manage, EDIT).
         */
        put: operations["updateStaffPreorder"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        /**
         * Switch one pre-order on or off
         * @description delivery-runs `PATCH /v1/preorders/{id} {active}` (preorders:manage, EDIT; If-Match relayed). Sets this
         *     window's own switch only; it is live when the master switch AND its own switch AND one of its areas are on
         *     (`switchState`: ON, PAUSED, GLOBAL_OFF, AREA_OFF, NOT_LIVE). Off stops the storefront exposure (resolution,
         *     banners, eligibility, the cart's pre-order packages); orders already placed are kept. On re-runs the publish
         *     checks. Idempotent; drafts and delivered windows answer 409.
         */
        patch: operations["switchStaffPreorder"];
        trace?: never;
    };
    "/v1/staff/preorders/{preorderId}/publish": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Publish a draft (422 lists the failed checks)
         * @description delivery-runs `POST /v1/preorders/{id}/publish` (preorders:manage, EDIT).
         */
        post: operations["publishStaffPreorder"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/preorders/{preorderId}/pause": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Pause a window
         * @description delivery-runs `POST /v1/preorders/{id}/pause` (preorders:manage, EDIT).
         */
        post: operations["pauseStaffPreorder"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/preorders/{preorderId}/resume": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Resume a paused window
         * @description delivery-runs `POST /v1/preorders/{id}/resume` (preorders:manage, EDIT).
         */
        post: operations["resumeStaffPreorder"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/preorders/{preorderId}/decision": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Decide a window that closed below its minimum (cancel and refund everyone, or proceed)
         * @description delivery-runs `POST /v1/preorders/{id}/decision` (preorders:manage, EDIT; If-Match relayed). Only a window in
         *     `AWAITING_DECISION` (closed with fewer orders than its `minOrders`; 409 otherwise). `CANCEL` cancels the window:
         *     every order is refunded in full, delivery fee included, and its stock released (orders-service); the window
         *     becomes `CANCELLED` and each order shows its `refundStatus`. `PROCEED` goes ahead below the minimum: the window
         *     closes and hands its paid orders to a run on the scheduler's next tick. The `reason` is required (422) and is
         *     logged with who and when (`GET .../decisions`).
         */
        post: operations["decideStaffPreorder"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/preorders/{preorderId}/cancel": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Cancel a window and refund every order in full
         * @description delivery-runs `POST /v1/preorders/{id}/cancel` (preorders:manage, EDIT; If-Match relayed). Any published window
         *     that is not delivered or cancelled: it becomes `CANCELLED`, a run it was handed to is cancelled too (409 once
         *     that run is out for delivery) and every order is refunded in full, delivery fee included, with its stock
         *     released. The reason is required and logged with who and when.
         */
        post: operations["cancelStaffPreorder"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/preorders/{preorderId}/close-early": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Close an open window early once its minimum is met
         * @description delivery-runs `POST /v1/preorders/{id}/close-early` (preorders:manage, EDIT; If-Match relayed). Only an `OPEN`
         *     window whose `orderCount` has reached its `minOrders` (`canCloseEarly`; 422 `delivery-runs.preorder-minimum-not-met`
         *     otherwise, 409 when not open). The close date moves to now and the scheduler closes the window on its next tick.
         *     The reason is required and logged.
         */
        post: operations["closeEarlyStaffPreorder"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/preorders/{preorderId}/decisions": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * The window's decision log (who, when, why)
         * @description delivery-runs `GET /v1/preorders/{id}/decisions`, oldest first.
         */
        get: operations["listStaffPreorderDecisions"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/preorders/{preorderId}/refunds": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Refund progress of a cancelled window
         * @description delivery-runs `GET /v1/preorders/{id}/refunds`: orders per refund status, `done` once none is pending or failed.
         *     Each order's own `refundStatus` (PENDING, REFUNDED, VOIDED, FAILED), amount and error are on the orders list.
         */
        get: operations["getStaffPreorderRefunds"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/preorders/{preorderId}/creatives/{slot}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        /**
         * Set a creative slot from an uploaded media asset
         * @description delivery-runs `PUT /v1/preorders/{id}/creatives/{slot} {assetId}` (verifies with media-service and stores the
         *     size; a ratio more than 12 % off spec is flagged RATIO_OFF). preorders:manage, EDIT.
         */
        put: operations["putStaffPreorderCreative"];
        post?: never;
        /**
         * Remove a creative
         * @description delivery-runs `DELETE /v1/preorders/{id}/creatives/{slot}` (preorders:manage, EDIT).
         */
        delete: operations["deleteStaffPreorderCreative"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/preorders/{preorderId}/orders": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * The window's orders (one search over every column, sort by any column)
         * @description delivery-runs `GET /v1/preorders/{id}/orders?status=&channel=&page=&size=`. delivery-runs searches order,
         *     customer, phone, address and ZIP only, so with `q` or `sort` the BFF reads the window's orders (up to 5,000),
         *     matches `q` against every column the table shows (order, customer, phone, email, address, city, ZIP, delivery
         *     note, placed, channel, tracking tag, units, fulfilment, total as text, status) and sorts and pages them itself;
         *     the page then also carries `sort` and `partial`. Export the table with `POST /v1/staff/exports`
         *     (`table: preorder-orders`, `parent: <preorderId>`).
         */
        get: operations["listStaffPreorderOrders"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/preorders/{preorderId}/summary": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * KPIs, orders by day, by channel, top products, door / pickup split, placements
         * @description delivery-runs `GET /v1/preorders/{id}/summary`.
         */
        get: operations["getStaffPreorderSummary"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/preorders/{preorderId}/exports/{file}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Download a CSV (streamed from delivery-runs)
         * @description delivery-runs `GET /v1/preorders/{id}/exports/{file}` (preorders:export; audit event preorders.export.created),
         *     relayed without buffering. `orders-filtered.csv` takes the orders list's status / channel / q.
         */
        get: operations["exportStaffPreorder"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/preorders/{preorderId}/late-orders": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Add a late order for a customer (tagged Agent (late))
         * @description delivery-runs `POST /v1/preorders/{id}/late-orders` (preorders:late-add; APPROVE, EDIT or FULL on preorders),
         *     which creates the on-behalf order in orders-service (saved card charged off-session, or a pay-now link sent by
         *     SMS when lateAdd.paymentLink is allowed in the payment settings). Only while the window is CLOSED (or OPEN, as
         *     an assisted order); refused once DELIVERED. `Idempotency-Key` is required (422 without it): the console
         *     makes one when the dialog opens and reuses it on every retry, so a retry returns the same order and charges
         *     once. PAYMENT_LINK texts a pay-now link to AfroTransact's own pay page (never a Stripe-hosted page).
         *     409 when the same items were just added for the customer under another key.
         */
        post: operations["addStaffPreorderLateOrder"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/delivery-fees": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Every delivery fee rule (one per delivery method and currency)
         * @description delivery-runs `GET /v1/delivery-fees` (delivery-runs:read; module `preorders`, any level). The screen shows three
         *     sections, one per method: AfroTransact's own delivery inside covered locations (a flat fee by distance band),
         *     carrier shipping beyond coverage (the carrier-gateway quote plus handling, a fallback fee, free over a
         *     threshold) and pickup (often 0). Answers carry `can.manage`.
         */
        get: operations["listStaffDeliveryFees"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/delivery-fees/changes": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Audit trail of the delivery fees (who changed what, when and why)
         * @description delivery-runs `GET /v1/delivery-fees/changes`, newest first: every version of every rule (or one method and
         *     currency) with the rule before and after, the staff subject, the time and the reason.
         */
        get: operations["listStaffDeliveryFeeChanges"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/delivery-fees/preview": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * What would a customer pay?
         * @description delivery-runs `POST /v1/delivery-fees/preview`: the resolution checkout runs. A fee set on the pre-order itself
         *     (`windowId`) wins, then the method's rule: AFROTRANSACT_DELIVERY by `distanceMiles` (or the window's own
         *     distance), PICKUP, CARRIER by `carrierQuoteMinor` and `itemsMinor`. `applies` is false when no rule can price
         *     it: no rule, or the address is beyond how far AfroTransact delivers (the order ships by carrier).
         */
        post: operations["previewStaffDeliveryFee"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/delivery-fees/{method}/{currency}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        /**
         * Set the delivery fee of one method and currency
         * @description delivery-runs `PUT /v1/delivery-fees/{method}/{currency}` (preorders:manage, EDIT; If-Match relayed: the
         *     version seen, `0` when the rule does not exist yet). Creates the rule or makes its next version; a save that
         *     changes nothing makes no new version. AFROTRANSACT_DELIVERY takes `bands` (1 to 12 of `fromMiles`, `toMiles`,
         *     `feeMinor`; the first starts at 0 miles and each starts where the last ends; the last band's end is how far
         *     AfroTransact delivers, beyond it the order ships by carrier), CARRIER `handlingMinor` (added to the carrier
         *     quote), `fallbackMinor` (when there is no quote) and `freeAboveMinor` (goods subtotal from which it is free; null
         *     = never), PICKUP `feeMinor`. Fees are 0 to 10000 minor units. The `reason` is required (422) and is logged with
         *     who and when. Orders already placed keep the rule version they were charged by.
         */
        put: operations["updateStaffDeliveryFee"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/economics-settings": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * The driver cost model behind run economics
         * @description delivery-runs `GET /v1/economics-settings` (delivery-runs:read; module `preorders`, any level). Cost per driver hour
         *     and per vehicle mile, the time a seller sweep, a doorstep stop, a pickup-point stop and a handover take, and whether
         *     the drive back counts: the numbers every run and window P&L and break-even is calculated from. Version 0
         *     (`source` CONFIG) means nobody saved yet and the environment's defaults apply. The ETag carries the version.
         */
        get: operations["getStaffEconomicsSettings"];
        /**
         * Change the driver cost model
         * @description delivery-runs `PUT /v1/economics-settings` (preorders:manage, EDIT; If-Match relayed: the version seen, `0` for the
         *     environment's defaults). Makes the next version; a save that changes nothing makes no new version. Money is in minor
         *     units (cost per hour 0 to 1000.00, per mile 0 to 100.00), times in minutes (0 to 1440). The `reason` is required
         *     (422) and is logged with who and when. Runs and windows are priced with the new numbers from the next calculation.
         */
        put: operations["updateStaffEconomicsSettings"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/economics-settings/changes": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Audit trail of the driver cost model (who changed what, when and why)
         * @description delivery-runs `GET /v1/economics-settings/changes`, newest first: every save with the numbers before (the
         *     environment's defaults for the first save) and after, the staff subject, the time and the reason.
         */
        get: operations["listStaffEconomicsChanges"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/preorders/economics-preview": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Break-even for a window being created, beside its minimum order count
         * @description delivery-runs `POST /v1/preorders/economics-preview` (delivery-runs:read). The location is the one named, else the
         *     active one matching the first city target. Gives the delivery fee per order the plan assumes (the window's own fee,
         *     else the fee rule for the location's distance), the cost of the run that would deliver it, the orders needed to
         *     break even and whether the minimum reaches them (`minimumCoversBreakEven`). `economics` is null when no active
         *     location serves the targets or geo-service cannot measure the route.
         */
        post: operations["previewStaffWindowEconomics"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/preorders/{preorderId}/economics": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * A window's orders, revenue, delivery fees, cost, margin and break-even
         * @description delivery-runs `GET /v1/preorders/{id}/economics` (delivery-runs:read). At the orders placed so far: what customers
         *     paid, the delivery fees collected, the estimated cost of the run that delivers the window, the contribution margin
         *     and the break-even orders. A cancelled window reports the orders refunded (`ordersRefunded`, `refundedMinor`,
         *     `refundsSettled`) instead of revenue.
         */
        get: operations["getStaffPreorderEconomics"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/delivery-runs/locations": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * The towns delivery runs serve
         * @description delivery-runs `GET /v1/locations` (delivery-runs:read).
         */
        get: operations["listStaffRunLocations"];
        put?: never;
        /**
         * Add a town delivery runs serve
         * @description delivery-runs `POST /v1/locations` (preorders:manage, EDIT; delivery-runs:manage upstream). Give the name and market,
         *     where the town delivers (a radius in miles around its centre, or an area registered as a zone in geo-service, or
         *     a drawn GeoJSON outline), the defaults new runs start from (fee, minimum, capacity, cutoff policy), the IANA
         *     time zone (default America/Chicago) and the community (WhatsApp) link. The slug is made from the name and state
         *     when it is not given. The location is active unless `active` is false. Field problems are answered per field (422).
         */
        post: operations["createStaffRunLocation"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/delivery-runs/locations/{locationId}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        /**
         * Change a town's details
         * @description delivery-runs `PUT /v1/locations/{id}` (preorders:manage, EDIT). Replaces the details; an edit never switches the
         *     location on or off (use deactivate and activate, which are audited) and runs already scheduled keep their own
         *     fee, minimum and capacity.
         */
        put: operations["updateStaffRunLocation"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/delivery-runs/locations/{locationId}/deactivate": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Switch a town off, with the reason that is audited
         * @description delivery-runs `POST /v1/locations/{id}/deactivate` (preorders:manage, EDIT). The reason is required and is recorded
         *     with the staff member's name and the time (event delivery-runs.location.changed, audit log). Refused with 409
         *     while a run of the town announced, takes orders or is on the road. A switched-off town gets no new runs and
         *     disappears from the shop front; its history stays. Already off: unchanged.
         */
        post: operations["deactivateStaffRunLocation"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/delivery-runs/locations/{locationId}/activate": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Switch a town back on
         * @description delivery-runs `POST /v1/locations/{id}/activate` (preorders:manage, EDIT). The reason is optional and audited like the switch off. Already on, unchanged.
         */
        post: operations["activateStaffRunLocation"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/delivery-runs/locations/{locationId}/history": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * A location's runs (orders per run), subscriber counts and subscriber growth
         * @description delivery-runs `GET /v1/locations/{id}/history` (delivery-runs:read): the latest runs with their orders and the
         *     delivery fees they earn (a cancelled run: `ordersRefunded`, no fees), the subscribers (total, active, pending, per
         *     channel) and 12 months of subscriber growth.
         */
        get: operations["getStaffRunLocationHistory"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/delivery-runs/locations/{locationId}/attribution": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Visits and sign-ups of a town or one of its runs, per UTM source, medium and campaign
         * @description delivery-runs `GET /v1/locations/{id}/attribution` (delivery-runs:read). First-party counters of the visits and
         *     sign-ups that arrived with `utm_source`, `utm_medium` and `utm_campaign` (links shared on WhatsApp, social media
         *     or email) over the last `days` (default 90), most visits first. Only the three tags are kept: no cookie, address
         *     or visitor id. Product analytics can consume the same facts from the event stream (`orders.order.placed`
         *     attribution, the `source` of `delivery-runs.subscription.*`); see docs/engineering/run-attribution.md.
         */
        get: operations["getStaffRunLocationAttribution"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/delivery-runs/runs": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Delivery runs, newest window first
         * @description delivery-runs `GET /v1/runs` (delivery-runs:read).
         */
        get: operations["listStaffPreorderRuns"];
        put?: never;
        /**
         * Schedule a delivery run (a draft) for a location
         * @description delivery-runs `POST /v1/runs` (preorders:manage, EDIT; delivery-runs:manage upstream). The run goes to a location,
         *     and its area comes from that location: a polygon registered as a zone in geo-service, or a radius around the town.
         *     Give the delivery window, the order cutoff (before the window), the minimum orders and capacity (blank: the
         *     location's defaults) and a note. `feeMinor` absent or null means the delivery fee rule for the location's distance
         *     prices the run (ADR 0005 §3); a number is a custom fee. The answer is a `DRAFT` with the route estimate and the
         *     break-even orders; announce or open it when it is ready. Field problems (the cutoff must be before the window, a
         *     window is at most 24 hours, capacity cannot be below the minimum) are answered per field (422).
         */
        post: operations["createStaffDeliveryRun"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/delivery-runs/runs/{runId}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * A run with its location, break-even and what staff may do with it now
         * @description delivery-runs `GET /v1/runs/{id}` plus the run's location (`GET /v1/locations/{id}`, for its name and area).
         *     `allowed` says which actions the run's status permits; `can.manage` says whether this staff member may act at all
         *     (EDIT or FULL on `preorders` with `preorders:manage`): the console shows the actions only when both are true and
         *     keeps the run read-only for everyone else. Needs VIEW on `preorders`.
         */
        get: operations["getStaffDeliveryRun"];
        /**
         * Change a run before it opens (an open run keeps its fee, cutoff and drop mode)
         * @description delivery-runs `PUT /v1/runs/{id}` (preorders:manage, EDIT). A `DRAFT` or `ANNOUNCED` run changes freely. An `OPEN` or
         *     `EXTENDED` run keeps its fee, currency, cutoff and drop mode (customers already ordered on it: extend moves the
         *     cutoff) and its capacity can never drop below the orders it holds (422). A run cannot move to another location.
         *     Anything later is read-only (409 or 422).
         */
        put: operations["updateStaffDeliveryRun"];
        post?: never;
        /**
         * Delete a draft run
         * @description delivery-runs `DELETE /v1/runs/{id}` (preorders:manage, EDIT). Only a `DRAFT` can be deleted; any other run is cancelled instead (422).
         */
        delete: operations["deleteStaffDeliveryRun"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/delivery-runs/runs/{runId}/announce": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Announce a draft run to the location's subscribers
         * @description delivery-runs `POST /v1/runs/{id}/announce` (preorders:manage, EDIT). `DRAFT` to `ANNOUNCED`; it opens by itself at `opensAt` when one is set. 409 from any other status.
         */
        post: operations["announceStaffDeliveryRun"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/delivery-runs/runs/{runId}/open": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Open a run for orders
         * @description delivery-runs `POST /v1/runs/{id}/open` (preorders:manage, EDIT). `DRAFT` or `ANNOUNCED` to `OPEN`; 422 once the cutoff has passed (extend or reschedule first).
         */
        post: operations["openStaffDeliveryRun"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/delivery-runs/runs/{runId}/extend": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Move a run's order cutoff later
         * @description delivery-runs `POST /v1/runs/{id}/extend` (preorders:manage, EDIT). An `OPEN`, `EXTENDED` or `CUT_OFF` run becomes
         *     `EXTENDED` and takes orders until the new cutoff, which must be in the future and later than the current one. Without a
         *     new window the window and the seller pickup move by as much as the cutoff. The run's cutoff policy extends a run that
         *     misses its minimum once by itself; staff may extend by hand. The reason is required and is logged with who and when
         *     (see the run's log); subscribers are told the new cutoff.
         */
        post: operations["extendStaffDeliveryRun"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/delivery-runs/runs/{runId}/confirm": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Confirm a run now (below its minimum, staff override with a reason)
         * @description delivery-runs `POST /v1/runs/{id}/confirm` (preorders:manage, EDIT). Closes ordering if the run is still taking
         *     orders and confirms it: every order on it is confirmed, handover codes are issued for a pickup-point run and the
         *     driver's planning starts. A run that has not reached its minimum is confirmed only with a `reason` (422 `reason`
         *     otherwise); that override is logged with who, when and why. A run at its minimum needs no reason.
         */
        post: operations["confirmStaffDeliveryRun"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/delivery-runs/runs/{runId}/cancel": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Cancel a run and refund every order on it in full
         * @description delivery-runs `POST /v1/runs/{id}/cancel` (preorders:manage, EDIT). Any run up to `CONFIRMED`: it becomes `CANCELLED`
         *     and `delivery-runs.run.cancelled` lists its orders and customers; orders-service then cancels each order's package
         *     (the captured payment is refunded in full, delivery fee included, or the authorisation is released), releases the
         *     stock held for it, and customers are told. 409 once the run is collecting or on the road. The reason is required and
         *     logged with who and when; it is shown to the customers.
         */
        post: operations["cancelStaffDeliveryRun"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/delivery-runs/runs/{runId}/log": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * What was decided about a run: who extended, confirmed or cancelled it, when and why
         * @description delivery-runs `GET /v1/runs/{id}/log`, oldest first. Each entry has the staff member's name (or `System` for the
         *     cutoff job, which extends once, confirms at the minimum or cancels), the orders and the minimum at that moment and,
         *     for an extension, the cutoff before and after. Needs VIEW on `preorders`.
         */
        get: operations["listStaffDeliveryRunLog"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/delivery-runs/runs/{runId}/orders": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * The orders on a run (order numbers and customer names, never ids)
         * @description delivery-runs `GET /v1/runs/{id}/orders?status=`: one row per slot (a reserved or confirmed order, or one released
         *     or cancelled), with the order number and the customer's name and, once the run is out, where the package is.
         */
        get: operations["listStaffDeliveryRunOrders"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/delivery-runs/runs/{runId}/pnl": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * A run's P&L before and after it
         * @description delivery-runs `GET /v1/runs/{id}/pnl` (delivery-runs:read). `BEFORE`: the estimate at the orders reserved so far.
         *     `AFTER`: the completed run at its orders. `CANCELLED`: nothing earned or spent; `ordersRefunded` and
         *     `refundedFeesMinor` say what went back to customers. `commissionShareMinor` is the commission attributed to the run,
         *     reported by analytics.
         */
        get: operations["getStaffRunPnl"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/delivery-runs/economics-preview": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Cost, break-even and P&L of a run being planned
         * @description delivery-runs `POST /v1/runs/economics-preview` (delivery-runs:read). Nulls take the location's defaults;
         *     `expectedOrders` defaults to the minimum. 502 when geo-service cannot measure the route.
         */
        post: operations["previewStaffRunEconomics"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/featured-products/search": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Find products to feature on an advertorial's card, by name
         * @description search `GET /v1/search` through the staff session (preorders at VIEW or above): up to eight products shoppers can
         *     find, with the product code, name, picture (https only) and seller. No price: the card never quotes one.
         */
        get: operations["searchStaffFeaturedProducts"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/advertorials": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Location advertorials with views, clicks and orders
         * @description delivery-runs `GET /v1/advertorials` (delivery-runs:read), newest first. Each is words for the visitors of the area a
         *     pre-order window or delivery run serves, shown with a live closing countdown while ordering is open and over when it
         *     closes or is cancelled. `results` are its views, clicks and (windows) the orders whose tracking tag carries it.
         */
        get: operations["listStaffAdvertorials"];
        put?: never;
        /**
         * Write an advertorial (a variant) for a window or run
         * @description delivery-runs `POST /v1/advertorials` (preorders:manage, EDIT). Created as a draft; publish it to make it live. Several
         *     variants (A, B…) of one window or run share its visitors by weight. Variant defaults to the next free label.
         */
        post: operations["createStaffAdvertorial"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/advertorials/generate": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Draft the advertorial of a window or run from its data
         * @description delivery-runs `POST /v1/advertorials/generate` (preorders:manage, EDIT). Town, delivery day, closing time and fee
         *     become the words, live at once. Asking again re-drafts the generated one (a variant staff edited is left alone). 404
         *     for an unknown window or run; 409 for one that is over.
         */
        post: operations["generateStaffAdvertorial"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/advertorials/{advertorialId}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * One advertorial with its results
         * @description delivery-runs `GET /v1/advertorials/{id}` (delivery-runs:read). The ETag carries the version.
         */
        get: operations["getStaffAdvertorial"];
        /**
         * Edit an advertorial
         * @description delivery-runs `PUT /v1/advertorials/{id}` (preorders:manage, EDIT; If-Match relayed). Not an ended one. The words stop
         *     following the window or run.
         */
        put: operations["updateStaffAdvertorial"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/advertorials/{advertorialId}/{action}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Publish, pause or end an advertorial
         * @description delivery-runs `POST /v1/advertorials/{id}/publish|pause|end` (preorders:manage, EDIT; If-Match relayed). publish: draft
         *     or paused to live; pause: live to paused; end: over for good (reason STAFF).
         */
        post: operations["actStaffAdvertorial"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/customers/search": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Late-add customer picker (identity people search with saved addresses)
         * @description identity `GET /v1/admin/users?q=&size=10` (customers only) and, per hit, `GET /v1/admin/users/{id}/addresses`
         *     (best effort: `addressesUnavailable` when identity can't list them — enter a new address). Needs the late-add
         *     ability on preorders. Fewer than 2 characters answer no one. `windowId` is the window the late add is for
         *     (validated; reserved for ranking customers of the window's areas first). Addresses are default first; the
         *     customer's city / region / country are the default address's.
         */
        get: operations["searchStaffCustomers"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/tax/profiles": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * The 73 category tax profiles (server-driven table)
         * @description tax-returns `GET /v1/tax/profiles` (and each profile for its Stripe codes). Filters by department and status; facets count the whole list. Status is shown as a plain gate label.
         */
        get: operations["listStaffTaxProfiles"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/tax/profiles/{code}": {
        parameters: {
            query?: never;
            header?: never;
            path: {
                code: string;
            };
            cookie?: never;
        };
        /**
         * One category profile: facts, decision table in words, flagged notes, history
         * @description tax-returns `GET /v1/tax/profiles/{categoryCode}`. Rows are read-only here: rules change through the dataset and a seed migration.
         */
        get: operations["getStaffTaxProfile"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/tax/profiles/{code}/status": {
        parameters: {
            query?: never;
            header?: never;
            path: {
                code: string;
            };
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Mark a category approved or reopen it for approval
         * @description tax-returns `PUT /v1/tax/profiles/{categoryCode}/status` (`tax:classify-admin`). A reason of 10+ characters is required; lifting NEEDS_APPROVAL, CONFLICT_OPEN or BLOCKED_BUNDLE also needs the tax professional's name (`approvedBy`) and the decision reference (`decisionRef`). REFINE_CODE is lifted per product, never here (409).
         */
        post: operations["changeStaffTaxProfileStatus"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/tax/reviews": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Variants waiting for tax review, or the decisions already made
         * @description tax-returns `GET /v1/tax/variant-classifications`. `status` defaults to PENDING_REVIEW (the queue); APPROVED, REJECTED and STALE list decisions with who decided, when and under which rule version. `status=AUDIT_SAMPLE` is the "Audit sample" tab (tax-returns `auditSample=true`): items the system approved under the risk-based review rule (setting `taxReview.mode` RISK_BASED) that are live and wait for a reviewer to confirm or reclassify them. Server-driven: search (`q`: item name, ATIN, GTIN or the seller's name), filters (`status`, `categoryCode`, `sellerOrgId`, `reason`), `sort` and paging. Every row names its sellers (the seller directory resolves them from the ids tax-returns holds; an organisation nobody can name reads "Unknown seller", never nothing) and carries the product photo when catalog has one. Sellers and people by name; the system's own approvals read "Automatic approval (risk-based rule)".
         */
        get: operations["listStaffTaxReviews"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/tax/review-sellers": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Find sellers by name for the review queue's seller filter
         * @description Names come from the seller directory. The payouts lookup is not usable here because the Sales tax module follows tax:read. Nothing typed lists the first sellers; one character is refused.
         */
        get: operations["listStaffTaxReviewSellers"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/tax/live-without-decision": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Live listings that have no resolved tax decision (always empty)
         * @description catalog `GET /v1/tax-gate/live-without-decision` (`tax:read`). A product must never be live without a stored, resolved tax decision on every variant, in tax-returns (the decision checkout reads); this list is empty when that holds, and the catalog sweep closes anything listed. The Tax review page shows a banner with `total` and links here when it is not zero. Sellers and categories by name, and why each variant has no decision in plain words.
         */
        get: operations["listStaffTaxLiveWithoutDecision"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/tax/reviews/{atin}": {
        parameters: {
            query?: never;
            header?: never;
            path: {
                atin: string;
            };
            cookie?: never;
        };
        /**
         * One variant in tax review: facts as entered, evidence, proposed decision, history
         * @description tax-returns `GET /v1/tax/variant-classifications/{atin}` with the category profile for fact labels. `ordersAffected` appears when tax-returns reports it.
         */
        get: operations["getStaffTaxReview"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/tax/reviews/{atin}/approve": {
        parameters: {
            query?: never;
            header?: never;
            path: {
                atin: string;
            };
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Approve the classification
         * @description tax-returns `POST /v1/tax/variant-classifications/{atin}/approve` (`tax:classify-admin`). 422 while the answers give no chargeable decision. Staff-owned facts and the verified provider codes of a REFINE_CODE category are set here.
         */
        post: operations["approveStaffTaxReview"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/tax/reviews/{atin}/reclassify": {
        parameters: {
            query?: never;
            header?: never;
            path: {
                atin: string;
            };
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Move the variant to another category
         * @description tax-returns `POST /v1/tax/variant-classifications/{atin}/reclassify` (`tax:classify-admin`). The old decision stays in the history; the record goes back to review. Placed orders keep the tax they were charged.
         */
        post: operations["reclassifyStaffTaxReview"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/tax/reviews/{atin}/request-information": {
        parameters: {
            query?: never;
            header?: never;
            path: {
                atin: string;
            };
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Ask the seller for more information
         * @description tax-returns `POST /v1/tax/variant-classifications/{atin}/request-information` (`tax:classify-admin`): proposed addition to the tax-returns contract. The message is stored and sent to the seller by tax-returns; until that route is live this answers 503.
         */
        post: operations["requestStaffTaxInformation"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/tax/code-map": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Outcome code to provider code map for one provider, with completeness
         * @description tax-returns `GET /v1/tax/provider-code-map`. `provider` defaults to the one in use (charging, else shadow). Completeness counts the outcomes that still need a verified code (blocked outcomes need none).
         */
        get: operations["listStaffTaxCodeMap"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/tax/code-map/export": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * The map of one provider as CSV text
         * @description Columns `internal_tax_code,category,outcome,provider,provider_code,verified`. Cells that start like a formula are prefixed with an apostrophe.
         */
        get: operations["exportStaffTaxCodeMap"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/tax/code-map/import": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Preview or apply a CSV of provider codes
         * @description `dryRun: true` validates and shows what would change; otherwise a valid file is applied code by code (tax-returns `PUT /v1/tax/provider-code-map/{internalTaxCode}`, `tax:classify-admin`) with one reason. A file with any invalid row is not applied at all.
         */
        post: operations["importStaffTaxCodeMap"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/tax/code-map/{internalTaxCode}": {
        parameters: {
            query?: never;
            header?: never;
            path: {
                internalTaxCode: string;
            };
            cookie?: never;
        };
        get?: never;
        /**
         * Set, verify or clear one provider code
         * @description tax-returns `PUT /v1/tax/provider-code-map/{internalTaxCode}` (`tax:classify-admin`). Stripe codes look like txcd_40040016. A code that is not set cannot be verified.
         */
        put: operations["updateStaffTaxCode"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/tax/method": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Who calculates tax, the SHADOW provider, what can be chosen and the history
         * @description tax-returns `GET /v1/tax/settings` plus each provider's code-map completeness. A provider that is not set up, or a charging provider whose codes are not all verified, is not available (with the reason).
         */
        get: operations["getStaffTaxMethod"];
        /**
         * Change who calculates tax and the shadow provider
         * @description tax-returns `PUT /v1/tax/settings` (`tax:configure`). A reason of 10+ characters is required. Applies to new quotes; placed orders keep the tax they were charged. 422 for a provider that is not set up, an incomplete code map, or a shadow provider equal to the charging one.
         */
        put: operations["changeStaffTaxMethod"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/tax/providers/{provider}/connection-test": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Test the connection to a tax provider (Avalara: AvaTax Ping)
         * @description tax-returns `POST /v1/tax/providers/{provider}/connection-test` (`tax:configure`). Asks the provider whether the configured credentials work before shadow mode runs. Calculates nothing and records nothing. Says authenticated yes or no, the account name and the environment; never the license key. 422 for an unknown provider.
         */
        post: operations["testStaffTaxProviderConnection"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/tax/review-settings": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * How tax review works: every classification, or by risk, with the always-review list and the audit sample
         * @description tax-returns `GET /v1/tax/review-settings` with category names. Mode RISK_BASED (the default) lets the tax rules decide and sends only exceptions to a tax reviewer; ALL sends every classification to one.
         */
        get: operations["getStaffTaxReviewSettings"];
        /**
         * Change the tax review mode, the always-review categories and the audit sample percentage
         * @description tax-returns `PUT /v1/tax/review-settings` (`tax:classify-admin`). A reason of 10+ characters is required and the change is recorded. The categories are sent as codes (the console shows names). It applies to new classification events; records already decided keep their status. 422 for an unknown category or a percentage outside 0 to 100.
         */
        put: operations["changeStaffTaxReviewSettings"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/tax/shadow": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Shadow report: provider quote against ours, with a ready-to-cut-over summary
         * @description tax-returns `GET /v1/tax/shadow/report`, every difference read (up to 1000) so tallies by category, outcome and kind are exact. The summary checks `thresholds` from tax-returns when sent, otherwise the BFF defaults (`thresholdSource`). Shadow quotes are never charged.
         */
        get: operations["getStaffTaxShadow"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/markets/countries": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Every country with its status and counts, plus the unpublished changes
         * @description content `GET /v1/markets/draft/countries` and `GET /v1/markets/draft/changes` (VIEW).
         */
        get: operations["listStaffMarketCountries"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/markets/countries/{code}": {
        parameters: {
            query?: never;
            header?: never;
            path: {
                code: components["parameters"]["MarketCountryCode"];
            };
            cookie?: never;
        };
        /**
         * One country with its states, cities and what depends on them
         * @description content `GET /v1/markets/draft/countries/{code}` (VIEW) plus open pre-orders per state and city (delivery-runs, best effort).
         */
        get: operations["getStaffMarketCountry"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        /** Change a country's status or launch note (If-Match = the country's version) */
        patch: operations["updateStaffMarketCountry"];
        trace?: never;
    };
    "/v1/staff/markets/countries/{code}/regions": {
        parameters: {
            query?: never;
            header?: never;
            path: {
                code: components["parameters"]["MarketCountryCode"];
            };
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Add a state / province (from the gazetteer); it starts PLANNED
         * @description content `POST /v1/markets/draft/countries/{code}/regions`. 409 when the state is already LIVE or PLANNED.
         */
        post: operations["addStaffMarketRegion"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/markets/countries/{code}/regions/{region}": {
        parameters: {
            query?: never;
            header?: never;
            path: {
                code: components["parameters"]["MarketCountryCode"];
                region: components["parameters"]["MarketRegionCode"];
            };
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        /**
         * Change a state's status, city coverage or capability switches (If-Match = the state's version)
         * @description Only what is present changes. LIVE switches the marketplace on; PLANNED and OFF switch it off (and every
         *     capability with it; LIVE cities become PLANNED). everyCity true covers every city (listed cities are overrides);
         *     false serves only the cities listed LIVE.
         */
        patch: operations["updateStaffMarketRegion"];
        trace?: never;
    };
    "/v1/staff/markets/countries/{code}/regions/{region}/cities": {
        parameters: {
            query?: never;
            header?: never;
            path: {
                code: components["parameters"]["MarketCountryCode"];
                region: components["parameters"]["MarketRegionCode"];
            };
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Append cities to a state (If-Match = the state's version)
         * @description Cities already listed keep their status; new ones default to PLANNED. A LIVE city needs the state LIVE (422).
         */
        post: operations["addStaffMarketCities"];
        delete?: never;
        options?: never;
        head?: never;
        /** Switch listed cities to LIVE, PLANNED or OFF (If-Match = the state's version) */
        patch: operations["setStaffMarketCities"];
        trace?: never;
    };
    "/v1/staff/markets/countries/{code}/regions/{region}/cities/{city}": {
        parameters: {
            query?: never;
            header?: never;
            path: {
                code: components["parameters"]["MarketCountryCode"];
                region: components["parameters"]["MarketRegionCode"];
                city: string;
            };
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        /**
         * Remove a listed city (If-Match = the state's version)
         * @description 409 `markets.city-in-use` while an open pre-order sells there (switch it off instead).
         */
        delete: operations["removeStaffMarketCity"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/markets/publications": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Publish the draft as a new version (eligibility, checkout and the deliver-to check read it)
         * @description content `POST /v1/markets/publications`. 409 when there is nothing to publish.
         */
        post: operations["publishStaffMarkets"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/content/pages": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Every public page with its live link, last update, who made it and whether a draft is waiting
         * @description Needs VIEW on Site content & legal. Legal documents (content `GET /v1/legal/overview`) and help pages (content
         *     `GET /v1/help/admin/articles`) come with their editor (`editor: page`); the other public surfaces (contacts and
         *     social links, the maintenance notice, announcements, banners, notification templates) point at the table or screen
         *     that edits them (`editor: record`); pages whose text still ships with the code say `developer`. `liveUrl` is built
         *     on the storefront origin (`PUBLIC_WEB_URL`) and is null when it is not configured or the page is hidden.
         */
        get: operations["listStaffContentPages"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/content/pages/{kind}/{key}": {
        parameters: {
            query?: never;
            header?: never;
            path: {
                kind: components["parameters"]["ContentPageKind"];
                /** @description A legal document key (conditions-of-use…) or a help page slug */
                key: components["parameters"]["ContentPageKey"];
            };
            cookie?: never;
        };
        /**
         * A page as published, its draft, its history, the placeholder values and what this person may do
         * @description Legal: content `GET /v1/legal/{key}/history`, `/versions/{current}/source` and `/draft`. Help: content
         *     `GET /v1/help/admin/articles`, `/articles/{slug}/revisions` and `/draft`. `placeholders` are the values the
         *     `{phone}`, `{legal}`, `{address}` tokens of legal Markdown are filled with, so a preview reads as shoppers will see it.
         */
        get: operations["getStaffContentPage"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/content/pages/{kind}/{key}/versions/{version}": {
        parameters: {
            query?: never;
            header?: never;
            path: {
                kind: components["parameters"]["ContentPageKind"];
                /** @description A legal document key (conditions-of-use…) or a help page slug */
                key: components["parameters"]["ContentPageKey"];
                /** @description A legal version (3.2) or a help revision number (7) */
                version: components["parameters"]["ContentPageVersion"];
            };
            cookie?: never;
        };
        /** A past version's Markdown as written, to preview or to compare with another */
        get: operations["getStaffContentVersion"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/content/pages/{kind}/{key}/draft": {
        parameters: {
            query?: never;
            header?: never;
            path: {
                kind: components["parameters"]["ContentPageKind"];
                /** @description A legal document key (conditions-of-use…) or a help page slug */
                key: components["parameters"]["ContentPageKey"];
            };
            cookie?: never;
        };
        get?: never;
        /**
         * Save the draft (nothing public changes); the first save starts it from the published page
         * @description The whole draft as the editor shows it. `rowVersion` is the draft version the editor loaded (omit on the first
         *     save); 409 when someone saved in between. Needs `content:legal.edit` (legal) or `content:site.edit` (help) and
         *     EDIT on Site content & legal. 422 names the fields: English required, no repeated section names, links that go
         *     somewhere (https://, /path, #section, mailto:, tel:), translations only for fr / es / ar / yo.
         */
        put: operations["saveStaffContentDraft"];
        post?: never;
        /** Throw the draft away */
        delete: operations["discardStaffContentDraft"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/content/pages/{kind}/{key}/publication": {
        parameters: {
            query?: never;
            header?: never;
            path: {
                kind: components["parameters"]["ContentPageKind"];
                /** @description A legal document key (conditions-of-use…) or a help page slug */
                key: components["parameters"]["ContentPageKey"];
            };
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Publish the draft with a reason; the previous version stays in the history
         * @description `rowVersion` is the draft the approver reviewed (409 when it changed). Legal documents: a different person than
         *     the draft's last editor must publish (403 `content.second-approver-required`), the Approve level is needed, and a
         *     document published as final (draft banner off) may not hold `[[LEGAL: …]]` markers (422 on `bodies`). The reason
         *     (5 to 500 characters) is kept in the audit trail.
         */
        post: operations["publishStaffContentPage"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/content/pages/{kind}/{key}/rollback": {
        parameters: {
            query?: never;
            header?: never;
            path: {
                kind: components["parameters"]["ContentPageKind"];
                /** @description A legal document key (conditions-of-use…) or a help page slug */
                key: components["parameters"]["ContentPageKey"];
            };
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Go back to an earlier version by publishing it as a new one
         * @description Help pages: the revision's text is published at once as the newest revision (reason required). Legal documents:
         *     a new draft starts from the older text, numbered one minor version up, and a second person publishes it; 409 when
         *     a draft already exists.
         */
        post: operations["rollbackStaffContentPage"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/places": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Browse geo's gazetteer for the location pickers (Markets and Pre-order areas)
         * @description No country → every country; country → its states / provinces (label = what the country calls them);
         *     country + region → its cities (q filters, limit at most 5000, total = matches before the limit). Needs VIEW on
         *     Markets or Pre-orders.
         */
        get: operations["listStaffPlaces"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/inventory/flow": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * The pipeline from a purchase order to "Sold & shipped by AfroTransact" with live counts
         * @description Nine steps (create the product, raise a PO, approve & send, announce the inbound, transit, receive & count,
         *     lots into stock, sell on the storefront, match the invoice) with what is waiting at each, counted from
         *     retail-service (items, POs by status, open goods receipts, live listings, invoice exceptions) and
         *     inventory-service (inbound shipments by status, sellable lots). A step whose service cannot be reached has
         *     `count: null` and names it in `unavailable`; retail steps need the `retail` module at VIEW. Module `inventory`
         *     at VIEW.
         */
        get: operations["getStaffInventoryFlow"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/inventory/trace": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Follow one product from its retail item to the product page
         * @description Given a variant ATIN and / or an inventory SKU: the retail item and its listing, the latest inbound shipment,
         *     the sellable lots (next pick by FEFO), availability, the open Fulfilled-by-AfroTransact offer (its inventory SKU
         *     must be the SKU the lots are under, else BROKEN), the search index and the public buy box the product page
         *     shows (badges, delivery days). Module `inventory` at VIEW.
         */
        get: operations["getStaffInventoryTrace"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/inventory/overview": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * inventory `GET /v1/overview`
         * @description Mirrors inventory `GET /v1/overview` 1:1 with the staff member's token (module `inventory` at VIEW or above; inventory checks its own permissions again).
         */
        get: operations["getStaffOverview"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/own/products": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * catalog `GET /v1/products`
         * @description Catalog product search, to pick a product AfroTransact sells (module `inventory` at VIEW or above).
         */
        get: operations["getStaffOwnProducts"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/own/products/atin/{atin}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * catalog `GET /v1/products/atin/{atin}`
         * @description One catalog product by its ATIN, with its variants (module `inventory` at VIEW or above).
         */
        get: operations["getStaffOwnProductByAtin"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/own/products/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * catalog `GET /v1/products/{id}`
         * @description One catalog product with its variants (module `inventory` at VIEW or above).
         */
        get: operations["getStaffOwnProduct"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/own/offers": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * offers `GET /v1/offers` of AfroTransact Retail
         * @description AfroTransact Retail's offers only (sellerOrgId is forced) (module `inventory` at VIEW or above).
         */
        get: operations["getStaffOwnOffers"];
        put?: never;
        /**
         * A new AfroTransact Retail offer
         * @description Sells a catalog variant as AfroTransact Retail (module `inventory` at EDIT or above). Only atin, priceMinor, listPriceMinor and currency are taken; the seller (AfroTransact Retail, no commission), Fulfilled by AfroTransact, condition NEW, inventory SKU = ATIN and zero declared quantity are forced: stock comes from receipts.
         */
        post: operations["postStaffOwnOffer"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/own/offers/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        /**
         * Reprice an AfroTransact Retail offer
         * @description Changes the price of one of AfroTransact Retail's offers (module `inventory` at EDIT or above). The BFF reads the offer first: another seller's offer is a 404. Only priceMinor, listPriceMinor and version are relayed.
         */
        patch: operations["patchStaffOwnOffer"];
        trace?: never;
    };
    "/v1/staff/own/offers/{id}/pause": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Pause an AfroTransact Retail offer
         * @description Pauses one of AfroTransact Retail's offers (module `inventory` at EDIT or above); another seller's offer is a 404.
         */
        post: operations["postStaffOwnOfferPause"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/own/offers/{id}/resume": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Resume an AfroTransact Retail offer
         * @description Resumes one of AfroTransact Retail's offers (module `inventory` at EDIT or above); another seller's offer is a 404.
         */
        post: operations["postStaffOwnOfferResume"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/own/offers/{id}/withdraw": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Withdraw an AfroTransact Retail offer
         * @description Withdraws one of AfroTransact Retail's offers (module `inventory` at EDIT or above); another seller's offer is a 404.
         */
        post: operations["postStaffOwnOfferWithdraw"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/own/nodes": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * inventory `GET /v1/nodes`
         * @description The fulfilment centres stock can be received at (module `inventory` at VIEW or above).
         */
        get: operations["getStaffOwnNodes"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/own/stock": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * inventory `GET /v1/positions` of AfroTransact Retail
         * @description Stock positions of AfroTransact-owned stock only (ownerOrg is forced) (module `inventory` at VIEW or above).
         */
        get: operations["getStaffOwnStock"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/own/receipts": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Receive AfroTransact stock (inventory `POST /v1/receipts`)
         * @description A goods receipt of AfroTransact-owned stock straight onto the shelf, without a purchase order (module `inventory` at EDIT or above). Idempotency-Key is required (a retry never receives twice); ownerOrg and inboundRef are dropped. Lines: sku (the variant ATIN), lotNo, qtyGood, qtyDamaged, mfgDate / expDate / shelfLifeDays where the product needs them, unitLandedCostMinor and currency.
         */
        post: operations["postStaffOwnReceipt"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/inventory/nodes": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * inventory `GET /v1/nodes`
         * @description Mirrors inventory `GET /v1/nodes` 1:1 with the staff member's token (module `inventory` at VIEW or above; inventory checks its own permissions again).
         */
        get: operations["getStaffNodes"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/inventory/currencies": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * inventory `GET /v1/currencies`
         * @description Mirrors inventory `GET /v1/currencies` 1:1 with the staff member's token (module `inventory` at VIEW or above; inventory checks its own permissions again). The currencies stock can be received in (customers always pay in USD): `code`, `name`, `minorUnits`, and `base` for USD, first.
         */
        get: operations["getStaffCurrencies"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/inventory/exchange-rates/current": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * inventory `GET /v1/exchange-rates/current`
         * @description Mirrors inventory `GET /v1/exchange-rates/current` 1:1 with the staff member's token (module `inventory` at VIEW or above; inventory checks its own permissions again). The rate receiving suggests for every currency that has one: the latest on or before `asOf` (default today), as `currency`, `rateDate` and `rateToUsd` (US dollars per unit). The table itself is the `exchange-rates` Resource (Settings → Exchange rates).
         */
        get: operations["getStaffExchangeRatesCurrent"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/inventory/inbound": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * inventory `GET /v1/inbound/shipments`
         * @description Mirrors inventory `GET /v1/inbound/shipments` 1:1 with the staff member's token (module `inventory` at VIEW or above; inventory checks its own permissions again). The body is inventory's `InboundShipmentPage` (contracts/openapi/inventory.yaml).
         */
        get: operations["getStaffInbound"];
        put?: never;
        /**
         * inventory `POST /v1/inbound/shipments`
         * @description Mirrors inventory `POST /v1/inbound/shipments` 1:1 with the staff member's token (module `inventory` at EDIT or above; inventory checks its own permissions again). The body is inventory's `InboundShipment` (contracts/openapi/inventory.yaml).
         */
        post: operations["postStaffInbound"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/inventory/inbound/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * inventory `GET /v1/inbound/shipments/{id}`
         * @description Mirrors inventory `GET /v1/inbound/shipments/{id}` 1:1 with the staff member's token (module `inventory` at VIEW or above; inventory checks its own permissions again). The body is inventory's `InboundShipment` (contracts/openapi/inventory.yaml).
         */
        get: operations["getStaffInboundById"];
        /**
         * inventory `PUT /v1/inbound/shipments/{id}`
         * @description Mirrors inventory `PUT /v1/inbound/shipments/{id}` 1:1 with the staff member's token (module `inventory` at EDIT or above; inventory checks its own permissions again). The body is inventory's `InboundShipment` (contracts/openapi/inventory.yaml).
         */
        put: operations["putStaffInboundById"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/inventory/inbound/{id}/tracking": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        /**
         * inventory `PUT /v1/inbound/shipments/{id}/tracking`
         * @description Mirrors inventory `PUT /v1/inbound/shipments/{id}/tracking` 1:1 with the staff member's token (module `inventory` at EDIT or above; inventory checks its own permissions again). The body is inventory's `InboundTrackingResult` (contracts/openapi/inventory.yaml).
         */
        put: operations["putStaffInboundTracking"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/inventory/inbound/{id}/ship": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * inventory `POST /v1/inbound/shipments/{id}/ship`
         * @description Mirrors inventory `POST /v1/inbound/shipments/{id}/ship` 1:1 with the staff member's token (module `inventory` at EDIT or above; inventory checks its own permissions again). The body is inventory's `InboundShipment` (contracts/openapi/inventory.yaml).
         */
        post: operations["postStaffInboundShip"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/inventory/inbound/{id}/receipts": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * inventory `POST /v1/inbound/shipments/{id}/receipts`
         * @description Mirrors inventory `POST /v1/inbound/shipments/{id}/receipts` 1:1 with the staff member's token (module `inventory` at EDIT or above; inventory checks its own permissions again). The body is inventory's `InboundReceiptResult` (contracts/openapi/inventory.yaml).
         */
        post: operations["postStaffInboundReceipts"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/inventory/inbound/{id}/close": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * inventory `POST /v1/inbound/shipments/{id}/close`
         * @description Mirrors inventory `POST /v1/inbound/shipments/{id}/close` 1:1 with the staff member's token (module `inventory` at EDIT or above; inventory checks its own permissions again). The body is inventory's `InboundShipment` (contracts/openapi/inventory.yaml).
         */
        post: operations["postStaffInboundClose"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/inventory/inbound/{id}/cancel": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * inventory `POST /v1/inbound/shipments/{id}/cancel`
         * @description Mirrors inventory `POST /v1/inbound/shipments/{id}/cancel` 1:1 with the staff member's token (module `inventory` at EDIT or above; inventory checks its own permissions again). The body is inventory's `InboundShipment` (contracts/openapi/inventory.yaml).
         */
        post: operations["postStaffInboundCancel"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/inventory/inbound/{id}/labels": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * inventory `GET /v1/inbound/shipments/{id}/labels`
         * @description Mirrors inventory `GET /v1/inbound/shipments/{id}/labels` 1:1 with the staff member's token (module `inventory` at VIEW or above; inventory checks its own permissions again).
         */
        get: operations["getStaffInboundLabels"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/inventory/lots": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * inventory `GET /v1/lots`
         * @description Mirrors inventory `GET /v1/lots` 1:1 with the staff member's token (module `inventory` at VIEW or above; inventory checks its own permissions again). The body is inventory's `LotPage` (contracts/openapi/inventory.yaml).
         */
        get: operations["getStaffLots"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/inventory/lots/markdown": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * inventory `GET /v1/lots/markdown`
         * @description Mirrors inventory `GET /v1/lots/markdown` 1:1 with the staff member's token (module `inventory` at VIEW or above; inventory checks its own permissions again).
         */
        get: operations["getStaffLotsMarkdown"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/inventory/lots/expiry-runs": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * inventory `POST /v1/lots/expiry-runs`
         * @description Mirrors inventory `POST /v1/lots/expiry-runs` 1:1 with the staff member's token (module `inventory` at EDIT or above; inventory checks its own permissions again).
         */
        post: operations["postStaffLotsExpiryRuns"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/inventory/lots/markdown-runs": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * inventory `POST /v1/lots/markdown-runs`
         * @description Mirrors inventory `POST /v1/lots/markdown-runs` 1:1 with the staff member's token (module `inventory` at EDIT or above; inventory checks its own permissions again).
         */
        post: operations["postStaffLotsMarkdownRuns"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/inventory/lots/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * inventory `GET /v1/lots/{id}`
         * @description Mirrors inventory `GET /v1/lots/{id}` 1:1 with the staff member's token (module `inventory` at VIEW or above; inventory checks its own permissions again). The body is inventory's `Lot` (contracts/openapi/inventory.yaml).
         */
        get: operations["getStaffLotsById"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/inventory/lots/{id}/trace": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * inventory `GET /v1/lots/{id}/trace`
         * @description Mirrors inventory `GET /v1/lots/{id}/trace` 1:1 with the staff member's token (module `inventory` at VIEW or above; inventory checks its own permissions again). The body is inventory's `LotTrace` (contracts/openapi/inventory.yaml).
         */
        get: operations["getStaffLotsTrace"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/inventory/lots/{id}/quarantine": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * inventory `POST /v1/lots/{id}/quarantine`
         * @description Mirrors inventory `POST /v1/lots/{id}/quarantine` 1:1 with the staff member's token (module `inventory` at EDIT or above; inventory checks its own permissions again). The body is inventory's `Lot` (contracts/openapi/inventory.yaml).
         */
        post: operations["postStaffLotsQuarantine"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/inventory/lots/{id}/release": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * inventory `POST /v1/lots/{id}/release`
         * @description Mirrors inventory `POST /v1/lots/{id}/release` 1:1 with the staff member's token (module `inventory` at EDIT or above; inventory checks its own permissions again). The body is inventory's `Lot` (contracts/openapi/inventory.yaml).
         */
        post: operations["postStaffLotsRelease"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/inventory/lots/{id}/adjust": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * inventory `POST /v1/lots/{id}/adjust`
         * @description Mirrors inventory `POST /v1/lots/{id}/adjust` 1:1 with the staff member's token (module `inventory` at EDIT or above; inventory checks its own permissions again). The body is inventory's `Lot` (contracts/openapi/inventory.yaml).
         */
        post: operations["postStaffLotsAdjust"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/inventory/lots/{id}/transfer": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * inventory `POST /v1/lots/{id}/transfer`
         * @description Mirrors inventory `POST /v1/lots/{id}/transfer` 1:1 with the staff member's token (module `inventory` at EDIT or above; inventory checks its own permissions again).
         */
        post: operations["postStaffLotsTransfer"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/inventory/lots/{id}/write-off": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * inventory `POST /v1/lots/{id}/write-off`
         * @description Mirrors inventory `POST /v1/lots/{id}/write-off` 1:1 with the staff member's token (module `inventory` at APPROVE or above; inventory checks its own permissions again). The body is inventory's `Lot` (contracts/openapi/inventory.yaml).
         */
        post: operations["postStaffLotsWriteOff"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/inventory/positions": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * inventory `GET /v1/positions`
         * @description Mirrors inventory `GET /v1/positions` 1:1 with the staff member's token (module `inventory` at VIEW or above; inventory checks its own permissions again).
         */
        get: operations["getStaffPositions"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/inventory/movements": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * inventory `GET /v1/movements`
         * @description Mirrors inventory `GET /v1/movements` 1:1 with the staff member's token (module `inventory` at VIEW or above; inventory checks its own permissions again).
         */
        get: operations["getStaffMovements"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/inventory/reservations/{orderId}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * inventory `GET /v1/reservations/{orderId}`
         * @description Mirrors inventory `GET /v1/reservations/{orderId}` 1:1 with the staff member's token (module `inventory` at VIEW or above; inventory checks its own permissions again).
         */
        get: operations["getStaffReservationsById"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/inventory/reconciliation/latest": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * inventory `GET /v1/reconciliation/runs/latest`
         * @description Mirrors inventory `GET /v1/reconciliation/runs/latest` 1:1 with the staff member's token (module `inventory` at VIEW or above; inventory checks its own permissions again).
         */
        get: operations["getStaffReconciliationLatest"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/inventory/reconciliation/runs": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * inventory `POST /v1/reconciliation/runs`
         * @description Mirrors inventory `POST /v1/reconciliation/runs` 1:1 with the staff member's token (module `inventory` at EDIT or above; inventory checks its own permissions again).
         */
        post: operations["postStaffReconciliationRuns"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/inventory/cycle-counts": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * inventory `GET /v1/cycle-counts`
         * @description Mirrors inventory `GET /v1/cycle-counts` 1:1 with the staff member's token (module `inventory` at VIEW or above; inventory checks its own permissions again). The body is inventory's `CycleCountPage` (contracts/openapi/inventory.yaml).
         */
        get: operations["getStaffCycleCounts"];
        put?: never;
        /**
         * inventory `POST /v1/cycle-counts`
         * @description Mirrors inventory `POST /v1/cycle-counts` 1:1 with the staff member's token (module `inventory` at EDIT or above; inventory checks its own permissions again). The body is inventory's `CycleCount` (contracts/openapi/inventory.yaml).
         */
        post: operations["postStaffCycleCounts"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/inventory/cycle-counts/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * inventory `GET /v1/cycle-counts/{id}`
         * @description Mirrors inventory `GET /v1/cycle-counts/{id}` 1:1 with the staff member's token (module `inventory` at VIEW or above; inventory checks its own permissions again). The body is inventory's `CycleCount` (contracts/openapi/inventory.yaml).
         */
        get: operations["getStaffCycleCountsById"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/inventory/cycle-counts/{id}/counts": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        /**
         * inventory `PUT /v1/cycle-counts/{id}/counts`
         * @description Mirrors inventory `PUT /v1/cycle-counts/{id}/counts` 1:1 with the staff member's token (module `inventory` at EDIT or above; inventory checks its own permissions again). The body is inventory's `CycleCount` (contracts/openapi/inventory.yaml).
         */
        put: operations["putStaffCycleCountsCounts"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/inventory/cycle-counts/{id}/post": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * inventory `POST /v1/cycle-counts/{id}/post`
         * @description Mirrors inventory `POST /v1/cycle-counts/{id}/post` 1:1 with the staff member's token (module `inventory` at EDIT or above; inventory checks its own permissions again). The body is inventory's `CycleCount` (contracts/openapi/inventory.yaml).
         */
        post: operations["postStaffCycleCountsPost"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/inventory/cycle-counts/{id}/cancel": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * inventory `POST /v1/cycle-counts/{id}/cancel`
         * @description Mirrors inventory `POST /v1/cycle-counts/{id}/cancel` 1:1 with the staff member's token (module `inventory` at EDIT or above; inventory checks its own permissions again). The body is inventory's `CycleCount` (contracts/openapi/inventory.yaml).
         */
        post: operations["postStaffCycleCountsCancel"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/retail/items": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * retail `GET /v1/items`
         * @description Mirrors retail `GET /v1/items` 1:1 with the staff member's token (module `retail` at VIEW or above; retail checks its own permissions again).
         */
        get: operations["getStaffItems"];
        put?: never;
        /**
         * retail `POST /v1/items`
         * @description Mirrors retail `POST /v1/items` 1:1 with the staff member's token (module `retail` at EDIT or above; retail checks its own permissions again). The body is retail's `Item` (contracts/openapi/retail.yaml).
         */
        post: operations["postStaffItems"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/retail/items/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * retail `GET /v1/items/{id}`
         * @description Mirrors retail `GET /v1/items/{id}` 1:1 with the staff member's token (module `retail` at VIEW or above; retail checks its own permissions again). The body is retail's `Item` (contracts/openapi/retail.yaml).
         */
        get: operations["getStaffItemsById"];
        /**
         * retail `PUT /v1/items/{id}`
         * @description Mirrors retail `PUT /v1/items/{id}` 1:1 with the staff member's token (module `retail` at EDIT or above; retail checks its own permissions again). The body is retail's `Item` (contracts/openapi/retail.yaml).
         */
        put: operations["putStaffItemsById"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/retail/items/{id}/atin": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        /**
         * retail `PUT /v1/items/{id}/atin`
         * @description Mirrors retail `PUT /v1/items/{id}/atin` 1:1 with the staff member's token (module `retail` at EDIT or above; retail checks its own permissions again). The body is retail's `Item` (contracts/openapi/retail.yaml).
         */
        put: operations["putStaffItemsAtin"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/retail/items/{id}/listing": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * retail `POST /v1/items/{id}/listing`
         * @description Mirrors retail `POST /v1/items/{id}/listing` 1:1 with the staff member's token (module `retail` at EDIT or above; retail checks its own permissions again). The body is retail's `Item` (contracts/openapi/retail.yaml).
         */
        post: operations["postStaffItemsListing"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/retail/suppliers": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * retail `GET /v1/suppliers`
         * @description Mirrors retail `GET /v1/suppliers` 1:1 with the staff member's token (module `retail` at VIEW or above; retail checks its own permissions again).
         */
        get: operations["getStaffSuppliers"];
        put?: never;
        /**
         * retail `POST /v1/suppliers`
         * @description Mirrors retail `POST /v1/suppliers` 1:1 with the staff member's token (module `retail` at EDIT or above; retail checks its own permissions again).
         */
        post: operations["postStaffSuppliers"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/retail/suppliers/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * retail `GET /v1/suppliers/{id}`
         * @description Mirrors retail `GET /v1/suppliers/{id}` 1:1 with the staff member's token (module `retail` at VIEW or above; retail checks its own permissions again).
         */
        get: operations["getStaffSuppliersById"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/retail/suppliers/{id}/status": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * retail `POST /v1/suppliers/{id}/status`
         * @description Mirrors retail `POST /v1/suppliers/{id}/status` 1:1 with the staff member's token (module `retail` at APPROVE or above; retail checks its own permissions again). The body is retail's `Supplier` (contracts/openapi/retail.yaml).
         */
        post: operations["postStaffSuppliersStatus"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/retail/purchase-orders": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * retail `GET /v1/purchase-orders`
         * @description Mirrors retail `GET /v1/purchase-orders` 1:1 with the staff member's token (module `retail` at VIEW or above; retail checks its own permissions again).
         */
        get: operations["getStaffPurchaseOrders"];
        put?: never;
        /**
         * retail `POST /v1/purchase-orders`
         * @description Mirrors retail `POST /v1/purchase-orders` 1:1 with the staff member's token (module `retail` at EDIT or above; retail checks its own permissions again). The body is retail's `PurchaseOrder` (contracts/openapi/retail.yaml).
         */
        post: operations["postStaffPurchaseOrders"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/retail/purchase-orders/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * retail `GET /v1/purchase-orders/{id}`
         * @description Mirrors retail `GET /v1/purchase-orders/{id}` 1:1 with the staff member's token (module `retail` at VIEW or above; retail checks its own permissions again). The body is retail's `PurchaseOrder` (contracts/openapi/retail.yaml).
         */
        get: operations["getStaffPurchaseOrdersById"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/retail/purchase-orders/{id}/lines": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        /**
         * retail `PUT /v1/purchase-orders/{id}/lines`
         * @description Mirrors retail `PUT /v1/purchase-orders/{id}/lines` 1:1 with the staff member's token (module `retail` at EDIT or above; retail checks its own permissions again). The body is retail's `PurchaseOrder` (contracts/openapi/retail.yaml).
         */
        put: operations["putStaffPurchaseOrdersLines"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/retail/purchase-orders/{id}/submit": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * retail `POST /v1/purchase-orders/{id}/submit`
         * @description Mirrors retail `POST /v1/purchase-orders/{id}/submit` 1:1 with the staff member's token (module `retail` at EDIT or above; retail checks its own permissions again). The body is retail's `PurchaseOrder` (contracts/openapi/retail.yaml).
         */
        post: operations["postStaffPurchaseOrdersSubmit"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/retail/purchase-orders/{id}/approve": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * retail `POST /v1/purchase-orders/{id}/approve`
         * @description Mirrors retail `POST /v1/purchase-orders/{id}/approve` 1:1 with the staff member's token (module `retail` at APPROVE or above; retail checks its own permissions again). The body is retail's `PurchaseOrder` (contracts/openapi/retail.yaml).
         */
        post: operations["postStaffPurchaseOrdersApprove"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/retail/purchase-orders/{id}/send-back": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * retail `POST /v1/purchase-orders/{id}/send-back`
         * @description Mirrors retail `POST /v1/purchase-orders/{id}/send-back` 1:1 with the staff member's token (module `retail` at APPROVE or above; retail checks its own permissions again). The body is retail's `PurchaseOrder` (contracts/openapi/retail.yaml).
         */
        post: operations["postStaffPurchaseOrdersSendBack"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/retail/purchase-orders/{id}/send": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * retail `POST /v1/purchase-orders/{id}/send`
         * @description Mirrors retail `POST /v1/purchase-orders/{id}/send` 1:1 with the staff member's token (module `retail` at EDIT or above; retail checks its own permissions again). The body is retail's `PurchaseOrder` (contracts/openapi/retail.yaml).
         */
        post: operations["postStaffPurchaseOrdersSend"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/retail/purchase-orders/{id}/confirm": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * retail `POST /v1/purchase-orders/{id}/confirm`
         * @description Mirrors retail `POST /v1/purchase-orders/{id}/confirm` 1:1 with the staff member's token (module `retail` at EDIT or above; retail checks its own permissions again). The body is retail's `PurchaseOrder` (contracts/openapi/retail.yaml).
         */
        post: operations["postStaffPurchaseOrdersConfirm"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/retail/purchase-orders/{id}/close": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * retail `POST /v1/purchase-orders/{id}/close`
         * @description Mirrors retail `POST /v1/purchase-orders/{id}/close` 1:1 with the staff member's token (module `retail` at EDIT or above; retail checks its own permissions again). The body is retail's `PurchaseOrder` (contracts/openapi/retail.yaml).
         */
        post: operations["postStaffPurchaseOrdersClose"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/retail/purchase-orders/{id}/cancel": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * retail `POST /v1/purchase-orders/{id}/cancel`
         * @description Mirrors retail `POST /v1/purchase-orders/{id}/cancel` 1:1 with the staff member's token (module `retail` at EDIT or above; retail checks its own permissions again). The body is retail's `PurchaseOrder` (contracts/openapi/retail.yaml).
         */
        post: operations["postStaffPurchaseOrdersCancel"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/retail/purchase-orders/{id}/dispatches": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * retail `GET /v1/purchase-orders/{id}/dispatches`
         * @description Mirrors retail `GET /v1/purchase-orders/{id}/dispatches` 1:1 with the staff member's token (module `retail` at VIEW or above; retail checks its own permissions again).
         */
        get: operations["getStaffPurchaseOrdersDispatches"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/retail/purchase-orders/{id}/dispatches/retry": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * retail `POST /v1/purchase-orders/{id}/dispatches/retry`
         * @description Mirrors retail `POST /v1/purchase-orders/{id}/dispatches/retry` 1:1 with the staff member's token (module `retail` at EDIT or above; retail checks its own permissions again).
         */
        post: operations["postStaffPurchaseOrdersDispatchesRetry"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/retail/purchase-orders/{id}/pdf": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * retail `GET /v1/purchase-orders/{id}/pdf`
         * @description Mirrors retail `GET /v1/purchase-orders/{id}/pdf` 1:1 with the staff member's token (module `retail` at VIEW or above; retail checks its own permissions again).
         */
        get: operations["getStaffPurchaseOrdersPdf"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/retail/purchase-orders/{id}/edi850": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * retail `GET /v1/purchase-orders/{id}/edi850`
         * @description Mirrors retail `GET /v1/purchase-orders/{id}/edi850` 1:1 with the staff member's token (module `retail` at VIEW or above; retail checks its own permissions again).
         */
        get: operations["getStaffPurchaseOrdersEdi850"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/retail/shipments": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * retail `GET /v1/shipments`
         * @description Mirrors retail `GET /v1/shipments` 1:1 with the staff member's token (module `retail` at VIEW or above; retail checks its own permissions again).
         */
        get: operations["getStaffShipments"];
        put?: never;
        /**
         * retail `POST /v1/shipments`
         * @description Mirrors retail `POST /v1/shipments` 1:1 with the staff member's token (module `retail` at EDIT or above; retail checks its own permissions again).
         */
        post: operations["postStaffShipments"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/retail/shipments/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * retail `GET /v1/shipments/{id}`
         * @description Mirrors retail `GET /v1/shipments/{id}` 1:1 with the staff member's token (module `retail` at VIEW or above; retail checks its own permissions again).
         */
        get: operations["getStaffShipmentsById"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/retail/shipments/{id}/asn": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        /**
         * retail `PUT /v1/shipments/{id}/asn`
         * @description Mirrors retail `PUT /v1/shipments/{id}/asn` 1:1 with the staff member's token (module `retail` at EDIT or above; retail checks its own permissions again).
         */
        put: operations["putStaffShipmentsAsn"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/retail/shipments/{id}/documents": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * retail `POST /v1/shipments/{id}/documents`
         * @description Mirrors retail `POST /v1/shipments/{id}/documents` 1:1 with the staff member's token (module `retail` at EDIT or above; retail checks its own permissions again).
         */
        post: operations["postStaffShipmentsDocuments"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/retail/shipments/{id}/charges": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        /**
         * retail `PUT /v1/shipments/{id}/charges`
         * @description Mirrors retail `PUT /v1/shipments/{id}/charges` 1:1 with the staff member's token (module `retail` at EDIT or above; retail checks its own permissions again).
         */
        put: operations["putStaffShipmentsCharges"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/retail/shipments/{id}/advance": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * retail `POST /v1/shipments/{id}/advance`
         * @description Mirrors retail `POST /v1/shipments/{id}/advance` 1:1 with the staff member's token (module `retail` at EDIT or above; retail checks its own permissions again).
         */
        post: operations["postStaffShipmentsAdvance"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/retail/shipments/{id}/landed-cost": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * retail `GET /v1/shipments/{id}/landed-cost`
         * @description Mirrors retail `GET /v1/shipments/{id}/landed-cost` 1:1 with the staff member's token (module `retail` at VIEW or above; retail checks its own permissions again).
         */
        get: operations["getStaffShipmentsLandedCost"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/retail/receipts": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * retail `GET /v1/receipts`
         * @description Mirrors retail `GET /v1/receipts` 1:1 with the staff member's token (module `retail` at VIEW or above; retail checks its own permissions again).
         */
        get: operations["getStaffReceipts"];
        put?: never;
        /**
         * retail `POST /v1/receipts`
         * @description Mirrors retail `POST /v1/receipts` 1:1 with the staff member's token (module `retail` at EDIT or above; retail checks its own permissions again). The body is retail's `GoodsReceipt` (contracts/openapi/retail.yaml).
         */
        post: operations["postStaffReceipts"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/retail/receipts/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * retail `GET /v1/receipts/{id}`
         * @description Mirrors retail `GET /v1/receipts/{id}` 1:1 with the staff member's token (module `retail` at VIEW or above; retail checks its own permissions again). The body is retail's `GoodsReceipt` (contracts/openapi/retail.yaml).
         */
        get: operations["getStaffReceiptsById"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/retail/receipts/{id}/lines": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        /**
         * retail `PUT /v1/receipts/{id}/lines`
         * @description Mirrors retail `PUT /v1/receipts/{id}/lines` 1:1 with the staff member's token (module `retail` at EDIT or above; retail checks its own permissions again). The body is retail's `GoodsReceipt` (contracts/openapi/retail.yaml).
         */
        put: operations["putStaffReceiptsLines"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/retail/receipts/{id}/charges": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        /**
         * retail `PUT /v1/receipts/{id}/charges`
         * @description Mirrors retail `PUT /v1/receipts/{id}/charges` 1:1 with the staff member's token (module `retail` at EDIT or above; retail checks its own permissions again). The body is retail's `GoodsReceipt` (contracts/openapi/retail.yaml).
         */
        put: operations["putStaffReceiptsCharges"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/retail/receipts/{id}/approve-over-receipt": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * retail `POST /v1/receipts/{id}/approve-over-receipt`
         * @description Mirrors retail `POST /v1/receipts/{id}/approve-over-receipt` 1:1 with the staff member's token (module `retail` at APPROVE or above; retail checks its own permissions again). The body is retail's `GoodsReceipt` (contracts/openapi/retail.yaml).
         */
        post: operations["postStaffReceiptsApproveOverReceipt"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/retail/receipts/{id}/validate": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * retail `POST /v1/receipts/{id}/validate`
         * @description Mirrors retail `POST /v1/receipts/{id}/validate` 1:1 with the staff member's token (module `retail` at VIEW or above; retail checks its own permissions again).
         */
        post: operations["postStaffReceiptsValidate"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/retail/receipts/{id}/complete": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * retail `POST /v1/receipts/{id}/complete`
         * @description Mirrors retail `POST /v1/receipts/{id}/complete` 1:1 with the staff member's token (module `retail` at EDIT or above; retail checks its own permissions again). The body is retail's `GoodsReceipt` (contracts/openapi/retail.yaml).
         */
        post: operations["postStaffReceiptsComplete"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/retail/receipts/{id}/claims/{claimRef}/resolve": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * retail `POST /v1/receipts/{id}/claims/{claimRef}/resolve`
         * @description Mirrors retail `POST /v1/receipts/{id}/claims/{claimRef}/resolve` 1:1 with the staff member's token (module `retail` at EDIT or above; retail checks its own permissions again). The body is retail's `GoodsReceipt` (contracts/openapi/retail.yaml).
         */
        post: operations["postStaffReceiptsClaimsResolve"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/retail/invoices": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * retail `GET /v1/invoices`
         * @description Mirrors retail `GET /v1/invoices` 1:1 with the staff member's token (module `retail` at VIEW or above; retail checks its own permissions again).
         */
        get: operations["getStaffInvoices"];
        put?: never;
        /**
         * retail `POST /v1/invoices`
         * @description Mirrors retail `POST /v1/invoices` 1:1 with the staff member's token (module `retail` at EDIT or above; retail checks its own permissions again).
         */
        post: operations["postStaffInvoices"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/retail/invoices/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * retail `GET /v1/invoices/{id}`
         * @description Mirrors retail `GET /v1/invoices/{id}` 1:1 with the staff member's token (module `retail` at VIEW or above; retail checks its own permissions again).
         */
        get: operations["getStaffInvoicesById"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/retail/invoices/{id}/approve": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * retail `POST /v1/invoices/{id}/approve`
         * @description Mirrors retail `POST /v1/invoices/{id}/approve` 1:1 with the staff member's token (module `retail` at APPROVE or above; retail checks its own permissions again).
         */
        post: operations["postStaffInvoicesApprove"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/retail/invoices/{id}/reject": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * retail `POST /v1/invoices/{id}/reject`
         * @description Mirrors retail `POST /v1/invoices/{id}/reject` 1:1 with the staff member's token (module `retail` at APPROVE or above; retail checks its own permissions again).
         */
        post: operations["postStaffInvoicesReject"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/retail/invoices/{id}/rematch": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * retail `POST /v1/invoices/{id}/rematch`
         * @description Mirrors retail `POST /v1/invoices/{id}/rematch` 1:1 with the staff member's token (module `retail` at EDIT or above; retail checks its own permissions again).
         */
        post: operations["postStaffInvoicesRematch"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/retail/gl/accounts": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * retail `GET /v1/gl/accounts`
         * @description Mirrors retail `GET /v1/gl/accounts` 1:1 with the staff member's token (module `retail` at VIEW or above; retail checks its own permissions again).
         */
        get: operations["getStaffGlAccounts"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/retail/gl/journal": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * retail `GET /v1/gl/journal`
         * @description Mirrors retail `GET /v1/gl/journal` 1:1 with the staff member's token (module `retail` at VIEW or above; retail checks its own permissions again).
         */
        get: operations["getStaffGlJournal"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/taxonomy/tree": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * The whole category tree with retired nodes, product counts and the pending-request count
         * @description catalog `GET /v1/taxonomy/tree` (module `catalog` VIEW and permission `catalog:taxonomy`).
         */
        get: operations["getStaffTaxonomyTree"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/taxonomy/nodes": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Create a department, a category or a product type
         * @description catalog `POST /v1/taxonomy/nodes` (EDIT). A product type uses an existing schema (`productType`) or defines a new
         *     one (`newProductType`). Every change carries a reason. 422 for duplicate names or codes, a wrong parent level or a
         *     retired parent.
         */
        post: operations["createStaffTaxonomyNode"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/taxonomy/nodes/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: components["parameters"]["TaxonomyNodeId"];
            };
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        /**
         * Rename a node; the paths below it follow (If-Match = the node's version)
         * @description catalog `PATCH /v1/taxonomy/nodes/{id}`. A save in which the name did not change is a 422.
         */
        patch: operations["renameStaffTaxonomyNode"];
        trace?: never;
    };
    "/v1/staff/taxonomy/nodes/{id}/move": {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: components["parameters"]["TaxonomyNodeId"];
            };
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Move a category to another department or a product type to another category (If-Match = the node's version)
         * @description catalog `POST /v1/taxonomy/nodes/{id}/move`. Products follow the node; departments cannot move.
         */
        post: operations["moveStaffTaxonomyNode"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/taxonomy/nodes/{id}/retire": {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: components["parameters"]["TaxonomyNodeId"];
            };
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Retire a node and what is under it (soft; If-Match = the node's version)
         * @description catalog `POST /v1/taxonomy/nodes/{id}/retire`. A retired node stays on the products that already use it but cannot
         *     be chosen for new ones. 409 while the node or anything under it has products: move its product types elsewhere first.
         */
        post: operations["retireStaffTaxonomyNode"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/taxonomy/nodes/{id}/restore": {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: components["parameters"]["TaxonomyNodeId"];
            };
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Bring a retired node back, with what was retired with it (If-Match = the node's version)
         * @description catalog `POST /v1/taxonomy/nodes/{id}/restore`. 422 while its parent is still retired.
         */
        post: operations["restoreStaffTaxonomyNode"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/taxonomy/reorder": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Set the display order of the children of a node (or of the departments)
         * @description catalog `POST /v1/taxonomy/reorder`. `ids` is every child of the parent, retired ones included; 412 when the list
         *     changed since it was loaded, 422 when the order did not change.
         */
        post: operations["reorderStaffTaxonomy"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/taxonomy/product-types": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Product-type schemas with where they are used
         * @description catalog `GET /v1/taxonomy/product-types`.
         */
        get: operations["listStaffTaxonomyProductTypes"];
        put?: never;
        /**
         * Create a product-type schema
         * @description catalog `POST /v1/taxonomy/product-types`. Variation options are copied from `basedOn` (default the placeholder type).
         */
        post: operations["createStaffTaxonomyProductType"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/taxonomy/product-types/{code}": {
        parameters: {
            query?: never;
            header?: never;
            path: {
                code: components["parameters"]["TaxonomyTypeCode"];
            };
            cookie?: never;
        };
        /**
         * One product type with every attribute, including those that do not apply
         * @description catalog `GET /v1/taxonomy/product-types/{code}`.
         */
        get: operations["getStaffTaxonomyProductType"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        /**
         * Edit a product type's label, identifier rule, traits (including sizing), attributes or variations (If-Match = the schema's version)
         * @description catalog `PATCH /v1/taxonomy/product-types/{code}`. Only the fields sent change; `attributes`, when sent, is the whole
         *     new list (order matters: it is the order of the seller's form); `themes`, when sent, is the whole new list of
         *     variations. `traits.sizing` marks the type as sized (sellers then write size charts and their own sizes): staff only
         *     configure it here, they do not write charts. Switching sizing on makes the size dimension seller-extensible. The sales-tax question (`tax_class`) is owned by
         *     tax-returns: its wording and choices cannot be edited. A save in which nothing changed is a 422.
         */
        patch: operations["updateStaffTaxonomyProductType"];
        trace?: never;
    };
    "/v1/staff/taxonomy/brands": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Brands by status, name and scope with their usage (the seller who typed one is named)
         * @description catalog `GET /v1/taxonomy/brands`. `status=PENDING` is the review queue. `counts` holds brands per status for the tab badges. `q` ignores case, accents and punctuation.
         */
        get: operations["listStaffBrands"];
        put?: never;
        /**
         * Add an approved brand with the places it applies to
         * @description catalog `POST /v1/taxonomy/brands`. 409 when the name already exists in an overlapping scope.
         */
        post: operations["createStaffBrand"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/taxonomy/brands/bulk": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Add a pasted list of brands (one per line) to a scope
         * @description catalog `POST /v1/taxonomy/brands/bulk`. Brands that exist or are invalid are reported per entry; the rest are created.
         */
        post: operations["createStaffBrandsBulk"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/taxonomy/brands/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        /**
         * Change a brand's name and/or where it applies (If-Match = the brand's version)
         * @description catalog `PATCH /v1/taxonomy/brands/{id}`. A rename follows to the listings. 422 when nothing differs from what is stored.
         */
        patch: operations["updateStaffBrand"];
        trace?: never;
    };
    "/v1/staff/taxonomy/brands/{id}/approve": {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Approve a brand (bring a rejected or retired one back)
         * @description catalog `POST /v1/taxonomy/brands/{id}/approve`.
         */
        post: operations["approveStaffBrand"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/taxonomy/brands/{id}/reject": {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Reject a pending brand
         * @description catalog `POST /v1/taxonomy/brands/{id}/reject`. It is no longer offered; listings that hold it must pick another brand when edited.
         */
        post: operations["rejectStaffBrand"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/taxonomy/brands/{id}/retire": {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Retire an approved brand
         * @description catalog `POST /v1/taxonomy/brands/{id}/retire`. New listings cannot pick it; existing ones keep it.
         */
        post: operations["retireStaffBrand"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/taxonomy/brands/{id}/merge": {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Merge a brand into an existing approved brand (listings are re-pointed)
         * @description catalog `POST /v1/taxonomy/brands/{id}/merge`. Listings that hold the brand show the target name; the target applies wherever the merged brand did.
         */
        post: operations["mergeStaffBrand"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/taxonomy/audit": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Who changed the taxonomy, what and why, newest first (people by name)
         * @description catalog `GET /v1/taxonomy/audit`. `subject` narrows it to one node, product type or category request.
         */
        get: operations["listStaffTaxonomyAudit"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/taxonomy/requests/{id}/approval-preview": {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * What approving a category request with these choices would create (creates nothing)
         * @description catalog `POST /v1/category-requests/{id}/approval-preview`. Takes the values of the `approve` action's form
         *     (`parentCategoryId`, `categoryName`, `productType` or `__new__` with `basedOn`). The approval itself is the
         *     `approve` action of the `category-requests` table.
         */
        post: operations["previewStaffCategoryRequestApproval"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/department-requests": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Sellers' requests to sell in another department, one server-driven page
         * @description seller `GET /v1/department-requests?status=` (`applications:review` or `applications:approve`; the module is derived
         *     from those permissions). The seller service lists at most 200 requests per status (the open ones oldest first, the
         *     decided ones newest decision first); the BFF joins the organisation, department and people names, then filters,
         *     sorts and pages them. `status` is `PENDING` (default), `DECIDED` (approved and rejected together), `APPROVED` or
         *     `REJECTED`. `department` and `organisation` match part of the name, ignoring case; `from` and `to` are the days the
         *     request was made (inclusive). Default sort: oldest open request first; newest decision first for decided requests.
         *     `pending` is the number of requests waiting whatever the filters say (the tab and nav badge); `truncated` says the
         *     service holds more than it lists.
         */
        get: operations["listStaffDepartmentRequests"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/department-requests/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        /**
         * One request with the organisation's current departments and the department's compliance prompts
         * @description seller `GET /v1/department-requests/{id}` and `GET /v1/orgs/{orgId}/catalog-scope`. `prompts` lists what the
         *     department asks the seller to have on file (a food permit, beauty labelling) and whether the organisation's
         *     compliance data already satisfies it (`satisfied` is null for a rejected request: it was not checked).
         */
        get: operations["getStaffDepartmentRequest"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/department-requests/{id}/approve": {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Approve a request; the department joins the organisation's set at once
         * @description seller `POST /v1/department-requests/{id}/decision` (`applications:approve`). One person decides (the seller's
         *     department decisions are not maker-checker, unlike applications). The seller service records who decided and
         *     publishes `seller.department_request.decided`, which trust-ops copies into the audit log. A request someone
         *     already decided answers 409 `ALREADY_DONE` with who decided it.
         */
        post: operations["approveStaffDepartmentRequest"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/department-requests/{id}/reject": {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Reject a request, with the reason the seller reads
         * @description seller `POST /v1/department-requests/{id}/decision` with `approve=false` (`applications:approve`). The reason is
         *     required (3 to 500 characters), is shown to the seller and is kept in the audit log with the staff member's id.
         *     A request someone already decided answers 409 `ALREADY_DONE`.
         */
        post: operations["rejectStaffDepartmentRequest"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/staff/organisations/{orgId}/departments": {
        parameters: {
            query?: never;
            header?: never;
            path: {
                orgId: string;
            };
            cookie?: never;
        };
        /**
         * The departments an organisation may sell in, and the catalog's departments to choose from
         * @description seller `GET /v1/orgs/{orgId}/catalog-scope` and `GET /v1/departments` (`applications:review` or `applications:approve`). AfroTransact Retail is `exempt`; it sells in every department.
         */
        get: operations["getStaffOrgDepartments"];
        /**
         * Replace the organisation's departments, with a reason
         * @description seller `PUT /v1/orgs/{orgId}/catalog-scope/departments` (`applications:approve`). The reason is required (at least
         *     10 characters); the set must differ from the current one (422 on `departments` otherwise) and every code must be a
         *     catalog department. Live products in a department the organisation no longer has stay live; changing their
         *     category is refused. The seller service publishes `seller.org.departments_changed`, which trust-ops audits with
         *     who, what changed and why. AfroTransact Retail cannot be overridden (409).
         */
        put: operations["setStaffOrgDepartments"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
}
export type webhooks = Record<string, never>;
export interface components {
    schemas: {
        /** @description One line of the delivery queue. Names and cities, never ids (shipmentId is the handle for actions). */
        DeliveryRow: {
            shipmentId: string;
            orderNumber: string;
            shipmentLabel: string;
            /**
             * @description AFROTRANSACT_DELIVERY = the seller opted in; FULFILLED_BY_AFROTRANSACT = FBA or Retail
             * @enum {string}
             */
            mode: "AFROTRANSACT_DELIVERY" | "FULFILLED_BY_AFROTRANSACT";
            /** @enum {string} */
            status: "placed" | "confirmed" | "packed" | "ready" | "picked_up" | "in_transit" | "out_for_delivery" | "delivery_failed" | "delivered" | "returned";
            sellerName: string;
            /** @description The seller's city or the fulfilment centre's; empty when it cannot be read */
            originCity: string;
            customerName: string;
            customerCity: string;
            customerState: string;
            customerPostalCode: string;
            units: number;
            perishable: boolean;
            /** Format: date */
            promisedBy: string | null;
            assigneeName: string | null;
            assigneeMe: boolean;
            attempts: number;
            /** Format: int64 */
            version: number;
            proofAttached: boolean;
            /** Format: date-time */
            updatedAt: string | null;
            /** Format: date-time */
            deliveredAt: string | null;
        };
        DeliveryList: {
            items: components["schemas"]["DeliveryRow"][];
            page: number;
            size: number;
            /** Format: int64 */
            total: number;
            /** @description Shipments per status over the whole queue */
            counts: {
                [key: string]: number;
            };
            canManage: boolean;
        };
        DeliveryCourier: {
            id: string;
            name: string;
            me: boolean;
        };
        DeliveryDestination: {
            name: string;
            line1: string | null;
            line2: string | null;
            city: string;
            state: string;
            postalCode: string | null;
            phone: string | null;
            instructions: string | null;
            handToCustomer: boolean;
        };
        DeliveryItem: {
            title: string;
            quantity: number;
        };
        DeliveryJob: {
            assigneeName: string | null;
            /** Format: date-time */
            assignedAt: string | null;
            assignedBy: string | null;
            attempts: number;
            lastFailure: string | null;
            /**
             * Format: int64
             * @description Send back with the next action; 409 when stale
             */
            version: number;
        };
        DeliveryProofView: {
            photoAssetIds: string[];
            /** @description Signed links (about 5 minutes) in the same order; empty string when one could not be signed */
            photoUrls: string[];
            recipientName: string | null;
            note: string | null;
            latitude: number | null;
            longitude: number | null;
            /** Format: date-time */
            deliveredAt: string;
            recordedByName: string;
            /** Format: date-time */
            correctedAt: string | null;
            correctedByName: string | null;
            corrections: number;
            /** Format: int64 */
            version: number;
        };
        DeliveryAuditLine: {
            /** @enum {string} */
            action: "TAKE" | "ASSIGN" | "REASSIGN" | "PICKED_UP" | "IN_TRANSIT" | "OUT_FOR_DELIVERY" | "DELIVERED" | "FAILED" | "RETURNED" | "REATTEMPT" | "PROOF_CORRECTED" | "DATA_FIX";
            fromStatus: string;
            toStatus: string;
            actorName: string;
            note: string;
            /** Format: date-time */
            at: string;
        };
        DeliveryDetail: {
            row: components["schemas"]["DeliveryRow"];
            destination: components["schemas"]["DeliveryDestination"];
            items: components["schemas"]["DeliveryItem"][];
            job: components["schemas"]["DeliveryJob"];
            proof: components["schemas"]["DeliveryProofView"] | null;
            audit: components["schemas"]["DeliveryAuditLine"][];
            /** @description The statuses the signed-in staff member may move it to now */
            nextStatuses: string[];
            canManage: boolean;
        };
        DeliveryActionRequest: {
            /** Format: int64 */
            version?: number | null;
            note?: string;
            /** @description The shipment status the screen showed (lower case, for example ready); another person's earlier change answers 409 */
            expectedStatus?: string;
        };
        DeliveryAssignRequest: {
            assigneeId: string;
            /** Format: int64 */
            version?: number | null;
            note?: string;
        };
        DeliveryFailedRequest: {
            reason: string;
            /** Format: int64 */
            version?: number | null;
            /** @description The shipment status the screen showed (lower case) */
            expectedStatus?: string;
        };
        DeliveryProofRequest: {
            photoAssetIds: string[];
            recipientName?: string;
            note?: string;
            /** @description Only when the device had a position; never required, and only together with longitude */
            latitude?: number | null;
            longitude?: number | null;
            /** @description Required to correct a saved proof */
            reason?: string;
            /** Format: int64 */
            version?: number | null;
            /** @description The shipment status the screen showed (lower case) */
            expectedStatus?: string;
        };
        DeliveryUploadRequest: {
            fileName: string;
            /** @enum {string} */
            contentType: "image/jpeg" | "image/png" | "image/webp";
            size: number;
        };
        DeliveryUploadTicket: {
            assetId: string;
            upload: {
                /** @enum {string} */
                method: "PUT" | "POST";
                url: string;
                headers: {
                    [key: string]: string;
                };
            };
        };
        StaffLocaleLabels: {
            en: string;
            fr?: string;
            es?: string;
            ar?: string;
            yo?: string;
        };
        StaffHomeModuleRule: {
            enabled?: boolean;
            minProducts?: number;
            minSellers?: number;
            minUnits?: number;
            unitMinProducts?: number;
            unitMinSellers?: number;
            maxAgeDays?: number;
            weight?: number;
            show?: number;
            /** @enum {string} */
            band?: "hero" | "personal" | "discovery" | "promo" | "brand";
        };
        StaffHomeCaps: {
            /** @default 12 */
            maxModules: number;
            /** @default 3 */
            minModules: number;
            /** @default 2 */
            sellerShare: number;
            /** @default 3 */
            sponsoredPerOrganic: number;
            /** @default 3 */
            poolMultiplier: number;
            /** @default 3 */
            noveltyLoads: number;
            /** @default 0.6 */
            noveltyPenalty: number;
            /** @default 30 */
            visitWindowMinutes: number;
            /** @default 2 */
            hysteresis: number;
            /** @default 10 */
            dealMinPercent: number;
            /** @default 7 */
            navBarSize: number;
        };
        StaffHomeSettings: {
            version: number;
            /** @enum {string|null} */
            dynamic?: "off" | "shadow" | "on" | null;
            /** @enum {string} */
            effectiveDynamic: "off" | "shadow" | "on";
            modules: {
                [key: string]: components["schemas"]["StaffHomeModuleRule"];
            };
            /** @description Module key to the name staff read (never show the key). */
            moduleNames: {
                [key: string]: string;
            };
            caps: components["schemas"]["StaffHomeCaps"];
            departmentLabels: {
                [key: string]: components["schemas"]["StaffLocaleLabels"];
            };
            /** Format: date-time */
            updatedAt?: string;
            updatedBy?: string;
        };
        StaffHomeSettingsSave: {
            expectedVersion: number;
            /** @enum {string|null} */
            dynamic: "off" | "shadow" | "on" | null;
            modules: {
                [key: string]: components["schemas"]["StaffHomeModuleRule"];
            };
            caps: components["schemas"]["StaffHomeCaps"];
            departmentLabels: {
                [key: string]: components["schemas"]["StaffLocaleLabels"];
            };
            reason: string;
        };
        StaffHomeSettingsVersion: {
            version: number;
            reason: string;
            changedBy: string;
            /** Format: date-time */
            changedAt: string;
            revertOf?: number | null;
            changes: {
                field: string;
                from: unknown;
                to: unknown;
            }[];
        };
        StaffHomeCommunity: {
            key: string;
            labels: components["schemas"]["StaffLocaleLabels"];
            aliases: string[];
            imageUrl?: string | null;
            /** @description False when the editorial image fails the real-photo check (then the top product photo is used). */
            imageAccepted?: boolean;
            eligibleProducts?: number;
            sellers?: number;
            /** @description Above the thresholds now */
            visible?: boolean;
        };
        StaffHomeCommunityWrite: {
            labels: components["schemas"]["StaffLocaleLabels"];
            aliases?: string[];
            imageUrl?: string | null;
            reason: string;
        };
        StaffHomeCommunities: {
            registered: components["schemas"]["StaffHomeCommunity"][];
            unregistered: {
                value: string;
                eligibleProducts: number;
            }[];
        };
        StaffHomePreview: {
            /** Format: date-time */
            asOf: string;
            locale: string;
            catalog: string;
            seed: string;
            deliverTo?: {
                zip?: string;
                city?: string;
                state?: string;
            };
            /** @description Same shape as `HomeBlock` of gateway-bff.yaml. */
            blocks: {
                [key: string]: unknown;
            }[];
            decisions: components["schemas"]["StaffHomeDecision"][];
            /** @description The season window active at asOf and the modules it boosted. */
            season?: {
                name?: string;
                /** Format: date-time */
                startsAt?: string;
                /** Format: date-time */
                endsAt?: string;
                boosted?: string[];
            } | null;
        };
        StaffHomeDecision: {
            module: string;
            label: string;
            shown: boolean;
            order?: number;
            /** @enum {string} */
            reason: "shown" | "disabled-by-staff" | "not-enough-products" | "not-enough-sellers" | "not-fresh-enough" | "not-enough-departments" | "no-shopper-signal" | "nothing-to-show" | "sponsored-cap" | "page-full";
            detail: string;
            have?: number;
            need?: number;
            units?: string[];
            pool?: number;
            picked?: number;
            band?: string;
            /** @description A staff placement won this slot over the automatic module */
            pinned?: boolean;
            /** @description Anchor of the rule row in Home settings. */
            editRule?: string;
        };
        /** @description Why the change is made; recorded in the audit trail with the person's name */
        StaffTaxonomyReason: string;
        StaffBrandScope: {
            /** Format: uuid */
            nodeId: string;
            /** @description Department, category or product type as a path, e.g. Fashion › Women */
            path: string;
            /** @enum {string} */
            level: "DEPARTMENT" | "CATEGORY" | "PRODUCT_TYPE";
        };
        StaffBrand: {
            /** Format: uuid */
            id: string;
            name: string;
            /** @enum {string} */
            status: "APPROVED" | "PENDING" | "REJECTED" | "MERGED_INTO" | "RETIRED";
            /** Format: uuid */
            mergedIntoId: string | null;
            mergedIntoName: string | null;
            /** @description The seller who typed it in; null for brands staff listed */
            createdByName: string | null;
            /** Format: date-time */
            createdAt: string;
            /** Format: date-time */
            updatedAt: string;
            /**
             * Format: int64
             * @description Send as If-Match when changing it
             */
            version: number;
            /** @description Internal id of the staff member; the audit trail names people */
            decidedBy: string | null;
            /** Format: date-time */
            decidedAt: string | null;
            decisionReason: string | null;
            /**
             * Format: int64
             * @description Listings that hold the brand
             */
            products: number;
            /**
             * Format: int64
             * @description Distinct sellers behind them
             */
            sellers: number;
            scope: components["schemas"]["StaffBrandScope"][];
            /** @description For a pending brand a seller typed in: close names it may duplicate (possible duplicate of ...); empty otherwise */
            similarNames?: string[];
        };
        StaffBrandList: {
            brands: components["schemas"]["StaffBrand"][];
            /** Format: int64 */
            total: number;
            /** @description Brands per status */
            counts: {
                [key: string]: number;
            };
            canEdit: boolean;
        };
        StaffBrandCreateBody: {
            name: string;
            /** @description Departments, categories or product types it applies to */
            scope: string[];
            reason: string;
        };
        StaffBrandBulkBody: {
            names?: string[];
            /** @description A pasted list, split on new lines, commas and semicolons */
            text?: string;
            scope: string[];
            reason: string;
        };
        StaffBrandBulkResult: {
            results: {
                name: string;
                /** @enum {string} */
                outcome: "CREATED" | "EXISTS" | "INVALID";
                /** Format: uuid */
                brandId: string | null;
                message: string | null;
            }[];
            created: number;
            existing: number;
            invalid: number;
        };
        StaffBrandUpdateBody: {
            name?: string;
            scope?: string[];
            reason: string;
        };
        StaffBrandMergeBody: {
            /**
             * Format: uuid
             * @description An approved brand to merge into
             */
            targetId: string;
            reason: string;
        };
        StaffTaxonomyReasonBody: {
            reason: components["schemas"]["StaffTaxonomyReason"];
        };
        /** @enum {string} */
        StaffTaxonomyIdentifierRule: "GTIN" | "ISBN";
        /** @enum {string} */
        StaffTaxonomyLevel: "DEPARTMENT" | "CATEGORY" | "PRODUCT_TYPE";
        StaffTaxonomyNode: {
            /** Format: uuid */
            id: string;
            /** Format: uuid */
            parentId: string | null;
            /**
             * @description Stable machine code
             * @example fashion-women-dresses
             */
            code: string;
            name: string;
            level: components["schemas"]["StaffTaxonomyLevel"];
            /** @description The product-type schema a product-type node uses */
            productType: string | null;
            productTypeLabel: string | null;
            /** @example Fashion › Women › Dresses */
            path: string;
            position: number;
            /** @description False once retired */
            active: boolean;
            /** Format: date-time */
            retiredAt: string | null;
            retiredReason: string | null;
            /**
             * Format: int64
             * @description Send as If-Match when changing the node
             */
            version: number;
            /**
             * Format: int64
             * @description Products directly on the node
             */
            productCount: number;
            /**
             * Format: int64
             * @description Products on the node and everything under it
             */
            subtreeProductCount: number;
            childCount: number;
        };
        StaffTaxonomyNodes: {
            items: components["schemas"]["StaffTaxonomyNode"][];
        };
        StaffTaxonomyTree: {
            nodes: components["schemas"]["StaffTaxonomyNode"][];
            /** Format: int64 */
            pendingRequests: number;
            /** @description The caller may change the tree (module catalog EDIT) */
            canEdit: boolean;
            /** @description The caller may approve and reject category requests (module catalog APPROVE) */
            canDecide: boolean;
        };
        /** @description What a product type implies for the seller's form and upload template */
        StaffTaxonomyTraits: {
            food?: boolean;
            /** @description Only food can be perishable */
            perishable?: boolean;
            regulated?: boolean;
            preorder?: boolean;
            /**
             * @description Marks the product type as sized: sellers attach size charts they write and write their own size labels (the
             *     size variation then allows custom values). Absent on a PATCH leaves it as it is; `{enabled: false}` switches
             *     it off; otherwise the fields sent change and the others keep their value.
             */
            sizing?: components["schemas"]["StaffTaxonomySizing"] | null;
        };
        StaffTaxonomySizing: {
            /**
             * @description false switches sizing off (PATCH)
             * @default true
             */
            enabled: boolean;
            /** @description A listing needs a size chart whose rows cover every size it sells */
            sizeChartRequired?: boolean;
            /** @description The variation dimension that holds the size; default Size */
            sizeDimension?: string;
            /** @description The whole list of measurement columns the seller's chart editor and bulk template pre-fill (bust, waist, hip; foot length) */
            suggestedMeasurements?: {
                /** @description Derived from the label when absent */
                key?: string;
                label: string;
                /** @enum {string|null} */
                unit?: "CM" | "IN" | null;
                /** @description One line telling the seller how to measure it */
                help?: string | null;
            }[];
        };
        StaffTaxonomyTheme: {
            name: string;
            dimensions: {
                name: string;
                /** @description The category's values: the only allowed ones, or suggestions when allowCustomValues */
                options: string[];
                /**
                 * @description Sellers may write values of their own (sizes such as UK 12, colours such as Indigo adire)
                 * @default false
                 */
                allowCustomValues: boolean;
            }[];
        };
        /** @description One detail a product type asks sellers for. `applies` false keeps the definition but stops asking (brand is just an attribute; a Books type has none). */
        StaffTaxonomyAttribute: {
            key: string;
            label: string;
            /** @enum {string} */
            kind: "TEXT" | "MULTILINE" | "ENUM" | "NUMBER" | "BRAND";
            /** @description The allowed values of a choice (ENUM); empty for other kinds */
            options?: string[];
            /** @description The units of a NUMBER; the first is the default */
            units?: string[];
            required?: boolean;
            /**
             * @description Where the seller's form shows it; FOOD needs the food trait and REGULATED the regulated trait
             * @enum {string}
             */
            section?: "DETAILS" | "FOOD" | "REGULATED";
            help?: string | null;
            /** @default true */
            applies: boolean;
            /** @description Read-only echo of kind MULTILINE */
            multiline?: boolean;
        };
        StaffTaxonomyTypeUse: {
            /** Format: uuid */
            nodeId: string;
            path: string;
            active: boolean;
        };
        StaffTaxonomyProductType: {
            code: string;
            label: string;
            identifierRule: components["schemas"]["StaffTaxonomyIdentifierRule"];
            traits: components["schemas"]["StaffTaxonomyTraits"];
            attributes: components["schemas"]["StaffTaxonomyAttribute"][];
            /** @description Variation options (Size × Color…); copied when a type is created */
            themes: {
                [key: string]: unknown;
            }[];
            /**
             * Format: int64
             * @description Send as If-Match when editing the schema
             */
            version: number;
            /** Format: date-time */
            updatedAt?: string | null;
            /** Format: int64 */
            productCount: number;
            usedBy: components["schemas"]["StaffTaxonomyTypeUse"][];
            canEdit?: boolean;
        };
        StaffTaxonomyProductTypes: {
            items: components["schemas"]["StaffTaxonomyProductType"][];
            canEdit: boolean;
        };
        StaffTaxonomyNewProductType: {
            /** @description Derived from the label when blank */
            code?: string;
            label?: string;
            identifierRule: components["schemas"]["StaffTaxonomyIdentifierRule"];
            traits?: components["schemas"]["StaffTaxonomyTraits"];
            attributes?: components["schemas"]["StaffTaxonomyAttribute"][];
            /** @description The product type whose variation options are copied; default the placeholder type */
            basedOn?: string;
        };
        StaffTaxonomyCreateNode: {
            level: components["schemas"]["StaffTaxonomyLevel"];
            /**
             * Format: uuid
             * @description Required for categories (a department) and product types (a category)
             */
            parentId?: string;
            name: string;
            /** @description Derived from the path when blank */
            code?: string;
            /** @description The existing schema of a product-type node (or newProductType) */
            productType?: string;
            newProductType?: components["schemas"]["StaffTaxonomyNewProductType"];
            reason: components["schemas"]["StaffTaxonomyReason"];
        };
        StaffTaxonomyAuditItem: {
            /** Format: uuid */
            id: string;
            /** Format: date-time */
            at: string;
            /** @description Who made the change, by name */
            actorName: string;
            /** @example NODE_RENAMED */
            action: string;
            /** @example Renamed */
            actionLabel: string;
            /** @enum {string} */
            subjectKind: "NODE" | "PRODUCT_TYPE" | "REQUEST";
            /** @description The path, product-type label or request as it read at the time */
            subjectLabel: string;
            reason: string;
            /** @description What changed, in a line */
            summary: string;
        };
        StaffTaxonomyAudit: {
            items: components["schemas"]["StaffTaxonomyAuditItem"][];
        };
        StaffCategoryApprovalChoice: {
            /**
             * Format: uuid
             * @description A department (a category is created for it) or a category
             */
            parentCategoryId: string;
            /** @description The category created under a department; defaults to the requested name */
            categoryName?: string;
            /** @description An existing product type, or `__new__` to create one */
            productType: string;
            /** @description With `__new__`, the product type whose details, identifier rule and traits it starts from */
            basedOn?: string;
            note?: string;
        };
        StaffCategoryApprovalPlan: {
            nodes: {
                level: components["schemas"]["StaffTaxonomyLevel"];
                name: string;
                path: string;
                /** @description False when the category already exists and is reused */
                created: boolean;
            }[];
            productType: {
                code: string;
                label: string;
                created: boolean;
                attributeCount: number;
            };
            /**
             * Format: int64
             * @description Products waiting on the request that move into listing review
             */
            productsMoving: number;
        };
        RunDispatchList: {
            items: components["schemas"]["RunDispatch"][];
            /** @description The caller may plan a run and move it by hand */
            canManage: boolean;
        };
        /** @description A delivery run in dispatch (S264) */
        RunDispatch: {
            runId: string;
            /** @example Bastrop */
            town: string;
            /** @example TX */
            state: string;
            /** @example America/Chicago */
            timeZone: string;
            /** Format: date */
            serviceDate: string;
            /** Format: date-time */
            windowStart: string;
            /** Format: date-time */
            windowEnd: string;
            /**
             * Format: date-time
             * @description When the driver collects from the sellers
             */
            sellerPickupAt: string | null;
            /** @enum {string} */
            dropMode: "DOORSTEP" | "PICKUP_POINT";
            pickupPoint: components["schemas"]["RunPickupPoint"] | null;
            /**
             * @description Dispatch status: PENDING = not planned (see planError)
             * @enum {string}
             */
            status: "PENDING" | "PLANNED" | "CANCELLED";
            /**
             * @description The run's lifecycle in delivery-runs; null when it could not be read
             * @enum {string|null}
             */
            runStatus: "CONFIRMED" | "COLLECTING" | "OUT_FOR_DELIVERY" | "COMPLETED" | "CANCELLED" | null;
            /** @description Why the routes could not be planned */
            planError: string | null;
            /** Format: date-time */
            plannedAt: string | null;
            progress: components["schemas"]["RunDispatchProgress"];
            /** @description The run's orders per stage from the drivers' shipment events (detail only; null when delivery-runs could not be read) */
            orders: components["schemas"]["RunOrderProgress"] | null;
            routes: components["schemas"]["RunDispatchRoute"][];
            canManage: boolean;
        };
        RunPickupPoint: {
            name: string;
            line1: string;
            city: string;
            state: string;
            postalCode: string;
            hours: string;
            notes: string;
        };
        /** @description What has happened on the run's routes (bags are one seller's package of an order) */
        RunDispatchProgress: {
            orders: number;
            bags: number;
            pickupStops: number;
            pickupsDone: number;
            bagsCollected: number;
            dropStops: number;
            dropsDone: number;
            dropsFailed: number;
            bagsDelivered: number;
            /** @description Run shipments waiting for a route */
            unrouted: number;
        };
        /** @description Orders on the run per stage (from orders-service shipment events) */
        RunOrderProgress: {
            orders: number;
            pending: number;
            collected: number;
            outForDelivery: number;
            failed: number;
            delivered: number;
            returned: number;
            /** Format: date-time */
            lastDeliveredAt: string | null;
        };
        RunDispatchRoute: {
            id: string;
            name: string;
            /** @enum {string} */
            status: "PLANNED" | "ASSIGNED" | "IN_PROGRESS" | "COMPLETED" | "CANCELLED";
            driverId: string | null;
            /** @description The driver's name (Unknown driver when identity cannot name them); null without a driver */
            driverName: string | null;
            vehicleId: string | null;
            blocked: boolean;
            packages: number;
            bagsCollected: number;
            bagsDelivered: number;
            pickupStops: number;
            pickupsDone: number;
            dropStops: number;
            dropsDone: number;
            dropsFailed: number;
            /** @description In visiting order; empty in the list of runs */
            stops: components["schemas"]["RunDispatchStop"][];
        };
        RunDispatchStop: {
            id: string;
            sequence: number;
            /** @enum {string} */
            kind: "PICKUP" | "DROPOFF";
            name: string;
            /** @enum {string} */
            status: "PENDING" | "ARRIVED" | "DONE" | "FAILED" | "RETRY" | "SKIPPED" | "REASSIGNED" | "CANCELLED";
            orderNumber: string | null;
            /** @description The pickup point of a pickup-point run */
            addressLine: string | null;
            /** @description The customer's code is needed */
            handoverRequired: boolean;
            note: string | null;
        };
        RunAdvanceRequest: {
            /** @enum {string} */
            to: "COLLECTING" | "OUT_FOR_DELIVERY" | "COMPLETED";
        };
        IdentityTokenInspectionRequest: {
            /** @description The JWT to inspect */
            token: string;
        };
        IdentityTokenInspection: {
            /** @description The text is a signed JWT */
            wellFormed: boolean;
            header?: {
                [key: string]: unknown;
            };
            claims?: {
                [key: string]: unknown;
            };
            scopes?: string[];
            keyId?: string | null;
            /** Format: date-time */
            issuedAt?: string | null;
            /** Format: date-time */
            expiresAt?: string | null;
            expired?: boolean | null;
            /** @description The signature verifies against a key identity publishes */
            signatureValid: boolean;
            issuerValid: boolean;
            /** @description Well formed, signature and issuer valid, and not expired */
            valid: boolean;
            problems: string[];
        };
        AccessPermission: {
            /** @description For example `refunds:issue` */
            key: string;
            /** @description The catalogue group the permission belongs to (orders, delivery, access, ...) */
            module: string;
            /** @description What the permission lets someone do, in plain words */
            description: string;
        };
        AccessPermissionList: {
            items: components["schemas"]["AccessPermission"][];
        };
        AccessRole: {
            /** @description For example `platform.finance` */
            key: string;
            portal: string;
            name: string;
            description: string;
            permissions: string[];
            permissionCount: number;
        };
        AccessRoleList: {
            portal: string;
            items: components["schemas"]["AccessRole"][];
            canAdmin: boolean;
        };
        AccessRoleMember: {
            id: string;
            name: string;
            email: string;
            enabled: boolean;
            /** @description Market codes the role is limited to for this person (empty = everywhere) */
            markets: string[];
        };
        AccessRoleMembers: {
            role: string;
            items: components["schemas"]["AccessRoleMember"][];
            /**
             * Format: int64
             * @description People who hold the role
             */
            total: number;
            page: number;
            size: number;
        };
        AccessChangeRequest: {
            /** @description Kept in the access change log */
            reason: string;
        };
        AccessPersonRole: {
            key: string;
            name: string;
        };
        AccessPerson: {
            id: string;
            name: string;
            email: string;
            enabled: boolean;
            principalType: string;
            roles: components["schemas"]["AccessPersonRole"][];
            /** @description Permissions granted to the person directly, apart from any role */
            directGrants: string[];
            /** @description Everything the person can do now (roles plus direct grants) */
            effectivePermissions: string[];
            roleMarkets?: {
                [key: string]: string[];
            };
        };
        AccessPersonPage: {
            items: components["schemas"]["AccessPerson"][];
            /** Format: int64 */
            total: number;
            page: number;
            size: number;
        };
        LedgerSummaryRow: {
            code: string;
            title: string;
            currency: string;
            /** Format: int64 */
            debitsMinor: number;
            /** Format: int64 */
            creditsMinor: number;
            /**
             * Format: int64
             * @description The movement on the account's normal side (money in for revenue, owed for a liability)
             */
            netMinor: number;
        };
        LedgerSummary: {
            from: string;
            to: string;
            currency: string;
            /** @description What customers paid in the period (only the journals where their money arrives) and where every dollar of it went. The two sides come from the same journals, so the difference is a check that should be zero. */
            collected: {
                currency: string;
                /**
                 * Format: int64
                 * @description Received in Stripe after fees + Stripe fees + store credit used
                 */
                grossMinor: number;
                /** Format: int64 */
                receivedMinor: number;
                /** Format: int64 */
                feesMinor: number;
                /** Format: int64 */
                creditUsedMinor: number;
                allocation: {
                    code: string;
                    label: string;
                    /** @enum {string} */
                    group: "earned" | "delivery" | "others" | "fees";
                    /** Format: int64 */
                    amountMinor: number;
                }[];
                /** Format: int64 */
                allocatedMinor: number;
                /**
                 * Format: int64
                 * @description grossMinor minus allocatedMinor; zero when the ledger is consistent
                 */
                differenceMinor: number;
                /** @description True when the period also has money in another currency (not counted here) */
                otherCurrencies: boolean;
            };
            moneyIn: components["schemas"]["LedgerSummaryRow"][];
            bySource: {
                /** @enum {string} */
                key: "own" | "sellers" | "delivery" | "subscriptions";
                label: string;
                currency: string;
                /** Format: int64 */
                netMinor: number;
            }[];
            heldForOthers: components["schemas"]["LedgerSummaryRow"][];
            costs: components["schemas"]["LedgerSummaryRow"][];
            cash: components["schemas"]["LedgerSummaryRow"][];
            note: string;
        };
        LedgerLine: {
            journalId: string;
            /** Format: date-time */
            occurredAt: string;
            type: string;
            description?: string;
            orderId?: string;
            /** @description The order number; empty when the line has no order */
            orderNumber?: string;
            /** @description Opens the order's sheet in this console */
            orderHref?: string;
            stripeRef?: string;
            /** @description Stripe dashboard page of stripeRef; empty when there is none or it is not a Stripe address */
            stripeUrl?: string;
            accountCode: string;
            /** @description The account in words, with the store for seller accounts */
            account: string;
            /** Format: int64 */
            debitMinor: number;
            /** Format: int64 */
            creditMinor: number;
            currency: string;
            orgId?: string;
            /** @description The store the line is about; Unknown seller when it cannot be named; empty when none */
            seller?: string;
        };
        LedgerLines: {
            items: components["schemas"]["LedgerLine"][];
            /** Format: int64 */
            total: number;
            page: number;
            size: number;
            from: string;
            to: string;
        };
        AiSpendToday: {
            /**
             * Format: date
             * @description The UTC day
             */
            day: string;
            /**
             * Format: int64
             * @description The daily cap in force for the whole gateway in micro-dollars; 0 is AI off
             */
            capMicros: number;
            /**
             * Format: int64
             * @description One caller's daily share in micro-dollars; 0 is unlimited
             */
            callerCapMicros: number;
            /**
             * Format: int64
             * @description Estimated model cost so far today
             */
            spentMicros: number;
            /** Format: int64 */
            calls: number;
            /** Format: int64 */
            tokens: number;
            /** @description False when no model call was recorded today: the zero is nothing recorded, not an estimate */
            hasData: boolean;
            /**
             * Format: date-time
             * @description The next UTC midnight
             */
            resetsAt: string;
            byFeature: components["schemas"]["AiSpendFeature"][];
        };
        PictureKnobs: {
            /** @description Pictures a listing needs before it can be published (0: none needed) */
            minImages: number;
            /** @description The longest side of the main picture, in pixels (the zoom rule) */
            minLongSidePx: number;
            /** @description The shortest side of every picture, in pixels */
            minShortSidePx: number;
            /** @description One file's size cap (the platform ceiling of 20 MB always applies) */
            maxMegabytes: number;
            /** @description Ask for a plain white background and a product that fills the frame (main picture) */
            checkBackground: boolean;
            /** @description Warn about very wide or very tall pictures */
            checkAspect: boolean;
            /** @description Hold pictures that carry text, logos or watermarks for review */
            checkTextOverlay: boolean;
            /** @description Home, rails and search show only products with a real photo */
            requireRealPhotoForStorefront: boolean;
            /** @description A page without a real photo is not offered as a match to sellers */
            requirePhotoForMatching: boolean;
            /** @description A stand-in image counts as a real photo */
            allowPlaceholders: boolean;
        };
        /** @description Knobs changed on top of the profile; an absent key keeps the profile's value */
        PictureOverrides: {
            minImages?: number;
            minLongSidePx?: number;
            minShortSidePx?: number;
            maxMegabytes?: number;
            checkBackground?: boolean;
            checkAspect?: boolean;
            checkTextOverlay?: boolean;
            requireRealPhotoForStorefront?: boolean;
            requirePhotoForMatching?: boolean;
            allowPlaceholders?: boolean;
        };
        PictureRules: {
            /** @enum {string} */
            profile: "strict" | "startup" | "testing";
            knobs: components["schemas"]["PictureKnobs"];
            /** @description Names of the knobs staff changed on top of the profile */
            overridden: string[];
            /** @description Accepted image types under every profile; SVG, HTML and executables are never accepted */
            formats: ("image/jpeg" | "image/png" | "image/webp" | "image/avif")[];
            /**
             * Format: int64
             * @description The stored version; 0 while the environment default is in force
             */
            version: number;
            /** @description The rule in plain words, for messages ("at least 1 photo, at least 500 px on the longest side, ...") */
            summary?: string;
            /** @description Any rule is looser than the strict standard */
            relaxed?: boolean;
        };
        PictureRulesChange: {
            /** Format: int64 */
            version: number;
            /** @enum {string|null} */
            previousProfile?: "strict" | "startup" | "testing" | null;
            /** @enum {string} */
            profile: "strict" | "startup" | "testing";
            overridden: string[];
            /** @description Who saved it, by name */
            changedBy: string;
            /** Format: date-time */
            changedAt: string;
            reason: string;
        };
        PictureRulesView: {
            rules: components["schemas"]["PictureRules"];
            overrides: components["schemas"]["PictureOverrides"];
            /** @description Who saved the rules in force, by name; absent while the environment default is in force */
            updatedBy?: string | null;
            /** Format: date-time */
            updatedAt?: string | null;
            /** @description The caller holds catalog:picture-rules.manage */
            canChange: boolean;
            /**
             * @description The profile this environment starts on (local and dev testing, uat and prod startup)
             * @enum {string}
             */
            environmentDefault: "strict" | "startup" | "testing";
            /** @description Any rule is looser than the strict standard: the console shows a warning */
            relaxed: boolean;
            /** @description The default knobs of every profile, for the comparison table */
            profiles: components["schemas"]["PictureRules"][];
            /** @description Newest first */
            history: components["schemas"]["PictureRulesChange"][];
        };
        PictureRulesUpdate: {
            /** @enum {string} */
            profile: "strict" | "startup" | "testing";
            overrides?: components["schemas"]["PictureOverrides"];
            /** @description Why: logged with the person's name */
            reason: string;
        };
        AiSpendCap: {
            /**
             * Format: int64
             * @description The cap in force in micro-dollars per UTC day (1,000,000 = USD 1); 0 is AI off
             */
            capMicros: number;
            /**
             * @description default until a value is saved
             * @enum {string}
             */
            source: "default" | "saved";
            /**
             * Format: int64
             * @description The deployment default (AI_GLOBAL_DAILY_COST_USD), used until a value is saved
             */
            defaultMicros: number;
            /**
             * Format: int64
             * @description The hard ceiling (AI_GLOBAL_DAILY_COST_MAX_USD) no saved value can exceed
             */
            ceilingMicros: number;
            /**
             * Format: int64
             * @description The saved value's version (0 while the default is in force): the ETag and the next If-Match
             */
            version: number;
            /** @description Who saved the value in force, by name; absent while the default is in force */
            changedByName?: string;
            /** Format: date-time */
            changedAt?: string;
            reason?: string;
            /**
             * Format: date
             * @description The UTC day
             */
            day: string;
            /**
             * Format: int64
             * @description Spent so far today: the figure the cap is checked against
             */
            spentMicros: number;
            /**
             * Format: int64
             * @description The cap minus spent, never below 0
             */
            remainingMicros: number;
            /**
             * Format: date-time
             * @description The next UTC midnight
             */
            resetsAt: string;
            /** @description The staff member holds ai:cap.manage */
            canChange: boolean;
            /** @description Newest first */
            history: components["schemas"]["AiSpendCapChange"][];
        };
        AiSpendCapChange: {
            /** Format: int64 */
            version: number;
            /**
             * Format: int64
             * @description The cap before; null when the value before was the deployment default
             */
            previousMicros?: number | null;
            previousWasDefault: boolean;
            /** Format: int64 */
            newMicros: number;
            changedByName: string;
            /** Format: date-time */
            changedAt: string;
            reason: string;
        };
        AiSpendCapRequest: {
            /**
             * Format: int64
             * @description The new cap in micro-dollars: whole cents (multiples of 10000), 0 for AI off, up to the ceiling
             */
            capMicros: number;
            reason: string;
        };
        AiSpendFeature: {
            feature: string;
            /** @description The feature named for people */
            label: string;
            /** Format: int64 */
            calls: number;
            /** Format: int64 */
            tokens: number;
            /** Format: int64 */
            costMicros: number;
        };
        AccessModuleMatrix: {
            portal: string;
            /** @description The levels in order, lowest first */
            levels: ("none" | "view" | "edit" | "approve" | "full")[];
            roles: components["schemas"]["AccessModuleRole"][];
            modules: components["schemas"]["AccessModuleRow"][];
            locked: components["schemas"]["AccessModuleLock"][];
            canAdmin: boolean;
        };
        AccessModuleRole: {
            key: string;
            name: string;
        };
        AccessModuleRow: {
            key: string;
            label: string;
            /** @description Level by role key; a role with no entry has none */
            levels: {
                [key: string]: "none" | "view" | "edit" | "approve" | "full";
            };
        };
        AccessModuleLock: {
            role: string;
            module: string;
            /** @enum {string} */
            minimum: "edit";
        };
        AccessModuleChange: {
            /** @enum {string} */
            level: "none" | "view" | "edit" | "approve" | "full";
            /** @description Kept in the access change log */
            reason: string;
        };
        AccessModuleCell: {
            portal: string;
            module: string;
            role: string;
            /** @enum {string} */
            level: "none" | "view" | "edit" | "approve" | "full";
        };
        AccessLogEntry: {
            id: string;
            /** Format: date-time */
            at: string;
            /** @description Who made the change */
            actorName: string;
            action: string;
            actionLabel: string;
            /** @description The person it was done to (empty when it was done to a role) */
            targetName: string;
            role: string;
            roleName?: string;
            /** @description What was granted or removed (a permission or role key) */
            subject: string;
            detail: string;
        };
        AccessLogPage: {
            items: components["schemas"]["AccessLogEntry"][];
            page: number;
            size: number;
            /**
             * Format: int64
             * @description Entries that match the filter
             */
            total: number;
        };
        StaffInviteRequest: {
            firstName: string;
            lastName: string;
            /**
             * Format: email
             * @description Work email; identity may limit it to the staff domains
             */
            email: string;
            /** @description The main platform (staff) role */
            roleKey: string;
            /** @description More platform roles granted with roleKey when the invitation is accepted */
            roleKeys?: string[];
            /** @description Kept in the access change log */
            reason: string;
        };
        StaffInvitation: {
            /**
             * Format: uuid
             * @description Opaque key for resend and revoke; never shown
             */
            id: string;
            name: string;
            firstName: string;
            lastName: string;
            email: string;
            roleKey: string;
            roleName: string;
            /** @enum {string} */
            status: "PENDING" | "EXPIRED";
            reason: string;
            /** @description Who invited (a name) */
            invitedByName: string;
            /** Format: date-time */
            createdAt: string;
            /** Format: date-time */
            expiresAt: string;
            /** Format: date-time */
            lastSentAt: string;
            sendCount: number;
        };
        StaffInvitationPage: {
            items: components["schemas"]["StaffInvitation"][];
            /** Format: int64 */
            total: number;
            page: number;
            size: number;
            /** @description The caller may invite, resend and revoke */
            canAdmin: boolean;
        };
        StaffInvitationToken: {
            /** @description The single-use token from the link (after `#token=`) */
            token: string;
        };
        StaffInvitationPreview: {
            firstName: string;
            lastName: string;
            name: string;
            email: string;
            roleName: string;
            /** @enum {string} */
            status: "PENDING" | "ACCEPTED" | "REVOKED" | "EXPIRED";
            /** Format: date-time */
            expiresAt: string;
        };
        StaffInvitationAccept: {
            token: string;
            password: string;
            confirmPassword: string;
            /** @description Optional; can be added later */
            phone?: string;
            phoneRegion?: string;
        };
        StaffInvitationAccepted: {
            email: string;
            roleName: string;
        };
        IdentityDocuments: {
            discovery: {
                [key: string]: unknown;
            };
            jwks: {
                [key: string]: unknown;
            };
        };
        /** @description What the plan lets an organisation do (read from `limits`). A capability that is off is not offered to the plan's members. */
        StaffPlanEntitlements: {
            /**
             * Format: int64
             * @description The most live listings; null = unlimited
             */
            listings: number | null;
            listingsUnlimited: boolean;
            aiListingWriter: boolean;
            /**
             * @description NONE = Lola and AI writer are disabled
             * @enum {string}
             */
            lolaTier: "NONE" | "ESSENTIALS" | "GROWTH" | "PRO";
            lolaDailyMessages: number;
            aiWriterDailyDrafts: number;
            bulkUpload: boolean;
            imageLibrary: boolean;
            coupons: boolean;
            absorbStripeFees: boolean;
        };
        StaffPlanVersionPrice: {
            /** @enum {string} */
            cadence: "MONTHLY" | "QUARTERLY" | "ANNUAL";
            /** Format: int64 */
            amountCents: number;
        };
        StaffPlanVersion: {
            version: number;
            /** @enum {string} */
            status: "DRAFT" | "PUBLISHED" | "SUPERSEDED";
            trialDays: number;
            note?: string | null;
            createdBy?: string | null;
            /** Format: date-time */
            createdAt?: string | null;
            /** Format: date-time */
            publishedAt?: string | null;
            /** Format: int64 */
            subscribers: number;
            prices: components["schemas"]["StaffPlanVersionPrice"][];
        };
        /** @description A plan AfroTransact owns; prices are those of the current version (0 before the first publish). */
        StaffPlan: {
            code: string;
            /** @enum {string} */
            kind: "SELLER" | "PROVIDER";
            name: string;
            tagline?: string | null;
            features: string[];
            /** @description The plan's settings. `listings` (a number or `unlimited`), `bulkUpload`, `imageLibrary`, `coupons`, `absorbStripeFees` (`true`/`false`), and `lolaTier` (`NONE`, `ESSENTIALS`, `GROWTH`, `PRO`) are the capabilities the platform enforces; any other key is shown as plan information. The plan's `features` list is derived from them (only what the plan allows is listed), whatever is sent. Charge terms are the keys `chargeFreeMonths` (months free first), `chargeThen` (`CHARGE`, `CHARGE_WHEN`: start charging once the condition is met, `WAIVE_WHILE`: free while it holds), `chargeMatch` (`ALL`/`ANY`), `chargeClauses` (`METRIC:amount,…` with METRIC one of GROSS_SALES (cents), COMPLETED_ORDERS, COMPLETED_BOOKINGS, ACTIVE_LISTINGS) and `chargeWindowMonths` (sales and orders counted over the last N months). */
            limits?: {
                [key: string]: string;
            };
            entitlements?: components["schemas"]["StaffPlanEntitlements"];
            /** @description What the plan charges, in words (free months and conditions), from its charge* limits */
            chargeTerms?: string;
            /** @enum {string} */
            visibility: "PUBLIC" | "HIDDEN" | "INVITE_ONLY";
            /** @enum {string} */
            status: "DRAFT" | "ACTIVE" | "RETIRED";
            sortOrder?: number;
            currentVersion: number;
            /** Format: int64 */
            monthlyCents: number;
            /** Format: int64 */
            quarterlyCents: number;
            /** Format: int64 */
            annualCents: number;
            trialDays: number;
            /**
             * Format: int64
             * @description Send back as expectedVersion to edit the metadata
             */
            rowVersion: number;
            /** Format: int64 */
            subscribers: number;
            invites: string[];
            versions: components["schemas"]["StaffPlanVersion"][];
        };
        /** @description A version's price per cadence in cents and its default trial. */
        StaffPlanPrices: {
            /** Format: int64 */
            monthlyCents?: number;
            /** Format: int64 */
            quarterlyCents?: number;
            /** Format: int64 */
            annualCents?: number;
            trialDays?: number;
            note?: string | null;
        };
        StaffCreatePlanRequest: {
            code: string;
            /** @enum {string} */
            kind: "SELLER" | "PROVIDER";
            name: string;
            tagline?: string | null;
            features?: string[];
            limits?: {
                [key: string]: string;
            };
            /** @enum {string} */
            visibility?: "PUBLIC" | "HIDDEN" | "INVITE_ONLY";
            sortOrder?: number;
            prices?: components["schemas"]["StaffPlanPrices"];
        };
        StaffUpdatePlanRequest: {
            name: string;
            tagline?: string | null;
            features?: string[];
            limits?: {
                [key: string]: string;
            };
            /** @enum {string} */
            visibility?: "PUBLIC" | "HIDDEN" | "INVITE_ONLY";
            sortOrder?: number;
            /** Format: int64 */
            expectedVersion: number;
        };
        StaffPlanInvitesRequest: {
            orgIds: string[];
        };
        StaffPlanMigrationRow: {
            orgId: string;
            orgName?: string | null;
            fromVersion: number;
            /** @enum {string} */
            cadence: "MONTHLY" | "QUARTERLY" | "ANNUAL";
            /** Format: int64 */
            fromCents: number;
            /** Format: int64 */
            toCents: number;
            status: string;
            /**
             * Format: date-time
             * @description Their next renewal, when the new price first applies
             */
            effectiveAt?: string | null;
        };
        StaffPlanMigrationPreview: {
            planCode: string;
            toVersion: number;
            rows: components["schemas"]["StaffPlanMigrationRow"][];
        };
        StaffPlanMigrationRequest: {
            /** @description Empty or missing = every subscriber in the preview */
            orgIds?: string[];
        };
        StaffPlanMigrationResult: {
            planCode: string;
            toVersion: number;
            migrated: string[];
            failed: {
                orgId: string;
                error?: string | null;
            }[];
        };
        StaffTrialCampaign: {
            /** Format: uuid */
            id: string;
            name: string;
            promoCode?: string | null;
            trialDays: number;
            /** Format: date-time */
            signupFrom?: string | null;
            /** Format: date-time */
            signupTo?: string | null;
            /** @enum {string|null} */
            kind?: "SELLER" | "PROVIDER" | null;
            eligiblePlans: string[];
            maxRedemptions?: number | null;
            redemptions: number;
            /** @enum {string} */
            status: "ACTIVE" | "PAUSED" | "ENDED";
            /** @enum {string} */
            targetType?: "GENERIC" | "SPECIFIC";
            allowedUserIds?: string[];
            allowedEmails?: string[];
            createdBy?: string | null;
            /** Format: date-time */
            createdAt?: string | null;
            updatedBy?: string | null;
            /** Format: date-time */
            updatedAt?: string | null;
            /** Format: int64 */
            version: number;
        };
        /** @description A promo code, a sign-up window, or both. */
        StaffTrialCampaignRequest: {
            name: string;
            promoCode?: string | null;
            trialDays: number;
            /** Format: date-time */
            signupFrom?: string | null;
            /** Format: date-time */
            signupTo?: string | null;
            /** @enum {string|null} */
            kind?: "SELLER" | "PROVIDER" | null;
            eligiblePlans?: string[];
            maxRedemptions?: number | null;
            /** @enum {string|null} */
            status?: "ACTIVE" | "PAUSED" | "ENDED" | null;
            /** @enum {string|null} */
            targetType?: "GENERIC" | "SPECIFIC" | null;
            allowedUserIds?: string[];
            allowedEmails?: string[];
            /** Format: int64 */
            expectedVersion?: number | null;
        };
        StaffBillingStatusRequest: {
            status: string;
        };
        /** @description Reach (AT_LEAST) or stay under (LESS_THAN, S299) the threshold of a metric and get the reward, once per seller. A LESS_THAN rule, or an AT_LEAST rule with checkAtWindowEnd, is decided once, checkLeadHours before its window (the first withinDaysOfApproval days from windowAnchor) or the trial ends. */
        StaffRewardRule: {
            /** Format: uuid */
            id: string;
            name: string;
            description?: string | null;
            /** @enum {string} */
            status: "DRAFT" | "ACTIVE" | "PAUSED" | "ENDED";
            /** @enum {string|null} */
            kind?: "SELLER" | "PROVIDER" | null;
            /** @enum {string} */
            metric: "GROSS_SALES" | "ACTIVE_LISTINGS" | "COMPLETED_ORDERS" | "COMPLETED_BOOKINGS" | "DAYS_SINCE_APPROVAL";
            /**
             * Format: int64
             * @description Cents for GROSS_SALES, a count otherwise
             */
            threshold: number;
            windowDays?: number | null;
            /** @description The first N days from windowAnchor */
            withinDaysOfApproval?: number | null;
            /** @enum {string} */
            comparison: "AT_LEAST" | "LESS_THAN";
            /** @enum {string} */
            windowAnchor: "APPROVAL" | "SUBSCRIPTION_START";
            /** @description Decided once when the window closes (always for LESS_THAN) */
            checkAtWindowEnd: boolean;
            /** @description Hours before the window (or the trial) ends that the check runs */
            checkLeadHours: number;
            /** @enum {string} */
            rewardType: "FREE_DAYS" | "CREDIT" | "PERCENT_OFF";
            freeDays?: number | null;
            /** Format: int64 */
            creditCents?: number | null;
            percentOff?: number | null;
            durationInvoices?: number | null;
            eligiblePlans: string[];
            /** Format: date-time */
            startsAt?: string | null;
            /** Format: date-time */
            endsAt?: string | null;
            maxGrants?: number | null;
            grantsCount: number;
            /** @example 1 month free */
            rewardLabel: string;
            /**
             * @example $1,000 in sales within 60 days of approval
             * @example less than $1,000 in sales in the first 30 days of the subscription
             */
            conditionLabel: string;
            createdBy?: string | null;
            /** Format: date-time */
            createdAt?: string | null;
            updatedBy?: string | null;
            /** Format: date-time */
            updatedAt?: string | null;
            /** Format: int64 */
            version: number;
        };
        StaffRewardRuleRequest: {
            name: string;
            description?: string | null;
            /** @enum {string|null} */
            kind?: "SELLER" | "PROVIDER" | null;
            /** @enum {string} */
            metric: "GROSS_SALES" | "ACTIVE_LISTINGS" | "COMPLETED_ORDERS" | "COMPLETED_BOOKINGS" | "DAYS_SINCE_APPROVAL";
            /** Format: int64 */
            threshold: number;
            windowDays?: number | null;
            /** @description The first N days from windowAnchor (required for a rule checked at window end) */
            withinDaysOfApproval?: number | null;
            /**
             * @description Default AT_LEAST
             * @enum {string|null}
             */
            comparison?: "AT_LEAST" | "LESS_THAN" | null;
            /**
             * @description Default APPROVAL
             * @enum {string|null}
             */
            windowAnchor?: "APPROVAL" | "SUBSCRIPTION_START" | null;
            /** @description AT_LEAST only: decide once when the window closes */
            checkAtWindowEnd?: boolean | null;
            /** @description Default 24 */
            checkLeadHours?: number | null;
            /** @enum {string} */
            rewardType: "FREE_DAYS" | "CREDIT" | "PERCENT_OFF";
            freeDays?: number | null;
            /** Format: int64 */
            creditCents?: number | null;
            percentOff?: number | null;
            durationInvoices?: number | null;
            eligiblePlans?: string[];
            /** Format: date-time */
            startsAt?: string | null;
            /** Format: date-time */
            endsAt?: string | null;
            maxGrants?: number | null;
            /** @enum {string|null} */
            status?: "DRAFT" | "ACTIVE" | "PAUSED" | "ENDED" | null;
            /** Format: int64 */
            expectedVersion?: number | null;
            /** @description Preview only - marks who already got this rule */
            ruleId?: string | null;
        };
        StaffRewardPreviewRow: {
            orgId: string;
            orgName?: string | null;
            planCode?: string | null;
            /** Format: int64 */
            value: number;
            /** Format: int64 */
            threshold: number;
            percent: number;
            qualifies: boolean;
            alreadyGranted: boolean;
            reason?: string | null;
            /**
             * @description PENDING - in the window of a rule checked at window end (decided when the window closes)
             * @enum {string}
             */
            status: "GRANTED" | "QUALIFIES" | "PENDING" | "CHECKED" | "NOT_YET" | "INELIGIBLE";
            /**
             * Format: date-time
             * @description Rules checked at window end - when this organisation is checked
             */
            checkAt?: string | null;
        };
        StaffRewardPreview: {
            evaluated: number;
            qualifying: number;
            /** @description Rules checked at window end - organisations still in their window */
            pending: number;
            rows: components["schemas"]["StaffRewardPreviewRow"][];
        };
        /** @description A reward or staff adjustment and what it changed. */
        StaffBillingGrant: {
            /** Format: uuid */
            id: string;
            orgId: string;
            /** @enum {string} */
            source: "RULE" | "MANUAL";
            ruleId?: string | null;
            /** @enum {string} */
            type: "FREE_DAYS" | "FREE_MONTHS" | "CREDIT" | "PERCENT_OFF" | "WAIVE_INVOICE" | "TRIAL_END" | "CHARGE_GATE";
            /** Format: int64 */
            creditCents?: number | null;
            freeDays?: number | null;
            freeMonths?: number | null;
            percentOff?: number | null;
            durationInvoices?: number | null;
            /** @description Coupons: invoices still to discount */
            remainingInvoices?: number | null;
            /** @enum {string|null} */
            gateMode?: "START_AFTER" | "WAIVE_WHILE" | "WAIVE_UNTIL" | null;
            invoiceId?: string | null;
            /** @enum {string} */
            status: "PENDING" | "APPLIED" | "FAILED";
            reasonCode?: string | null;
            note?: string | null;
            summary: string;
            actorId: string;
            metric?: string | null;
            /** Format: int64 */
            metricValue?: number | null;
            reference?: string | null;
            /** Format: date-time */
            previousTrialEnd?: string | null;
            /** Format: date-time */
            newTrialEnd?: string | null;
            attempts: number;
            lastError?: string | null;
            /** Format: date-time */
            createdAt: string;
            /** Format: date-time */
            appliedAt?: string | null;
        };
        StaffBillingGrantPage: {
            items: components["schemas"]["StaffBillingGrant"][];
            page: number;
            size: number;
            /** Format: int64 */
            total: number;
        };
        StaffBillingReasonCode: {
            code: string;
            label: string;
        };
        StaffBillingOrgSearch: {
            items: {
                orgId: string;
                name: string;
                kind: string;
                status: string;
            }[];
        };
        /** @description seller's Billing (cents). */
        StaffBillingSubscription: {
            orgId: string;
            planCode: string;
            planName: string;
            /** @enum {string} */
            cadence: "MONTHLY" | "QUARTERLY" | "ANNUAL";
            status: string;
            /** Format: date-time */
            trialEndsAt?: string | null;
            /** Format: date-time */
            currentPeriodEnd?: string | null;
            /** Format: date-time */
            nextChargeAt?: string | null;
            /** Format: int64 */
            nextChargeCents?: number;
            nextChargeLabel: string;
            cancelAtPeriodEnd: boolean;
            dunning?: string | null;
            failedPaymentAttempts?: number;
            planVersion: number;
            /**
             * Format: int64
             * @description Platform credit the next invoices use first
             */
            creditBalanceCents: number;
            /** @enum {string|null} */
            trialSource?: "PLAN" | "CAMPAIGN" | "OVERRIDE" | "NONE" | null;
            trialDaysOverride?: number | null;
            planFeeCollection?: components["schemas"]["StaffPlanFeeCollectionMode"];
            /** @description The condition on the plan charges, with the seller's progress; null when charges apply as normal */
            chargeGate?: components["schemas"]["StaffChargeGate"] | null;
            entitlements?: components["schemas"]["StaffPlanEntitlements"] | null;
        };
        StaffChargeGate: {
            /** @enum {string} */
            mode: "START_AFTER" | "WAIVE_WHILE" | "WAIVE_UNTIL";
            /** @enum {string|null} */
            metric?: "GROSS_SALES" | "COMPLETED_ORDERS" | "COMPLETED_BOOKINGS" | "ACTIVE_LISTINGS" | null;
            /** Format: int64 */
            threshold?: number | null;
            /** Format: int64 */
            progress: number;
            /** Format: date-time */
            since?: string | null;
            /** Format: date-time */
            until?: string | null;
            reasonCode?: string | null;
            note?: string | null;
            /** Format: date-time */
            setAt?: string | null;
            /** Format: date-time */
            metAt?: string | null;
            label: string;
        };
        StaffBillingInvoiceLine: {
            /** @enum {string} */
            kind: "PLAN" | "USAGE" | "COUPON" | "PRORATION" | "WAIVER";
            description: string;
            /** Format: int64 */
            amountCents: number;
            /** Format: int64 */
            quantity?: number | null;
            meter?: string | null;
        };
        StaffBillingInvoicePayment: {
            /** @enum {string} */
            source: "CREDIT" | "EARNINGS" | "CARD" | "WAIVER";
            /** Format: int64 */
            amountCents: number;
            /** @enum {string} */
            status: "APPLIED" | "PENDING" | "FAILED" | "REVERSED";
            note?: string | null;
            /** Format: date-time */
            createdAt?: string | null;
        };
        /** @description A plan invoice AfroTransact issued. Settled in this order: platform credit (coupons are already off the invoice), the seller's sales if they chose that, then the saved card or bank account. */
        StaffBillingInvoice: {
            id: string;
            number?: string | null;
            /** Format: date-time */
            periodStart?: string | null;
            /** Format: date-time */
            periodEnd?: string | null;
            /** Format: int64 */
            subtotalCents: number;
            /** Format: int64 */
            discountCents: number;
            /** Format: int64 */
            amountDueCents: number;
            /** Format: int64 */
            amountPaidCents: number;
            currency: string;
            /** @enum {string|null} */
            status?: "open" | "paid" | "void" | "uncollectible" | null;
            billingReason?: string | null;
            planCode?: string | null;
            attempts?: number;
            /** Format: date-time */
            nextAttemptAt?: string | null;
            lastError?: string | null;
            /** Format: date-time */
            paidAt?: string | null;
            /** Format: date-time */
            createdAt: string;
            lines?: components["schemas"]["StaffBillingInvoiceLine"][];
            payments?: components["schemas"]["StaffBillingInvoicePayment"][];
            /** Format: int64 */
            paidFromCreditCents: number;
            /**
             * Format: int64
             * @description Withheld from the organisation's sales (S298), only if it chose that
             */
            paidFromSalesCents: number;
            /** Format: int64 */
            paidByCardCents: number;
            /** Format: int64 */
            waivedCents: number;
        };
        /** @description One plan invoice paid (or asked to be paid) from earnings (S298). */
        StaffEarningsCollection: {
            invoiceId: string;
            invoiceNumber?: string | null;
            /**
             * Format: int64
             * @description The invoice amount when it was issued
             */
            invoiceAmountCents?: number | null;
            /**
             * Format: int64
             * @description Asked from earnings (the invoice less the credit balance)
             */
            amountCents: number;
            /** Format: int64 */
            withheldCents: number;
            /** Format: int64 */
            creditedCents: number;
            /** Format: int64 */
            releasedCents: number;
            /** Format: int64 */
            paidFromSalesCents: number;
            /** @enum {string} */
            status: "REQUESTED" | "WITHHELD" | "CREDITED" | "DECLINED" | "MISSED" | "FAILED" | "RELEASED";
            paymentsReference?: string | null;
            reason?: string | null;
            attempts: number;
            lastError?: string | null;
            /** Format: date-time */
            createdAt?: string | null;
            /** Format: date-time */
            updatedAt?: string | null;
        };
        /**
         * @description EARNINGS_FIRST: each plan invoice is taken from pending earnings and the card pays only the rest. CARD: always charged to the card.
         * @enum {string}
         */
        StaffPlanFeeCollectionMode: "EARNINGS_FIRST" | "CARD";
        StaffPlanFeeCollectionChange: {
            id: string;
            previous?: components["schemas"]["StaffPlanFeeCollectionMode"] | null;
            mode: components["schemas"]["StaffPlanFeeCollectionMode"];
            /** @enum {string} */
            source: "ONBOARDING" | "SELLER" | "STAFF";
            actorId: string;
            reasonCode?: string | null;
            note?: string | null;
            /** Format: date-time */
            appliesFrom?: string | null;
            /** Format: date-time */
            createdAt: string;
        };
        /** @description seller's PlanFeeCollection (S298) */
        StaffPlanFeeCollection: {
            orgId: string;
            /** @description The kill switch is on; the choice is offered and honoured */
            available: boolean;
            mode: components["schemas"]["StaffPlanFeeCollectionMode"];
            effective: components["schemas"]["StaffPlanFeeCollectionMode"];
            /** @enum {string} */
            source: "DEFAULT" | "ONBOARDING" | "SELLER" | "STAFF";
            /** Format: date-time */
            changedAt?: string | null;
            changedBy?: string | null;
            platformDefault: components["schemas"]["StaffPlanFeeCollectionMode"];
            /**
             * Format: date-time
             * @description A change applies from the invoice of this date (the next renewal)
             */
            appliesFromInvoiceAt?: string | null;
            appliesFromLabel: string;
            /** @description An invoice being collected now keeps the choice it was created with */
            inProgressInvoiceId?: string | null;
            history: components["schemas"]["StaffPlanFeeCollectionChange"][];
        };
        StaffPlanFeeCollectionRequest: {
            mode: components["schemas"]["StaffPlanFeeCollectionMode"];
            reasonCode: string;
            note?: string | null;
        };
        StaffAiTierQuota: {
            dailyMessages: number;
            dailyWritings: number;
        };
        StaffAiTierLimits: {
            essentials: components["schemas"]["StaffAiTierQuota"];
            growth: components["schemas"]["StaffAiTierQuota"];
            pro: components["schemas"]["StaffAiTierQuota"];
        };
        StaffBillingSettings: {
            /** @description The kill switch COLLECT_PLAN_FEES_FROM_EARNINGS (deployment configuration) */
            earningsCollectionEnabled: boolean;
            planFeeCollectionDefault: components["schemas"]["StaffPlanFeeCollectionMode"];
            aiLimits: components["schemas"]["StaffAiTierLimits"];
            updatedBy?: string | null;
            /** Format: date-time */
            updatedAt?: string | null;
        };
        StaffBillingSettingsRequest: {
            planFeeCollectionDefault?: components["schemas"]["StaffPlanFeeCollectionMode"];
            aiLimits?: components["schemas"]["StaffAiTierLimits"];
        };
        StaffBillingPanel: {
            orgId: string;
            orgName: string | null;
            /** @enum {string} */
            kind: "SELLER" | "PROVIDER";
            orgStatus: string;
            /** @description null before the organisation has a subscription */
            billing?: components["schemas"]["StaffBillingSubscription"] | null;
            invoices: components["schemas"]["StaffBillingInvoice"][];
            grants: components["schemas"]["StaffBillingGrant"][];
            collections: components["schemas"]["StaffEarningsCollection"][];
            earningsCollectionEnabled: boolean;
            /** @description How the plan is paid (S298); null before the organisation has a subscription */
            planFeeCollection?: components["schemas"]["StaffPlanFeeCollection"] | null;
            /** @description Plans staff assigned to the organisation, newest first (S306) */
            planAssignments?: components["schemas"]["StaffPlanAssignment"][];
        };
        StaffPlanAssignment: {
            /** Format: uuid */
            id: string;
            fromPlan?: string | null;
            toPlan: string;
            /** @enum {string} */
            cadence: "MONTHLY" | "QUARTERLY" | "ANNUAL";
            /** @enum {string} */
            applied: "IMMEDIATE_UPGRADE" | "AT_RENEWAL" | "NO_CHANGE";
            reason: string;
            assignedBy: string;
            /** Format: date-time */
            assignedAt: string;
        };
        StaffAssignPlanRequest: {
            planCode: string;
            /** @enum {string} */
            cadence?: "MONTHLY" | "QUARTERLY" | "ANNUAL";
            reason: string;
        };
        StaffPlanChange: {
            /** @enum {string} */
            applied: "IMMEDIATE_UPGRADE" | "AT_RENEWAL" | "NO_CHANGE";
            /** @description The organisation billing overview after the change */
            billing?: {
                [key: string]: unknown;
            };
        };
        StaffCreditRequest: {
            /** Format: int64 */
            amountCents: number;
            reasonCode: string;
            note?: string | null;
        };
        StaffDaysRequest: {
            days: number;
            reasonCode: string;
            note?: string | null;
        };
        StaffMonthsRequest: {
            months: number;
            reasonCode: string;
            note?: string | null;
        };
        /** @description A condition on the plan charges. START_AFTER: no charge until the seller reaches `threshold` of `metric`; WAIVE_WHILE: free while they keep it; WAIVE_UNTIL: free until `until`. `threshold` is in cents for GROSS_SALES, else a count. Replaces any earlier condition. */
        StaffChargeGateRequest: {
            /** @enum {string} */
            mode: "START_AFTER" | "WAIVE_WHILE" | "WAIVE_UNTIL";
            /** @enum {string|null} */
            metric?: "GROSS_SALES" | "COMPLETED_ORDERS" | "COMPLETED_BOOKINGS" | "ACTIVE_LISTINGS" | null;
            /** Format: int64 */
            threshold?: number | null;
            /** Format: date-time */
            until?: string | null;
            reasonCode: string;
            note?: string | null;
        };
        StaffPlanFeeRefundRequest: {
            /**
             * Format: int64
             * @description 1 to what is left of the payment
             */
            amountCents: number;
            reasonCode: string;
            /** @description Required with reasonCode OTHER */
            note?: string | null;
        };
        StaffPlanFeeRefund: {
            /** Format: uuid */
            id: string;
            invoiceId: string;
            orgId?: string;
            /** Format: int64 */
            amountCents: number;
            /** @enum {string} */
            status: "PENDING" | "SUCCEEDED" | "FAILED";
            /**
             * @description DASHBOARD = refunded in the Stripe dashboard (reconciled)
             * @enum {string}
             */
            origin: "STAFF" | "DASHBOARD";
            reasonCode?: string | null;
            note?: string | null;
            requestedBy?: string | null;
            stripeRefundId?: string | null;
            /** Format: date-time */
            createdAt: string;
        };
        StaffPlanFeeDispute: {
            /** Format: uuid */
            id: string;
            stripeDisputeId: string;
            invoiceId: string;
            orgId: string;
            /** Format: int64 */
            amountCents: number;
            reason?: string | null;
            stripeStatus?: string;
            /** @enum {string} */
            outcome: "OPEN" | "WON" | "LOST";
            fundsWithdrawn?: boolean;
            /** Format: date-time */
            createdAt: string;
            /** Format: date-time */
            closedAt?: string | null;
        };
        StaffInvoiceAdjustments: {
            invoiceId: string;
            /** Format: int64 */
            refundedCents: number;
            refunds: components["schemas"]["StaffPlanFeeRefund"][];
            disputes: components["schemas"]["StaffPlanFeeDispute"][];
        };
        StaffWaiveRequest: {
            reasonCode: string;
            note?: string | null;
        };
        /**
         * @description LIVE serves orders; PLANNED is on the roadmap (shown, not serving); OFF is switched off (hidden by default).
         * @enum {string}
         */
        StaffPlaceStatus: "LIVE" | "PLANNED" | "OFF";
        StaffMarketCity: {
            name: string;
            status: components["schemas"]["StaffPlaceStatus"];
            /** @description Open pre-orders selling here (removal is refused while any do) */
            preorders?: string[];
        };
        StaffMarketRegion: {
            code: string;
            name: string;
            kind?: string;
            status: components["schemas"]["StaffPlaceStatus"];
            /** @description Every city is covered (listed cities are overrides); false = only cities listed LIVE */
            everyCity: boolean;
            /** @description Send back as If-Match */
            version: number;
            cityCount?: number;
            liveCities?: number;
            /** @description Open pre-orders targeting this state or its cities */
            preorders?: number;
            capabilities?: {
                marketplace?: boolean;
                services?: boolean;
                food?: boolean;
                pickup?: boolean;
                taxRegistration?: boolean;
            };
            cities: components["schemas"]["StaffMarketCity"][];
        };
        StaffMarketCountry: {
            code: string;
            name: string;
            /** @enum {string} */
            status: "LIVE" | "PAUSED" | "COMING_SOON" | "PLANNED";
            launchNote?: string | null;
            currency?: string | null;
            liveRegions?: number;
            plannedRegions?: number;
            /** @description Send back as If-Match when changing the country's status */
            version: number;
            canEdit?: boolean;
            regions: components["schemas"]["StaffMarketRegion"][];
        } & {
            [key: string]: unknown;
        };
        StaffMarketCountrySummary: {
            code: string;
            name: string;
            /** @enum {string} */
            status: "LIVE" | "PAUSED" | "COMING_SOON" | "PLANNED";
            regionCount?: number;
            liveRegions?: number;
            plannedRegions?: number;
            cityCount?: number;
            liveCities?: number;
            version?: number;
        } & {
            [key: string]: unknown;
        };
        StaffMarketChanges: {
            pending?: boolean;
            changedCountries?: string[];
            newlyLive?: string[];
            disabledRegions?: string[];
            enabledRegions?: string[];
        };
        StaffMarketCountries: {
            items: components["schemas"]["StaffMarketCountrySummary"][];
            changes: components["schemas"]["StaffMarketChanges"];
            canEdit: boolean;
        };
        StaffMarketPublication: {
            version: number;
            changes?: components["schemas"]["StaffMarketChanges"];
        };
        StaffContentPageRow: {
            /** @description legal, help, or record for content edited in its own table */
            kind: string;
            key: string;
            title: string;
            /** @description The legal center group, the help topic, or the area of the site */
            group: string;
            /** @description Storefront path, for example /legal/privacy */
            livePath: string | null;
            /** @description Absolute storefront address (PUBLIC_WEB_URL + livePath); open it in a new tab */
            liveUrl: string | null;
            /** @enum {string} */
            status: "PUBLISHED" | "DRAFT_FOR_COUNSEL" | "HIDDEN" | "DEVELOPER_ONLY";
            /** @description Legal version (3.2) or help revision number; empty for record rows */
            version: string;
            /** Format: date */
            effectiveDate: string | null;
            /** Format: date-time */
            updatedAt: string | null;
            /** @description The person's name, never an id */
            updatedByName: string | null;
            hasDraft: boolean;
            draftUpdatedByName: string | null;
            /** @enum {string} */
            editor: "page" | "record" | "developer";
            /** @description Resource table that edits a record row */
            resource: string | null;
            resourceId: string | null;
            /** @description A console path for content with its own screen */
            consoleHref: string | null;
            canEdit: boolean;
            locales: ("en" | "fr" | "es" | "ar" | "yo")[];
        };
        StaffContentPageList: {
            storefrontUrl: string | null;
            items: components["schemas"]["StaffContentPageRow"][];
        };
        StaffContentDocument: {
            version: string;
            /** Format: date */
            effectiveDate: string | null;
            /** @description Legal only; shows the counsel-review banner */
            draftBanner: boolean | null;
            title: string;
            /** @description Help only */
            summary: string | null;
            /** @description Help only */
            topic: string | null;
            sortOrder: number | null;
            /** @description Markdown per locale (en always). Help pages: the sections as one text, a `## Heading` line before each. */
            bodies: {
                [key: string]: string;
            };
            /** @description Translations a reviewer still has to check */
            needsReview: string[];
            changeSummary: string | null;
            /** @description A draft's optimistic-locking counter */
            rowVersion: number | null;
            /** Format: date-time */
            updatedAt: string | null;
            updatedByName: string | null;
            /** @description Why a help revision was published */
            reason: string | null;
        };
        StaffContentVersionRef: {
            version: string;
            /** @enum {string} */
            status: "CURRENT" | "ARCHIVED";
            /** Format: date */
            effectiveDate: string | null;
            changeSummary: string | null;
            reason: string | null;
            /** Format: date-time */
            publishedAt: string | null;
            publishedByName: string | null;
            draftBanner: boolean | null;
            locales: string[];
        };
        StaffContentAccess: {
            canEdit: boolean;
            canPublish: boolean;
            /** @description Someone other than the draft's last editor must publish it */
            secondApprover: boolean;
            /** @description Why this person cannot publish */
            reason: string | null;
        };
        StaffContentPage: {
            /** @enum {string} */
            kind: "legal" | "help";
            key: string;
            title: string;
            group: string;
            livePath: string | null;
            liveUrl: string | null;
            locales: ("en" | "fr" | "es" | "ar" | "yo")[];
            published: components["schemas"]["StaffContentDocument"];
            draft: components["schemas"]["StaffContentDocument"] | null;
            versions: components["schemas"]["StaffContentVersionRef"][];
            placeholders: {
                [key: string]: string;
            };
            /** @description Help topics to choose from */
            topics: components["schemas"]["FieldOption"][];
            access: components["schemas"]["StaffContentAccess"];
        };
        StaffContentDraftInput: {
            /** @description Legal only; must be higher than the published version */
            version?: string;
            /** Format: date */
            effectiveDate?: string;
            draftBanner?: boolean;
            title?: string;
            summary?: string;
            topic?: string;
            sortOrder?: number;
            bodies: {
                [key: string]: string;
            };
            needsReview?: ("fr" | "es" | "ar" | "yo")[];
            changeSummary?: string;
            /** @description The draft version the editor loaded */
            rowVersion?: number;
        };
        StaffContentPublishInput: {
            reason: string;
            rowVersion: number;
        };
        StaffContentRollbackInput: {
            version: string;
            /** @description Required for help pages */
            reason?: string;
        };
        StaffPlaceList: {
            /** @description Country, what the country calls its regions (State, Province…), or City */
            label: string;
            total: number;
            items: {
                /** @description ISO code, subdivision code, or the city name */
                code: string;
                name: string;
                label?: string;
                cityCount?: number;
            }[];
        };
        Problem: {
            /** Format: uri */
            type: string;
            title: string;
            status: number;
            detail?: string;
            instance?: string;
            /**
             * @description Stable machine code: VALIDATION_FAILED, UNAUTHENTICATED, NOT_STAFF, FORBIDDEN, NOT_FOUND, CONFLICT, ALREADY_DONE,
             *     REFUND_LIMIT, EXPORT_NOT_READY, EXPORT_EXPIRED, RATE_LIMITED, UPSTREAM_UNAVAILABLE, UPSTREAM_ERROR.
             */
            code?: string;
            errors?: {
                [key: string]: string;
            };
        } & {
            [key: string]: unknown;
        };
        /** @enum {string} */
        AccessLevel: "VIEW" | "EDIT" | "APPROVE" | "FULL";
        /**
         * @description Sidebar modules; keys follow identity's platform module matrix (customers, support, exports, notifications, search, deptRequests, deliveryQuotes, tax and identity are derived; deptRequests follows applications:review / applications:approve; deliveryQuotes follows orders' delivery-quotes:view / delivery-quotes:agree / delivery-quotes:assign; identity needs the identity:admin permission; tax is the Sales tax module, derived from tax-returns' tax:read (view) and tax:classify-admin (edit); preorders follows the Pre-orders matrix column; delivery follows the Delivery matrix column and delivery:read / delivery:manage).
         * @enum {string}
         */
        StaffModuleKey: "dash" | "exports" | "orders" | "catalog" | "search" | "inventory" | "retail" | "dispatch" | "orgs" | "apps" | "deptRequests" | "deliveryQuotes" | "customers" | "support" | "rbac" | "payouts" | "fees" | "tax" | "marketing" | "disputes" | "audit" | "markets" | "siteCfg" | "dev" | "identity" | "notifications" | "preorders" | "plans" | "delivery";
        StaffUser: {
            id: string;
            firstName: string;
            lastName: string;
            email: string;
            initials: string;
        };
        StaffRole: {
            /** @description Platform role, e.g. platform.customer_support */
            key: string;
            label: string;
        };
        StaffNavModule: {
            key: components["schemas"]["StaffModuleKey"];
            label: string;
            description: string;
            level: components["schemas"]["AccessLevel"];
            badge: number | null;
            /** @description True for a module AfroTransact does not use for now (Delivery dispatch and Delivery quotes while the driver app is off, DRIVER_APP_ENABLED=false): the console shows it muted with a "Not in use" label. The code and the data stay; staff act as the delivery agents from Delivery. */
            dormant: boolean;
        };
        StaffNavGroup: {
            /** @enum {string} */
            key: "overview" | "commerce" | "partners" | "finance" | "growth" | "trust" | "settings";
            label: string;
            modules: components["schemas"]["StaffNavModule"][];
        };
        StaffSession: {
            user: components["schemas"]["StaffUser"];
            roles: components["schemas"]["StaffRole"][];
            roleLabel: string;
            permissions: string[];
            navGroups: components["schemas"]["StaffNavGroup"][];
            landing: components["schemas"]["StaffModuleKey"];
            accessNote: string;
            /**
             * Format: int64
             * @description Largest refund the roles allow (null = no limit, 0 = may not refund)
             */
            refundLimitMinor: number | null;
        };
        /** @enum {string} */
        ChartTone: "ink" | "gold" | "green" | "blue" | "red" | "grey";
        /** @enum {string} */
        ValueFormat: "money" | "count";
        ChartSeries: {
            key: string;
            label: string;
            tone: components["schemas"]["ChartTone"];
            format?: components["schemas"]["ValueFormat"];
        };
        ChartRow: {
            category: string;
            values: {
                [key: string]: number;
            };
        };
        ChartSpec: {
            id: string;
            title: string;
            /** @enum {string} */
            kind: "trend" | "hbar" | "donut" | "stack";
            categoryLabel: string;
            valueFormat: components["schemas"]["ValueFormat"];
            series: components["schemas"]["ChartSeries"][];
            rows: components["schemas"]["ChartRow"][];
            available: boolean;
        };
        Kpi: {
            label: string;
            value: string;
            detail: string;
            /** @enum {string} */
            tone: "positive" | "attention" | "neutral";
        };
        StaffAssistantStatus: {
            dailyMessages: number;
            used: number;
            remaining: number;
            tools: string[];
        };
        StaffAssistantReply: {
            answer: string;
            /** @description What she looked up ("Checking the dashboard") */
            steps: {
                tool: string;
                label: string;
            }[];
            /** @description Records she points at; the console opens one when the member taps its button */
            links: {
                label: string;
                resource: string;
                id: string;
            }[];
            status: components["schemas"]["StaffAssistantStatus"];
        };
        StaffDashboard: {
            rangeDays: number;
            /** Format: date-time */
            generatedAt: string;
            kpis: components["schemas"]["Kpi"][];
            charts: components["schemas"]["ChartSpec"][];
            /** @description Module summaries for the landing page, only for modules the staff member may open */
            modules: components["schemas"]["ModuleSummary"][];
        };
        /** @enum {string} */
        ModuleIcon: "sales" | "orders" | "listings" | "payouts" | "inventory" | "reviews" | "health" | "promotions" | "bookings" | "revenue" | "calendar" | "applications" | "payments" | "trust" | "support" | "catalog" | "platform";
        /**
         * @description ready = figures to show; empty = nothing set up yet (the page shows `empty` instead of zeros); unavailable = the source could not answer (the page offers Try again)
         * @enum {string}
         */
        ModuleState: "ready" | "empty" | "unavailable";
        /** @enum {string} */
        ModuleChartKind: "sparkline" | "bars" | "donut";
        ModulePoint: {
            label: string;
            /** @description Money points are in major currency units (dollars) */
            value: number;
            tone?: components["schemas"]["ChartTone"];
        };
        ModuleChart: {
            kind: components["schemas"]["ModuleChartKind"];
            /** @description Text alternative of the chart, e.g. Revenue per day, last 30 days */
            label: string;
            /** @enum {string} */
            valueFormat: "money" | "count";
            points: components["schemas"]["ModulePoint"][];
        };
        ModuleHeadline: {
            /** @description Already formatted ("$4,820.50", "7") */
            value: string;
            label: string;
            /** @description e.g. "Last 30 days"; null for a figure that is true right now */
            period?: string | null;
            /** @enum {string} */
            tone: "neutral" | "positive" | "attention" | "negative";
        };
        ModuleAction: {
            label: string;
            /** @description App-relative route of an existing page, filtered where the list supports it (e.g. /applications?status=PENDING_REVIEW) */
            href: string;
        };
        ModuleEmpty: {
            /** @description One friendly line */
            prompt: string;
            action: components["schemas"]["ModuleAction"];
            /** @enum {string} */
            art: "listings" | "chart" | "calendar" | "inbox" | "payout" | "star";
        };
        /**
         * @description One module of the home page: one headline figure with its period, a compact chart, a total line, up to three
         *     quick actions and, when nothing is set up, an empty prompt. Only modules the caller may open are returned.
         *     Figures come from the upstream services; a figure that cannot be computed is left out, never invented.
         */
        ModuleSummary: {
            id: string;
            icon: components["schemas"]["ModuleIcon"];
            title: string;
            state: components["schemas"]["ModuleState"];
            headline?: components["schemas"]["ModuleHeadline"] | null;
            chart?: components["schemas"]["ModuleChart"] | null;
            totalLine?: string | null;
            actions: components["schemas"]["ModuleAction"][];
            empty?: components["schemas"]["ModuleEmpty"] | null;
        };
        /** @enum {string} */
        ResourceKey: "users" | "customers" | "roles" | "applications" | "organisations" | "connect-accounts" | "orders" | "products" | "category-requests" | "moderation" | "product-reviews" | "claims" | "returns" | "payouts" | "inventory" | "purchase-orders" | "routes" | "support-cases" | "audit" | "markets" | "service-area-rules" | "service-zones" | "site-settings" | "legal-documents" | "help-articles" | "careers-jobs" | "cookie-definitions" | "privacy-requests" | "announcements" | "placements" | "home-layout" | "identity-providers" | "fee-schedules" | "tax-rates" | "dispatch-shipments" | "sos-alerts" | "vehicle-defects" | "driver-events" | "pickup-locations" | "coupons" | "reconciliation" | "reconciliation-runs" | "ledger-adjustments" | "recoveries" | "credit-adjustments" | "gift-cards" | "credit-liabilities" | "money-settings" | "membership-tiers" | "memberships" | "membership-settings" | "membership-report" | "referrals" | "referral-settings" | "stripe-lookup" | "ledger" | "delivery-reach" | "geo-zones" | "payment-settings" | "maintenance" | "tax-filings" | "tax-nexus" | "oauth-clients" | "identity-sessions" | "signing-keys" | "auth-settings" | "session-policy" | "exchange-rates" | "application-review-settings" | "delivery-quotes" | "delivery-quote-settings" | "shipping-settings" | "selling-approvals" | "seller-approvals" | "selling-rules" | "change-requests" | "wrong-matches" | "duplicate-pages" | "gtin-exemptions" | "held-images";
        /** @enum {string} */
        Tone: "good" | "warn" | "bad" | "info" | "brand";
        CellValue: string | number | null;
        /** @enum {string} */
        ColumnKind: "text" | "strong" | "mono" | "money" | "number" | "date" | "datetime" | "status" | "percent" | "duration";
        Column: {
            key: string;
            label: string;
            kind: components["schemas"]["ColumnKind"];
            /** @description Share of the table width in percent (the table sizes columns from it; people may resize them) */
            width: number;
            /** @description The column accepts `sort=<key>,asc|desc` (every column of a server-driven table) */
            sortable?: boolean;
        };
        Facet: {
            value: string;
            label: string;
        };
        ResourceRow: {
            id: string;
            cells: {
                [key: string]: components["schemas"]["CellValue"];
            };
            tone: components["schemas"]["Tone"] | null;
            /** @description The row's "⋯" menu: actions this staff member may run on the record now (state and permission checked). Choosing one opens the same dialog as the record's sheet (Sellers & providers: Suspend… for APPROVED, Reinstate… for SUSPENDED, permission sellers:enforce, run through trust-ops with an audited reason of at least 10 characters). */
            actions?: components["schemas"]["RowAction"][];
        };
        RowAction: {
            /** @description The action key, the same as in the record's actions */
            key: string;
            label: string;
            tone: string;
        };
        FieldOption: {
            value: string;
            label: string;
        };
        FieldValue: string | number | boolean | string[] | null;
        StaffLookupResult: {
            /** @enum {string} */
            kind: "drivers" | "sellers" | "staff";
            items: {
                id: string;
                name: string;
                detail?: string;
            }[];
        };
        FormField: {
            key: string;
            label: string;
            /** @enum {string} */
            type: "text" | "textarea" | "number" | "money" | "select" | "multiselect" | "toggle" | "date" | "datetime" | "email" | "password";
            required: boolean;
            /**
             * @description A text field that is a searchable picker: staff choose by name (GET /v1/staff/lookups/{kind}), the form sends the id
             * @enum {string}
             */
            lookup?: "drivers" | "sellers" | "staff";
            options?: components["schemas"]["FieldOption"][];
            min?: number;
            max?: number;
            maxLength?: number;
            /** @description The fewest characters (trimmed) a text answer needs; the form counts them as staff type and says how many are missing (for example a reason of at least 10 characters) */
            minLength?: number;
            /** @description ECMAScript regular expression the value must match */
            pattern?: string;
            help?: string;
            placeholder?: string;
            value?: components["schemas"]["FieldValue"];
            /** @description The group the field belongs to; the form shows a heading when it changes from one field to the next (the referral program's two reward sections) */
            section?: string;
            showWhen?: components["schemas"]["FieldCondition"];
        };
        /** @description Shows a field only while another field of the form holds one of the listed values (the placement form's tile and hero fields appear for their slot). A hidden field is neither sent nor validated. */
        FieldCondition: {
            key: string;
            in: string[];
        };
        Form: {
            title: string;
            submitLabel: string;
            /** @description What submitting does, in a sentence or two (shown above the fields) */
            intro?: string;
            fields: components["schemas"]["FormField"][];
            /** @description Fields whose change makes the form worth saving: Save stays disabled until one differs from its initial value, and the server refuses a save in which none does */
            changeKeys?: string[];
        };
        ResourcePage: {
            resource: components["schemas"]["ResourceKey"];
            title: string;
            columns: components["schemas"]["Column"][];
            rows: components["schemas"]["ResourceRow"][];
            page: number;
            size: number;
            /** @description Rows matching the filters (null when the upstream pages with cursors) */
            total: number | null;
            nextCursor: string | null;
            hasNext: boolean;
            facets: components["schemas"]["Facet"][];
            searchable: boolean;
            searchPlaceholder?: string;
            canCreate: boolean;
            createForm: components["schemas"]["Form"] | null;
            exportable: boolean;
            /** @description The applied sort (`<column>,asc|desc`); empty for the upstream order */
            sort: string[];
            /** @description The search or sort covered the first 5,000 rows of a bigger table */
            partial: boolean;
        };
        DetailField: {
            label: string;
            value: string;
            /** @enum {string} */
            kind: "text" | "mono" | "money" | "date" | "datetime" | "status" | "link" | "image";
            href?: string;
        };
        DetailSection: {
            title: string;
            fields: components["schemas"]["DetailField"][];
            /** @description Shown closed (Technical details: the raw ids, copyable); staff UIs show names first */
            collapsed?: boolean;
        };
        RecordBanner: {
            tone: components["schemas"]["Tone"];
            title: string;
            text: string;
        };
        DetailTable: {
            title: string;
            columns: components["schemas"]["Column"][];
            rows: components["schemas"]["ResourceRow"][];
        };
        ActivityEntry: {
            /** Format: date-time */
            at: string;
            actor: string;
            text: string;
        };
        Note: {
            id: string;
            /** Format: date-time */
            at: string;
            author: string;
            text: string;
        };
        RecordAction: {
            key: string;
            label: string;
            /** @enum {string} */
            tone: "primary" | "neutral" | "danger";
            allowed: boolean;
            /** @description Why the action is disabled: missing permission, wrong state or the step-one reviewer */
            reason: string | null;
            /** @description Permission the upstream checks */
            permission: string;
            /** @description Confirmation question for actions without a form */
            confirm: string | null;
            form: components["schemas"]["Form"] | null;
            /** @description Listed under the sheet's More menu (housekeeping such as claim or reassign) instead of as a button */
            more?: boolean;
        };
        RecordLink: {
            label: string;
            /** @description Console path, for example /support?customer=… or /orders?open=AT-…, or (external) a same-origin BFF path */
            href: string;
            /** @description Open in a new tab (an uploaded document the reviewer reads) */
            external?: boolean;
        };
        RecordDetail: {
            resource: components["schemas"]["ResourceKey"];
            id: string;
            title: string;
            subtitle: string;
            status: string | null;
            tone: components["schemas"]["Tone"] | null;
            sections: components["schemas"]["DetailSection"][];
            tables: components["schemas"]["DetailTable"][];
            activity: components["schemas"]["ActivityEntry"][];
            notes: components["schemas"]["Note"][];
            notesEnabled: boolean;
            /** @description A notice above the sections (an application the approver sent back) */
            banner?: components["schemas"]["RecordBanner"];
            actions: components["schemas"]["RecordAction"][];
            editForm: components["schemas"]["Form"] | null;
            links: components["schemas"]["RecordLink"][];
            /** @description Optimistic-locking version to send back with edits */
            version: string | null;
            /** @description An order's packages, each with the statuses the caller may set on it (orders only). A status is set with the order's `shipment-status` action (values `step` = `<shipment id>|<STATUS>`, `reason`, `handoverCode`). */
            shipments?: components["schemas"]["RecordShipment"][];
            /** @description Set when an action deleted the record; the console closes the sheet */
            removed?: boolean;
            reveal?: components["schemas"]["OneTimeSecret"];
        };
        RecordShipment: {
            /** @description The shipment id; the first half of the `step` value of the `shipment-status` action */
            id: string;
            /** @description Shipment 1 of 2 · Seller */
            label: string;
            sellerName: string;
            /** @description Upper-case shipment status, for example PICKED_UP */
            status: string;
            tone: components["schemas"]["Tone"] | null;
            /** @description Who packs it (AfroTransact or Seller) */
            fulfilmentLabel: string;
            /** @description How it travels (Carrier, AfroTransact Delivery, Pickup) */
            deliveryLabel: string;
            /**
             * @description Who moves it. `afrotransact_delivery` and `fulfilled_by_afrotransact` are "Fulfilled by AfroTransact": staff holding
             *     delivery:manage take the delivery steps (the steps whose `via` is `delivery`, through /v1/staff/deliveries). `pickup`: the customer
             *     collects (ready, collected, not collected). `seller_ships`: the seller ships it themselves (only while the staff switch is on, off by default), only the seller or the override moves it. `legacy_seller_shipped`: history from before self-shipping was retired, only the
             *     override moves it. Staff holding orders:override-shipment can override Fulfilled by AfroTransact (forward only), the seller's own shipments and
             *     legacy shipments, always with a reason.
             * @enum {string}
             */
            mode: "seller_ships" | "legacy_seller_shipped" | "afrotransact_delivery" | "fulfilled_by_afrotransact" | "pickup" | "preorder_run";
            /** @description Units in the shipment */
            itemCount: number;
            /** @description The first item names (at most three) */
            itemTitles: string[];
            carrier: string | null;
            trackingNumber: string | null;
            /** @description The caller holds orders:override-shipment and the shipment is seller-shipped */
            canOverride: boolean;
            /** @description Statuses an override may set (upper case), forward only; empty unless canOverride. Taken with the `shipment-override` action (values `step` = `<shipment id>|<STATUS>`, `reason` required). */
            overrideSteps: string[];
            /** @description The statuses the caller may set now (allowed) and the later steps and exceptions they cannot (with why). Empty when the shipment is finished. */
            transitions: components["schemas"]["ShipmentStep"][];
            /** @description Status changes, newest first */
            history: components["schemas"]["ShipmentChange"][];
        };
        ShipmentStep: {
            /**
             * @description Which API takes the step: `orders` is the order's `shipment-status` action; `delivery` is the Delivery module (/v1/staff/deliveries/{shipmentId}/picked-up, in-transit, out-for-delivery, delivered, failed, returned), the same steps the Delivery queue offers.
             * @enum {string}
             */
            via: "orders" | "delivery";
            /** @description Delivered by AfroTransact: a photo is required (optional recipient name and note), sent with the delivered call */
            proofRequired: boolean;
            /** @description Upper-case target status, for example OUT_FOR_DELIVERY */
            to: string;
            allowed: boolean;
            /** @description Short English reason when not allowed */
            reason: string | null;
            blocked: ("PERMISSION" | "DELIVERY_PERMISSION" | "SELLER" | "SELLER_UPDATES" | "PICKUP_ORDER" | "SEQUENCE" | "STATE") | null;
            /** @description The step needs a reason (satisfied by the handover code where codeAccepted) */
            noteRequired: boolean;
            /** @description The customer's 4-digit handover code may be given (handing over a pickup order) */
            codeAccepted: boolean;
            /** @description AfroTransact drivers normally take this step in the driver app; staff do it by hand */
            driverStep: boolean;
        };
        ShipmentChange: {
            /** Format: date-time */
            at: string;
            from: string | null;
            to: string;
            /** @description Who moved it: the staff member's name for a change at the console, otherwise Seller, Carrier, Driver or System */
            actor: string;
            note: string | null;
        };
        /** @description A secret shown once, right after it was created (a new OAuth client secret). It is in this answer only; the BFF keeps nothing and the upstream cannot return it again. The console shows it in a dialog and never stores it. */
        OneTimeSecret: {
            label: string;
            value: string;
            note: string;
        };
        RecordValues: {
            values?: {
                [key: string]: components["schemas"]["FieldValue"];
            };
            version?: string | null;
        };
        NoteRequest: {
            text: string;
        };
        /**
         * @description csv: the data only (CSV cannot carry charts). xlsx: a "Summary" sheet (first) with key totals and native Excel
         *     charts over small aggregate tables, plus a "Data" sheet (typed cells, frozen header, an Excel table with
         *     filters). pdf: a summary page with the same charts and totals, then the table in landscape with the header
         *     repeated on every page (at most 10,000 table rows; the summary covers every row). Charts follow the column
         *     kinds: rows by status (pie, bar past six values), the first amount (or rows) by day or month (line), the top 10
         *     rows by amount (bar), rows by a low-cardinality text column (bar).
         * @enum {string}
         */
        ExportFormat: "csv" | "xlsx" | "pdf";
        ExportColumn: {
            key: string;
            label: string;
            kind: components["schemas"]["ColumnKind"];
        };
        /** @description A client-side table (small lists the console holds in full) exported as shown, through the same pipeline. */
        ExportDataset: {
            /** @description The table's key (file name) */
            table: string;
            title?: string;
            /** @description Which rows are in the file, e.g. "Search “lagos” · 3 selected rows" */
            scope?: string;
            columns: components["schemas"]["ExportColumn"][];
            /** @description One array per row, one cell per column; money in currency units, dates as ISO strings. */
            rows: (string | number | boolean | null)[][];
        };
        /**
         * @description A server table (`resource`, or `table` + `parent`) with its search, sort and visible columns, optionally only the
         *     selected rows (`ids`); or a client-side table (`dataset`). One of `resource`, `table` and `dataset` is required.
         */
        ExportRequest: {
            resource?: components["schemas"]["ResourceKey"];
            /**
             * @description A staff table outside the resources (with `parent`)
             * @enum {string}
             */
            table?: "preorder-orders";
            /** @description The record the table belongs to (the pre-order window of `preorder-orders`) */
            parent?: string;
            format: components["schemas"]["ExportFormat"];
            /** @description The table's search (every column) */
            q?: string;
            status?: string;
            /** @description The table's sort (`<column>,asc|desc`) */
            sort?: string[];
            /** @description Only these rows (the selection); search and sort still apply */
            ids?: string[];
            /** @description The visible columns in order (default every column) */
            columns?: string[];
            dataset?: components["schemas"]["ExportDataset"];
            /**
             * Format: date
             * @description First day of the ledger report (`resource` ledger)
             */
            from?: string;
            /**
             * Format: date
             * @description Last day of the ledger report (`resource` ledger)
             */
            to?: string;
        };
        ExportJob: {
            id: string;
            /** @description The table exported (a resource key or a client-side table's key) */
            resource: string;
            /** @description The table's name */
            title: string;
            format: components["schemas"]["ExportFormat"];
            /** @enum {string} */
            status: "QUEUED" | "RUNNING" | "READY" | "FAILED" | "EXPIRED";
            /** @description Rows written so far */
            rows: number;
            /** @description Built in the background (more than 5,000 rows) */
            async: boolean;
            fileName: string;
            /** Format: date-time */
            createdAt: string;
            /** Format: date-time */
            finishedAt: string | null;
            /**
             * Format: date-time
             * @description The download link stops working at this time (24 hours after READY)
             */
            expiresAt: string | null;
            /** @description Console-relative download path (redirects to the signed URL) */
            downloadUrl: string | null;
            error: string | null;
        };
        ExportJobList: {
            items: components["schemas"]["ExportJob"][];
        };
        CustomerHit: {
            id: string;
            name: string;
            email: string;
            enabled: boolean;
            principalType: string;
        };
        CustomerSearch: {
            items: components["schemas"]["CustomerHit"][];
        };
        SupportShipment: {
            id: string;
            label: string;
            status: string;
            sellerName: string;
            carrier: string | null;
            trackingNumber: string | null;
            cancellable: boolean;
            /** Format: int64 */
            totalMinor: number;
        };
        SupportOrder: {
            id: string;
            orderNumber: string;
            status: string;
            /** Format: date-time */
            placedAt: string;
            /** Format: int64 */
            totalMinor: number;
            currency: string;
            shipments: components["schemas"]["SupportShipment"][];
        };
        SupportClaim: {
            id: string;
            reference: string;
            type: string;
            status: string;
            orderNumber: string;
            /** Format: int64 */
            amountMinor: number;
            /** Format: int64 */
            refundMinor: number | null;
            open: boolean;
        };
        SupportReturn: {
            id: string;
            number: string;
            status: string;
            orderNumber: string;
            refundState: string | null;
            /** Format: int64 */
            estimateMinor: number;
        };
        SupportNotification: {
            id: string;
            channel: string;
            templateKey: string;
            subject: string | null;
            status: string;
            address: string;
            /** Format: date-time */
            createdAt: string;
        };
        SupportCaseSummary: {
            id: string;
            reference: string;
            reason: string;
            summary: string;
            status: string;
            /** Format: date-time */
            openedAt: string;
        };
        SupportBooking: {
            id: string;
            service: string;
            status: string;
            /** Format: date-time */
            startsAt: string;
        };
        AuditLine: {
            /** Format: date-time */
            at: string;
            actor: string;
            action: string;
            summary: string;
        };
        SupportCustomer: {
            id: string;
            name: string;
            email: string;
            enabled: boolean;
            emailVerified: boolean;
            roles: string[];
        };
        SupportPermissions: {
            refund: boolean;
            resend: boolean;
            cancelShipment: boolean;
        };
        SupportMembership: {
            /** @example Plus */
            tierName: string;
            /** @enum {string} */
            status: "TRIALING" | "ACTIVE" | "PAST_DUE";
            /** @description Handle this customer's cases first */
            prioritySupport: boolean;
        };
        Customer360: {
            customer: components["schemas"]["SupportCustomer"];
            /** @description The customer's membership (S323): the priority-support flag; null when the customer is not a member */
            membership: components["schemas"]["SupportMembership"] | null;
            orders: components["schemas"]["SupportOrder"][];
            bookings: components["schemas"]["SupportBooking"][];
            claims: components["schemas"]["SupportClaim"][];
            returns: components["schemas"]["SupportReturn"][];
            notifications: components["schemas"]["SupportNotification"][];
            cases: components["schemas"]["SupportCaseSummary"][];
            audit: components["schemas"]["AuditLine"][];
            /** Format: int64 */
            refundLimitMinor: number | null;
            can: components["schemas"]["SupportPermissions"];
            /** @description Upstreams that could not answer (their sections are empty) */
            unavailable: string[];
        };
        SupportRefundRequest: {
            customerId: string;
            orderNumber: string;
            /** Format: int64 */
            amountMinor: number;
            reason: string;
            /** @enum {string} */
            via: "CLAIM" | "ORDER";
            /** @description Required with via CLAIM */
            claimId?: string;
            /** @description Support case the refund resolves (optional) */
            caseId?: string;
        };
        SupportResendRequest: {
            customerId: string;
            caseId?: string;
        };
        SupportCancelRequest: {
            customerId: string;
            orderNumber: string;
            reason: string;
            caseId?: string;
        };
        SupportActionResult: {
            ok: boolean;
            message: string;
            /** @description Refund, notification or shipment reference */
            reference: string | null;
            /** @description The upstream records the action in the trust-ops audit log */
            audited: boolean;
        };
        /** @description Bounds the editor enforces (rates in basis points, amounts in minor units) */
        FeeLimits: {
            /** @example 5000 */
            commissionMaxBps: number;
            /** @example 1000 */
            cardPctMaxBps: number;
            /**
             * Format: int64
             * @example 1000
             */
            cardFixedMaxMinor: number;
            /**
             * Format: int64
             * @example 10000
             */
            fbaPerUnitMaxMinor: number;
            noteMinLength: number;
            noteMaxLength: number;
            maxCategoryRates: number;
            maxOverrides: number;
            /**
             * @description Largest AfroTransact Delivery service radius payments accepts
             * @example 200
             */
            deliveryMaxRadiusMiles: number;
            /**
             * Format: int64
             * @description Largest delivery amount: fee, base, per mile, band, min or max
             * @example 10000
             */
            deliveryAmountMaxMinor: number;
            /** @example 20 */
            deliveryMaxBands: number;
            /** @example 500 */
            maxDeliveryOverrides: number;
        };
        FeeCategory: {
            /** @description payments category key (lower-case), e.g. groceries */
            key: string;
            label: string;
            /**
             * @description TAXONOMY: a catalog department; SCHEDULE: only known from a fee schedule; PLATFORM: services
             * @enum {string}
             */
            source: "TAXONOMY" | "SCHEDULE" | "PLATFORM";
        };
        FeeCategoryRate: {
            category: string;
            label: string;
            commissionBps: number;
        };
        FeeOverride: {
            orgId: string;
            orgName: string | null;
            /** @description null = every category */
            category: string | null;
            categoryLabel: string;
            commissionBps: number;
        };
        FeeScheduleView: {
            id: string;
            version: number;
            /** @enum {string} */
            status: "ACTIVE" | "SCHEDULED" | "SUPERSEDED" | "CANCELLED";
            /** Format: date-time */
            effectiveFrom: string;
            currency: string;
            /** @description Commission of categories without their own rate (basis points) */
            defaultCommissionBps: number;
            categoryRates: components["schemas"]["FeeCategoryRate"][];
            overrides: components["schemas"]["FeeOverride"][];
            /** @description Card fee estimate per charge, percentage part */
            cardPctBps: number;
            /**
             * Format: int64
             * @description Card fee estimate per charge, fixed part
             */
            cardFixedMinor: number;
            /** Format: int64 */
            fbaPerUnitMinor: number;
            reverseCommissionOnRefund: boolean;
            /** @description AfroTransact Delivery from seller stores (S255); null when the version has no delivery pricing (quotes NOT_CONFIGURED) */
            deliveryPricing: components["schemas"]["DeliveryPricing"] | null;
            /** @description Product commission per plan, after negotiated rates and before category rates */
            planRates: components["schemas"]["FeePlanRate"][];
            /** @description FBA fee per unit of the plans that have their own; every other plan pays fbaPerUnitMinor */
            planFba: components["schemas"]["FeePlanFba"][];
            /** @description Connection fees on service bookings; null for versions created before they existed (services paid the 'services' commission) */
            connectionFee: components["schemas"]["FeeConnectionFee"] | null;
            note: string | null;
            createdBy: string;
            /** Format: date-time */
            createdAt: string | null;
            /** Format: date-time */
            cancelledAt: string | null;
            cancelledBy: string | null;
            cancelReason: string | null;
            /** @description Scheduled and the caller may configure fees */
            cancellable: boolean;
        };
        FeeRetail: {
            /** @description Empty when RETAIL_ORG_ID is not configured */
            orgId: string;
            name: string;
            /** @example No commission, no fees (merchant of record) */
            note: string;
        };
        FeesOverview: {
            /** Format: date-time */
            generatedAt: string;
            currency: string;
            /** @description payments:configure and EDIT on fees (create and cancel versions) */
            canConfigure: boolean;
            /** @description The version in force now */
            current: components["schemas"]["FeeScheduleView"] | null;
            /** @description What a new version starts from (the latest scheduled version, else the active one) */
            base: components["schemas"]["FeeScheduleView"] | null;
            /**
             * Format: date-time
             * @description Earliest effective time of a new version
             */
            minEffectiveFrom: string;
            /** @description false while a version is scheduled */
            immediateAllowed: boolean;
            /** @description Every version, newest first */
            schedules: components["schemas"]["FeeScheduleView"][];
            categories: components["schemas"]["FeeCategory"][];
            /** @description false when catalog could not be read (free text still works) */
            taxonomyAvailable: boolean;
            orgNamesAvailable: boolean;
            retail: components["schemas"]["FeeRetail"];
            limits: components["schemas"]["FeeLimits"];
            /**
             * Format: int64
             * @description Sale amount of the impact preview (10000 = $100.00)
             */
            exampleSaleMinor: number;
            reverseOnRefundHelp: string;
            /** @description The plan catalogue (seller service), for the plan-rate matrix */
            plans: components["schemas"]["FeePlan"][];
            /** @description false when the plan catalogue could not be read */
            plansAvailable: boolean;
            /** @description Plans whose feature text advertises a fee the version in force does not charge */
            planWarnings: string[];
            /** @description Service categories the connection-fee sections price */
            serviceCategories: components["schemas"]["FeeCategory"][];
        };
        FeePlanFba: {
            planCode: string;
            planName: string;
            /** Format: int64 */
            feeMinor: number;
        };
        FeeDraftPlanFba: {
            planCode: string;
            /** Format: int64 */
            feeMinor: number;
        };
        FeePlanRate: {
            /** @example seller_growth */
            planCode: string;
            planName: string;
            /** @description '*' = the plan's rate for categories it does not list */
            category: string;
            label: string;
            bps: number;
        };
        FeeRate: {
            category: string;
            label: string;
            bps: number;
        };
        FeeConnectionFee: {
            /** @description Connection fee of service categories without their own rate */
            defaultBps: number;
            categoryRates: components["schemas"]["FeeRate"][];
            planRates: components["schemas"]["FeePlanRate"][];
        };
        FeeRange: {
            minBps: number;
            maxBps: number;
        };
        FeePlan: {
            code: string;
            /** @description SELLER (product commission) or PROVIDER (connection fee) */
            kind: string;
            name: string;
            status: string;
            visibility: string;
            /** @description The feature that mentions a fee, e.g. "8–12% referral fee by category" */
            featureText: string | null;
            advertised: components["schemas"]["FeeRange"] | null;
            /** @description Lowest–highest plan rate of the version in force */
            configured: components["schemas"]["FeeRange"] | null;
            /** @description How the feature text and the configured rates differ */
            warning: string | null;
            /** @description AfroTransact absorbs Stripe card processing fees out of commission for this plan */
            absorbStripeFees: boolean;
        };
        NegotiatedRateAuditEntry: {
            /** @enum {string} */
            action: "CREATED" | "ENDED" | "EXPIRED";
            actor: string;
            reason: string | null;
            /** Format: date-time */
            at: string;
        };
        NegotiatedRate: {
            id: string;
            orgId: string;
            orgName: string | null;
            /** @enum {string} */
            type: "COMMISSION" | "CONNECTION_FEE" | "FBA_FEE";
            /** @description '*' = every category */
            category: string;
            categoryLabel: string;
            rateBps: number;
            /**
             * Format: int64
             * @description FBA_FEE: the fee per unit in minor units for every FBA line; null otherwise
             */
            amountMinor: number | null;
            /** Format: date-time */
            startsAt: string;
            /** Format: date-time */
            endsAt: string | null;
            /** @enum {string} */
            status: "SCHEDULED" | "ACTIVE" | "ENDED" | "EXPIRED";
            reason: string;
            negotiatedBy: string;
            reference: string | null;
            createdBy: string;
            /** Format: date-time */
            createdAt: string;
            /** Format: date-time */
            endedAt: string | null;
            endedBy: string | null;
            endReason: string | null;
            /** Format: date-time */
            expiredAt: string | null;
            audit: components["schemas"]["NegotiatedRateAuditEntry"][];
            /** @description The caller configures fees and the rate is scheduled or active */
            canEnd: boolean;
        };
        NegotiatedRatePage: {
            items: components["schemas"]["NegotiatedRate"][];
            total: number;
            page: number;
            size: number;
            canConfigure: boolean;
        };
        NegotiatedRateDraft: {
            orgId: string;
            /** @enum {string} */
            type: "COMMISSION" | "CONNECTION_FEE" | "FBA_FEE";
            /** @description One category; null or '*' = every category */
            category?: string | null;
            /** @description Required for COMMISSION and CONNECTION_FEE */
            rateBps?: number;
            /**
             * Format: int64
             * @description Required for FBA_FEE: the fee per unit in minor units, for every FBA line of the organisation (no category)
             */
            amountMinor?: number;
            /**
             * Format: date-time
             * @description Default now; never in the past
             */
            startsAt?: string | null;
            /**
             * Format: date-time
             * @description Omit for open-ended
             */
            endsAt?: string | null;
            reason: string;
            /** @description Default the caller */
            negotiatedBy?: string | null;
            /** @description Contract or ticket */
            reference?: string | null;
        };
        NegotiatedRateEnd: {
            reason: string;
        };
        FeeRateQuote: {
            orgId: string;
            orgName: string | null;
            /** @enum {string} */
            kind: "PRODUCT" | "SERVICE";
            category: string;
            categoryLabel: string;
            bps: number;
            /** @enum {string} */
            source: "OVERRIDE" | "PLAN" | "CATEGORY" | "DEFAULT" | "RETAIL";
            planCode: string | null;
            planName: string | null;
            negotiatedRateId: string | null;
            /** Format: date-time */
            negotiatedUntil: string | null;
            /** @description Fee-schedule version in force */
            version: number;
            /** Format: int64 */
            exampleSaleMinor: number;
            /**
             * Format: int64
             * @description The rate applied to exampleSaleMinor
             */
            exampleFeeMinor: number;
            /** @description True when AfroTransact absorbs Stripe card fees for this plan */
            absorbStripeFees: boolean;
            /**
             * @example Negotiated commission until 31 Dec 2026
             * @example Plan rate: Seller Growth
             */
            explanation: string;
        };
        NegotiatedPlanDraft: {
            basePlanCode: string;
            /** Format: int64 */
            monthlyCents: number;
            /**
             * Format: int64
             * @description Default 3 months less 5 %
             */
            quarterlyCents?: number | null;
            /**
             * Format: int64
             * @description Default 10 months
             */
            annualCents?: number | null;
            reason: string;
            reference?: string | null;
            /** @description Also move the organisation to the plan now (billing:adjust; S306). Default: it chooses the plan itself. */
            assign?: boolean;
        };
        NegotiatedPlan: {
            planCode: string;
            planName: string;
            basePlanCode: string;
            orgId: string;
            /** @enum {string} */
            visibility: "INVITE_ONLY";
            published: boolean;
            /** Format: int64 */
            monthlyCents: number;
            /** Format: int64 */
            quarterlyCents: number;
            /** Format: int64 */
            annualCents: number;
            /** @description The organisation was moved to the plan in the same step (S306) */
            assigned?: boolean;
            /**
             * @description What the assignment did, when assigned
             * @enum {string}
             */
            assignedAs?: "IMMEDIATE_UPGRADE" | "AT_RENEWAL" | "NO_CHANGE";
            note: string;
        };
        FeeDraftRate: {
            category: string;
            bps: number;
        };
        FeeDraftPlanRate: {
            planCode: string;
            /** @description '*' or empty = the plan's other categories */
            category: string;
            bps: number;
        };
        FeeConnectionDraft: {
            defaultBps: number;
            categoryRates: components["schemas"]["FeeDraftRate"][];
            planRates: components["schemas"]["FeeDraftPlanRate"][];
        };
        FeeOrgHit: {
            orgId: string;
            name: string;
            kind: string;
            status: string;
            retail: boolean;
            selectable: boolean;
            /** @description Why the organisation can't be chosen */
            reason: string | null;
        };
        FeeOrgSearch: {
            items: components["schemas"]["FeeOrgHit"][];
        };
        FeeDraftCategoryRate: {
            category: string;
            commissionBps: number;
        };
        FeeDraftOverride: {
            orgId: string;
            /** @description Omitted or null = every category */
            category?: string | null;
            commissionBps: number;
        };
        FeeScheduleDraft: {
            /**
             * Format: date-time
             * @description Required unless immediate; in the future
             */
            effectiveFrom?: string | null;
            /** @description Take effect now (the console asks for confirmation) */
            immediate?: boolean;
            defaultCommissionBps: number;
            categoryRates: components["schemas"]["FeeDraftCategoryRate"][];
            overrides: components["schemas"]["FeeDraftOverride"][];
            cardPctBps: number;
            /** Format: int64 */
            cardFixedMinor: number;
            /** Format: int64 */
            fbaPerUnitMinor: number;
            reverseCommissionOnRefund: boolean;
            /** @description AfroTransact Delivery pricing (S255). Omitted or null = carried over from the latest live version; enabled=false stops offering it */
            deliveryPricing?: components["schemas"]["DeliveryPricingDraft"] | null;
            /** @description Product commission per plan. Omitted or null = carried over from the latest live version; [] = no plan rates */
            planRates?: components["schemas"]["FeeDraftPlanRate"][] | null;
            /** @description FBA fee per unit per plan; plans left out pay fbaPerUnitMinor. Omitted or null = carried over from the latest live version; [] = every plan pays the default */
            planFba?: components["schemas"]["FeeDraftPlanFba"][] | null;
            /** @description Connection fees on service bookings. Omitted or null = carried over from the latest live version */
            connectionFee?: components["schemas"]["FeeConnectionDraft"] | null;
            /** @description Why the fees change (required) */
            note: string;
        };
        FeeCancelRequest: {
            reason: string;
        };
        DeliveryBand: {
            /** @description From (inclusive) */
            fromMiles: number;
            /** @description To (exclusive); bands never overlap */
            toMiles: number;
            /** Format: int64 */
            feeMinor: number;
        };
        /** @description FLAT: flatPerPackageMinor × packages. PER_WEIGHT: baseMinor + perLbMinor × weightLb. DISTANCE (per trip): the fee of the band covering the distance, else baseMinor + perMileMinor × miles (half up), then at least minMinor and at most maxMinor (null = no cap) */
        DeliveryTariff: {
            /** @enum {string} */
            mode: "FLAT" | "DISTANCE" | "PER_WEIGHT";
            /** Format: int64 */
            flatPerPackageMinor: number | null;
            /** Format: int64 */
            baseMinor: number | null;
            /**
             * Format: int64
             * @description 85 = $0.85 per mile
             */
            perMileMinor: number | null;
            /**
             * Format: int64
             * @description 50 = $0.50 per pound
             */
            perLbMinor?: number | null;
            bands: components["schemas"]["DeliveryBand"][];
            /** Format: int64 */
            minMinor: number | null;
            /** Format: int64 */
            maxMinor: number | null;
        };
        DeliveryFeeOverride: {
            orgId: string;
            orgName: string | null;
            sellerFee: components["schemas"]["DeliveryTariff"];
        };
        /** @description AfroTransact Delivery pricing of a fee-schedule version */
        DeliveryPricing: {
            /** @description false = not offered under this version */
            enabled: boolean;
            /** @description Beyond this road distance the option is unavailable (BEYOND_MAX_RADIUS) */
            maxRadiusMiles: number;
            /** @description What the shopper pays (4200); null = free */
            customerCharge: components["schemas"]["DeliveryTariff"] | null;
            /** @description What the seller pays per pickup-delivery (4250); null = no fee */
            sellerFee: components["schemas"]["DeliveryTariff"] | null;
            /** @description Negotiated seller fees (AfroTransact Retail never pays one) */
            sellerOverrides: components["schemas"]["DeliveryFeeOverride"][];
        };
        DeliveryDraftOverride: {
            orgId: string;
            sellerFee: components["schemas"]["DeliveryTariff"];
        };
        DeliveryPricingDraft: {
            enabled: boolean;
            /** @description 0 < r ≤ limits.deliveryMaxRadiusMiles */
            maxRadiusMiles: number | null;
            customerCharge: components["schemas"]["DeliveryTariff"] | null;
            sellerFee: components["schemas"]["DeliveryTariff"] | null;
            sellerOverrides: components["schemas"]["DeliveryDraftOverride"][];
        };
        DeliveryQuoteRequest: {
            sellerOrgId: string;
            /** @description Road miles */
            distanceMiles: number;
            /** @default 1 */
            packages: number;
            /**
             * Format: date-time
             * @description Version in force at this time; default now
             */
            at?: string | null;
        };
        DeliveryQuote: {
            available: boolean;
            /** @enum {string|null} */
            unavailableReason: "NOT_CONFIGURED" | "BEYOND_MAX_RADIUS" | null;
            /** Format: int64 */
            customerChargeMinor: number;
            /** Format: int64 */
            sellerFeeMinor: number;
            /** @enum {string|null} */
            sellerFeeSource: "DEFAULT" | "OVERRIDE" | "RETAIL" | null;
            scheduleVersion: number | null;
            maxRadiusMiles: number | null;
            currency: string;
        };
        TaxRatesImportRequest: {
            /** @description CSV text including header row */
            csv: string;
        };
        TaxRatesImportResult: {
            statesUpserted: number;
            localsUpserted: number;
            warnings: string[];
        };
        PickupRow: {
            shipmentId: string;
            orderNumber: string;
            sellerOrgId: string;
            sellerName: string;
            /** @description Drop-off city */
            city: string;
            state: string;
            postalCode: string;
            /** @description AWAITING_ROUTE, ROUTED, DELIVERED, FAILED or CANCELLED */
            status: string;
            routeId: string | null;
            perishable: boolean;
            units: number;
            /** Format: date */
            promisedBy: string | null;
            /** Format: date-time */
            createdAt: string | null;
        };
        PickupList: {
            items: components["schemas"]["PickupRow"][];
            /** @description delivery:dispatch and EDIT on dispatch */
            canAssign: boolean;
        };
        DriverSuggestion: {
            driverId: string;
            /** @description The driver's name (Unknown driver when identity cannot name them) */
            driverName: string;
            routeId: string;
            routeName: string;
            zone: string;
            routeStatus: string;
            straightLineMiles: number;
            /** @description null when geo is down (ranked by straight line) */
            roadMiles: number | null;
            durationMinutes: number | null;
            /** @description ROAD_GOOGLE, ROAD_OSRM, GEODESIC_DETOUR or STRAIGHT_LINE */
            distanceMethod: string;
            /** Format: date-time */
            positionAt: string | null;
            packagesOnRoute: number;
            capacityLeft: number;
        };
        DriverSuggestions: {
            shipmentId: string;
            drivers: components["schemas"]["DriverSuggestion"][];
            canAssign: boolean;
        };
        PickupAssignRequest: {
            routeId: string;
            reason: string;
        };
        PickupAssignResult: {
            shipmentId: string;
            routeId: string;
            routeName: string | null;
            driverId: string | null;
            driverName: string | null;
            /** @description The route's status */
            status: string;
        };
        PickupAssignment: {
            id: string;
            shipmentId: string;
            routeId: string;
            routeName: string | null;
            driverId: string | null;
            driverName: string | null;
            /** @enum {string} */
            mode: "AUTO_NEAREST" | "DISPATCH_OVERRIDE";
            reason: string | null;
            previousRouteId: string | null;
            previousRouteName: string | null;
            straightMiles: number | null;
            roadMiles: number | null;
            distanceMethod: string | null;
            /** @description Who assigned it, by name (System for the automatic assignment) */
            actor: string | null;
            /** Format: date-time */
            createdAt: string | null;
        };
        PickupAssignmentList: {
            items: components["schemas"]["PickupAssignment"][];
        };
        PickupWindow: {
            /** @enum {string} */
            day: "MONDAY" | "TUESDAY" | "WEDNESDAY" | "THURSDAY" | "FRIDAY" | "SATURDAY" | "SUNDAY";
            opens: string;
            closes: string;
        };
        ShipFromLocation: {
            id: string;
            orgId: string;
            label: string;
            line1: string;
            line2: string;
            city: string;
            state: string;
            postalCode: string;
            country: string;
            position: {
                lat: number;
                lng: number;
                /** @enum {string} */
                precision: "ADDRESS" | "ZIP" | "POINT";
            } | null;
            pickupEnabled: boolean;
            pickupHours: components["schemas"]["PickupWindow"][];
            zoneName: string | null;
        };
        /**
         * @description chat is WhatsApp
         * @enum {string}
         */
        NotificationChannel: "email" | "sms" | "push" | "chat";
        /**
         * @description Consent rules: security always sends, transactional unless the channel is off, reminder respects preferences and quiet hours, marketing needs opt-in
         * @enum {string}
         */
        NotificationCategory: "security" | "transactional" | "reminder" | "marketing";
        NotificationTemplateSummary: {
            /** @example order.confirmed */
            key: string;
            category: components["schemas"]["NotificationCategory"];
            channels: components["schemas"]["NotificationChannel"][];
            locales: string[];
            /** @description Highest version over the key's locales and channels */
            latestVersion: number;
            /** @description Who created the most recent version (system for seeded templates) */
            updatedBy: string | null;
            /** Format: date-time */
            updatedAt: string | null;
        };
        NotificationTemplateList: {
            items: components["schemas"]["NotificationTemplateSummary"][];
            total: number;
            /** @description notifications:templates:write (new versions and test-sends) */
            canEdit: boolean;
        };
        NotificationTemplateVersion: {
            locale: string;
            channel: components["schemas"]["NotificationChannel"];
            version: number;
            category: components["schemas"]["NotificationCategory"];
            /** @description Email subject, push title or WhatsApp template name */
            subject: string;
            /** @description Email HTML (Go html/template); empty on other channels */
            bodyHtml: string;
            /** @description Text part, SMS, push body or WhatsApp parameters (Go text/template) */
            bodyText: string;
            createdBy: string | null;
            /** Format: date-time */
            createdAt: string | null;
        };
        NotificationTemplateVariant: {
            locale: string;
            channel: components["schemas"]["NotificationChannel"];
            latestVersion: number;
            /** @description Newest first */
            versions: components["schemas"]["NotificationTemplateVersion"][];
        };
        NotificationSample: {
            /**
             * @description event: a producer event through notifications' real ingest; request: a producer's notification.requested; sample: fixed data for keys no event maps to; none: no sample
             * @enum {string}
             */
            source: "event" | "request" | "sample" | "none";
            /** @enum {string} */
            area: "account" | "orders" | "seller" | "payouts" | "bookings" | "trust" | "retail" | "marketing" | "security" | "other";
            /** @description Event types that send this template */
            eventTypes: string[];
            data: {
                [key: string]: unknown;
            };
        };
        NotificationTemplateDetail: {
            key: string;
            category: components["schemas"]["NotificationCategory"];
            variants: components["schemas"]["NotificationTemplateVariant"][];
            sample: components["schemas"]["NotificationSample"];
            canEdit: boolean;
            canTestSend: boolean;
        };
        NotificationDraft: {
            category?: components["schemas"]["NotificationCategory"];
            subject?: string;
            bodyHtml?: string;
            bodyText: string;
        };
        NotificationPreviewRequest: {
            channel: components["schemas"]["NotificationChannel"];
            /** @default en */
            locale: string;
            /**
             * @description 0 = latest
             * @default 0
             */
            version: number;
            /** @description Template fields (start from the sample data) */
            data?: {
                [key: string]: unknown;
            };
            draft?: components["schemas"]["NotificationDraft"];
        };
        SmsSegments: {
            /**
             * @description UCS-2 as soon as one character is outside the GSM 03.38 alphabet
             * @enum {string}
             */
            encoding: "GSM-7" | "UCS-2";
            characters: number;
            /** @description GSM-7 septets (extension characters count two) or UTF-16 code units */
            units: number;
            segments: number;
            /** @description 160 / 70 for one segment, 153 / 67 per part when concatenated */
            perSegment: number;
        };
        NotificationPreview: {
            subject: string;
            /** @description Email HTML; show it in a sandboxed iframe */
            html: string;
            text: string;
            /** @description The rendered version (0 for a draft) */
            version: number;
            category: components["schemas"]["NotificationCategory"];
            sms: components["schemas"]["SmsSegments"] | null;
        };
        NotificationVersionDraft: {
            locale: string;
            channel: components["schemas"]["NotificationChannel"];
            category: components["schemas"]["NotificationCategory"];
            subject?: string;
            bodyHtml?: string;
            bodyText: string;
        };
        NotificationTestSendResult: {
            /** @description Your own email or phone */
            to: string;
            channel: components["schemas"]["NotificationChannel"];
            provider: string | null;
        };
        PreorderCan: {
            /** @description EDIT or FULL and preorders:manage: windows, creatives, areas */
            manage: boolean;
            /** @description FULL and preorders:manage: master switch, fallback, placements, payment setup */
            settings: boolean;
            /** @description preorders:export */
            export: boolean;
            /** @description APPROVE, EDIT or FULL and preorders:late-add */
            lateAdd: boolean;
        };
        StaffDeliveryFeeBand: {
            /** @description Inclusive; the first band starts at 0 */
            fromMiles: number;
            /** @description Exclusive; the next band starts here */
            toMiles: number;
            /** @description Flat fee for an address in the band (minor units) */
            feeMinor: number;
        };
        /**
         * @description The delivery fee of one method in one currency; the ETag carries the version for If-Match. Fields a method does
         *     not use are 0 / empty.
         */
        StaffDeliveryFeeRule: {
            id: string;
            /** @enum {string} */
            method: "AFROTRANSACT_DELIVERY" | "CARRIER" | "PICKUP";
            /** @example USD */
            currency: string;
            version: number;
            /** @description AFROTRANSACT_DELIVERY only */
            bands?: components["schemas"]["StaffDeliveryFeeBand"][];
            /** @description PICKUP only */
            feeMinor?: number;
            /** @description CARRIER: added to the carrier-gateway quote */
            handlingMinor?: number;
            /** @description CARRIER: the fee when there is no quote */
            fallbackMinor?: number;
            /** @description CARRIER: goods subtotal from which shipping is free; null = never */
            freeAboveMinor?: number | null;
            /** @description AFROTRANSACT_DELIVERY: how far AfroTransact delivers (end of the last band) */
            coverageMiles?: number;
            /** Format: date-time */
            updatedAt?: string;
            /** @description Staff subject of the last change */
            updatedBy?: string | null;
            /** @description Why the last change was made */
            reason?: string | null;
            can?: components["schemas"]["PreorderCan"];
        };
        StaffDeliveryFeeRules: {
            items: components["schemas"]["StaffDeliveryFeeRule"][];
            can: components["schemas"]["PreorderCan"];
        };
        /** @description The rule's new numbers; a method ignores what it does not use. */
        StaffDeliveryFeeRequest: {
            bands?: components["schemas"]["StaffDeliveryFeeBand"][];
            feeMinor?: number;
            handlingMinor?: number;
            fallbackMinor?: number;
            freeAboveMinor?: number | null;
            /** @description Why; logged with who and when */
            reason: string;
        };
        StaffDeliveryFeeChanges: {
            items: ({
                id?: string;
                /** @enum {string} */
                method: "AFROTRANSACT_DELIVERY" | "CARRIER" | "PICKUP";
                currency: string;
                version: number;
                /** @description Null for the first version */
                before?: components["schemas"]["StaffDeliveryFeeRule"] | null;
                after: components["schemas"]["StaffDeliveryFeeRule"];
                /** @description Staff subject, or migration */
                actor: string;
                reason: string;
                /** Format: date-time */
                at: string;
            } & {
                [key: string]: unknown;
            })[];
        };
        StaffDeliveryFeePreviewRequest: {
            /** @enum {string} */
            method: "AFROTRANSACT_DELIVERY" | "CARRIER" | "PICKUP";
            currency: string;
            /** @description AFROTRANSACT_DELIVERY: miles from the hub (absent: the window distance, else the farthest band) */
            distanceMiles?: number | null;
            /** @description Apply this pre-order's own fee and distance */
            windowId?: string | null;
            /** @description CARRIER: the carrier-gateway quote, if any */
            carrierQuoteMinor?: number | null;
            /** @description CARRIER: goods subtotal (free-shipping threshold) */
            itemsMinor?: number | null;
        };
        StaffDeliveryFeePreview: {
            /** @description False: no rule can price it (no rule, or beyond how far AfroTransact delivers) */
            applies: boolean;
            fee?: null | ({
                /** @enum {string} */
                method: "AFROTRANSACT_DELIVERY" | "CARRIER" | "PICKUP";
                ruleId?: string | null;
                ruleVersion: number;
                currency?: string;
                amountMinor: number;
                /** @enum {string} */
                source?: "RULE" | "WINDOW_OVERRIDE" | "CARRIER_QUOTE" | "CARRIER_FALLBACK";
                /** @example 10–40 mi */
                band?: string | null;
                distanceMiles?: number | null;
            } & {
                [key: string]: unknown;
            });
        };
        StaffEconomicsNumbers: {
            /** @description Loaded driver cost per hour (wage, insurance), minor units */
            driverCostPerHourMinor: number;
            /** @description Vehicle cost per mile (fuel, wear), minor units */
            driverCostPerMileMinor: number;
            /** @description Seller sweep and loading at the origin */
            collectionMinutes: number;
            /** @description Time per doorstep drop, local driving included */
            perStopMinutes: number;
            /** @description Time at a community pickup point */
            pickupPointStopMinutes: number;
            /** @description Time per order handed over at a pickup point */
            handoverMinutesPerOrder: number;
            /** @description Count the drive back to the origin */
            roundTrip: boolean;
            /** @description What the platform keeps on the goods of one order (seller commission and fees), minor units. The estimate behind the "Platform fees on goods" line until payments reports the real commission of an order; 0 = not configured. Saved with a reason and audited like the other numbers. */
            platformFeePerOrderMinor?: number;
        };
        /**
         * @description The driver cost model; the ETag carries the version for If-Match. Version 0 (`source` CONFIG): the environment's
         *     defaults apply because nobody saved yet.
         */
        StaffEconomicsSettings: components["schemas"]["StaffEconomicsNumbers"] & {
            version: number;
            /** @enum {string} */
            source: "CONFIG" | "STAFF";
            /** Format: date-time */
            updatedAt?: string | null;
            /** @description Staff subject of the last save */
            updatedBy?: string | null;
            /** @description Why the last save was made */
            reason?: string | null;
            can: components["schemas"]["PreorderCan"];
        };
        /** @description The cost model's new numbers; the reason is required and is logged with who and when. */
        StaffEconomicsSettingsRequest: components["schemas"]["StaffEconomicsNumbers"] & {
            /** @description Why; logged with who and when */
            reason: string;
        };
        StaffEconomicsChanges: {
            items: {
                id?: string;
                version: number;
                before: components["schemas"]["StaffEconomicsNumbers"];
                after: components["schemas"]["StaffEconomicsNumbers"];
                /** @description Staff subject */
                actor: string;
                reason: string;
                /** Format: date-time */
                at: string;
            }[];
        };
        StaffRunRoute: {
            /** @description One-way road miles from the origin to the location */
            roadMiles: number;
            /** @description One-way drive time */
            driveMinutes: number;
            /** @description How geo measured it */
            method?: string;
        };
        /** @description cost(n) = fixedCostMinor + n x perOrderCostMinor */
        StaffRunCostModel: {
            driveMiles: number;
            fixedMinutes: number;
            perOrderMinutes: number;
            fixedCostMinor: number;
            perOrderCostMinor: number;
        };
        /** @description P&L at a number of orders */
        StaffRunSnapshot: {
            orders: number;
            /** @description Delivery fees collected */
            feeRevenueMinor: number;
            /** @description Commission attributed to the run, when reported */
            commissionShareMinor?: number | null;
            /** @description Fees plus commission share */
            revenueMinor: number;
            /** @description Estimated driver and vehicle cost */
            estimatedCostMinor: number;
            /** @description Revenue minus estimated cost */
            contributionMarginMinor: number;
        };
        StaffRunEconomics: {
            route: components["schemas"]["StaffRunRoute"];
            cost: components["schemas"]["StaffRunCostModel"];
            /** @description Delivery fee per order */
            feeMinor: number;
            currency: string;
            /** @description Fewest orders whose fees cover the cost; null when a fee never covers a stop */
            breakEvenOrders?: number | null;
            atMinimum: components["schemas"]["StaffRunSnapshot"];
            atCapacity?: components["schemas"]["StaffRunSnapshot"] | null;
            atOrders: components["schemas"]["StaffRunSnapshot"];
        };
        StaffRunPlanRequest: {
            /** Format: uuid */
            locationId: string;
            feeMinor?: number | null;
            minOrders?: number | null;
            capacityOrders?: number | null;
            /** @enum {string|null} */
            dropMode?: "DOORSTEP" | "PICKUP_POINT" | null;
            expectedOrders?: number | null;
            commissionShareMinor?: number | null;
        };
        /** @description The delivery fees charged on the delivered orders of one way of delivery */
        StaffRunFeeLine: {
            /** @enum {string} */
            kind: "DOOR" | "PICKUP" | "CARRIER";
            orders: number;
            /** @description Fees charged on those orders */
            feeMinor: number;
        };
        /**
         * @description The run's delivery P&L built from its real orders, not from orders x one fee: what each order was charged (door,
         *     pickup and carrier differ), what was handed back, the cost and the margin. Platform fees on goods are not
         *     here (see `platformFees`).
         */
        StaffRunActuals: {
            /** @description Orders that held a place on the run */
            ordersCarried: number;
            /** @description Of them, delivered (before the run: the orders it will deliver) */
            ordersDelivered: number;
            /** @description Of them, not delivered (the driver reported a failed or returned delivery) */
            ordersFailed: number;
            /** @description Slots customers gave back after reserving (and orders cancelled once confirmed); they earn and cost nothing */
            ordersCancelled: number;
            /** @description Delivered orders money was handed back on */
            ordersRefunded: number;
            feeMix: components["schemas"]["StaffRunFeeLine"][];
            /** @description Delivery fees charged on the delivered orders */
            deliveryFeesMinor: number;
            /** @description Of them, handed back (from the refunds payments issued) */
            refundedFeesMinor: number;
            /** @description Fees kept */
            netDeliveryFeesMinor: number;
            /** @description Some order had no reported fee; the run's fee stands in for it (labelled estimate) */
            feesEstimated: boolean;
            /** @description What the delivered orders' customers paid in all, delivery fees included (reported totals) */
            customersPaidMinor: number;
            /** @description Every delivered order's total was reported */
            totalsComplete: boolean;
            /** @description All money handed back on the delivered orders, goods and fees */
            refundsMinor: number;
            /** @description Average delivery fee kept per delivered order */
            averageFeeMinor?: number | null;
            /**
             * @description ESTIMATE: route time and miles from geo x the staff-set driver cost. ACTUAL_TIME: the minutes the driver was out (captured from the run) replace the estimated minutes; miles stay estimated.
             * @enum {string}
             */
            costBasis: "ESTIMATE" | "ACTUAL_TIME";
            /** @description Minutes the driver was out, when captured and plausible */
            actualMinutes?: number | null;
            /** @description Driver and vehicle cost */
            estimatedCostMinor: number;
            /** @description Net delivery fees minus the cost */
            contributionMarginMinor: number;
            /** @description Fewest orders whose fees cover the cost at the average fee actually kept */
            breakEvenOrders?: number | null;
            /** @description Whether the delivered orders reach that break-even */
            breakEvenCovered?: boolean | null;
        };
        /**
         * @description The contribution lens: what the platform keeps on the goods of the orders (seller commission and fees), shown as
         *     its own line "Platform fees on goods" and never mixed into the delivery P&L. From the commission payments
         *     reported on each order; for the others the staff-configured platform fee per order (economics settings).
         */
        StaffPlatformFees: {
            /**
             * @description PAYMENTS: all reported. MIXED: some reported, the rest estimated. ESTIMATE: orders x the configured fee. MANUAL: typed into the request. NONE: nothing reported and no estimate configured.
             * @enum {string}
             */
            source: "PAYMENTS" | "MIXED" | "ESTIMATE" | "MANUAL" | "NONE";
            /** @description Null when source is NONE */
            commissionMinor?: number | null;
            orders: number;
            /** @description Orders payments reported the commission of */
            ordersReported: number;
            /** @description The configured estimate per order (0 = not configured) */
            perOrderEstimateMinor: number;
        };
        StaffRunPnl: {
            economics: components["schemas"]["StaffRunEconomics"];
            /** @enum {string} */
            status: "DRAFT" | "ANNOUNCED" | "OPEN" | "EXTENDED" | "CUT_OFF" | "CONFIRMED" | "COLLECTING" | "OUT_FOR_DELIVERY" | "COMPLETED" | "CANCELLED";
            /**
             * @description BEFORE the run is driven, AFTER once completed, CANCELLED: nothing earned or spent
             * @enum {string}
             */
            phase: "BEFORE" | "AFTER" | "CANCELLED";
            cancelReason?: string | null;
            /** @description Orders refunded: a cancelled run's orders (each refunded in full), otherwise the delivered orders money was handed back on. The location history counts them the same way. */
            ordersRefunded: number;
            /** @description Delivery fees handed back, from the fees the orders were actually charged */
            refundedFeesMinor: number;
            /** @description Some of those orders had no reported fee; the run's fee stands in for it (an estimate) */
            refundedFeesEstimated?: boolean;
            /** @description The delivery P&L from the real orders; null for a cancelled run */
            actuals?: components["schemas"]["StaffRunActuals"] | null;
            /** @description Platform fees on goods, apart from the delivery P&L; null for a cancelled run */
            platformFees?: components["schemas"]["StaffPlatformFees"] | null;
        };
        StaffWindowPlanRequest: {
            /**
             * Format: uuid
             * @description The location of the closing run (absent: matched by the first city)
             */
            locationId?: string | null;
            targets?: string[];
            door?: boolean | null;
            pickup?: boolean | null;
            /** @description The window's own door fee */
            doorFeeMinor?: number | null;
            pickupFeeMinor?: number | null;
            /** @description The minimum being weighed */
            minOrders?: number | null;
            /** @description Orders to show a P&L for (default the minimum) */
            expectedOrders?: number | null;
            /** @description Most orders the run can carry, to show the margin at capacity (absent: the location's default capacity) */
            capacityOrders?: number | null;
        };
        StaffWindowPlan: {
            locationId?: string | null;
            locationName?: string | null;
            currency: string;
            feeMinor: number;
            /** @enum {string} */
            dropMode: "DOORSTEP" | "PICKUP_POINT";
            minOrders: number;
            /** @description Null when no location serves the targets or the route cannot be measured */
            economics?: components["schemas"]["StaffRunEconomics"] | null;
            /** @description Whether the minimum reaches break-even (null without a break-even or a minimum) */
            minimumCoversBreakEven?: boolean | null;
            /** @description The orders `economics.atCapacity` is worked out for; null when the capacity is not known or not limited */
            capacityOrders?: number | null;
            can: components["schemas"]["PreorderCan"];
        };
        StaffWindowEconomics: {
            windowId: string;
            code?: string;
            name?: string;
            status: string;
            cancelled: boolean;
            locationId?: string | null;
            locationName?: string | null;
            currency: string;
            minOrders: number;
            /** @description Orders that count (paid and late adds); 0 for a cancelled window */
            orders: number;
            /** @description What customers paid, delivery fees included; 0 for a cancelled window */
            revenueMinor: number;
            deliveryFeesMinor: number;
            /** @description Orders refunded in full by the cancellation */
            ordersRefunded: number;
            /** @description Of those, refunds or released authorisations already confirmed */
            refundsSettled: number;
            /** @description What customers got back, delivery fees included */
            refundedMinor: number;
            /** @description At the actual orders; null when no location serves the window */
            economics?: components["schemas"]["StaffRunEconomics"] | null;
            minimumCoversBreakEven?: boolean | null;
            /** @description Platform fees on the goods of these orders, apart from the delivery P&L above; null for a cancelled window */
            platformFees?: components["schemas"]["StaffPlatformFees"] | null;
            can: components["schemas"]["PreorderCan"];
        };
        StaffRunLocation: {
            /** Format: uuid */
            id: string;
            /** @example bastrop-tx */
            slug: string;
            /** @example Bastrop */
            name: string;
            market?: string;
            state?: string | null;
            timeZone?: string;
            currency?: string;
            defaultFeeMinor?: number;
            defaultMinOrders?: number;
            /** @enum {string} */
            dropMode?: "DOORSTEP" | "PICKUP_POINT";
            whatsappInviteUrl?: string | null;
            active?: boolean;
            area?: components["schemas"]["StaffRunArea"];
            defaultCapacityOrders?: number | null;
            defaultCapacityPackages?: number | null;
            /** @enum {string} */
            defaultCutoffPolicy?: "EXTEND" | "CANCEL";
            defaultExtendDays?: number;
            pickupPoint?: {
                [key: string]: unknown;
            } | null;
        } & {
            [key: string]: unknown;
        };
        StaffRunLocationDetail: components["schemas"]["StaffRunLocation"] & {
            can?: components["schemas"]["PreorderCan"];
        };
        /**
         * @description A town. `areaKind` RADIUS needs `radiusMiles`; POLYGON needs `geoZoneId` (an existing geo-service zone) or
         *     `polygonGeoJson` (registered as a zone). `centerLat` and `centerLng` are always required: the circle centre and the
         *     drive destination for run economics. `active` only matters on create.
         */
        StaffRunLocationRequest: {
            /** @example Bastrop */
            name: string;
            /**
             * @description Made from the name and state when absent
             * @example bastrop-tx
             */
            slug?: string;
            /** @example US */
            market: string;
            /** @example TX */
            state?: string | null;
            /**
             * @description IANA time zone; default America/Chicago
             * @example America/Chicago
             */
            timeZone?: string;
            /** @enum {string} */
            areaKind: "POLYGON" | "RADIUS";
            radiusMiles?: number;
            geoZoneId?: string;
            polygonGeoJson?: string;
            centerLat: number;
            centerLng: number;
            originLat?: number;
            originLng?: number;
            /** @description Delivery fee new runs start from, minor units */
            defaultFeeMinor?: number;
            currency?: string;
            defaultMinOrders?: number;
            defaultCapacityOrders?: number;
            defaultCapacityPackages?: number;
            /** @enum {string} */
            dropMode?: "DOORSTEP" | "PICKUP_POINT";
            /** @enum {string} */
            defaultCutoffPolicy?: "EXTEND" | "CANCEL";
            defaultExtendDays?: number;
            /**
             * @description The community (WhatsApp) link; blank or null clears it
             * @example https://chat.whatsapp.com/AbCdEf123
             */
            whatsappInviteUrl?: string | null;
            /** @description Create only; the default is on */
            active?: boolean;
        };
        /** @description Why a town is switched off (required) or on (optional); audited with the staff member's name */
        StaffRunLocationSwitch: {
            reason?: string;
        };
        StaffRunAttribution: {
            /** Format: uuid */
            locationId?: string;
            /** @description Null for the whole town */
            runId?: string | null;
            /**
             * Format: date
             * @description First day counted (UTC)
             */
            since?: string;
            visits: number;
            signups: number;
            rows: components["schemas"]["StaffRunAttributionRow"][];
        };
        StaffRunAttributionRow: {
            /** @example whatsapp */
            utmSource: string;
            /** @example social */
            utmMedium?: string | null;
            utmCampaign?: string | null;
            visits: number;
            signups: number;
        };
        StaffRunLocations: {
            items: components["schemas"]["StaffRunLocation"][];
            can: components["schemas"]["PreorderCan"];
        };
        StaffRun: {
            /** Format: uuid */
            id: string;
            /** Format: uuid */
            locationId: string;
            status: string;
            /** Format: date-time */
            windowStart: string;
            /** Format: date-time */
            windowEnd?: string;
            /** Format: date-time */
            cutoffAt: string;
            feeMinor: number;
            currency: string;
            minOrders: number;
            capacityOrders?: number | null;
            dropMode?: string;
            reservedOrders: number;
            minimumMet?: boolean;
            cancelReason?: string | null;
            /** @description The town (resolved by the BFF; never show the id) */
            locationName?: string | null;
            /** @description The town's IANA time zone: the run's times read in it */
            locationTimeZone?: string | null;
            notes?: string | null;
            extensions?: number;
        } & {
            [key: string]: unknown;
        };
        StaffRuns: {
            items: components["schemas"]["StaffRun"][];
        };
        /** @description Where a location delivers: a polygon registered as a zone in geo-service, or a radius around the town */
        StaffRunArea: {
            /** @enum {string} */
            kind: "POLYGON" | "RADIUS";
            /** @description POLYGON: the geo-service zone */
            geoZoneId?: string | null;
            centerLat?: number;
            centerLng?: number;
            /** @description RADIUS: miles around the centre */
            radiusMiles?: number | null;
        } & {
            [key: string]: unknown;
        };
        StaffRunRequest: {
            /**
             * Format: uuid
             * @description The location the run goes to; its area is the run's area. A run cannot move to another location.
             */
            locationId: string;
            /**
             * Format: date-time
             * @description Delivery window start
             */
            windowStart: string;
            /**
             * Format: date-time
             * @description Delivery window end (at most 24 hours after the start)
             */
            windowEnd: string;
            /**
             * Format: date-time
             * @description Last moment to order; before the window starts
             */
            cutoffAt: string;
            /**
             * Format: date-time
             * @description An announced run opens for orders by itself at this time
             */
            opensAt?: string | null;
            /**
             * Format: date-time
             * @description When the driver collects from sellers (between the cutoff and the end of the window)
             */
            sellerPickupAt?: string | null;
            /** @description null or absent: the delivery fee rule for the location's distance prices the run. A number is a custom fee (minor units). */
            feeMinor?: number | null;
            /** @description null or absent: the location's default */
            minOrders?: number | null;
            /** @description At least the minimum; null or absent: the location's default */
            capacityOrders?: number | null;
            capacityPackages?: number | null;
            /** @enum {string|null} */
            dropMode?: "DOORSTEP" | "PICKUP_POINT" | null;
            /**
             * @description What happens at the cutoff when the minimum is not met: extend once, or cancel and refund
             * @enum {string|null}
             */
            cutoffPolicy?: "EXTEND" | "CANCEL" | null;
            extendDays?: number | null;
            /** @description A note for staff and the driver */
            notes?: string | null;
        };
        StaffRunExtendRequest: {
            /**
             * Format: date-time
             * @description The new cutoff; in the future and later than the current one
             */
            cutoffAt: string;
            /** Format: date-time */
            windowStart?: string | null;
            /** Format: date-time */
            windowEnd?: string | null;
            /** Format: date-time */
            sellerPickupAt?: string | null;
            /** @description Why; logged with who and when */
            reason: string;
        };
        StaffRunConfirmRequest: {
            /** @description Required to confirm a run that has not reached its minimum; logged with who and when */
            reason?: string | null;
        };
        /** @description What the run's status permits (the staff member's own access is `can.manage`) */
        StaffRunAllowed: {
            /** @description DRAFT, ANNOUNCED, OPEN or EXTENDED (an open run keeps its fee, cutoff and drop mode) */
            edit: boolean;
            /** @description Only a DRAFT */
            delete: boolean;
            announce: boolean;
            open: boolean;
            extend: boolean;
            confirm: boolean;
            /** @description Up to CONFIRMED; refunds every order */
            cancel: boolean;
        };
        StaffRunDetail: {
            /** Format: uuid */
            id: string;
            /** Format: uuid */
            locationId: string;
            locationName?: string | null;
            locationTimeZone?: string | null;
            location?: components["schemas"]["StaffRunLocation"] | null;
            /** @enum {string} */
            status: "DRAFT" | "ANNOUNCED" | "OPEN" | "EXTENDED" | "CUT_OFF" | "CONFIRMED" | "COLLECTING" | "OUT_FOR_DELIVERY" | "COMPLETED" | "CANCELLED";
            /** Format: date-time */
            windowStart: string;
            /** Format: date-time */
            windowEnd: string;
            /** Format: date-time */
            cutoffAt: string;
            /** Format: date-time */
            originalCutoffAt?: string;
            /** Format: date-time */
            opensAt?: string | null;
            /** Format: date-time */
            sellerPickupAt?: string | null;
            feeMinor: number;
            currency: string;
            minOrders: number;
            capacityOrders?: number | null;
            capacityPackages?: number | null;
            /** @enum {string} */
            dropMode?: "DOORSTEP" | "PICKUP_POINT";
            pickupPoint?: {
                [key: string]: unknown;
            } | null;
            /** @enum {string} */
            cutoffPolicy?: "EXTEND" | "CANCEL";
            extendDays?: number;
            notes?: string | null;
            /** @description How many times the cutoff was moved */
            extensions?: number;
            reservedOrders: number;
            reservedPackages?: number;
            /** @description Room left (null: no capacity limit) */
            ordersLeft?: number | null;
            minimumMet: boolean;
            cancelReason?: string | null;
            /** @description Fewest orders covering the estimated cost (null: the fee never covers a stop, or geo cannot measure the route) */
            breakEvenOrders?: number | null;
            estimate?: {
                [key: string]: unknown;
            } | null;
            milestones?: {
                [key: string]: unknown;
            };
            version?: number;
            allowed: components["schemas"]["StaffRunAllowed"];
            can: components["schemas"]["PreorderCan"];
        };
        StaffRunLogEntry: {
            /** Format: uuid */
            id: string;
            /** Format: uuid */
            runId: string;
            /** @enum {string} */
            kind: "EXTEND" | "CONFIRM" | "CONFIRM_OVERRIDE" | "CANCEL";
            /** @description Why; CANCEL and CONFIRM_OVERRIDE always have one */
            reason?: string | null;
            /** @description The staff member's name, or System for the cutoff job */
            actor: string;
            fromStatus: string;
            toStatus: string;
            /** @description Orders on the run at that moment */
            orders: number;
            minimum: number;
            /** Format: date-time */
            fromCutoff?: string | null;
            /** Format: date-time */
            toCutoff?: string | null;
            /** Format: date-time */
            at: string;
        };
        StaffRunLog: {
            items: components["schemas"]["StaffRunLogEntry"][];
        };
        StaffRunOrder: {
            /** Format: uuid */
            id: string;
            /** Format: uuid */
            runId: string;
            orderId: string;
            /** @description What staff and customers call the order (AT-000123) */
            orderNumber?: string;
            customerId?: string;
            /** @description The customer's name */
            customerName?: string;
            packages?: number;
            /** @enum {string} */
            status: "RESERVED" | "CONFIRMED" | "RELEASED" | "CANCELLED";
            /** @description Where the package is: PENDING, COLLECTED, OUT_FOR_DELIVERY, FAILED, DELIVERED or RETURNED */
            stage?: string;
            /** Format: date-time */
            reservedAt?: string;
            /** Format: date-time */
            updatedAt?: string;
            /** Format: date-time */
            deliveredAt?: string | null;
        };
        StaffRunOrders: {
            items: components["schemas"]["StaffRunOrder"][];
        };
        /**
         * @description Runs newest first with their orders, cost, margin and break-even (the same figures as the run's P&L), pre-order
         *     windows with their orders and fees, subscriber counts and growth per month (gross sign-ups, and net of unsubscribes).
         */
        StaffRunLocationHistory: {
            location: components["schemas"]["StaffRunLocation"];
            runs: {
                /** Format: uuid */
                id: string;
                status: string;
                /** Format: date-time */
                windowStart: string;
                /** Format: date-time */
                cutoffAt: string;
                orders: number;
                packages: number;
                feeMinor: number;
                /** @description Delivery fees kept; 0 for a cancelled run */
                feeRevenueMinor: number;
                /** @description Orders refunded, counted as in the run's P&L (a cancelled run: every order, each refunded in full) */
                ordersRefunded: number;
                minOrders: number;
                minimumMet: boolean;
                ordersDelivered?: number;
                /** @description Slots customers gave back after reserving */
                ordersCancelled?: number;
                /** @description Delivery fees handed back */
                refundedFeesMinor?: number;
                /** @description A fee or refund stands in for an unreported one (the run's fee) */
                feesEstimated?: boolean;
                /** @enum {string} */
                phase?: "BEFORE" | "AFTER" | "CANCELLED";
                /** @description Estimated driver and vehicle cost; null when the route could not be measured */
                costMinor?: number | null;
                /** @description Delivery fees kept minus the cost */
                marginMinor?: number | null;
                /** @description Orders whose fees cover the cost at the run's fee */
                breakEvenOrders?: number | null;
                /** @description Whether the run's minimum reached the break-even */
                minimumCoveredBreakEven?: boolean | null;
            }[];
            windows?: {
                id: string;
                code: string;
                name: string;
                status: string;
                /** Format: date */
                deliversOn: string;
                currency: string;
                /** @description Orders that count; 0 once the window was cancelled */
                orders: number;
                deliveryFeesMinor: number;
                /** @description What customers paid, delivery fees included */
                revenueMinor: number;
                /** @description Orders refunded in full by the window's cancellation */
                ordersRefunded: number;
                refundedMinor: number;
                minOrders: number;
                /** @description Whether the orders placed reached the minimum (null without one) */
                minimumMet?: boolean | null;
            }[];
            subscribers: {
                locationId?: string;
                total: number;
                active: number;
                pending: number;
                /** @description Active subscriptions with consent per channel (EMAIL, SMS, PUSH, WHATSAPP) */
                byChannel: {
                    [key: string]: number;
                };
            };
            subscriberGrowth: {
                /** @example 2026-10 */
                month: string;
                /** @description Gross sign-ups */
                count: number;
            }[];
            /** @description Sign-ups minus unsubscribes per month */
            subscriberNetGrowth?: {
                /** @example 2026-10 */
                month: string;
                signUps: number;
                unsubscribes: number;
                net: number;
            }[];
        };
        StaffAdvertorialResults: {
            views: number;
            clicks: number;
            /** @description clicks / views x 100 */
            ctrPct?: number | null;
            /** @description Orders that came through the advertorial and still stand, on one rule for windows and runs: a window's pre-orders whose tracking tag carries it that are not cancelled, a run's orders whose attribution (`cr=adv-...`) does and that still hold a slot on the run */
            orders?: number | null;
            /** @description Orders that came through the advertorial and were cancelled or refunded (not in `orders`) */
            cancelledOrders?: number;
        };
        StaffAdvertorial: {
            /** Format: uuid */
            id: string;
            /** @enum {string} */
            source: "RUN" | "WINDOW";
            sourceId: string;
            sourceName?: string | null;
            sourceCode?: string | null;
            sourceStatus?: string | null;
            /** Format: date-time */
            sourceCloses?: string | null;
            locationId?: string | null;
            locationName?: string | null;
            /** @example A */
            variant: string;
            weight: number;
            priority: number;
            /** @description The words follow the window or run until staff edit them */
            generated: boolean;
            headline: string;
            body: string;
            ctaLabel: string;
            /** Format: date-time */
            startsAt?: string | null;
            /** Format: date-time */
            endsAt?: string | null;
            featuredProducts?: components["schemas"]["StaffFeaturedProduct"][];
            /** @enum {string} */
            status: "DRAFT" | "LIVE" | "PAUSED" | "ENDED";
            /** @enum {string|null} */
            ended?: "SOURCE_CLOSED" | "CANCELLED" | "SCHEDULE" | "STAFF" | null;
            /** @description Visitors can see it right now */
            serving: boolean;
            results: components["schemas"]["StaffAdvertorialResults"];
            createdBy?: string;
            /** Format: date-time */
            createdAt?: string;
            /** Format: date-time */
            updatedAt?: string;
            version: number;
            can?: components["schemas"]["PreorderCan"];
        };
        StaffAdvertorials: {
            items: components["schemas"]["StaffAdvertorial"][];
            can: components["schemas"]["PreorderCan"];
        };
        StaffAdvertorialGenerateRequest: {
            /** @enum {string} */
            source: "RUN" | "WINDOW";
            /** @description Window id or run id */
            sourceId: string;
        };
        StaffAdvertorialRequest: {
            /**
             * @description Required to create; ignored on an edit
             * @enum {string}
             */
            source?: "RUN" | "WINDOW";
            /** @description Required to create; ignored on an edit */
            sourceId?: string;
            /** @example B */
            variant?: string | null;
            weight?: number | null;
            priority?: number | null;
            headline: string;
            body?: string | null;
            ctaLabel: string;
            /** Format: date-time */
            startsAt?: string | null;
            /** Format: date-time */
            endsAt?: string | null;
            /** @description Up to four products the card features. Left out on an edit: the current ones stay; an empty list clears them */
            featuredProducts?: components["schemas"]["StaffFeaturedProduct"][];
        };
        StaffFeaturedProductHits: {
            items: (components["schemas"]["StaffFeaturedProduct"] & {
                sellerName?: string;
            })[];
        };
        /** @description A product featured on the card. The price is not kept: the product page shows today's */
        StaffFeaturedProduct: {
            /** @example ATSHEA0001 */
            atin: string;
            title: string;
            /** @description An https picture */
            imageUrl?: string | null;
        };
        StaffPreorderObject: {
            [key: string]: unknown;
        };
        StaffPreorderItems: {
            items: {
                [key: string]: unknown;
            }[];
            total?: number | null;
            page?: number;
            size?: number;
        } & {
            [key: string]: unknown;
        };
        StaffPreorderList: {
            items: {
                [key: string]: unknown;
            }[];
            total?: number | null;
            /** @description Tab counts: all, open, upcoming, decision (needs a staff decision), closed, draft */
            counts?: {
                [key: string]: number;
            };
            /** @description Minimum order count a new window starts with */
            defaultMinOrders?: number | null;
            can: components["schemas"]["PreorderCan"];
        } & {
            [key: string]: unknown;
        };
        StaffPreorderReason: {
            /** @description Why; logged with who and when */
            reason: string;
        };
        StaffPreorderDecisionRequest: {
            /**
             * @description CANCEL refunds every order in full; PROCEED goes ahead below the minimum
             * @enum {string}
             */
            decision: "CANCEL" | "PROCEED";
            /** @description Why; logged with who and when */
            reason: string;
        };
        StaffPreorderDecisions: {
            items: ({
                id?: string;
                /**
                 * @description AWAITING is the system noting the window closed below its minimum
                 * @enum {string}
                 */
                kind: "AWAITING" | "PROCEED" | "CANCEL" | "EARLY_CLOSE";
                reason: string;
                /** @description Staff subject, or system */
                actor: string;
                /** @description Orders that counted */
                orders?: number;
                minimum?: number;
                /** Format: date-time */
                at: string;
            } & {
                [key: string]: unknown;
            })[];
        };
        StaffPreorderRefunds: {
            total: number;
            /** @description Cancelled; orders-service is refunding */
            pending: number;
            /** @description Captured payment refunded in full */
            refunded: number;
            /** @description Nothing had been captured; the authorisation was released */
            voided: number;
            /** @description Could not be refunded automatically; staff must act */
            failed: number;
            /** @description None pending or failed */
            done: boolean;
        } & {
            [key: string]: unknown;
        };
        /**
         * @description Window fields (delivery-runs PreorderWindow): name, targets[] (country/region[/city] keys), opensAt, closesAt,
         *     deliversOn, ribbon (≤ 80), headline (≤ 140), smsCopy (≤ 160, GSM-7), categories[], door, pickup, pickupPoint,
         *     doorFeeOverride / pickupFeeOverride (minor units, null = the settings' fees), showCount, socialBudget, comms[]
         *     (ANNOUNCE, REMIND_48H, LAST_CALL_6H, CLOSED, OUT_FOR_DELIVERY, PAID_SOCIAL).
         */
        StaffPreorderDraft: {
            name?: string;
            targets?: string[];
            /** Format: date-time */
            opensAt?: string;
            /** Format: date-time */
            closesAt?: string;
            /** Format: date */
            deliversOn?: string;
            ribbon?: string;
            headline?: string;
            smsCopy?: string;
            categories?: string[];
            door?: boolean;
            pickup?: boolean;
            pickupPoint?: {
                [key: string]: unknown;
            } | null;
            doorFeeOverride?: number | null;
            pickupFeeOverride?: number | null;
            showCount?: boolean;
            /** @description Fewest orders the window needs (0 = none). Null: the default on create (`defaultMinOrders` of the list), unchanged on edit. Below it at the close date the window waits for a staff decision */
            minOrders?: number | null;
            comms?: string[];
            version?: number;
        } & {
            [key: string]: unknown;
        };
        StaffPreorderWindow: {
            id?: string;
            /** @example LBK-7 */
            code?: string;
            name?: string;
            /** @description DRAFT, PAUSED, UPCOMING, OPEN, CLOSED, DELIVERED, AWAITING_DECISION (closed below its minimum), CANCELLED */
            status?: string;
            /** @description Fewest orders the window needs (0 = none) */
            minOrders?: number;
            /** @description Orders that count (paid and late adds) */
            orderCount?: number;
            /** @description A minimum is set and orderCount has reached it */
            minimumMet?: boolean;
            /** @description OPEN with the minimum met: staff may close it early */
            canCloseEarly?: boolean;
            /** @description AWAITING_DECISION: staff must cancel or proceed */
            decisionNeeded?: boolean;
            /**
             * @description What became of the window beyond its dates
             * @enum {string|null}
             */
            outcome?: "AWAITING_DECISION" | "PROCEEDED" | "CANCELLED" | null;
            /** @description Window override in minor units (null = the settings' fee for its currency) */
            doorFeeOverride?: number | null;
            pickupFeeOverride?: number | null;
            /** @description Door fee shoppers pay (override, else settings), minor units */
            effectiveDoorFee?: number;
            effectivePickupFee?: number;
            currency?: string;
            pickupWindow?: string | null;
            allowedMethods?: ("CARD" | "WALLET" | "ACH")[];
            creatives?: {
                [key: string]: unknown;
            };
            /** @description Publish checks that fail */
            violations?: {
                [key: string]: unknown;
            }[];
            /** @description The window's own switch (never rewritten by the master switch) */
            active?: boolean;
            /** @description Published and not delivered */
            switchable?: boolean;
            switchState?: components["schemas"]["PreorderSwitchState"];
            /** @description switchState is ON */
            live?: boolean;
            version?: number;
            can: components["schemas"]["PreorderCan"];
        } & {
            [key: string]: unknown;
        };
        /**
         * @description Effective state = master switch AND window switch AND an area on. PAUSED = this window is off ("Off");
         *     GLOBAL_OFF = the master switch holds it ("Off (global switch)"); AREA_OFF = every target area is off;
         *     NOT_LIVE = draft or delivered (no switch).
         * @enum {string}
         */
        PreorderSwitchState: "ON" | "PAUSED" | "GLOBAL_OFF" | "AREA_OFF" | "NOT_LIVE";
        StaffPreorderBulkSwitch: {
            items: ({
                id?: string;
                /** @enum {string} */
                outcome?: "SWITCHED" | "UNCHANGED" | "SKIPPED";
                /** @description The list row now */
                window?: {
                    [key: string]: unknown;
                } | null;
                code?: string | null;
                reason?: string | null;
            } & {
                [key: string]: unknown;
            })[];
            switched?: number;
            unchanged?: number;
            skipped?: number;
            can: components["schemas"]["PreorderCan"];
        } & {
            [key: string]: unknown;
        };
        StaffPreorderRegionRow: {
            /** @example US/TX/Lubbock */
            key: string;
            name: string;
            on: boolean;
            version: number;
            /** @description Live pre-orders selling here (they block removal) */
            windows: string[];
        };
        StaffPreorderRegion: {
            country: string;
            region: string;
            countryName?: string;
            regionName?: string;
            regionLabel?: string;
            wholeRegion?: components["schemas"]["StaffPreorderRegionRow"] | null;
            cities: components["schemas"]["StaffPreorderRegionRow"][];
            /** @description The region's optimistic-lock version (ETag) */
            version: number;
            can: components["schemas"]["PreorderCan"];
        } & {
            [key: string]: unknown;
        };
        /**
         * @description Platform settings (delivery-runs): enabled, fallback (SHIP | WAITLIST), placements {ribbon, hero, badge, pdp,
         *     cart, family}, payment {pickupWindow, allowedMethods
         *     [CARD, WALLET, ACH], lateAdd {savedCard, paymentLink, linkExpiryHours}, missedDelivery {offerRefund,
         *     offerNewDate}}. Answers carry `can`.
         */
        StaffPreorderSettings: {
            enabled?: boolean;
            /** @enum {string} */
            fallback?: "SHIP" | "WAITLIST";
            placements?: {
                [key: string]: boolean;
            };
            payment?: {
                /** @example 10am–2pm */
                pickupWindow?: string;
                allowedMethods?: ("CARD" | "WALLET" | "ACH")[];
                lateAdd?: {
                    savedCard?: boolean;
                    paymentLink?: boolean;
                    /** @description Payment link lifetime in hours; orders-service creates links for at most 24 h */
                    linkExpiryHours?: number;
                };
                missedDelivery?: {
                    offerRefund?: boolean;
                    offerNewDate?: boolean;
                };
            } & {
                [key: string]: unknown;
            };
            version?: number;
            can?: components["schemas"]["PreorderCan"];
        } & {
            [key: string]: unknown;
        };
        StaffPreorderAreas: {
            items?: {
                [key: string]: unknown;
            }[];
            total?: number | null;
            can: components["schemas"]["PreorderCan"];
        } & {
            [key: string]: unknown;
        };
        StaffPreorderLateOrder: {
            customerId: string;
            addressId?: string;
            newAddress?: {
                line1?: string;
                zip?: string;
                placeId?: string;
            };
            address?: components["schemas"]["StaffPreorderLateAddress"];
            /** @constant */
            phoneConfirmed: true;
            items: {
                atin: string;
                qty: number;
            }[];
            /** @enum {string} */
            payment: "SAVED_CARD" | "PAYMENT_LINK";
            /** @example Customer called */
            reason: string;
            note?: string;
        };
        /**
         * @description Delivery address snapshot (delivery-runs PreorderLateAddress). With `addressId` the BFF fills every blank field
         *     from the customer's saved address in identity (fields sent here win); delivery-runs answers 422
         *     `delivery-runs.address-details-required` when street, city, state or postal code is still missing. A saved
         *     address id that is not the customer's is a 422 on `addressId`.
         */
        StaffPreorderLateAddress: {
            fullName?: string;
            phone?: string;
            line1?: string;
            line2?: string;
            city?: string;
            /** @description State / region code */
            region?: string;
            zip?: string;
            country?: string;
            instructions?: string;
        };
        LateAddAddress: {
            id: string;
            label: string;
            fullName?: string;
            phone?: string;
            line1: string;
            line2?: string;
            city: string;
            region: string;
            zip: string;
            country?: string;
            instructions?: string;
        };
        LateAddCustomers: {
            items: {
                id: string;
                name: string;
                phone: string;
                email: string;
                city: string;
                region: string;
                country: string;
                addresses: components["schemas"]["LateAddAddress"][];
                /** @description identity could not list the addresses (enter a new one) */
                addressesUnavailable?: boolean;
            }[];
        };
        /** @description The upstream service's answer, relayed as is (see the operation's description for its schema). */
        MirroredObject: {
            [key: string]: unknown;
        };
        /** @description An upstream list answer wrapped as {items}. */
        MirroredList: {
            items: {
                [key: string]: unknown;
            }[];
        };
        /** @description A page of an upstream list. */
        MirroredPage: {
            items?: {
                [key: string]: unknown;
            }[];
            /** Format: int64 */
            total?: number;
            page?: number;
            size?: number;
        } & {
            [key: string]: unknown;
        };
        /** @description The upstream request body (see the operation's description). */
        MirroredBody: {
            [key: string]: unknown;
        };
        InboundShipmentLine: {
            lineNo?: number;
            sku?: string;
            atin?: string | null;
            /** @description AT-FN unit label code */
            unitLabel?: string | null;
            expectedQty?: number;
            receivedGood?: number;
            receivedDamaged?: number;
            shortQty?: number;
            overQty?: number;
            /** @description Units per case */
            casePack?: number | null;
            cases?: number;
            /** @description Batch on the packing list (GS1 AI 10) */
            lotNo?: string | null;
            /** Format: date */
            mfgDate?: string | null;
            /** Format: date */
            expDate?: string | null;
        } & {
            [key: string]: unknown;
        };
        /** @description An FBA inbound plan or a retail ASN (inventory `InboundShipment`) */
        InboundShipment: {
            /** Format: uuid */
            id: string;
            number: string;
            /** @enum {string} */
            source?: "FBA" | "RETAIL_ASN";
            ownerOrg?: string | null;
            nodeId?: string;
            /** @enum {string} */
            status: "WORKING" | "SHIPPED" | "RECEIVING" | "CLOSED" | "CANCELLED";
            carrier?: string | null;
            trackingNumber?: string | null;
            /** Format: date */
            expectedArrival?: string | null;
            expectedUnits?: number;
            receivedUnits?: number;
            lines: components["schemas"]["InboundShipmentLine"][];
            boxes?: {
                [key: string]: unknown;
            }[];
            /** Format: int64 */
            version?: number;
        } & {
            [key: string]: unknown;
        };
        InboundShipmentPage: {
            items: components["schemas"]["InboundShipment"][];
            /** Format: int64 */
            total: number;
            page?: number;
            size?: number;
        };
        InboundReceiptResult: {
            shipment?: components["schemas"]["InboundShipment"];
            receiptRef?: string | null;
            lots?: components["schemas"]["InventoryLot"][];
            replayed?: boolean;
        } & {
            [key: string]: unknown;
        };
        InboundTrackingResult: {
            shipment?: components["schemas"]["InboundShipment"];
            trackingRegistered?: boolean;
        } & {
            [key: string]: unknown;
        };
        /** @description A batch of one SKU at one node (inventory `Lot`) */
        InventoryLot: {
            /** Format: uuid */
            id: string;
            sku: string;
            lotNo: string;
            nodeId: string;
            ownerOrg?: string | null;
            bin?: string | null;
            qtyOnHand?: number;
            qtyReserved?: number;
            qtyAvailable?: number;
            /** Format: date */
            mfgDate?: string | null;
            /** Format: date */
            expDate?: string | null;
            /** @enum {string} */
            status: "SELLABLE" | "QUARANTINE" | "EXPIRED" | "WRITTEN_OFF" | "DAMAGED";
            /** @enum {string} */
            markdownFlag?: "NONE" | "WITHIN_60" | "WITHIN_30";
            receiptRef?: string | null;
            /** Format: int64 */
            version?: number;
        } & {
            [key: string]: unknown;
        };
        InventoryLotPage: {
            items: components["schemas"]["InventoryLot"][];
            /** Format: int64 */
            total: number;
            page?: number;
            size?: number;
        };
        LotTrace: {
            lot?: components["schemas"]["InventoryLot"];
            movements?: {
                [key: string]: unknown;
            }[];
            relatedLots?: components["schemas"]["InventoryLot"][];
            orders?: {
                [key: string]: unknown;
            }[];
        } & {
            [key: string]: unknown;
        };
        CycleCountLine: {
            lineNo?: number;
            /** Format: uuid */
            lotId?: string;
            sku?: string;
            lotNo?: string;
            bin?: string | null;
            /** Format: date */
            expDate?: string | null;
            expectedQty?: number;
            countedQty?: number | null;
            variance?: number;
            /** @enum {string|null} */
            reasonCode?: "FOUND" | "LOST" | "DAMAGED" | "MISPICK" | "RECEIVING_ERROR" | "THEFT" | "DATA_ENTRY" | "OTHER" | null;
            postedDelta?: number | null;
        } & {
            [key: string]: unknown;
        };
        /** @description inventory `CycleCount` (S281) */
        CycleCount: {
            /** Format: uuid */
            id: string;
            number: string;
            nodeId: string;
            sku?: string | null;
            binPrefix?: string | null;
            blind?: boolean;
            /** @enum {string} */
            status: "OPEN" | "COUNTED" | "POSTED" | "CANCELLED";
            netVariance?: number;
            varianceLines?: number;
            lines: components["schemas"]["CycleCountLine"][];
            /** Format: int64 */
            version?: number;
        } & {
            [key: string]: unknown;
        };
        CycleCountPage: {
            items: components["schemas"]["CycleCount"][];
            /** Format: int64 */
            total: number;
            page?: number;
            size?: number;
        };
        /** @description retail `PurchaseOrder` (amounts in the supplier currency's minor units) */
        PurchaseOrder: {
            /** Format: uuid */
            id: string;
            number: string;
            /** Format: uuid */
            supplierId?: string;
            supplierCode?: string;
            currency?: string;
            destinationNodeId?: string;
            status: string;
            /** Format: int64 */
            totalMinor?: number;
            lines?: {
                [key: string]: unknown;
            }[];
            /** Format: int64 */
            version?: number;
        } & {
            [key: string]: unknown;
        };
        /** @description retail `GoodsReceipt` (counted batches, variances, over-receipt approval) */
        GoodsReceipt: {
            /** Format: uuid */
            id: string;
            number: string;
            /** Format: uuid */
            poId?: string;
            status: string;
            lines?: {
                [key: string]: unknown;
            }[];
            /** Format: int64 */
            version?: number;
        } & {
            [key: string]: unknown;
        };
        /** @description retail `Item` (product master with GTIN, ATIN link and listing) */
        RetailItem: {
            /** Format: uuid */
            id: string;
            sku: string;
            gtin?: string;
            atin?: string | null;
            name: string;
            /** @enum {string} */
            listingStatus?: "DRAFT" | "LIVE" | "PAUSED";
            /** Format: int64 */
            version?: number;
        } & {
            [key: string]: unknown;
        };
        InventoryFlowStage: {
            key: string;
            title: string;
            who: string;
            what: string;
            effect: string;
            /**
             * Format: int64
             * @description null when the service behind the step is unreachable
             */
            count: number | null;
            countLabel: string;
            href: string;
            unavailable?: string;
        };
        InventoryFlow: {
            stages: components["schemas"]["InventoryFlowStage"][];
            /** Format: date-time */
            asOf: string;
        };
        InventoryTraceStep: {
            key: string;
            title: string;
            /** @enum {string} */
            status: "DONE" | "WAITING" | "BROKEN";
            detail: string;
            href?: string;
        };
        InventoryTrace: {
            atin?: string;
            sku?: string;
            title?: string;
            steps: components["schemas"]["InventoryTraceStep"][];
            /** Format: int64 */
            availableUnits: number | null;
            storefrontPath?: string;
            badges: string[];
            /** Format: int64 */
            deliveryDays: number | null;
        };
        StaffDepartment: {
            /** @description The catalog department's node code (what the API sends; never shown to staff) */
            code: string;
            name: string;
            /** @description The evidence a seller must have on file to sell here */
            requires: ("FOOD_PERMIT" | "BEAUTY_LABELLING")[];
        };
        StaffCompliancePrompt: {
            /** @enum {string} */
            requirement: "FOOD_PERMIT" | "BEAUTY_LABELLING";
            /** @description Plain-language English text; the console translates by requirement */
            label: string;
            /** @description Whether the organisation's compliance data already satisfies it; null when it was not checked (a rejected request) */
            satisfied: boolean | null;
        };
        StaffDepartmentRequestRow: {
            /** Format: uuid */
            id: string;
            /** @description Only links to the organisation; staff read orgName */
            orgId: string;
            orgName: string;
            departmentName: string;
            requestedByName: string;
            /** Format: date-time */
            requestedAt: string;
            /** @enum {string} */
            status: "PENDING" | "APPROVED" | "REJECTED";
            decidedByName: string | null;
            /** Format: date-time */
            decidedAt: string | null;
        };
        StaffDepartmentRequestPage: {
            items: components["schemas"]["StaffDepartmentRequestRow"][];
            /** @description Requests matching the filters */
            total: number;
            page: number;
            size: number;
            /** @description Requests waiting for a decision, whatever the filters say */
            pending: number;
            /** @description The seller service holds more requests than it lists (200 per status) */
            truncated: boolean;
            /** @description Whether the staff member holds applications:approve */
            canDecide: boolean;
        };
        StaffDepartmentRequest: components["schemas"]["StaffDepartmentRequestRow"] & {
            /** @description What the seller wrote when asking */
            note: string | null;
            /** @description The approver's note; for a rejection, the reason the seller reads */
            decisionNote: string | null;
            prompts: components["schemas"]["StaffCompliancePrompt"][];
            /** @description The departments the organisation may sell in now, by name */
            currentDepartments: components["schemas"]["StaffDepartment"][];
            /** @description AfroTransact Retail sells in every department */
            exempt: boolean;
            canDecide: boolean;
        };
        StaffDepartmentApprove: {
            /** @description Optional; shown to the seller with the decision */
            note?: string;
        };
        StaffDepartmentReject: {
            /** @description Shown to the seller */
            reason: string;
        };
        StaffOrgDepartments: {
            orgId: string;
            orgName: string;
            /** @description AfroTransact Retail sells in every department and cannot be overridden */
            exempt: boolean;
            departments: components["schemas"]["StaffDepartment"][];
            /** @description Every department of the catalog, by name: what an override chooses from */
            catalog: components["schemas"]["StaffDepartment"][];
            /** @description Holds applications:approve and the organisation is not exempt */
            canEdit: boolean;
            /** @description The organisation's requests waiting for a decision */
            pendingRequests: number;
        };
        StaffOrgDepartmentsSet: {
            /** @description Catalog department codes; the complete new set */
            departments: string[];
            /** @description Why the departments change (audited) */
            reason: string;
        };
        StaffTaxDoc: {
            [key: string]: unknown;
        };
        StaffTaxProfilePage: {
            items: components["schemas"]["StaffTaxProfileRow"][];
            total: number;
            page: number;
            size: number;
            departments: {
                code: string;
                name: string;
                count: number;
            }[];
            statuses: {
                value: string;
                label: string;
                count: number;
            }[];
            ruleVersion?: string;
            canChange: boolean;
        };
        StaffTaxProfileRow: {
            categoryCode: string;
            name: string;
            department: string;
            departmentName: string;
            /** @enum {string} */
            status: "ACTIVE" | "NEEDS_APPROVAL" | "BLOCKED_BUNDLE" | "REFINE_CODE" | "CONFLICT_OPEN";
            statusLabel: string;
            statusExplain?: string;
            stripeCodes?: string[];
            stripeCodeList?: string;
            defaultOutcome?: string;
            defaultOutcomeLabel?: string;
            scenarioCount: number;
            ruleVersion?: string;
            openDecision?: number | null;
        };
        StaffTaxProfile: components["schemas"]["StaffTaxProfileRow"] & {
            conflictingCodes?: string[];
            facts: {
                [key: string]: unknown;
            }[];
            decisions: {
                [key: string]: unknown;
            }[];
            /** @description Notes flagged for the tax professional */
            notes: {
                [key: string]: unknown;
            }[];
            history: {
                [key: string]: unknown;
            }[];
            changedByName?: string;
            changedAt?: string;
            canChange: boolean;
            actions: {
                [key: string]: unknown;
            }[];
            readOnlyReason?: string;
        };
        StaffTaxProfileStatusChange: {
            /** @enum {string} */
            status: "ACTIVE" | "NEEDS_APPROVAL";
            reason: string;
            /** @description The tax professional or firm who signed off; required when lifting a gate */
            approvedBy?: string;
            /** @description Reference of the signed-off decision or opinion letter; required when lifting a gate */
            decisionRef?: string;
        };
        StaffTaxLiveWithoutDecisionPage: {
            items: components["schemas"]["StaffTaxLiveWithoutDecisionRow"][];
            /** Format: int64 */
            total: number;
            page: number;
            size: number;
            /** @description False when catalog could not ask tax-returns: the list is only catalog's own check and may be incomplete, never read as all clear */
            taxReturnsChecked?: boolean;
        };
        StaffTaxLiveWithoutDecisionRow: {
            atin: string;
            title: string;
            sellerName: string;
            categoryName: string;
            updatedAt?: string;
            variants: {
                atin: string;
                sku: string;
                status: string;
                statusLabel: string;
                why: string;
            }[];
        };
        StaffTaxReviewPage: {
            items: components["schemas"]["StaffTaxReviewRow"][];
            total: number;
            page: number;
            size: number;
            status: string;
            statuses?: {
                [key: string]: unknown;
            }[];
            /** @description The reasons a person is needed, for the filter (value is the code, label the English fallback) */
            reasons?: {
                value: string;
                label: string;
            }[];
            canDecide: boolean;
        };
        StaffTaxReviewSellers: {
            items: {
                id: string;
                name: string;
            }[];
        };
        StaffTaxReviewRow: {
            atin: string;
            gtin?: string;
            /** @description The product's name: read from catalog by the variant ATIN when tax-returns has none yet, never blank for a variant catalog knows */
            title: string;
            /** @description Which variant it is, from its options ("5 lb · Parboiled"); empty for a one-variant product */
            variantLabel?: string;
            /** @description Seller names (never ids; "Unknown seller" when the directory cannot name one) */
            sellers: string[];
            /** @description First public photo of the variant (else the product's); empty when catalog has none */
            imageUrl?: string;
            categoryCode: string;
            categoryName: string;
            status: string;
            statusLabel: string;
            /** @description Plain reason this needs a person */
            why: string;
            /** @description Why a person is needed, as a code derived from the stored state and read only: CONFLICT, NO_MATCHING_RULE, MISSING_FACT, REGULATED_CATEGORY, AUDIT_SAMPLE, CODE_TO_VERIFY, BLOCKED, CHANGED, WITH_SELLER or NEW_LISTING; empty when nothing waits */
            reviewReasonCode?: string;
            /** @description English fallback for reviewReasonCode */
            reviewReasonLabel?: string;
            proposed: {
                [key: string]: unknown;
            };
            classifiedAt?: string;
            classifiedByName?: string;
            reviewedAt?: string;
            reviewedByName?: string;
            ruleVersion?: string;
            /** @description Approved by the system and live; waits in the Audit sample for a reviewer to confirm or reclassify it */
            auditSample?: boolean;
            /** @description Approved by the system under the risk-based rule, not by a person */
            autoApproved?: boolean;
        };
        StaffTaxReview: components["schemas"]["StaffTaxReviewRow"] & {
            /** @description An audit sample item the signed-in person may confirm (POST approve with a reason) or reclassify */
            canConfirm?: boolean;
            departmentName?: string;
            profileStatus?: string;
            profileStatusLabel?: string;
            facts: {
                [key: string]: unknown;
            }[];
            sellerListings?: {
                [key: string]: unknown;
            }[];
            evidence: {
                [key: string]: unknown;
            }[];
            decision?: {
                [key: string]: unknown;
            };
            audit: {
                [key: string]: unknown;
            }[];
            canDecide: boolean;
            canApprove: boolean;
            approve: {
                [key: string]: unknown;
            };
            refinedProviderCodes?: {
                [key: string]: unknown;
            };
            /** @description Present only when tax-returns reports it */
            ordersAffected?: number;
        };
        StaffTaxApprove: {
            reason: string;
            staffFacts?: {
                [key: string]: unknown;
            };
            refinedProviderCodes?: {
                [key: string]: string;
            };
        };
        StaffTaxReclassify: {
            categoryCode: string;
            productTypeCode?: string;
            reason: string;
        };
        StaffTaxRequestInformation: {
            /** @description What the seller is asked to provide */
            message: string;
        };
        StaffTaxCodeMap: {
            /** @enum {string} */
            provider: "STRIPE" | "AVALARA";
            providerLabel?: string;
            activeProvider?: string;
            items: components["schemas"]["StaffTaxCodeEntry"][];
            total: number;
            page: number;
            size: number;
            completeness: components["schemas"]["StaffTaxCompleteness"];
            canEdit: boolean;
            states?: {
                [key: string]: unknown;
            }[];
        };
        StaffTaxCompleteness: {
            needed: number;
            mapped: number;
            verified: number;
            unmapped: number;
            unverified: number;
            percent: number;
            complete: boolean;
        };
        StaffTaxCodeEntry: {
            internalTaxCode: string;
            categoryCode?: string;
            categoryName?: string;
            outcome: string;
            outcomeLabel?: string;
            outcomeName?: string;
            provider: string;
            providerCode: string | null;
            verified: boolean;
            /** @enum {string} */
            state: "NOT_NEEDED" | "UNMAPPED" | "UNVERIFIED" | "VERIFIED";
            stateLabel: string;
            note?: string;
            mapVersion?: number;
            changedByName?: string;
            changedAt?: string;
        };
        StaffTaxCodeUpdate: {
            /** @enum {string} */
            provider: "STRIPE" | "AVALARA";
            /** @description Empty or null clears the code */
            providerCode?: string | null;
            verified?: boolean;
            reason: string;
        };
        StaffTaxCodeMapExport: {
            filename: string;
            csv: string;
            rows: number;
        };
        StaffTaxCodeMapImport: {
            /** @enum {string} */
            provider: "STRIPE" | "AVALARA";
            csv: string;
            dryRun?: boolean;
            /** @description Required unless dryRun */
            reason?: string;
        };
        StaffTaxCodeMapImportResult: {
            provider: string;
            rows: number;
            changed: number;
            unchanged: number;
            applied: number;
            dryRun: boolean;
            /** @description The file has invalid rows so nothing was applied */
            blocked?: boolean;
            problems: {
                [key: string]: unknown;
            }[];
            preview: {
                [key: string]: unknown;
            }[];
        };
        StaffTaxConnectionTest: {
            /** @enum {string} */
            provider: "STRIPE" | "AVALARA";
            label: string;
            /** @enum {string} */
            status: "OK" | "FAILED" | "NOT_CONFIGURED";
            /** @description One plain sentence: accepted, not accepted, or not set up */
            headline: string;
            configured: boolean;
            authenticated: boolean;
            /** @description Account or user name the provider reported; empty when it did not */
            accountName?: string;
            /** @description sandbox or production */
            environment?: string;
            /** @description What worked or what to fix; never a credential */
            message: string;
        };
        StaffTaxMethod: {
            /** @enum {string} */
            method: "RULES" | "STRIPE_TAX" | "AVALARA";
            methodLabel: string;
            methodExplain: string;
            shadowProvider?: string;
            shadowLabel?: string;
            activeProvider?: string;
            options: {
                [key: string]: unknown;
            }[];
            shadowOptions: {
                [key: string]: unknown;
            }[];
            providers: {
                [key: string]: unknown;
            }[];
            history: {
                [key: string]: unknown;
            }[];
            changedByName?: string;
            changedAt?: string;
            runbookPath: string;
            canConfigure: boolean;
            draftNotice?: string;
        };
        StaffTaxMethodChange: {
            /** @enum {string} */
            method: "RULES" | "STRIPE_TAX" | "AVALARA";
            /** @enum {string|null} */
            shadowProvider?: "STRIPE" | "AVALARA" | null | "";
            reason: string;
        };
        StaffTaxReviewSettings: {
            /** @enum {string} */
            mode: "ALL" | "RISK_BASED";
            modeLabel: string;
            modeExplain: string;
            options: {
                [key: string]: unknown;
            }[];
            categories: {
                [key: string]: unknown;
            }[];
            /** @description Names of the categories on the always-review list */
            alwaysReviewNames?: string[];
            alwaysReviewStatuses: {
                [key: string]: unknown;
            }[];
            auditPercent: number;
            auditExplain?: string;
            history: {
                [key: string]: unknown;
            }[];
            changedByName?: string;
            changedAt?: string;
            canChange: boolean;
            /** @description Plain-language note: Review by risk is the default; what still waits for a tax reviewer in both modes */
            warning: string;
        };
        StaffTaxReviewSettingsChange: {
            /** @enum {string} */
            mode: "ALL" | "RISK_BASED";
            /** @description Category codes; replaces the list, absent keeps it */
            alwaysReview?: string[];
            auditPercent?: number;
            reason: string;
        };
        StaffTaxShadow: {
            provider: string;
            providerLabel?: string;
            from: string;
            to: string;
            shadowOff: boolean;
            message?: string;
            linesCompared?: number;
            linesDiffering?: number;
            differingPct?: number;
            absoluteDifferenceText?: string;
            netDifferenceText?: string;
            byCode?: {
                [key: string]: unknown;
            }[];
            byCategory?: {
                [key: string]: unknown;
            }[];
            byOutcome?: {
                [key: string]: unknown;
            }[];
            /** @description Only when tax-returns sends shipToState on a difference */
            byState?: {
                [key: string]: unknown;
            }[];
            kinds?: {
                [key: string]: unknown;
            }[];
            /** @description One card per provider shadow mode can quote: whether it is configured, charging or being asked, and how its recorded lines came out (answered, differs, no answer, no code) */
            providers?: {
                [key: string]: unknown;
            }[];
            /** @description Order lines with our quote and a cell per provider (`quotes`): state ANSWERED, NOT_CONFIGURED, TIMEOUT, ERROR, NO_CODE or NOT_ASKED, the reason naming the provider, tax and difference only when it answered. Filtered by status and search, paged. */
            items?: {
                [key: string]: unknown;
            }[];
            status?: string;
            search?: string;
            /** @description Lines recorded in the period before filters */
            linesInPeriod?: number;
            /** @description More rows exist than the side-by-side table reads (first 2000) */
            comparisonPartial?: boolean;
            total?: number;
            page?: number;
            size?: number;
            /** @description More differences exist than were read */
            partial?: boolean;
            readiness?: components["schemas"]["StaffTaxReadiness"];
            runbookPath?: string;
            canConfigure: boolean;
        };
        StaffTaxReadiness: {
            ready: boolean;
            headline: string;
            checks: {
                key: string;
                title: string;
                ok: boolean;
                detail: string;
            }[];
            /** @enum {string} */
            thresholdSource: "DEFAULT" | "TAX_RETURNS";
            thresholds: {
                [key: string]: unknown;
            };
            rateNote?: string;
        };
    };
    responses: {
        /** @description RFC 9457 problem */
        Problem: {
            headers: {
                [name: string]: unknown;
            };
            content: {
                "application/problem+json": components["schemas"]["Problem"];
            };
        };
        /** @description Validation failed; `errors` maps request properties to messages */
        ValidationProblem: {
            headers: {
                [name: string]: unknown;
            };
            content: {
                "application/problem+json": components["schemas"]["Problem"];
            };
        };
    };
    parameters: {
        TaxonomyNodeId: string;
        TaxonomyTypeCode: string;
        /** @description The version of the node or schema as loaded (optimistic locking); 412 VERSION_CONFLICT when someone changed it since. */
        TaxonomyIfMatch: string;
        /**
         * @description Sort column and direction, `<column>,asc|desc` (the Spring Data convention); repeat for secondary keys (at most
         *     3). Any column of the table. Empty cells sort last in both directions.
         */
        Sort: string[];
        Resource: components["schemas"]["ResourceKey"];
        RecordId: string;
        ExportId: string;
        ShipmentId: string;
        /** @description Delivery run id (delivery-runs) */
        RunId: string;
        /** @description Window id or code */
        PreorderId: string;
        LocationId: string;
        PreorderRunId: string;
        AdvertorialId: string;
        DeliveryFeeMethod: "AFROTRANSACT_DELIVERY" | "CARRIER" | "PICKUP";
        /** @description ISO 4217 code, for example USD */
        DeliveryFeeCurrency: string;
        CreativeSlot: "HERO" | "PDP" | "STORY" | "FEED" | "EMAIL";
        /** @example order.confirmed */
        TemplateKey: string;
        /** @description Makes retries safe (same key = same result). */
        IdempotencyKey: string;
        /** @description Same key = same refund; never refunds twice. */
        IdempotencyKeyRequired: string;
        ContentPageKind: "legal" | "help";
        /** @description A legal document key (conditions-of-use…) or a help page slug */
        ContentPageKey: string;
        /** @description A legal version (3.2) or a help revision number (7) */
        ContentPageVersion: string;
        MarketCountryCode: string;
        MarketRegionCode: string;
        /** @description The version from the ETag (optimistic locking). */
        IfMatch: string;
        PlanCode: string;
        BillingId: string;
        BillingOrgId: string;
        BillingInvoiceId: string;
    };
    requestBodies: never;
    headers: never;
    pathItems: never;
}
export type $defs = Record<string, never>;
export interface operations {
    getStaffOrderCounts: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Counts */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        pendingPayment: number;
                        placed: number;
                        inProgress: number;
                        completed: number;
                        cancelled: number;
                        open: number;
                    };
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    getPayoutAutomation: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": Record<string, never>;
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            422: components["responses"]["Problem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    setPayoutMode: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": Record<string, never>;
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": Record<string, never>;
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            422: components["responses"]["Problem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    setPayoutConditions: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": Record<string, never>;
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": Record<string, never>;
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            422: components["responses"]["Problem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    setPayoutSchedule: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": Record<string, never>;
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": Record<string, never>;
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            422: components["responses"]["Problem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    decidePayoutChange: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": Record<string, never>;
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": Record<string, never>;
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            422: components["responses"]["Problem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    getPayoutAutomationHistory: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": Record<string, never>[];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            422: components["responses"]["Problem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    getLatestPayoutRun: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": Record<string, never>;
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            422: components["responses"]["Problem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    previewPayoutRun: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": Record<string, never>;
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            422: components["responses"]["Problem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    blockAutomaticPayout: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                orgId: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": Record<string, never>;
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": Record<string, never>;
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            422: components["responses"]["Problem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    getStaffSession: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Session */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffSession"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    getStaffDashboard: {
        parameters: {
            query?: {
                rangeDays?: 7 | 30 | 90;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Dashboard */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffDashboard"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
        };
    };
    getStaffAssistant: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Status */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffAssistantStatus"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    staffAssistantChat: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    message: string;
                    history?: {
                        /** @enum {string} */
                        role: "user" | "assistant";
                        content: string;
                    }[];
                    language?: string;
                };
            };
        };
        responses: {
            /** @description Answer */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffAssistantReply"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            429: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    searchStaffLookup: {
        parameters: {
            query?: {
                /** @description Part of the name; 2 characters or more when given */
                q?: string;
            };
            header?: never;
            path: {
                kind: "drivers" | "sellers" | "staff";
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Matches */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffLookupResult"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            503: components["responses"]["Problem"];
        };
    };
    getStaffHomeSettings: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Settings */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffHomeSettings"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
        };
    };
    saveStaffHomeSettings: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["StaffHomeSettingsSave"];
            };
        };
        responses: {
            /** @description Saved */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffHomeSettings"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
        };
    };
    listStaffHomeSettingsVersions: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Versions newest first */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffHomeSettingsVersion"][];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
        };
    };
    revertStaffHomeSettings: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    toVersion: number;
                    reason: string;
                };
            };
        };
        responses: {
            /** @description Reverted */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffHomeSettings"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
        };
    };
    listStaffHomeCommunities: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Registry */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffHomeCommunities"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
        };
    };
    putStaffHomeCommunity: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                key: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["StaffHomeCommunityWrite"];
            };
        };
        responses: {
            /** @description Saved */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffHomeCommunity"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
        };
    };
    deleteStaffHomeCommunity: {
        parameters: {
            query: {
                reason: string;
            };
            header?: never;
            path: {
                key: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Removed */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
        };
    };
    previewStaffHome: {
        parameters: {
            query?: {
                zip?: string;
                signedIn?: boolean;
                locale?: "en" | "fr" | "es" | "ar" | "yo";
                /** @description Default now. May be in the future. */
                asOf?: string;
                catalog?: "live" | "0" | "10" | "100" | "10000";
                seed?: string;
                deterministic?: boolean;
                variant?: string;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Preview */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffHomePreview"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
        };
    };
    listStaffResource: {
        parameters: {
            query?: {
                /** @description Search over every column the table shows */
                q?: string;
                /**
                 * @description Sort column and direction, `<column>,asc|desc` (the Spring Data convention); repeat for secondary keys (at most
                 *     3). Any column of the table. Empty cells sort last in both directions.
                 */
                sort?: components["parameters"]["Sort"];
                /** @description One of the page's facet values (deep links; the console shows no facet chips) */
                status?: string;
                page?: number;
                size?: number;
                /** @description nextCursor of the previous page (cursor-paged upstreams) */
                cursor?: string;
            };
            header?: never;
            path: {
                resource: components["parameters"]["Resource"];
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Table page */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ResourcePage"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    createStaffRecord: {
        parameters: {
            query?: never;
            header?: {
                /** @description Makes retries safe (same key = same result). */
                "Idempotency-Key"?: components["parameters"]["IdempotencyKey"];
            };
            path: {
                resource: components["parameters"]["Resource"];
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["RecordValues"];
            };
        };
        responses: {
            /** @description Created record */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["RecordDetail"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    getStaffRecord: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                resource: components["parameters"]["Resource"];
                id: components["parameters"]["RecordId"];
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Record */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["RecordDetail"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    updateStaffRecord: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                resource: components["parameters"]["Resource"];
                id: components["parameters"]["RecordId"];
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["RecordValues"];
            };
        };
        responses: {
            /** @description Saved record */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["RecordDetail"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    runStaffAction: {
        parameters: {
            query?: never;
            header?: {
                /** @description Makes retries safe (same key = same result). */
                "Idempotency-Key"?: components["parameters"]["IdempotencyKey"];
            };
            path: {
                resource: components["parameters"]["Resource"];
                id: components["parameters"]["RecordId"];
                action: string;
            };
            cookie?: never;
        };
        requestBody?: {
            content: {
                "application/json": components["schemas"]["RecordValues"];
            };
        };
        responses: {
            /** @description Updated record */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["RecordDetail"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    openStaffRecordFile: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                resource: string;
                id: string;
                fileId: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Redirect to the file */
            302: {
                headers: {
                    Location?: string;
                    [name: string]: unknown;
                };
                content?: never;
            };
            404: components["responses"]["Problem"];
        };
    };
    addStaffNote: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                resource: components["parameters"]["Resource"];
                id: components["parameters"]["RecordId"];
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["NoteRequest"];
            };
        };
        responses: {
            /** @description Updated record */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["RecordDetail"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            503: components["responses"]["Problem"];
        };
    };
    listStaffExports: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Export jobs */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ExportJobList"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
        };
    };
    createStaffExport: {
        parameters: {
            query?: never;
            header?: {
                /** @description Makes retries safe (same key = same result). */
                "Idempotency-Key"?: components["parameters"]["IdempotencyKey"];
            };
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ExportRequest"];
            };
        };
        responses: {
            /** @description Export ready */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ExportJob"];
                };
            };
            /** @description Export queued */
            202: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ExportJob"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    getStaffExport: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                exportId: components["parameters"]["ExportId"];
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Export job */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ExportJob"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
        };
    };
    downloadStaffExport: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                exportId: components["parameters"]["ExportId"];
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Signed download URL */
            302: {
                headers: {
                    /** @description Signed URL of the file */
                    Location?: string;
                    [name: string]: unknown;
                };
                content?: never;
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            410: components["responses"]["Problem"];
        };
    };
    getStaffExportFile: {
        parameters: {
            query: {
                /** @description Unix seconds */
                expires: number;
                sig: string;
            };
            header?: never;
            path: {
                exportId: components["parameters"]["ExportId"];
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description File */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "text/csv": string;
                    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": string;
                    "application/pdf": string;
                };
            };
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            410: components["responses"]["Problem"];
        };
    };
    searchSupportCustomers: {
        parameters: {
            query: {
                q: string;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Matches */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["CustomerSearch"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    getSupportCustomer: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                customerId: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Customer 360 */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Customer360"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    supportRefund: {
        parameters: {
            query?: never;
            header: {
                /** @description Same key = same refund; never refunds twice. */
                "Idempotency-Key": components["parameters"]["IdempotencyKeyRequired"];
            };
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["SupportRefundRequest"];
            };
        };
        responses: {
            /** @description Refund issued */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SupportActionResult"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    supportResendNotification: {
        parameters: {
            query?: never;
            header?: {
                /** @description Makes retries safe (same key = same result). */
                "Idempotency-Key"?: components["parameters"]["IdempotencyKey"];
            };
            path: {
                notificationId: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["SupportResendRequest"];
            };
        };
        responses: {
            /** @description Queued again */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SupportActionResult"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    supportCancelShipment: {
        parameters: {
            query?: never;
            header?: {
                /** @description Makes retries safe (same key = same result). */
                "Idempotency-Key"?: components["parameters"]["IdempotencyKey"];
            };
            path: {
                shipmentId: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["SupportCancelRequest"];
            };
        };
        responses: {
            /** @description Cancelled */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SupportActionResult"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    listStaffPlans: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffPlan"][];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    createStaffPlan: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["StaffCreatePlanRequest"];
            };
        };
        responses: {
            /** @description Created */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffPlan"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    getStaffPlan: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                code: components["parameters"]["PlanCode"];
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffPlan"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    updateStaffPlan: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                code: components["parameters"]["PlanCode"];
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["StaffUpdatePlanRequest"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffPlan"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    saveStaffPlanDraft: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                code: components["parameters"]["PlanCode"];
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["StaffPlanPrices"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffPlan"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    publishStaffPlan: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                code: components["parameters"]["PlanCode"];
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffPlan"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    retireStaffPlan: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                code: components["parameters"]["PlanCode"];
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffPlan"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    setStaffPlanInvites: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                code: components["parameters"]["PlanCode"];
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["StaffPlanInvitesRequest"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffPlan"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    previewStaffPlanMigration: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                code: components["parameters"]["PlanCode"];
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffPlanMigrationPreview"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    migrateStaffPlan: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                code: components["parameters"]["PlanCode"];
            };
            cookie?: never;
        };
        requestBody?: {
            content: {
                "application/json": components["schemas"]["StaffPlanMigrationRequest"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffPlanMigrationResult"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    listStaffTrialCampaigns: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffTrialCampaign"][];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    createStaffTrialCampaign: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["StaffTrialCampaignRequest"];
            };
        };
        responses: {
            /** @description Created */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffTrialCampaign"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    updateStaffTrialCampaign: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: components["parameters"]["BillingId"];
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["StaffTrialCampaignRequest"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffTrialCampaign"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    setStaffTrialCampaignStatus: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: components["parameters"]["BillingId"];
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["StaffBillingStatusRequest"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffTrialCampaign"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    listStaffRewardRules: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffRewardRule"][];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    createStaffRewardRule: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["StaffRewardRuleRequest"];
            };
        };
        responses: {
            /** @description Created */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffRewardRule"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    previewStaffRewardRule: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["StaffRewardRuleRequest"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffRewardPreview"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    updateStaffRewardRule: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: components["parameters"]["BillingId"];
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["StaffRewardRuleRequest"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffRewardRule"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    setStaffRewardRuleStatus: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: components["parameters"]["BillingId"];
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["StaffBillingStatusRequest"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffRewardRule"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    listStaffBillingGrants: {
        parameters: {
            query?: {
                orgId?: string;
                source?: string;
                type?: string;
                ruleId?: string;
                q?: string;
                page?: number;
                size?: number;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffBillingGrantPage"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    listStaffPlanFeeDisputes: {
        parameters: {
            query?: {
                outcome?: "OPEN" | "WON" | "LOST";
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffPlanFeeDispute"][];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    listStaffBillingReasonCodes: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffBillingReasonCode"][];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    searchStaffBillingOrgs: {
        parameters: {
            query: {
                q: string;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffBillingOrgSearch"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    getStaffBillingPanel: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                orgId: components["parameters"]["BillingOrgId"];
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffBillingPanel"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    creditStaffBillingOrg: {
        parameters: {
            query?: never;
            header?: {
                /** @description Makes retries safe (same key = same result). */
                "Idempotency-Key"?: components["parameters"]["IdempotencyKey"];
            };
            path: {
                orgId: components["parameters"]["BillingOrgId"];
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["StaffCreditRequest"];
            };
        };
        responses: {
            /** @description Created */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffBillingGrant"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    giveStaffBillingFreeDays: {
        parameters: {
            query?: never;
            header?: {
                /** @description Makes retries safe (same key = same result). */
                "Idempotency-Key"?: components["parameters"]["IdempotencyKey"];
            };
            path: {
                orgId: components["parameters"]["BillingOrgId"];
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["StaffDaysRequest"];
            };
        };
        responses: {
            /** @description Created */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffBillingGrant"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    giveStaffBillingFreeMonths: {
        parameters: {
            query?: never;
            header?: {
                /** @description Makes retries safe (same key = same result). */
                "Idempotency-Key"?: components["parameters"]["IdempotencyKey"];
            };
            path: {
                orgId: components["parameters"]["BillingOrgId"];
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["StaffMonthsRequest"];
            };
        };
        responses: {
            /** @description Created */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffBillingGrant"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    setStaffBillingChargeGate: {
        parameters: {
            query?: never;
            header?: {
                /** @description Makes retries safe (same key = same result). */
                "Idempotency-Key"?: components["parameters"]["IdempotencyKey"];
            };
            path: {
                orgId: components["parameters"]["BillingOrgId"];
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["StaffChargeGateRequest"];
            };
        };
        responses: {
            /** @description Created */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffBillingGrant"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    clearStaffBillingChargeGate: {
        parameters: {
            query?: never;
            header?: {
                /** @description Makes retries safe (same key = same result). */
                "Idempotency-Key"?: components["parameters"]["IdempotencyKey"];
            };
            path: {
                orgId: components["parameters"]["BillingOrgId"];
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["StaffWaiveRequest"];
            };
        };
        responses: {
            /** @description Created */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffBillingGrant"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    overrideStaffBillingTrial: {
        parameters: {
            query?: never;
            header?: {
                /** @description Makes retries safe (same key = same result). */
                "Idempotency-Key"?: components["parameters"]["IdempotencyKey"];
            };
            path: {
                orgId: components["parameters"]["BillingOrgId"];
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["StaffDaysRequest"];
            };
        };
        responses: {
            /** @description Created */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffBillingGrant"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    waiveStaffBillingInvoice: {
        parameters: {
            query?: never;
            header?: {
                /** @description Makes retries safe (same key = same result). */
                "Idempotency-Key"?: components["parameters"]["IdempotencyKey"];
            };
            path: {
                orgId: components["parameters"]["BillingOrgId"];
                invoiceId: components["parameters"]["BillingInvoiceId"];
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["StaffWaiveRequest"];
            };
        };
        responses: {
            /** @description Created */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffBillingGrant"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    refundStaffPlanFee: {
        parameters: {
            query?: never;
            header?: {
                /** @description Makes retries safe (same key = same result). */
                "Idempotency-Key"?: components["parameters"]["IdempotencyKey"];
            };
            path: {
                orgId: components["parameters"]["BillingOrgId"];
                invoiceId: components["parameters"]["BillingInvoiceId"];
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["StaffPlanFeeRefundRequest"];
            };
        };
        responses: {
            /** @description Created */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffPlanFeeRefund"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    getStaffInvoiceAdjustments: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                orgId: components["parameters"]["BillingOrgId"];
                invoiceId: components["parameters"]["BillingInvoiceId"];
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffInvoiceAdjustments"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    assignStaffPlan: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                orgId: components["parameters"]["BillingOrgId"];
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["StaffAssignPlanRequest"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffPlanChange"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    overrideStaffPlanFeeCollection: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                orgId: components["parameters"]["BillingOrgId"];
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["StaffPlanFeeCollectionRequest"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffPlanFeeCollection"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    getStaffBillingSettings: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffBillingSettings"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    updateStaffBillingSettings: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["StaffBillingSettingsRequest"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffBillingSettings"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    getStaffFees: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Fees overview */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["FeesOverview"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    searchFeeOrgs: {
        parameters: {
            query: {
                q: string;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Matches (at most 20) */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["FeeOrgSearch"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    createFeeSchedule: {
        parameters: {
            query?: never;
            header?: {
                /** @description Makes retries safe (same key = same result). */
                "Idempotency-Key"?: components["parameters"]["IdempotencyKey"];
            };
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["FeeScheduleDraft"];
            };
        };
        responses: {
            /** @description Created */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["FeeScheduleView"];
                };
            };
            400: components["responses"]["Problem"];
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    cancelFeeSchedule: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                scheduleId: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["FeeCancelRequest"];
            };
        };
        responses: {
            /** @description Cancelled */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["FeeScheduleView"];
                };
            };
            400: components["responses"]["Problem"];
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    quoteStaffDelivery: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["DeliveryQuoteRequest"];
            };
        };
        responses: {
            /** @description Quote */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["DeliveryQuote"];
                };
            };
            400: components["responses"]["Problem"];
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    importStaffTaxRates: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["TaxRatesImportRequest"];
            };
        };
        responses: {
            /** @description Import result */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["TaxRatesImportResult"];
                };
            };
            400: components["responses"]["Problem"];
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    listNegotiatedRates: {
        parameters: {
            query?: {
                orgId?: string;
                type?: "COMMISSION" | "CONNECTION_FEE" | "FBA_FEE";
                status?: "SCHEDULED" | "ACTIVE" | "ENDED" | "EXPIRED";
                q?: string;
                page?: number;
                size?: number;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Negotiated rates */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["NegotiatedRatePage"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    createNegotiatedRate: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["NegotiatedRateDraft"];
            };
        };
        responses: {
            /** @description Created */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["NegotiatedRate"];
                };
            };
            400: components["responses"]["Problem"];
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    endNegotiatedRate: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                rateId: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["NegotiatedRateEnd"];
            };
        };
        responses: {
            /** @description Ended */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["NegotiatedRate"];
                };
            };
            400: components["responses"]["Problem"];
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    calculateFeeRate: {
        parameters: {
            query: {
                orgId: string;
                category: string;
                kind?: "PRODUCT" | "SERVICE";
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Effective rate */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["FeeRateQuote"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    negotiatePlanPrice: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                orgId: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["NegotiatedPlanDraft"];
            };
        };
        responses: {
            /** @description Private plan created and the organisation invited */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["NegotiatedPlan"];
                };
            };
            400: components["responses"]["Problem"];
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    listStaffDeliveries: {
        parameters: {
            query?: {
                /** @description Comma separated: ready, picked_up, in_transit, out_for_delivery, delivery_failed, delivered, returned, placed, confirmed, packed */
                status?: string;
                mode?: "AFROTRANSACT_DELIVERY" | "FULFILLED_BY_AFROTRANSACT";
                /** @description Order number, seller, customer, city or assignee */
                q?: string;
                /** @description `me`, `unassigned` or a staff id */
                assignee?: string;
                /** @description Customer city */
                city?: string;
                seller?: string;
                sort?: "promised" | "order" | "seller" | "city" | "status" | "updated";
                desc?: boolean;
                page?: number;
                size?: number;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description A page of the queue */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["DeliveryList"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    listStaffDeliveryCouriers: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Staff */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["DeliveryCourier"][];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    requestStaffDeliveryPhotoUpload: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["DeliveryUploadRequest"];
            };
        };
        responses: {
            /** @description Upload ticket */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["DeliveryUploadTicket"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            503: components["responses"]["Problem"];
        };
    };
    getStaffDelivery: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                shipmentId: components["parameters"]["ShipmentId"];
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description The delivery */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["DeliveryDetail"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    takeStaffDelivery: {
        parameters: {
            query?: never;
            header?: {
                /** @description Makes retries safe (same key = same result). */
                "Idempotency-Key"?: components["parameters"]["IdempotencyKey"];
            };
            path: {
                shipmentId: components["parameters"]["ShipmentId"];
            };
            cookie?: never;
        };
        requestBody?: {
            content: {
                "application/json": components["schemas"]["DeliveryActionRequest"];
            };
        };
        responses: {
            /** @description The delivery now */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["DeliveryDetail"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            503: components["responses"]["Problem"];
        };
    };
    assignStaffDelivery: {
        parameters: {
            query?: never;
            header?: {
                /** @description Makes retries safe (same key = same result). */
                "Idempotency-Key"?: components["parameters"]["IdempotencyKey"];
            };
            path: {
                shipmentId: components["parameters"]["ShipmentId"];
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["DeliveryAssignRequest"];
            };
        };
        responses: {
            /** @description The delivery now */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["DeliveryDetail"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            503: components["responses"]["Problem"];
        };
    };
    markStaffDeliveryPickedUp: {
        parameters: {
            query?: never;
            header?: {
                /** @description Makes retries safe (same key = same result). */
                "Idempotency-Key"?: components["parameters"]["IdempotencyKey"];
            };
            path: {
                shipmentId: components["parameters"]["ShipmentId"];
            };
            cookie?: never;
        };
        requestBody?: {
            content: {
                "application/json": components["schemas"]["DeliveryActionRequest"];
            };
        };
        responses: {
            /** @description The delivery now */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["DeliveryDetail"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    markStaffDeliveryInTransit: {
        parameters: {
            query?: never;
            header?: {
                /** @description Makes retries safe (same key = same result). */
                "Idempotency-Key"?: components["parameters"]["IdempotencyKey"];
            };
            path: {
                shipmentId: components["parameters"]["ShipmentId"];
            };
            cookie?: never;
        };
        requestBody?: {
            content: {
                "application/json": components["schemas"]["DeliveryActionRequest"];
            };
        };
        responses: {
            /** @description The delivery now */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["DeliveryDetail"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    markStaffDeliveryReturned: {
        parameters: {
            query?: never;
            header?: {
                /** @description Makes retries safe (same key = same result). */
                "Idempotency-Key"?: components["parameters"]["IdempotencyKey"];
            };
            path: {
                shipmentId: components["parameters"]["ShipmentId"];
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["DeliveryFailedRequest"];
            };
        };
        responses: {
            /** @description The delivery now */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["DeliveryDetail"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            503: components["responses"]["Problem"];
        };
    };
    markStaffDeliveryOutForDelivery: {
        parameters: {
            query?: never;
            header?: {
                /** @description Makes retries safe (same key = same result). */
                "Idempotency-Key"?: components["parameters"]["IdempotencyKey"];
            };
            path: {
                shipmentId: components["parameters"]["ShipmentId"];
            };
            cookie?: never;
        };
        requestBody?: {
            content: {
                "application/json": components["schemas"]["DeliveryActionRequest"];
            };
        };
        responses: {
            /** @description The delivery now */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["DeliveryDetail"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    markStaffDeliveryDelivered: {
        parameters: {
            query?: never;
            header?: {
                /** @description Makes retries safe (same key = same result). */
                "Idempotency-Key"?: components["parameters"]["IdempotencyKey"];
            };
            path: {
                shipmentId: components["parameters"]["ShipmentId"];
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["DeliveryProofRequest"];
            };
        };
        responses: {
            /** @description The delivery now */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["DeliveryDetail"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            503: components["responses"]["Problem"];
        };
    };
    markStaffDeliveryFailed: {
        parameters: {
            query?: never;
            header?: {
                /** @description Makes retries safe (same key = same result). */
                "Idempotency-Key"?: components["parameters"]["IdempotencyKey"];
            };
            path: {
                shipmentId: components["parameters"]["ShipmentId"];
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["DeliveryFailedRequest"];
            };
        };
        responses: {
            /** @description The delivery now */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["DeliveryDetail"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            503: components["responses"]["Problem"];
        };
    };
    correctStaffDeliveryProof: {
        parameters: {
            query?: never;
            header?: {
                /** @description Makes retries safe (same key = same result). */
                "Idempotency-Key"?: components["parameters"]["IdempotencyKey"];
            };
            path: {
                shipmentId: components["parameters"]["ShipmentId"];
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["DeliveryProofRequest"];
            };
        };
        responses: {
            /** @description The delivery now */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["DeliveryDetail"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            503: components["responses"]["Problem"];
        };
    };
    listStaffPickups: {
        parameters: {
            query?: {
                /** @description Depot / fulfilment node */
                nodeId?: string;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Waiting pickups */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PickupList"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    getPickupDriverSuggestions: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                shipmentId: components["parameters"]["ShipmentId"];
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Suggestions */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["DriverSuggestions"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    assignPickup: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                shipmentId: components["parameters"]["ShipmentId"];
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["PickupAssignRequest"];
            };
        };
        responses: {
            /** @description Assigned */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PickupAssignResult"];
                };
            };
            400: components["responses"]["Problem"];
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    listPickupAssignments: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                shipmentId: components["parameters"]["ShipmentId"];
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description History */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PickupAssignmentList"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    listStaffRuns: {
        parameters: {
            query?: {
                /** @description Dispatch status */
                status?: "PENDING" | "PLANNED" | "CANCELLED";
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Runs */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["RunDispatchList"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            422: components["responses"]["Problem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    getStaffRun: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                /** @description Delivery run id (delivery-runs) */
                runId: components["parameters"]["RunId"];
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Run */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["RunDispatch"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    planStaffRun: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                /** @description Delivery run id (delivery-runs) */
                runId: components["parameters"]["RunId"];
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Planned */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["RunDispatch"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    advanceStaffRun: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                /** @description Delivery run id (delivery-runs) */
                runId: components["parameters"]["RunId"];
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["RunAdvanceRequest"];
            };
        };
        responses: {
            /** @description Moved */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["RunDispatch"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    getStaffShipFromLocation: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                locationId: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Location */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ShipFromLocation"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    listNotificationTemplates: {
        parameters: {
            query?: {
                /** @description Part of a key, a category or a channel */
                q?: string;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Templates */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["NotificationTemplateList"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    getNotificationTemplate: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                /** @example order.confirmed */
                key: components["parameters"]["TemplateKey"];
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Template */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["NotificationTemplateDetail"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    previewNotificationTemplate: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                /** @example order.confirmed */
                key: components["parameters"]["TemplateKey"];
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["NotificationPreviewRequest"];
            };
        };
        responses: {
            /** @description Rendered */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["NotificationPreview"];
                };
            };
            400: components["responses"]["Problem"];
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    createNotificationTemplateVersion: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                /** @example order.confirmed */
                key: components["parameters"]["TemplateKey"];
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["NotificationVersionDraft"];
            };
        };
        responses: {
            /** @description Created */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["NotificationTemplateVersion"];
                };
            };
            400: components["responses"]["Problem"];
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    testSendNotificationTemplate: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                /** @example order.confirmed */
                key: components["parameters"]["TemplateKey"];
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["NotificationPreviewRequest"];
            };
        };
        responses: {
            /** @description Sent */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["NotificationTestSendResult"];
                };
            };
            400: components["responses"]["Problem"];
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    inspectIdentityToken: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["IdentityTokenInspectionRequest"];
            };
        };
        responses: {
            /** @description What the token says and whether it checks out */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["IdentityTokenInspection"];
                };
            };
            400: components["responses"]["Problem"];
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    getIdentityDocuments: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description The documents */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["IdentityDocuments"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    listAccessPermissions: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Every permission with its module and a plain description */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AccessPermissionList"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    listAccessRoles: {
        parameters: {
            query?: {
                portal?: "platform" | "seller" | "provider" | "account";
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description The roles */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AccessRoleList"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    listAccessRoleMembers: {
        parameters: {
            query?: {
                page?: number;
                size?: number;
            };
            header?: never;
            path: {
                role: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description The holders */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AccessRoleMembers"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    addAccessRolePermission: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                role: string;
                permission: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["AccessChangeRequest"];
            };
        };
        responses: {
            /** @description The role as it is now */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AccessRole"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    removeAccessRolePermission: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                role: string;
                permission: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["AccessChangeRequest"];
            };
        };
        responses: {
            /** @description The role as it is now */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AccessRole"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    searchAccessPeople: {
        parameters: {
            query?: {
                q?: string;
                page?: number;
                size?: number;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description A page of people */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AccessPersonPage"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    getAccessPerson: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description The person */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AccessPerson"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    grantAccessPersonPermission: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
                permission: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["AccessChangeRequest"];
            };
        };
        responses: {
            /** @description The person as they are now */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AccessPerson"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    revokeAccessPersonPermission: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
                permission: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["AccessChangeRequest"];
            };
        };
        responses: {
            /** @description The person as they are now */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AccessPerson"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    getAccessModules: {
        parameters: {
            query?: {
                portal?: "platform" | "seller" | "provider" | "account";
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description The matrix */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AccessModuleMatrix"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    setAccessModuleLevel: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                portal: "platform" | "seller" | "provider" | "account";
                module: string;
                role: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["AccessModuleChange"];
            };
        };
        responses: {
            /** @description The cell now */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AccessModuleCell"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    getLedgerSummary: {
        parameters: {
            query?: {
                from?: string;
                to?: string;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description The summary */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["LedgerSummary"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    getLedgerLines: {
        parameters: {
            query?: {
                from?: string;
                to?: string;
                account?: string;
                orgId?: string;
                orderId?: string;
                page?: number;
                size?: number;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description One page */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["LedgerLines"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    getAiSpendToday: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Today's spend */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AiSpendToday"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    getAiSpendCap: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description The cap */
            200: {
                headers: {
                    /** @description The cap's version ("<version>") */
                    ETag?: string;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AiSpendCap"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    setAiSpendCap: {
        parameters: {
            query?: never;
            header: {
                "If-Match": string;
            };
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["AiSpendCapRequest"];
            };
        };
        responses: {
            /** @description Saved */
            200: {
                headers: {
                    /** @description The new version ("<version>") */
                    ETag?: string;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AiSpendCap"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            412: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            428: components["responses"]["Problem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    getPictureRules: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description The rules */
            200: {
                headers: {
                    /** @description The rules' version ("<version>") */
                    ETag?: string;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PictureRulesView"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    setPictureRules: {
        parameters: {
            query?: never;
            header: {
                "If-Match": string;
            };
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["PictureRulesUpdate"];
            };
        };
        responses: {
            /** @description Saved */
            200: {
                headers: {
                    /** @description The new version ("<version>") */
                    ETag?: string;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PictureRulesView"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            428: components["responses"]["Problem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    listAccessLog: {
        parameters: {
            query?: {
                userId?: string;
                role?: string;
                permission?: string;
                page?: number;
                size?: number;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description A page of changes */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AccessLogPage"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    listStaffInvitations: {
        parameters: {
            query?: {
                page?: number;
                size?: number;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description A page of open invitations */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffInvitationPage"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    inviteStaff: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["StaffInviteRequest"];
            };
        };
        responses: {
            /** @description Invited */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffInvitation"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    resendStaffInvitation: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Sent again */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffInvitation"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    revokeStaffInvitation: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["AccessChangeRequest"];
            };
        };
        responses: {
            /** @description Revoked */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    previewStaffInvitation: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["StaffInvitationToken"];
            };
        };
        responses: {
            /** @description The invitation */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffInvitationPreview"];
                };
            };
            404: components["responses"]["Problem"];
            429: components["responses"]["Problem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    acceptStaffInvitation: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["StaffInvitationAccept"];
            };
        };
        responses: {
            /** @description Account created */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffInvitationAccepted"];
                };
            };
            404: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            429: components["responses"]["Problem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    listStaffPreorders: {
        parameters: {
            query?: {
                /** @description OPEN, UPCOMING, CLOSED, DELIVERED, DRAFT, PAUSED */
                status?: string;
                q?: string;
                page?: number;
                size?: number;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Windows */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffPreorderList"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            503: components["responses"]["Problem"];
        };
    };
    createStaffPreorder: {
        parameters: {
            query?: never;
            header?: {
                "Idempotency-Key"?: string;
            };
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["StaffPreorderDraft"];
            };
        };
        responses: {
            /** @description Draft created */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffPreorderWindow"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            503: components["responses"]["Problem"];
        };
    };
    switchStaffPreorders: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    ids: string[];
                    active: boolean;
                };
            };
        };
        responses: {
            /** @description Outcomes */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffPreorderBulkSwitch"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            503: components["responses"]["Problem"];
        };
    };
    getStaffPreorderSettings: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Settings */
            200: {
                headers: {
                    /** @description Optimistic-lock version ("<version>"); send it back as If-Match */
                    ETag?: string;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffPreorderSettings"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    updateStaffPreorderSettings: {
        parameters: {
            query?: never;
            header?: {
                "If-Match"?: string;
            };
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["StaffPreorderSettings"];
            };
        };
        responses: {
            /** @description Saved */
            200: {
                headers: {
                    /** @description Optimistic-lock version ("<version>"); send it back as If-Match */
                    ETag?: string;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffPreorderSettings"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            412: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            503: components["responses"]["Problem"];
        };
    };
    listStaffPreorderAreas: {
        parameters: {
            query?: {
                country?: string;
                region?: string;
                q?: string;
                page?: number;
                size?: number;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Areas */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffPreorderAreas"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    addStaffPreorderArea: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    /** @example US/TX/Lubbock */
                    key: string;
                };
            };
        };
        responses: {
            /** @description Added */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffPreorderObject"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            503: components["responses"]["Problem"];
        };
    };
    toggleStaffPreorderAreas: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    keys: string[];
                    on: boolean;
                };
            };
        };
        responses: {
            /** @description Updated */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffPreorderObject"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            503: components["responses"]["Problem"];
        };
    };
    deleteStaffPreorderArea: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                key: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Areas after the removal */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffPreorderAreas"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            503: components["responses"]["Problem"];
        };
    };
    getStaffPreorderRegion: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                country: string;
                region: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Coverage */
            200: {
                headers: {
                    /** @description The region's version */
                    ETag?: string;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffPreorderRegion"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    updateStaffPreorderRegion: {
        parameters: {
            query?: never;
            header?: {
                "If-Match"?: string;
            };
            path: {
                country: string;
                region: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    /** @description null = no "Every city" row */
                    everyCity?: boolean | null;
                    cities: {
                        city: string;
                        on: boolean;
                    }[];
                };
            };
        };
        responses: {
            /** @description Saved */
            200: {
                headers: {
                    /** @description The region's new version */
                    ETag?: string;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffPreorderRegion"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            412: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            503: components["responses"]["Problem"];
        };
    };
    searchStaffPreorderPlaces: {
        parameters: {
            query?: {
                country?: string;
                region?: string;
                q?: string;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Places */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffPreorderItems"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            503: components["responses"]["Problem"];
        };
    };
    checkStaffPreorderAddress: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    line1: string;
                    zip: string;
                    city?: string;
                    region?: string;
                    country?: string;
                };
            };
        };
        responses: {
            /** @description Result */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        found: boolean;
                        placeId: string | null;
                        formatted: string | null;
                    };
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            503: components["responses"]["Problem"];
        };
    };
    requestStaffPreorderUpload: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    fileName: string;
                    /** @enum {string} */
                    contentType: "image/jpeg" | "image/png" | "image/webp";
                    size: number;
                    width?: number;
                    height?: number;
                };
            };
        };
        responses: {
            /** @description Upload ticket */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        assetId: string;
                        upload: {
                            /** @enum {string} */
                            method: "PUT" | "POST";
                            url: string;
                            headers: {
                                [key: string]: string;
                            };
                        };
                    };
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            503: components["responses"]["Problem"];
        };
    };
    listStaffPreorderProducts: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                /** @description Window id or code */
                preorderId: components["parameters"]["PreorderId"];
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Products */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffPreorderItems"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    getStaffPreorder: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                /** @description Window id or code */
                preorderId: components["parameters"]["PreorderId"];
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Window */
            200: {
                headers: {
                    /** @description Optimistic-lock version ("<version>"); send it back as If-Match */
                    ETag?: string;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffPreorderWindow"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    updateStaffPreorder: {
        parameters: {
            query?: never;
            header?: {
                "If-Match"?: string;
            };
            path: {
                /** @description Window id or code */
                preorderId: components["parameters"]["PreorderId"];
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["StaffPreorderDraft"];
            };
        };
        responses: {
            /** @description Saved */
            200: {
                headers: {
                    /** @description Optimistic-lock version ("<version>"); send it back as If-Match */
                    ETag?: string;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffPreorderWindow"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            412: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            503: components["responses"]["Problem"];
        };
    };
    switchStaffPreorder: {
        parameters: {
            query?: never;
            header?: {
                "If-Match"?: string;
            };
            path: {
                /** @description Window id or code */
                preorderId: components["parameters"]["PreorderId"];
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    active: boolean;
                };
            };
        };
        responses: {
            /** @description Switched */
            200: {
                headers: {
                    /** @description Optimistic-lock version ("<version>") */
                    ETag?: string;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffPreorderWindow"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            412: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            503: components["responses"]["Problem"];
        };
    };
    publishStaffPreorder: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                /** @description Window id or code */
                preorderId: components["parameters"]["PreorderId"];
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Published */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffPreorderWindow"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            503: components["responses"]["Problem"];
        };
    };
    pauseStaffPreorder: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                /** @description Window id or code */
                preorderId: components["parameters"]["PreorderId"];
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Paused */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffPreorderWindow"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    resumeStaffPreorder: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                /** @description Window id or code */
                preorderId: components["parameters"]["PreorderId"];
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Resumed */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffPreorderWindow"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    decideStaffPreorder: {
        parameters: {
            query?: never;
            header?: {
                "If-Match"?: string;
            };
            path: {
                /** @description Window id or code */
                preorderId: components["parameters"]["PreorderId"];
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["StaffPreorderDecisionRequest"];
            };
        };
        responses: {
            /** @description Decided */
            200: {
                headers: {
                    /** @description Optimistic-lock version ("<version>") */
                    ETag?: string;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffPreorderWindow"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            412: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            503: components["responses"]["Problem"];
        };
    };
    cancelStaffPreorder: {
        parameters: {
            query?: never;
            header?: {
                "If-Match"?: string;
            };
            path: {
                /** @description Window id or code */
                preorderId: components["parameters"]["PreorderId"];
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["StaffPreorderReason"];
            };
        };
        responses: {
            /** @description Cancelled */
            200: {
                headers: {
                    /** @description Optimistic-lock version ("<version>") */
                    ETag?: string;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffPreorderWindow"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            412: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            503: components["responses"]["Problem"];
        };
    };
    closeEarlyStaffPreorder: {
        parameters: {
            query?: never;
            header?: {
                "If-Match"?: string;
            };
            path: {
                /** @description Window id or code */
                preorderId: components["parameters"]["PreorderId"];
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["StaffPreorderReason"];
            };
        };
        responses: {
            /** @description Closing */
            200: {
                headers: {
                    /** @description Optimistic-lock version ("<version>") */
                    ETag?: string;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffPreorderWindow"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            412: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            503: components["responses"]["Problem"];
        };
    };
    listStaffPreorderDecisions: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                /** @description Window id or code */
                preorderId: components["parameters"]["PreorderId"];
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Decisions */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffPreorderDecisions"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    getStaffPreorderRefunds: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                /** @description Window id or code */
                preorderId: components["parameters"]["PreorderId"];
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Refund progress */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffPreorderRefunds"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    putStaffPreorderCreative: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                /** @description Window id or code */
                preorderId: components["parameters"]["PreorderId"];
                slot: components["parameters"]["CreativeSlot"];
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    assetId: string;
                };
            };
        };
        responses: {
            /** @description Window with the creative */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffPreorderWindow"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            503: components["responses"]["Problem"];
        };
    };
    deleteStaffPreorderCreative: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                /** @description Window id or code */
                preorderId: components["parameters"]["PreorderId"];
                slot: components["parameters"]["CreativeSlot"];
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Window without the creative */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffPreorderWindow"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    listStaffPreorderOrders: {
        parameters: {
            query?: {
                /** @description PAID, LATE_ADD, CANCELLED */
                status?: string;
                channel?: string;
                /** @description Search over every column */
                q?: string;
                /**
                 * @description Sort column and direction, `<column>,asc|desc` (the Spring Data convention); repeat for secondary keys (at most
                 *     3). Any column of the table. Empty cells sort last in both directions.
                 */
                sort?: components["parameters"]["Sort"];
                page?: number;
                size?: number;
            };
            header?: never;
            path: {
                /** @description Window id or code */
                preorderId: components["parameters"]["PreorderId"];
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Orders */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffPreorderItems"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            503: components["responses"]["Problem"];
        };
    };
    getStaffPreorderSummary: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                /** @description Window id or code */
                preorderId: components["parameters"]["PreorderId"];
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Summary */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffPreorderObject"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    exportStaffPreorder: {
        parameters: {
            query?: {
                status?: string;
                channel?: string;
                q?: string;
            };
            header?: never;
            path: {
                /** @description Window id or code */
                preorderId: components["parameters"]["PreorderId"];
                file: "orders.csv" | "orders-filtered.csv" | "picking-list.csv" | "advertorial-report.csv";
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description CSV */
            200: {
                headers: {
                    "Content-Disposition"?: string;
                    [name: string]: unknown;
                };
                content: {
                    "text/csv": string;
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    addStaffPreorderLateOrder: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": string;
            };
            path: {
                /** @description Window id or code */
                preorderId: components["parameters"]["PreorderId"];
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["StaffPreorderLateOrder"];
            };
        };
        responses: {
            /** @description Late order added */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffPreorderObject"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            503: components["responses"]["Problem"];
        };
    };
    listStaffDeliveryFees: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Rules */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffDeliveryFeeRules"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    listStaffDeliveryFeeChanges: {
        parameters: {
            query?: {
                method?: "AFROTRANSACT_DELIVERY" | "CARRIER" | "PICKUP";
                currency?: string;
                limit?: number;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Changes */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffDeliveryFeeChanges"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            503: components["responses"]["Problem"];
        };
    };
    previewStaffDeliveryFee: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["StaffDeliveryFeePreviewRequest"];
            };
        };
        responses: {
            /** @description Resolution */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffDeliveryFeePreview"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            503: components["responses"]["Problem"];
        };
    };
    updateStaffDeliveryFee: {
        parameters: {
            query?: never;
            header?: {
                "If-Match"?: string;
            };
            path: {
                method: components["parameters"]["DeliveryFeeMethod"];
                /** @description ISO 4217 code, for example USD */
                currency: components["parameters"]["DeliveryFeeCurrency"];
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["StaffDeliveryFeeRequest"];
            };
        };
        responses: {
            /** @description Saved */
            200: {
                headers: {
                    /** @description Optimistic-lock version ("<version>") */
                    ETag?: string;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffDeliveryFeeRule"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            412: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            503: components["responses"]["Problem"];
        };
    };
    getStaffEconomicsSettings: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Cost model */
            200: {
                headers: {
                    /** @description Optimistic-lock version ("<version>") */
                    ETag?: string;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffEconomicsSettings"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    updateStaffEconomicsSettings: {
        parameters: {
            query?: never;
            header?: {
                "If-Match"?: string;
            };
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["StaffEconomicsSettingsRequest"];
            };
        };
        responses: {
            /** @description Saved */
            200: {
                headers: {
                    /** @description Optimistic-lock version ("<version>") */
                    ETag?: string;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffEconomicsSettings"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            412: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            503: components["responses"]["Problem"];
        };
    };
    listStaffEconomicsChanges: {
        parameters: {
            query?: {
                limit?: number;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Changes */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffEconomicsChanges"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            503: components["responses"]["Problem"];
        };
    };
    previewStaffWindowEconomics: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["StaffWindowPlanRequest"];
            };
        };
        responses: {
            /** @description Plan */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffWindowPlan"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            503: components["responses"]["Problem"];
        };
    };
    getStaffPreorderEconomics: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                /** @description Window id or code */
                preorderId: components["parameters"]["PreorderId"];
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Economics */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffWindowEconomics"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    listStaffRunLocations: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Locations */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffRunLocations"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    createStaffRunLocation: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["StaffRunLocationRequest"];
            };
        };
        responses: {
            /** @description Created */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffRunLocationDetail"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            503: components["responses"]["Problem"];
        };
    };
    updateStaffRunLocation: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                locationId: components["parameters"]["LocationId"];
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["StaffRunLocationRequest"];
            };
        };
        responses: {
            /** @description Saved */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffRunLocationDetail"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            503: components["responses"]["Problem"];
        };
    };
    deactivateStaffRunLocation: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                locationId: components["parameters"]["LocationId"];
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["StaffRunLocationSwitch"];
            };
        };
        responses: {
            /** @description Switched off */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffRunLocationDetail"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            503: components["responses"]["Problem"];
        };
    };
    activateStaffRunLocation: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                locationId: components["parameters"]["LocationId"];
            };
            cookie?: never;
        };
        requestBody?: {
            content: {
                "application/json": components["schemas"]["StaffRunLocationSwitch"];
            };
        };
        responses: {
            /** @description Switched on */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffRunLocationDetail"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            503: components["responses"]["Problem"];
        };
    };
    getStaffRunLocationHistory: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                locationId: components["parameters"]["LocationId"];
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description History */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffRunLocationHistory"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    getStaffRunLocationAttribution: {
        parameters: {
            query?: {
                /** @description Only the visits of this run's link */
                runId?: string;
                days?: number;
            };
            header?: never;
            path: {
                locationId: components["parameters"]["LocationId"];
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Counters */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffRunAttribution"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            503: components["responses"]["Problem"];
        };
    };
    listStaffPreorderRuns: {
        parameters: {
            query?: {
                locationId?: string;
                /** @description One or more run statuses, comma separated (OPEN,CONFIRMED,CANCELLED…) */
                status?: string;
                limit?: number;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Runs */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffRuns"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            503: components["responses"]["Problem"];
        };
    };
    createStaffDeliveryRun: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["StaffRunRequest"];
            };
        };
        responses: {
            /** @description Scheduled */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffRunDetail"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            503: components["responses"]["Problem"];
        };
    };
    getStaffDeliveryRun: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                runId: components["parameters"]["PreorderRunId"];
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Run */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffRunDetail"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    updateStaffDeliveryRun: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                runId: components["parameters"]["PreorderRunId"];
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["StaffRunRequest"];
            };
        };
        responses: {
            /** @description Saved */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffRunDetail"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            503: components["responses"]["Problem"];
        };
    };
    deleteStaffDeliveryRun: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                runId: components["parameters"]["PreorderRunId"];
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Deleted */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            503: components["responses"]["Problem"];
        };
    };
    announceStaffDeliveryRun: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                runId: components["parameters"]["PreorderRunId"];
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Announced */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffRunDetail"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            503: components["responses"]["Problem"];
        };
    };
    openStaffDeliveryRun: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                runId: components["parameters"]["PreorderRunId"];
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Open */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffRunDetail"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            503: components["responses"]["Problem"];
        };
    };
    extendStaffDeliveryRun: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                runId: components["parameters"]["PreorderRunId"];
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["StaffRunExtendRequest"];
            };
        };
        responses: {
            /** @description Extended */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffRunDetail"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            503: components["responses"]["Problem"];
        };
    };
    confirmStaffDeliveryRun: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                runId: components["parameters"]["PreorderRunId"];
            };
            cookie?: never;
        };
        requestBody?: {
            content: {
                "application/json": components["schemas"]["StaffRunConfirmRequest"];
            };
        };
        responses: {
            /** @description Confirmed */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffRunDetail"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            503: components["responses"]["Problem"];
        };
    };
    cancelStaffDeliveryRun: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                runId: components["parameters"]["PreorderRunId"];
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["StaffPreorderReason"];
            };
        };
        responses: {
            /** @description Cancelled */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffRunDetail"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            503: components["responses"]["Problem"];
        };
    };
    listStaffDeliveryRunLog: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                runId: components["parameters"]["PreorderRunId"];
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Log */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffRunLog"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    listStaffDeliveryRunOrders: {
        parameters: {
            query?: {
                status?: "RESERVED" | "CONFIRMED" | "RELEASED" | "CANCELLED";
            };
            header?: never;
            path: {
                runId: components["parameters"]["PreorderRunId"];
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Orders */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffRunOrders"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            503: components["responses"]["Problem"];
        };
    };
    getStaffRunPnl: {
        parameters: {
            query?: {
                commissionShareMinor?: number;
            };
            header?: never;
            path: {
                runId: components["parameters"]["PreorderRunId"];
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description P&L */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffRunPnl"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    previewStaffRunEconomics: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["StaffRunPlanRequest"];
            };
        };
        responses: {
            /** @description Economics */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffRunEconomics"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    searchStaffFeaturedProducts: {
        parameters: {
            query: {
                q: string;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Products */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffFeaturedProductHits"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            503: components["responses"]["Problem"];
        };
    };
    listStaffAdvertorials: {
        parameters: {
            query?: {
                source?: "RUN" | "WINDOW";
                sourceId?: string;
                status?: "DRAFT" | "LIVE" | "PAUSED" | "ENDED";
                limit?: number;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Advertorials */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffAdvertorials"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            503: components["responses"]["Problem"];
        };
    };
    createStaffAdvertorial: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["StaffAdvertorialRequest"];
            };
        };
        responses: {
            /** @description Draft */
            201: {
                headers: {
                    /** @description Optimistic-lock version ("<version>") */
                    ETag?: string;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffAdvertorial"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            503: components["responses"]["Problem"];
        };
    };
    generateStaffAdvertorial: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["StaffAdvertorialGenerateRequest"];
            };
        };
        responses: {
            /** @description Advertorial */
            200: {
                headers: {
                    /** @description Optimistic-lock version ("<version>") */
                    ETag?: string;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffAdvertorial"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            503: components["responses"]["Problem"];
        };
    };
    getStaffAdvertorial: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                advertorialId: components["parameters"]["AdvertorialId"];
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Advertorial */
            200: {
                headers: {
                    /** @description Optimistic-lock version ("<version>") */
                    ETag?: string;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffAdvertorial"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    updateStaffAdvertorial: {
        parameters: {
            query?: never;
            header?: {
                "If-Match"?: string;
            };
            path: {
                advertorialId: components["parameters"]["AdvertorialId"];
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["StaffAdvertorialRequest"];
            };
        };
        responses: {
            /** @description Saved */
            200: {
                headers: {
                    /** @description Optimistic-lock version ("<version>") */
                    ETag?: string;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffAdvertorial"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            412: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            503: components["responses"]["Problem"];
        };
    };
    actStaffAdvertorial: {
        parameters: {
            query?: never;
            header?: {
                "If-Match"?: string;
            };
            path: {
                advertorialId: components["parameters"]["AdvertorialId"];
                action: "publish" | "pause" | "end";
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Advertorial */
            200: {
                headers: {
                    /** @description Optimistic-lock version ("<version>") */
                    ETag?: string;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffAdvertorial"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            412: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    searchStaffCustomers: {
        parameters: {
            query?: {
                q?: string;
                windowId?: string;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Customers */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["LateAddCustomers"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            503: components["responses"]["Problem"];
        };
    };
    listStaffTaxProfiles: {
        parameters: {
            query?: {
                department?: string;
                status?: string;
                q?: string;
                /** @description `<column>,asc|desc` */
                sort?: string[];
                page?: number;
                size?: number;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffTaxProfilePage"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            503: components["responses"]["Problem"];
        };
    };
    getStaffTaxProfile: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                code: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffTaxProfile"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            503: components["responses"]["Problem"];
        };
    };
    changeStaffTaxProfileStatus: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                code: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["StaffTaxProfileStatusChange"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffTaxProfile"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            503: components["responses"]["Problem"];
        };
    };
    listStaffTaxReviews: {
        parameters: {
            query?: {
                /** @description PENDING_REVIEW (default), AUDIT_SAMPLE, APPROVED, REJECTED, STALE, MISSING_FACTS, DRAFT or ALL (every review state) */
                status?: string;
                categoryCode?: string;
                /** @description Only items sold by this organisation (the id a seller lookup returns) */
                sellerOrgId?: string;
                /** @description Only items that need a person for this reason: CONFLICT, NO_MATCHING_RULE, MISSING_FACT, REGULATED_CATEGORY, AUDIT_SAMPLE, CODE_TO_VERIFY, BLOCKED, CHANGED, WITH_SELLER or NEW_LISTING (the `reasons` of the page) */
                reason?: string;
                /** @description Item name, ATIN, GTIN or seller name */
                q?: string;
                /** @description `<column>,asc|desc` by title, atin, category, status, submitted or reviewed (one column; the seller and the reason are not sortable) */
                sort?: string[];
                page?: number;
                size?: number;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffTaxReviewPage"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            503: components["responses"]["Problem"];
        };
    };
    listStaffTaxReviewSellers: {
        parameters: {
            query?: {
                /** @description Part of the seller's name (2 to 120 characters) */
                q?: string;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffTaxReviewSellers"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            503: components["responses"]["Problem"];
        };
    };
    listStaffTaxLiveWithoutDecision: {
        parameters: {
            query?: {
                page?: number;
                size?: number;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffTaxLiveWithoutDecisionPage"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            503: components["responses"]["Problem"];
        };
    };
    getStaffTaxReview: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                atin: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffTaxReview"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            503: components["responses"]["Problem"];
        };
    };
    approveStaffTaxReview: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                atin: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["StaffTaxApprove"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffTaxReview"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            503: components["responses"]["Problem"];
        };
    };
    reclassifyStaffTaxReview: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                atin: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["StaffTaxReclassify"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffTaxReview"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            503: components["responses"]["Problem"];
        };
    };
    requestStaffTaxInformation: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                atin: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["StaffTaxRequestInformation"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffTaxReview"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            503: components["responses"]["Problem"];
        };
    };
    listStaffTaxCodeMap: {
        parameters: {
            query?: {
                provider?: string;
                state?: string;
                categoryCode?: string;
                unmappedOnly?: boolean;
                q?: string;
                /** @description `<column>,asc|desc` */
                sort?: string[];
                page?: number;
                size?: number;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffTaxCodeMap"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            503: components["responses"]["Problem"];
        };
    };
    exportStaffTaxCodeMap: {
        parameters: {
            query?: {
                provider?: string;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffTaxCodeMapExport"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            503: components["responses"]["Problem"];
        };
    };
    importStaffTaxCodeMap: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["StaffTaxCodeMapImport"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffTaxCodeMapImportResult"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            503: components["responses"]["Problem"];
        };
    };
    updateStaffTaxCode: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                internalTaxCode: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["StaffTaxCodeUpdate"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffTaxCodeEntry"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            503: components["responses"]["Problem"];
        };
    };
    getStaffTaxMethod: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffTaxMethod"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    changeStaffTaxMethod: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["StaffTaxMethodChange"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffTaxMethod"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            503: components["responses"]["Problem"];
        };
    };
    testStaffTaxProviderConnection: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                provider: "STRIPE" | "AVALARA";
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffTaxConnectionTest"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            503: components["responses"]["Problem"];
        };
    };
    getStaffTaxReviewSettings: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffTaxReviewSettings"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    changeStaffTaxReviewSettings: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["StaffTaxReviewSettingsChange"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffTaxReviewSettings"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            503: components["responses"]["Problem"];
        };
    };
    getStaffTaxShadow: {
        parameters: {
            query?: {
                /** @description Date, default 30 days ago */
                from?: string;
                /** @description Date, default today */
                to?: string;
                /** @description The provider the summary, tallies and cutover checks are about (default: the one in shadow, else the one charging). The side-by-side lines always show every provider. */
                provider?: string;
                /** @description Line filter: some provider differs from ours, all answering providers match, a provider did not answer, a provider has no code mapped */
                status?: "all" | "differ" | "match" | "noanswer" | "nocode";
                /** @description Order number, category, outcome code, ATIN or line id */
                search?: string;
                page?: number;
                size?: number;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffTaxShadow"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            503: components["responses"]["Problem"];
        };
    };
    listStaffMarketCountries: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Countries */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffMarketCountries"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    getStaffMarketCountry: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                code: components["parameters"]["MarketCountryCode"];
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Country */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffMarketCountry"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    updateStaffMarketCountry: {
        parameters: {
            query?: never;
            header?: {
                /** @description The version from the ETag (optimistic locking). */
                "If-Match"?: components["parameters"]["IfMatch"];
            };
            path: {
                code: components["parameters"]["MarketCountryCode"];
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    /** @enum {string} */
                    status?: "LIVE" | "PAUSED" | "COMING_SOON" | "PLANNED";
                    launchNote?: string;
                };
            };
        };
        responses: {
            /** @description Country */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffMarketCountry"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            412: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            503: components["responses"]["Problem"];
        };
    };
    addStaffMarketRegion: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                code: components["parameters"]["MarketCountryCode"];
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    code: string;
                    name: string;
                };
            };
        };
        responses: {
            /** @description Country */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffMarketCountry"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            503: components["responses"]["Problem"];
        };
    };
    updateStaffMarketRegion: {
        parameters: {
            query?: never;
            header?: {
                /** @description The version from the ETag (optimistic locking). */
                "If-Match"?: components["parameters"]["IfMatch"];
            };
            path: {
                code: components["parameters"]["MarketCountryCode"];
                region: components["parameters"]["MarketRegionCode"];
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    status?: components["schemas"]["StaffPlaceStatus"];
                    everyCity?: boolean;
                    marketplace?: boolean;
                    services?: boolean;
                    food?: boolean;
                    pickup?: boolean;
                    taxRegistration?: boolean;
                };
            };
        };
        responses: {
            /** @description Country */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffMarketCountry"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            412: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            503: components["responses"]["Problem"];
        };
    };
    addStaffMarketCities: {
        parameters: {
            query?: never;
            header?: {
                /** @description The version from the ETag (optimistic locking). */
                "If-Match"?: components["parameters"]["IfMatch"];
            };
            path: {
                code: components["parameters"]["MarketCountryCode"];
                region: components["parameters"]["MarketRegionCode"];
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    cities: {
                        name: string;
                        status?: components["schemas"]["StaffPlaceStatus"];
                    }[];
                };
            };
        };
        responses: {
            /** @description Country */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffMarketCountry"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            412: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            503: components["responses"]["Problem"];
        };
    };
    setStaffMarketCities: {
        parameters: {
            query?: never;
            header?: {
                /** @description The version from the ETag (optimistic locking). */
                "If-Match"?: components["parameters"]["IfMatch"];
            };
            path: {
                code: components["parameters"]["MarketCountryCode"];
                region: components["parameters"]["MarketRegionCode"];
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    names: string[];
                    status: components["schemas"]["StaffPlaceStatus"];
                };
            };
        };
        responses: {
            /** @description Country */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffMarketCountry"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            412: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            503: components["responses"]["Problem"];
        };
    };
    removeStaffMarketCity: {
        parameters: {
            query?: never;
            header?: {
                /** @description The version from the ETag (optimistic locking). */
                "If-Match"?: components["parameters"]["IfMatch"];
            };
            path: {
                code: components["parameters"]["MarketCountryCode"];
                region: components["parameters"]["MarketRegionCode"];
                city: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Country */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffMarketCountry"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            412: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            503: components["responses"]["Problem"];
        };
    };
    publishStaffMarkets: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: {
            content: {
                "application/json": {
                    note?: string;
                };
            };
        };
        responses: {
            /** @description Published */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffMarketPublication"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            503: components["responses"]["Problem"];
        };
    };
    listStaffContentPages: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Pages */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffContentPageList"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    getStaffContentPage: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                kind: components["parameters"]["ContentPageKind"];
                /** @description A legal document key (conditions-of-use…) or a help page slug */
                key: components["parameters"]["ContentPageKey"];
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Page */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffContentPage"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    getStaffContentVersion: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                kind: components["parameters"]["ContentPageKind"];
                /** @description A legal document key (conditions-of-use…) or a help page slug */
                key: components["parameters"]["ContentPageKey"];
                /** @description A legal version (3.2) or a help revision number (7) */
                version: components["parameters"]["ContentPageVersion"];
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Version */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffContentDocument"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    saveStaffContentDraft: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                kind: components["parameters"]["ContentPageKind"];
                /** @description A legal document key (conditions-of-use…) or a help page slug */
                key: components["parameters"]["ContentPageKey"];
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["StaffContentDraftInput"];
            };
        };
        responses: {
            /** @description Draft saved */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffContentDocument"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            503: components["responses"]["Problem"];
        };
    };
    discardStaffContentDraft: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                kind: components["parameters"]["ContentPageKind"];
                /** @description A legal document key (conditions-of-use…) or a help page slug */
                key: components["parameters"]["ContentPageKey"];
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Discarded */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    publishStaffContentPage: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                kind: components["parameters"]["ContentPageKind"];
                /** @description A legal document key (conditions-of-use…) or a help page slug */
                key: components["parameters"]["ContentPageKey"];
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["StaffContentPublishInput"];
            };
        };
        responses: {
            /** @description Published */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffContentPage"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            503: components["responses"]["Problem"];
        };
    };
    rollbackStaffContentPage: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                kind: components["parameters"]["ContentPageKind"];
                /** @description A legal document key (conditions-of-use…) or a help page slug */
                key: components["parameters"]["ContentPageKey"];
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["StaffContentRollbackInput"];
            };
        };
        responses: {
            /** @description Rolled back (help) or draft started (legal) */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffContentPage"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            503: components["responses"]["Problem"];
        };
    };
    listStaffPlaces: {
        parameters: {
            query?: {
                country?: string;
                region?: string;
                q?: string;
                limit?: number;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Places */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffPlaceList"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            503: components["responses"]["Problem"];
        };
    };
    getStaffInventoryFlow: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Flow */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["InventoryFlow"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    getStaffInventoryTrace: {
        parameters: {
            query?: {
                atin?: string;
                sku?: string;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Trace */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["InventoryTrace"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            503: components["responses"]["Problem"];
        };
    };
    getStaffOverview: {
        parameters: {
            query?: {
                nodeId?: string;
                ownerOrg?: string;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["MirroredObject"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    getStaffOwnProducts: {
        parameters: {
            query?: {
                q?: string;
                status?: string;
                orgId?: string;
                page?: number;
                size?: number;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["MirroredPage"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    getStaffOwnProductByAtin: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                atin: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["MirroredObject"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    getStaffOwnProduct: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["MirroredObject"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    getStaffOwnOffers: {
        parameters: {
            query?: {
                atin?: string;
                status?: string;
                page?: number;
                size?: number;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["MirroredPage"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    postStaffOwnOffer: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: {
            content: {
                "application/json": components["schemas"]["MirroredBody"];
            };
        };
        responses: {
            /** @description OK */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["MirroredObject"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            422: components["responses"]["Problem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    patchStaffOwnOffer: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: {
            content: {
                "application/json": components["schemas"]["MirroredBody"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["MirroredObject"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            422: components["responses"]["Problem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    postStaffOwnOfferPause: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["MirroredObject"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    postStaffOwnOfferResume: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["MirroredObject"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    postStaffOwnOfferWithdraw: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["MirroredObject"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    getStaffOwnNodes: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["MirroredList"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    getStaffOwnStock: {
        parameters: {
            query?: {
                sku?: string;
                nodeId?: string;
                lowStock?: string;
                page?: number;
                size?: number;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["MirroredPage"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    postStaffOwnReceipt: {
        parameters: {
            query?: never;
            header?: {
                /** @description Makes retries safe (same key = same result). */
                "Idempotency-Key"?: components["parameters"]["IdempotencyKey"];
            };
            path?: never;
            cookie?: never;
        };
        requestBody?: {
            content: {
                "application/json": components["schemas"]["MirroredBody"];
            };
        };
        responses: {
            /** @description OK */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["MirroredObject"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            422: components["responses"]["Problem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    getStaffNodes: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["MirroredList"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    getStaffCurrencies: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["MirroredList"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    getStaffExchangeRatesCurrent: {
        parameters: {
            query?: {
                asOf?: string;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["MirroredList"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    getStaffInbound: {
        parameters: {
            query?: {
                ownerOrg?: string;
                nodeId?: string;
                status?: string;
                source?: string;
                sku?: string;
                page?: number;
                size?: number;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["InboundShipmentPage"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    postStaffInbound: {
        parameters: {
            query?: never;
            header?: {
                /** @description The version from the ETag (optimistic locking). */
                "If-Match"?: components["parameters"]["IfMatch"];
                /** @description Makes retries safe (same key = same result). */
                "Idempotency-Key"?: components["parameters"]["IdempotencyKey"];
            };
            path?: never;
            cookie?: never;
        };
        /** @description The inventory request body, relayed as is. */
        requestBody?: {
            content: {
                "application/json": components["schemas"]["MirroredBody"];
            };
        };
        responses: {
            /** @description OK */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["InboundShipment"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    getStaffInboundById: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["InboundShipment"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    putStaffInboundById: {
        parameters: {
            query?: never;
            header?: {
                /** @description The version from the ETag (optimistic locking). */
                "If-Match"?: components["parameters"]["IfMatch"];
                /** @description Makes retries safe (same key = same result). */
                "Idempotency-Key"?: components["parameters"]["IdempotencyKey"];
            };
            path: {
                id: string;
            };
            cookie?: never;
        };
        /** @description The inventory request body, relayed as is. */
        requestBody?: {
            content: {
                "application/json": components["schemas"]["MirroredBody"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["InboundShipment"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    putStaffInboundTracking: {
        parameters: {
            query?: never;
            header?: {
                /** @description The version from the ETag (optimistic locking). */
                "If-Match"?: components["parameters"]["IfMatch"];
                /** @description Makes retries safe (same key = same result). */
                "Idempotency-Key"?: components["parameters"]["IdempotencyKey"];
            };
            path: {
                id: string;
            };
            cookie?: never;
        };
        /** @description The inventory request body, relayed as is. */
        requestBody?: {
            content: {
                "application/json": components["schemas"]["MirroredBody"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["InboundTrackingResult"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    postStaffInboundShip: {
        parameters: {
            query?: never;
            header?: {
                /** @description The version from the ETag (optimistic locking). */
                "If-Match"?: components["parameters"]["IfMatch"];
                /** @description Makes retries safe (same key = same result). */
                "Idempotency-Key"?: components["parameters"]["IdempotencyKey"];
            };
            path: {
                id: string;
            };
            cookie?: never;
        };
        /** @description The inventory request body, relayed as is. */
        requestBody?: {
            content: {
                "application/json": components["schemas"]["MirroredBody"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["InboundShipment"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    postStaffInboundReceipts: {
        parameters: {
            query?: never;
            header?: {
                /** @description The version from the ETag (optimistic locking). */
                "If-Match"?: components["parameters"]["IfMatch"];
                /** @description Makes retries safe (same key = same result). */
                "Idempotency-Key"?: components["parameters"]["IdempotencyKey"];
            };
            path: {
                id: string;
            };
            cookie?: never;
        };
        /** @description The inventory request body, relayed as is. */
        requestBody?: {
            content: {
                "application/json": components["schemas"]["MirroredBody"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["InboundReceiptResult"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    postStaffInboundClose: {
        parameters: {
            query?: never;
            header?: {
                /** @description The version from the ETag (optimistic locking). */
                "If-Match"?: components["parameters"]["IfMatch"];
                /** @description Makes retries safe (same key = same result). */
                "Idempotency-Key"?: components["parameters"]["IdempotencyKey"];
            };
            path: {
                id: string;
            };
            cookie?: never;
        };
        /** @description The inventory request body, relayed as is. */
        requestBody?: {
            content: {
                "application/json": components["schemas"]["MirroredBody"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["InboundShipment"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    postStaffInboundCancel: {
        parameters: {
            query?: never;
            header?: {
                /** @description The version from the ETag (optimistic locking). */
                "If-Match"?: components["parameters"]["IfMatch"];
                /** @description Makes retries safe (same key = same result). */
                "Idempotency-Key"?: components["parameters"]["IdempotencyKey"];
            };
            path: {
                id: string;
            };
            cookie?: never;
        };
        /** @description The inventory request body, relayed as is. */
        requestBody?: {
            content: {
                "application/json": components["schemas"]["MirroredBody"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["InboundShipment"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    getStaffInboundLabels: {
        parameters: {
            query?: {
                kind?: string;
                format?: string;
                lineNo?: number;
            };
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description The document (PDF, ZPL as text/plain, or EDI X12) */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/pdf": string;
                    "text/plain": string;
                    "application/octet-stream": string;
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    getStaffLots: {
        parameters: {
            query?: {
                sku?: string;
                nodeId?: string;
                ownerOrg?: string;
                status?: string;
                lotNo?: string;
                page?: number;
                size?: number;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["InventoryLotPage"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    getStaffLotsMarkdown: {
        parameters: {
            query?: {
                within?: string;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["MirroredList"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    postStaffLotsExpiryRuns: {
        parameters: {
            query?: never;
            header?: {
                /** @description The version from the ETag (optimistic locking). */
                "If-Match"?: components["parameters"]["IfMatch"];
                /** @description Makes retries safe (same key = same result). */
                "Idempotency-Key"?: components["parameters"]["IdempotencyKey"];
            };
            path?: never;
            cookie?: never;
        };
        /** @description The inventory request body, relayed as is. */
        requestBody?: {
            content: {
                "application/json": components["schemas"]["MirroredBody"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["MirroredObject"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    postStaffLotsMarkdownRuns: {
        parameters: {
            query?: never;
            header?: {
                /** @description The version from the ETag (optimistic locking). */
                "If-Match"?: components["parameters"]["IfMatch"];
                /** @description Makes retries safe (same key = same result). */
                "Idempotency-Key"?: components["parameters"]["IdempotencyKey"];
            };
            path?: never;
            cookie?: never;
        };
        /** @description The inventory request body, relayed as is. */
        requestBody?: {
            content: {
                "application/json": components["schemas"]["MirroredBody"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["MirroredList"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    getStaffLotsById: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["InventoryLot"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    getStaffLotsTrace: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["LotTrace"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    postStaffLotsQuarantine: {
        parameters: {
            query?: never;
            header?: {
                /** @description The version from the ETag (optimistic locking). */
                "If-Match"?: components["parameters"]["IfMatch"];
                /** @description Makes retries safe (same key = same result). */
                "Idempotency-Key"?: components["parameters"]["IdempotencyKey"];
            };
            path: {
                id: string;
            };
            cookie?: never;
        };
        /** @description The inventory request body, relayed as is. */
        requestBody?: {
            content: {
                "application/json": components["schemas"]["MirroredBody"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["InventoryLot"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    postStaffLotsRelease: {
        parameters: {
            query?: never;
            header?: {
                /** @description The version from the ETag (optimistic locking). */
                "If-Match"?: components["parameters"]["IfMatch"];
                /** @description Makes retries safe (same key = same result). */
                "Idempotency-Key"?: components["parameters"]["IdempotencyKey"];
            };
            path: {
                id: string;
            };
            cookie?: never;
        };
        /** @description The inventory request body, relayed as is. */
        requestBody?: {
            content: {
                "application/json": components["schemas"]["MirroredBody"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["InventoryLot"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    postStaffLotsAdjust: {
        parameters: {
            query?: never;
            header?: {
                /** @description The version from the ETag (optimistic locking). */
                "If-Match"?: components["parameters"]["IfMatch"];
                /** @description Makes retries safe (same key = same result). */
                "Idempotency-Key"?: components["parameters"]["IdempotencyKey"];
            };
            path: {
                id: string;
            };
            cookie?: never;
        };
        /** @description The inventory request body, relayed as is. */
        requestBody?: {
            content: {
                "application/json": components["schemas"]["MirroredBody"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["InventoryLot"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    postStaffLotsTransfer: {
        parameters: {
            query?: never;
            header?: {
                /** @description The version from the ETag (optimistic locking). */
                "If-Match"?: components["parameters"]["IfMatch"];
                /** @description Makes retries safe (same key = same result). */
                "Idempotency-Key"?: components["parameters"]["IdempotencyKey"];
            };
            path: {
                id: string;
            };
            cookie?: never;
        };
        /** @description The inventory request body, relayed as is. */
        requestBody?: {
            content: {
                "application/json": components["schemas"]["MirroredBody"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["MirroredObject"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    postStaffLotsWriteOff: {
        parameters: {
            query?: never;
            header?: {
                /** @description The version from the ETag (optimistic locking). */
                "If-Match"?: components["parameters"]["IfMatch"];
                /** @description Makes retries safe (same key = same result). */
                "Idempotency-Key"?: components["parameters"]["IdempotencyKey"];
            };
            path: {
                id: string;
            };
            cookie?: never;
        };
        /** @description The inventory request body, relayed as is. */
        requestBody?: {
            content: {
                "application/json": components["schemas"]["MirroredBody"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["InventoryLot"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    getStaffPositions: {
        parameters: {
            query?: {
                sku?: string;
                nodeId?: string;
                ownerOrg?: string;
                lowStock?: boolean;
                page?: number;
                size?: number;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["MirroredPage"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    getStaffMovements: {
        parameters: {
            query?: {
                sku?: string;
                nodeId?: string;
                lotId?: string;
                reference?: string;
                ownerOrg?: string;
                type?: string;
                page?: number;
                size?: number;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["MirroredPage"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    getStaffReservationsById: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                orderId: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["MirroredObject"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    getStaffReconciliationLatest: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["MirroredObject"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    postStaffReconciliationRuns: {
        parameters: {
            query?: never;
            header?: {
                /** @description The version from the ETag (optimistic locking). */
                "If-Match"?: components["parameters"]["IfMatch"];
                /** @description Makes retries safe (same key = same result). */
                "Idempotency-Key"?: components["parameters"]["IdempotencyKey"];
            };
            path?: never;
            cookie?: never;
        };
        /** @description The inventory request body, relayed as is. */
        requestBody?: {
            content: {
                "application/json": components["schemas"]["MirroredBody"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["MirroredObject"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    getStaffCycleCounts: {
        parameters: {
            query?: {
                nodeId?: string;
                status?: string;
                sku?: string;
                ownerOrg?: string;
                page?: number;
                size?: number;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["CycleCountPage"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    postStaffCycleCounts: {
        parameters: {
            query?: never;
            header?: {
                /** @description The version from the ETag (optimistic locking). */
                "If-Match"?: components["parameters"]["IfMatch"];
                /** @description Makes retries safe (same key = same result). */
                "Idempotency-Key"?: components["parameters"]["IdempotencyKey"];
            };
            path?: never;
            cookie?: never;
        };
        /** @description The inventory request body, relayed as is. */
        requestBody?: {
            content: {
                "application/json": components["schemas"]["MirroredBody"];
            };
        };
        responses: {
            /** @description OK */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["CycleCount"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    getStaffCycleCountsById: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["CycleCount"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    putStaffCycleCountsCounts: {
        parameters: {
            query?: never;
            header?: {
                /** @description The version from the ETag (optimistic locking). */
                "If-Match"?: components["parameters"]["IfMatch"];
                /** @description Makes retries safe (same key = same result). */
                "Idempotency-Key"?: components["parameters"]["IdempotencyKey"];
            };
            path: {
                id: string;
            };
            cookie?: never;
        };
        /** @description The inventory request body, relayed as is. */
        requestBody?: {
            content: {
                "application/json": components["schemas"]["MirroredBody"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["CycleCount"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    postStaffCycleCountsPost: {
        parameters: {
            query?: never;
            header?: {
                /** @description The version from the ETag (optimistic locking). */
                "If-Match"?: components["parameters"]["IfMatch"];
                /** @description Makes retries safe (same key = same result). */
                "Idempotency-Key"?: components["parameters"]["IdempotencyKey"];
            };
            path: {
                id: string;
            };
            cookie?: never;
        };
        /** @description The inventory request body, relayed as is. */
        requestBody?: {
            content: {
                "application/json": components["schemas"]["MirroredBody"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["CycleCount"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    postStaffCycleCountsCancel: {
        parameters: {
            query?: never;
            header?: {
                /** @description The version from the ETag (optimistic locking). */
                "If-Match"?: components["parameters"]["IfMatch"];
                /** @description Makes retries safe (same key = same result). */
                "Idempotency-Key"?: components["parameters"]["IdempotencyKey"];
            };
            path: {
                id: string;
            };
            cookie?: never;
        };
        /** @description The inventory request body, relayed as is. */
        requestBody?: {
            content: {
                "application/json": components["schemas"]["MirroredBody"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["CycleCount"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    getStaffItems: {
        parameters: {
            query?: {
                q?: string;
                supplierId?: string;
                listing?: string;
                page?: number;
                size?: number;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["MirroredPage"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    postStaffItems: {
        parameters: {
            query?: never;
            header?: {
                /** @description The version from the ETag (optimistic locking). */
                "If-Match"?: components["parameters"]["IfMatch"];
                /** @description Makes retries safe (same key = same result). */
                "Idempotency-Key"?: components["parameters"]["IdempotencyKey"];
            };
            path?: never;
            cookie?: never;
        };
        /** @description The retail request body, relayed as is. */
        requestBody?: {
            content: {
                "application/json": components["schemas"]["MirroredBody"];
            };
        };
        responses: {
            /** @description OK */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["RetailItem"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    getStaffItemsById: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["RetailItem"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    putStaffItemsById: {
        parameters: {
            query?: never;
            header?: {
                /** @description The version from the ETag (optimistic locking). */
                "If-Match"?: components["parameters"]["IfMatch"];
                /** @description Makes retries safe (same key = same result). */
                "Idempotency-Key"?: components["parameters"]["IdempotencyKey"];
            };
            path: {
                id: string;
            };
            cookie?: never;
        };
        /** @description The retail request body, relayed as is. */
        requestBody?: {
            content: {
                "application/json": components["schemas"]["MirroredBody"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["RetailItem"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    putStaffItemsAtin: {
        parameters: {
            query?: never;
            header?: {
                /** @description The version from the ETag (optimistic locking). */
                "If-Match"?: components["parameters"]["IfMatch"];
                /** @description Makes retries safe (same key = same result). */
                "Idempotency-Key"?: components["parameters"]["IdempotencyKey"];
            };
            path: {
                id: string;
            };
            cookie?: never;
        };
        /** @description The retail request body, relayed as is. */
        requestBody?: {
            content: {
                "application/json": components["schemas"]["MirroredBody"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["RetailItem"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    postStaffItemsListing: {
        parameters: {
            query?: never;
            header?: {
                /** @description The version from the ETag (optimistic locking). */
                "If-Match"?: components["parameters"]["IfMatch"];
                /** @description Makes retries safe (same key = same result). */
                "Idempotency-Key"?: components["parameters"]["IdempotencyKey"];
            };
            path: {
                id: string;
            };
            cookie?: never;
        };
        /** @description The retail request body, relayed as is. */
        requestBody?: {
            content: {
                "application/json": components["schemas"]["MirroredBody"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["RetailItem"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    getStaffSuppliers: {
        parameters: {
            query?: {
                q?: string;
                status?: string;
                page?: number;
                size?: number;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["MirroredPage"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    postStaffSuppliers: {
        parameters: {
            query?: never;
            header?: {
                /** @description The version from the ETag (optimistic locking). */
                "If-Match"?: components["parameters"]["IfMatch"];
                /** @description Makes retries safe (same key = same result). */
                "Idempotency-Key"?: components["parameters"]["IdempotencyKey"];
            };
            path?: never;
            cookie?: never;
        };
        /** @description The retail request body, relayed as is. */
        requestBody?: {
            content: {
                "application/json": components["schemas"]["MirroredBody"];
            };
        };
        responses: {
            /** @description OK */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["MirroredObject"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    getStaffSuppliersById: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["MirroredObject"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    postStaffSuppliersStatus: {
        parameters: {
            query?: never;
            header?: {
                /** @description The version from the ETag (optimistic locking). */
                "If-Match"?: components["parameters"]["IfMatch"];
                /** @description Makes retries safe (same key = same result). */
                "Idempotency-Key"?: components["parameters"]["IdempotencyKey"];
            };
            path: {
                id: string;
            };
            cookie?: never;
        };
        /** @description The retail request body, relayed as is. */
        requestBody?: {
            content: {
                "application/json": components["schemas"]["MirroredBody"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["MirroredObject"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    getStaffPurchaseOrders: {
        parameters: {
            query?: {
                status?: string;
                supplierId?: string;
                page?: number;
                size?: number;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["MirroredPage"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    postStaffPurchaseOrders: {
        parameters: {
            query?: never;
            header?: {
                /** @description The version from the ETag (optimistic locking). */
                "If-Match"?: components["parameters"]["IfMatch"];
                /** @description Makes retries safe (same key = same result). */
                "Idempotency-Key"?: components["parameters"]["IdempotencyKey"];
            };
            path?: never;
            cookie?: never;
        };
        /** @description The retail request body, relayed as is. */
        requestBody?: {
            content: {
                "application/json": components["schemas"]["MirroredBody"];
            };
        };
        responses: {
            /** @description OK */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PurchaseOrder"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    getStaffPurchaseOrdersById: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PurchaseOrder"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    putStaffPurchaseOrdersLines: {
        parameters: {
            query?: never;
            header?: {
                /** @description The version from the ETag (optimistic locking). */
                "If-Match"?: components["parameters"]["IfMatch"];
                /** @description Makes retries safe (same key = same result). */
                "Idempotency-Key"?: components["parameters"]["IdempotencyKey"];
            };
            path: {
                id: string;
            };
            cookie?: never;
        };
        /** @description The retail request body, relayed as is. */
        requestBody?: {
            content: {
                "application/json": components["schemas"]["MirroredBody"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PurchaseOrder"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    postStaffPurchaseOrdersSubmit: {
        parameters: {
            query?: never;
            header?: {
                /** @description The version from the ETag (optimistic locking). */
                "If-Match"?: components["parameters"]["IfMatch"];
                /** @description Makes retries safe (same key = same result). */
                "Idempotency-Key"?: components["parameters"]["IdempotencyKey"];
            };
            path: {
                id: string;
            };
            cookie?: never;
        };
        /** @description The retail request body, relayed as is. */
        requestBody?: {
            content: {
                "application/json": components["schemas"]["MirroredBody"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PurchaseOrder"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    postStaffPurchaseOrdersApprove: {
        parameters: {
            query?: never;
            header?: {
                /** @description The version from the ETag (optimistic locking). */
                "If-Match"?: components["parameters"]["IfMatch"];
                /** @description Makes retries safe (same key = same result). */
                "Idempotency-Key"?: components["parameters"]["IdempotencyKey"];
            };
            path: {
                id: string;
            };
            cookie?: never;
        };
        /** @description The retail request body, relayed as is. */
        requestBody?: {
            content: {
                "application/json": components["schemas"]["MirroredBody"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PurchaseOrder"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    postStaffPurchaseOrdersSendBack: {
        parameters: {
            query?: never;
            header?: {
                /** @description The version from the ETag (optimistic locking). */
                "If-Match"?: components["parameters"]["IfMatch"];
                /** @description Makes retries safe (same key = same result). */
                "Idempotency-Key"?: components["parameters"]["IdempotencyKey"];
            };
            path: {
                id: string;
            };
            cookie?: never;
        };
        /** @description The retail request body, relayed as is. */
        requestBody?: {
            content: {
                "application/json": components["schemas"]["MirroredBody"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PurchaseOrder"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    postStaffPurchaseOrdersSend: {
        parameters: {
            query?: never;
            header?: {
                /** @description The version from the ETag (optimistic locking). */
                "If-Match"?: components["parameters"]["IfMatch"];
                /** @description Makes retries safe (same key = same result). */
                "Idempotency-Key"?: components["parameters"]["IdempotencyKey"];
            };
            path: {
                id: string;
            };
            cookie?: never;
        };
        /** @description The retail request body, relayed as is. */
        requestBody?: {
            content: {
                "application/json": components["schemas"]["MirroredBody"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PurchaseOrder"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    postStaffPurchaseOrdersConfirm: {
        parameters: {
            query?: never;
            header?: {
                /** @description The version from the ETag (optimistic locking). */
                "If-Match"?: components["parameters"]["IfMatch"];
                /** @description Makes retries safe (same key = same result). */
                "Idempotency-Key"?: components["parameters"]["IdempotencyKey"];
            };
            path: {
                id: string;
            };
            cookie?: never;
        };
        /** @description The retail request body, relayed as is. */
        requestBody?: {
            content: {
                "application/json": components["schemas"]["MirroredBody"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PurchaseOrder"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    postStaffPurchaseOrdersClose: {
        parameters: {
            query?: never;
            header?: {
                /** @description The version from the ETag (optimistic locking). */
                "If-Match"?: components["parameters"]["IfMatch"];
                /** @description Makes retries safe (same key = same result). */
                "Idempotency-Key"?: components["parameters"]["IdempotencyKey"];
            };
            path: {
                id: string;
            };
            cookie?: never;
        };
        /** @description The retail request body, relayed as is. */
        requestBody?: {
            content: {
                "application/json": components["schemas"]["MirroredBody"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PurchaseOrder"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    postStaffPurchaseOrdersCancel: {
        parameters: {
            query?: never;
            header?: {
                /** @description The version from the ETag (optimistic locking). */
                "If-Match"?: components["parameters"]["IfMatch"];
                /** @description Makes retries safe (same key = same result). */
                "Idempotency-Key"?: components["parameters"]["IdempotencyKey"];
            };
            path: {
                id: string;
            };
            cookie?: never;
        };
        /** @description The retail request body, relayed as is. */
        requestBody?: {
            content: {
                "application/json": components["schemas"]["MirroredBody"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PurchaseOrder"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    getStaffPurchaseOrdersDispatches: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["MirroredList"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    postStaffPurchaseOrdersDispatchesRetry: {
        parameters: {
            query?: never;
            header?: {
                /** @description The version from the ETag (optimistic locking). */
                "If-Match"?: components["parameters"]["IfMatch"];
                /** @description Makes retries safe (same key = same result). */
                "Idempotency-Key"?: components["parameters"]["IdempotencyKey"];
            };
            path: {
                id: string;
            };
            cookie?: never;
        };
        /** @description The retail request body, relayed as is. */
        requestBody?: {
            content: {
                "application/json": components["schemas"]["MirroredBody"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["MirroredList"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    getStaffPurchaseOrdersPdf: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description The document (PDF, ZPL as text/plain, or EDI X12) */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/pdf": string;
                    "text/plain": string;
                    "application/octet-stream": string;
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    getStaffPurchaseOrdersEdi850: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description The document (PDF, ZPL as text/plain, or EDI X12) */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/pdf": string;
                    "text/plain": string;
                    "application/octet-stream": string;
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    getStaffShipments: {
        parameters: {
            query?: {
                stage?: string;
                poId?: string;
                page?: number;
                size?: number;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["MirroredPage"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    postStaffShipments: {
        parameters: {
            query?: never;
            header?: {
                /** @description The version from the ETag (optimistic locking). */
                "If-Match"?: components["parameters"]["IfMatch"];
                /** @description Makes retries safe (same key = same result). */
                "Idempotency-Key"?: components["parameters"]["IdempotencyKey"];
            };
            path?: never;
            cookie?: never;
        };
        /** @description The retail request body, relayed as is. */
        requestBody?: {
            content: {
                "application/json": components["schemas"]["MirroredBody"];
            };
        };
        responses: {
            /** @description OK */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["MirroredObject"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    getStaffShipmentsById: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["MirroredObject"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    putStaffShipmentsAsn: {
        parameters: {
            query?: never;
            header?: {
                /** @description The version from the ETag (optimistic locking). */
                "If-Match"?: components["parameters"]["IfMatch"];
                /** @description Makes retries safe (same key = same result). */
                "Idempotency-Key"?: components["parameters"]["IdempotencyKey"];
            };
            path: {
                id: string;
            };
            cookie?: never;
        };
        /** @description The retail request body, relayed as is. */
        requestBody?: {
            content: {
                "application/json": components["schemas"]["MirroredBody"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["MirroredObject"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    postStaffShipmentsDocuments: {
        parameters: {
            query?: never;
            header?: {
                /** @description The version from the ETag (optimistic locking). */
                "If-Match"?: components["parameters"]["IfMatch"];
                /** @description Makes retries safe (same key = same result). */
                "Idempotency-Key"?: components["parameters"]["IdempotencyKey"];
            };
            path: {
                id: string;
            };
            cookie?: never;
        };
        /** @description The retail request body, relayed as is. */
        requestBody?: {
            content: {
                "application/json": components["schemas"]["MirroredBody"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["MirroredObject"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    putStaffShipmentsCharges: {
        parameters: {
            query?: never;
            header?: {
                /** @description The version from the ETag (optimistic locking). */
                "If-Match"?: components["parameters"]["IfMatch"];
                /** @description Makes retries safe (same key = same result). */
                "Idempotency-Key"?: components["parameters"]["IdempotencyKey"];
            };
            path: {
                id: string;
            };
            cookie?: never;
        };
        /** @description The retail request body, relayed as is. */
        requestBody?: {
            content: {
                "application/json": components["schemas"]["MirroredBody"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["MirroredObject"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    postStaffShipmentsAdvance: {
        parameters: {
            query?: never;
            header?: {
                /** @description The version from the ETag (optimistic locking). */
                "If-Match"?: components["parameters"]["IfMatch"];
                /** @description Makes retries safe (same key = same result). */
                "Idempotency-Key"?: components["parameters"]["IdempotencyKey"];
            };
            path: {
                id: string;
            };
            cookie?: never;
        };
        /** @description The retail request body, relayed as is. */
        requestBody?: {
            content: {
                "application/json": components["schemas"]["MirroredBody"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["MirroredObject"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    getStaffShipmentsLandedCost: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["MirroredObject"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    getStaffReceipts: {
        parameters: {
            query?: {
                status?: string;
                poId?: string;
                page?: number;
                size?: number;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["MirroredPage"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    postStaffReceipts: {
        parameters: {
            query?: never;
            header?: {
                /** @description The version from the ETag (optimistic locking). */
                "If-Match"?: components["parameters"]["IfMatch"];
                /** @description Makes retries safe (same key = same result). */
                "Idempotency-Key"?: components["parameters"]["IdempotencyKey"];
            };
            path?: never;
            cookie?: never;
        };
        /** @description The retail request body, relayed as is. */
        requestBody?: {
            content: {
                "application/json": components["schemas"]["MirroredBody"];
            };
        };
        responses: {
            /** @description OK */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["GoodsReceipt"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    getStaffReceiptsById: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["GoodsReceipt"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    putStaffReceiptsLines: {
        parameters: {
            query?: never;
            header?: {
                /** @description The version from the ETag (optimistic locking). */
                "If-Match"?: components["parameters"]["IfMatch"];
                /** @description Makes retries safe (same key = same result). */
                "Idempotency-Key"?: components["parameters"]["IdempotencyKey"];
            };
            path: {
                id: string;
            };
            cookie?: never;
        };
        /** @description The retail request body, relayed as is. */
        requestBody?: {
            content: {
                "application/json": components["schemas"]["MirroredBody"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["GoodsReceipt"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    putStaffReceiptsCharges: {
        parameters: {
            query?: never;
            header?: {
                /** @description The version from the ETag (optimistic locking). */
                "If-Match"?: components["parameters"]["IfMatch"];
                /** @description Makes retries safe (same key = same result). */
                "Idempotency-Key"?: components["parameters"]["IdempotencyKey"];
            };
            path: {
                id: string;
            };
            cookie?: never;
        };
        /** @description The retail request body, relayed as is. */
        requestBody?: {
            content: {
                "application/json": components["schemas"]["MirroredBody"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["GoodsReceipt"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    postStaffReceiptsApproveOverReceipt: {
        parameters: {
            query?: never;
            header?: {
                /** @description The version from the ETag (optimistic locking). */
                "If-Match"?: components["parameters"]["IfMatch"];
                /** @description Makes retries safe (same key = same result). */
                "Idempotency-Key"?: components["parameters"]["IdempotencyKey"];
            };
            path: {
                id: string;
            };
            cookie?: never;
        };
        /** @description The retail request body, relayed as is. */
        requestBody?: {
            content: {
                "application/json": components["schemas"]["MirroredBody"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["GoodsReceipt"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    postStaffReceiptsValidate: {
        parameters: {
            query?: never;
            header?: {
                /** @description The version from the ETag (optimistic locking). */
                "If-Match"?: components["parameters"]["IfMatch"];
                /** @description Makes retries safe (same key = same result). */
                "Idempotency-Key"?: components["parameters"]["IdempotencyKey"];
            };
            path: {
                id: string;
            };
            cookie?: never;
        };
        /** @description The retail request body, relayed as is. */
        requestBody?: {
            content: {
                "application/json": components["schemas"]["MirroredBody"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["MirroredObject"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    postStaffReceiptsComplete: {
        parameters: {
            query?: never;
            header?: {
                /** @description The version from the ETag (optimistic locking). */
                "If-Match"?: components["parameters"]["IfMatch"];
                /** @description Makes retries safe (same key = same result). */
                "Idempotency-Key"?: components["parameters"]["IdempotencyKey"];
            };
            path: {
                id: string;
            };
            cookie?: never;
        };
        /** @description The retail request body, relayed as is. */
        requestBody?: {
            content: {
                "application/json": components["schemas"]["MirroredBody"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["GoodsReceipt"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    postStaffReceiptsClaimsResolve: {
        parameters: {
            query?: never;
            header?: {
                /** @description The version from the ETag (optimistic locking). */
                "If-Match"?: components["parameters"]["IfMatch"];
                /** @description Makes retries safe (same key = same result). */
                "Idempotency-Key"?: components["parameters"]["IdempotencyKey"];
            };
            path: {
                id: string;
                claimRef: string;
            };
            cookie?: never;
        };
        /** @description The retail request body, relayed as is. */
        requestBody?: {
            content: {
                "application/json": components["schemas"]["MirroredBody"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["GoodsReceipt"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    getStaffInvoices: {
        parameters: {
            query?: {
                status?: string;
                poId?: string;
                page?: number;
                size?: number;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["MirroredPage"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    postStaffInvoices: {
        parameters: {
            query?: never;
            header?: {
                /** @description The version from the ETag (optimistic locking). */
                "If-Match"?: components["parameters"]["IfMatch"];
                /** @description Makes retries safe (same key = same result). */
                "Idempotency-Key"?: components["parameters"]["IdempotencyKey"];
            };
            path?: never;
            cookie?: never;
        };
        /** @description The retail request body, relayed as is. */
        requestBody?: {
            content: {
                "application/json": components["schemas"]["MirroredBody"];
            };
        };
        responses: {
            /** @description OK */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["MirroredObject"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    getStaffInvoicesById: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["MirroredObject"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    postStaffInvoicesApprove: {
        parameters: {
            query?: never;
            header?: {
                /** @description The version from the ETag (optimistic locking). */
                "If-Match"?: components["parameters"]["IfMatch"];
                /** @description Makes retries safe (same key = same result). */
                "Idempotency-Key"?: components["parameters"]["IdempotencyKey"];
            };
            path: {
                id: string;
            };
            cookie?: never;
        };
        /** @description The retail request body, relayed as is. */
        requestBody?: {
            content: {
                "application/json": components["schemas"]["MirroredBody"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["MirroredObject"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    postStaffInvoicesReject: {
        parameters: {
            query?: never;
            header?: {
                /** @description The version from the ETag (optimistic locking). */
                "If-Match"?: components["parameters"]["IfMatch"];
                /** @description Makes retries safe (same key = same result). */
                "Idempotency-Key"?: components["parameters"]["IdempotencyKey"];
            };
            path: {
                id: string;
            };
            cookie?: never;
        };
        /** @description The retail request body, relayed as is. */
        requestBody?: {
            content: {
                "application/json": components["schemas"]["MirroredBody"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["MirroredObject"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    postStaffInvoicesRematch: {
        parameters: {
            query?: never;
            header?: {
                /** @description The version from the ETag (optimistic locking). */
                "If-Match"?: components["parameters"]["IfMatch"];
                /** @description Makes retries safe (same key = same result). */
                "Idempotency-Key"?: components["parameters"]["IdempotencyKey"];
            };
            path: {
                id: string;
            };
            cookie?: never;
        };
        /** @description The retail request body, relayed as is. */
        requestBody?: {
            content: {
                "application/json": components["schemas"]["MirroredBody"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["MirroredObject"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    getStaffGlAccounts: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["MirroredList"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    getStaffGlJournal: {
        parameters: {
            query?: {
                source?: string;
                sourceRef?: string;
                page?: number;
                size?: number;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["MirroredPage"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            502: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    getStaffTaxonomyTree: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Tree */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffTaxonomyTree"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    createStaffTaxonomyNode: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["StaffTaxonomyCreateNode"];
            };
        };
        responses: {
            /** @description Created node */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffTaxonomyNode"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            503: components["responses"]["Problem"];
        };
    };
    renameStaffTaxonomyNode: {
        parameters: {
            query?: never;
            header: {
                /** @description The version of the node or schema as loaded (optimistic locking); 412 VERSION_CONFLICT when someone changed it since. */
                "If-Match": components["parameters"]["TaxonomyIfMatch"];
            };
            path: {
                id: components["parameters"]["TaxonomyNodeId"];
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    name: string;
                    reason: components["schemas"]["StaffTaxonomyReason"];
                };
            };
        };
        responses: {
            /** @description Node */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffTaxonomyNode"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            412: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            503: components["responses"]["Problem"];
        };
    };
    moveStaffTaxonomyNode: {
        parameters: {
            query?: never;
            header: {
                /** @description The version of the node or schema as loaded (optimistic locking); 412 VERSION_CONFLICT when someone changed it since. */
                "If-Match": components["parameters"]["TaxonomyIfMatch"];
            };
            path: {
                id: components["parameters"]["TaxonomyNodeId"];
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    /** Format: uuid */
                    parentId: string;
                    reason: components["schemas"]["StaffTaxonomyReason"];
                };
            };
        };
        responses: {
            /** @description Node */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffTaxonomyNode"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            412: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            503: components["responses"]["Problem"];
        };
    };
    retireStaffTaxonomyNode: {
        parameters: {
            query?: never;
            header: {
                /** @description The version of the node or schema as loaded (optimistic locking); 412 VERSION_CONFLICT when someone changed it since. */
                "If-Match": components["parameters"]["TaxonomyIfMatch"];
            };
            path: {
                id: components["parameters"]["TaxonomyNodeId"];
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["StaffTaxonomyReasonBody"];
            };
        };
        responses: {
            /** @description Node */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffTaxonomyNode"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            412: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            503: components["responses"]["Problem"];
        };
    };
    restoreStaffTaxonomyNode: {
        parameters: {
            query?: never;
            header: {
                /** @description The version of the node or schema as loaded (optimistic locking); 412 VERSION_CONFLICT when someone changed it since. */
                "If-Match": components["parameters"]["TaxonomyIfMatch"];
            };
            path: {
                id: components["parameters"]["TaxonomyNodeId"];
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["StaffTaxonomyReasonBody"];
            };
        };
        responses: {
            /** @description Node */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffTaxonomyNode"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            412: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            503: components["responses"]["Problem"];
        };
    };
    reorderStaffTaxonomy: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    /**
                     * Format: uuid
                     * @description The category or department whose children are ordered; null orders the departments
                     */
                    parentId?: string | null;
                    ids: string[];
                    reason: components["schemas"]["StaffTaxonomyReason"];
                };
            };
        };
        responses: {
            /** @description The children in their new order */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffTaxonomyNodes"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            412: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            503: components["responses"]["Problem"];
        };
    };
    listStaffTaxonomyProductTypes: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Product types */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffTaxonomyProductTypes"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    createStaffTaxonomyProductType: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["StaffTaxonomyNewProductType"] & {
                    reason: components["schemas"]["StaffTaxonomyReason"];
                };
            };
        };
        responses: {
            /** @description Created product type */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffTaxonomyProductType"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            503: components["responses"]["Problem"];
        };
    };
    getStaffTaxonomyProductType: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                code: components["parameters"]["TaxonomyTypeCode"];
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Product type */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffTaxonomyProductType"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    updateStaffTaxonomyProductType: {
        parameters: {
            query?: never;
            header: {
                /** @description The version of the node or schema as loaded (optimistic locking); 412 VERSION_CONFLICT when someone changed it since. */
                "If-Match": components["parameters"]["TaxonomyIfMatch"];
            };
            path: {
                code: components["parameters"]["TaxonomyTypeCode"];
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    label?: string;
                    identifierRule?: components["schemas"]["StaffTaxonomyIdentifierRule"];
                    traits?: components["schemas"]["StaffTaxonomyTraits"];
                    attributes?: components["schemas"]["StaffTaxonomyAttribute"][];
                    themes?: components["schemas"]["StaffTaxonomyTheme"][];
                    reason: components["schemas"]["StaffTaxonomyReason"];
                };
            };
        };
        responses: {
            /** @description Product type */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffTaxonomyProductType"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            412: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            503: components["responses"]["Problem"];
        };
    };
    listStaffBrands: {
        parameters: {
            query?: {
                /** @description Comma-separated: PENDING, APPROVED, REJECTED, MERGED_INTO, RETIRED */
                status?: string;
                q?: string;
                /** @description Only brands applying to this taxonomy node */
                scope?: string;
                limit?: number;
                offset?: number;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Brands */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffBrandList"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            503: components["responses"]["Problem"];
        };
    };
    createStaffBrand: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["StaffBrandCreateBody"];
            };
        };
        responses: {
            /** @description Brand */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffBrand"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            503: components["responses"]["Problem"];
        };
    };
    createStaffBrandsBulk: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["StaffBrandBulkBody"];
            };
        };
        responses: {
            /** @description What happened to each entry */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffBrandBulkResult"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            503: components["responses"]["Problem"];
        };
    };
    updateStaffBrand: {
        parameters: {
            query?: never;
            header: {
                /** @description The version of the node or schema as loaded (optimistic locking); 412 VERSION_CONFLICT when someone changed it since. */
                "If-Match": components["parameters"]["TaxonomyIfMatch"];
            };
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["StaffBrandUpdateBody"];
            };
        };
        responses: {
            /** @description Brand */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffBrand"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            412: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            428: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    approveStaffBrand: {
        parameters: {
            query?: never;
            header: {
                /** @description The version of the node or schema as loaded (optimistic locking); 412 VERSION_CONFLICT when someone changed it since. */
                "If-Match": components["parameters"]["TaxonomyIfMatch"];
            };
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["StaffTaxonomyReasonBody"];
            };
        };
        responses: {
            /** @description Brand */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffBrand"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            412: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            428: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    rejectStaffBrand: {
        parameters: {
            query?: never;
            header: {
                /** @description The version of the node or schema as loaded (optimistic locking); 412 VERSION_CONFLICT when someone changed it since. */
                "If-Match": components["parameters"]["TaxonomyIfMatch"];
            };
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["StaffTaxonomyReasonBody"];
            };
        };
        responses: {
            /** @description Brand */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffBrand"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            412: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            428: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    retireStaffBrand: {
        parameters: {
            query?: never;
            header: {
                /** @description The version of the node or schema as loaded (optimistic locking); 412 VERSION_CONFLICT when someone changed it since. */
                "If-Match": components["parameters"]["TaxonomyIfMatch"];
            };
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["StaffTaxonomyReasonBody"];
            };
        };
        responses: {
            /** @description Brand */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffBrand"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            412: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            428: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    mergeStaffBrand: {
        parameters: {
            query?: never;
            header: {
                /** @description The version of the node or schema as loaded (optimistic locking); 412 VERSION_CONFLICT when someone changed it since. */
                "If-Match": components["parameters"]["TaxonomyIfMatch"];
            };
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["StaffBrandMergeBody"];
            };
        };
        responses: {
            /** @description Brand */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffBrand"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            412: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            428: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    listStaffTaxonomyAudit: {
        parameters: {
            query?: {
                subject?: string;
                limit?: number;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Changes */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffTaxonomyAudit"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    previewStaffCategoryRequestApproval: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["StaffCategoryApprovalChoice"];
            };
        };
        responses: {
            /** @description Plan */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffCategoryApprovalPlan"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            503: components["responses"]["Problem"];
        };
    };
    listStaffDepartmentRequests: {
        parameters: {
            query?: {
                status?: "PENDING" | "DECIDED" | "APPROVED" | "REJECTED";
                /** @description Part of the department's name */
                department?: string;
                /** @description Part of the organisation's name */
                organisation?: string;
                /** @description First day the request was made */
                from?: string;
                /** @description Last day the request was made */
                to?: string;
                /** @description `<column>,asc|desc`; columns organisation, department, requestedAt, status, decidedAt. Empty cells sort last. */
                sort?: string[];
                page?: number;
                size?: number;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description One page */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffDepartmentRequestPage"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            503: components["responses"]["Problem"];
        };
    };
    getStaffDepartmentRequest: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description The request */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffDepartmentRequest"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    approveStaffDepartmentRequest: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: {
            content: {
                "application/json": components["schemas"]["StaffDepartmentApprove"];
            };
        };
        responses: {
            /** @description The request as decided */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffDepartmentRequest"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            503: components["responses"]["Problem"];
        };
    };
    rejectStaffDepartmentRequest: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["StaffDepartmentReject"];
            };
        };
        responses: {
            /** @description The request as decided */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffDepartmentRequest"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            503: components["responses"]["Problem"];
        };
    };
    getStaffOrgDepartments: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                orgId: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description The organisation's departments */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffOrgDepartments"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    setStaffOrgDepartments: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                orgId: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["StaffOrgDepartmentsSet"];
            };
        };
        responses: {
            /** @description The organisation's departments as saved */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StaffOrgDepartments"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            503: components["responses"]["Problem"];
        };
    };
}
