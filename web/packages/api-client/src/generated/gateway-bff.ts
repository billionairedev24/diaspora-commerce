// GENERATED from contracts/openapi/gateway-bff.yaml by openapi-typescript — do not edit by hand.
// Regenerate with: pnpm --filter @afrotransact/api-client generate
/* eslint-disable */

export interface paths {
    "/v1/maintenance": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Whether the platform is in maintenance, and what to tell customers
         * @description Always answered, even in maintenance. Web and mobile apps read it to show the maintenance page. While `active`, every other customer route (and Seller Center's when `scope` is ALL) answers 503 `MAINTENANCE` with `Retry-After`; sign-in and staff routes keep working. Switched in the staff console under Settings → General → Maintenance mode.
         */
        get: operations["getMaintenance"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/picture-rules": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * The picture rules in force (for the mobile apps picker and Seller Center)
         * @description The picture rules in force (profile, knobs, accepted formats and the rule in plain words), read from catalog with a 30 second cache. Seller Center words its photo messages from it, so they state the active rule rather than a fixed one. Public data.
         */
        get: operations["getPictureRules"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/site-config": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Site configuration (social links, contacts, legal versions, identity providers, locales)
         * @description Published from Backoffice → Site content & legal; changes need no deployment. Cached with ETag.
         */
        get: operations["getSiteConfig"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/home": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Home page placements for the session's deliver-to location
         * @description Announcement bar, hero carousel, tiles, sponsored banners and product rails. Nothing is hard-coded in clients.
         *
         *     Hero slides outside their optional startsAt/endsAt window are left out. A tile cell is either a fixed image and link
         *     or a rule that content stores (a `source`, see content's TileCellSource) which the BFF resolves to the best eligible
         *     product: the cell then carries that product's photo, title and /p/{atin} link. Eligible means in stock with a real
         *     photograph (never a placeholder or icon); the same rule applies to every product rail. A rule with nothing eligible
         *     drops its cell, and a tile left with fewer than two rule cells is dropped. Signed-in shoppers with past orders get a
         *     leading "Based on your orders" rail (id `based-on-orders`), absent when there is nothing to show.
         *
         *     **Dynamic home (version 2, S416 to S430).** When `home.dynamic` is `on` the page is built from what exists. A signals
         *     snapshot (eligible-only counts, cached 60 s) is evaluated against the staff-editable module rules BEFORE any module
         *     resolves; a hidden module costs no upstream call. The catalogue decides the page: 0 products gives a text-only
         *     `brand-hero` plus a `sell-band`; more products add department tiles, rails, deals, top sellers, communities (only when
         *     3 communities each have 8 eligible products and 2 sellers, by default), services and so on. Every threshold is a staff
         *     setting (`GET /v1/staff/home/settings`).
         *
         *     **Variety (the page differs between visits).** Each module draws from a pool larger than it shows and picks a different
         *     subset per visit with a seeded, quality-weighted shuffle. The seed is `visitor + visit window`: the same within one visit
         *     (refresh and back do not reshuffle) and new after 30 minutes of inactivity (guests: the storefront starts a new window
         *     on each full page load of a new visit). Items shown on the last few loads are down-weighted (novelty memory: server
         *     side per signed-in shopper, the `X-Home-Seen` header for guests, kept in a first-party cookie by the storefront), and
         *     items in Recently viewed or the cart are excluded from discovery modules. Module order rotates inside staff-defined
         *     bands (the hero stays first, the sponsored cap is respected). Crawlers (`X-Crawler: 1` or a known bot user agent) and
         *     `noindex` variants get the deterministic default order: no randomness. A seller supplies at most `sellerShare` items
         *     (default 2) of one module and a product appears once on the page.
         *
         *     **Caching.** The response is per visit and `private, no-store` (storefront HTML stays uncached, see seo.md). The
         *     gateway caches the shared data it draws from (signals and candidate pools, keyed by market, region, locale and variant)
         *     for 60 s fresh and 300 s stale. Crawler responses are `public, max-age=60, stale-while-revalidate=300` with
         *     `Vary: X-Crawler, Accept-Language`. Blocks with `scope: shared` hold no visitor field.
         *
         *     **Copy.** Generated modules carry `titleKey`/`subKey`/`ctaKey` and `titleParams`, never English sentences; the storefront
         *     resolves them from `contracts/i18n/home-copy.json` (en, fr, es, ar, yo; non-English entries are machine drafts marked
         *     `needsReview`). Staff-authored placement copy stays as authored (English fallback).
         *
         *     **Staff reproduction.** With a staff session and `debug=1` the response carries `debug` (per-module eligibility reason
         *     and the variety seed), and `seed` replays an exact view.
         */
        get: operations["getHome"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/home/events": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Count an impression or a click on an organic home module (aggregate, no identity)
         * @description The storefront reports each module once per view (impression: 50 percent visible for 500 ms) and on click, only with
         *     analytics consent. Counted per module, event, variant and locale; nothing identifies the shopper. `module` must be a
         *     registry module key (unknown keys are rejected, which keeps the metric label set small and fixed).
         */
        post: operations["recordHomeModuleEvent"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/site/navigation": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Header bar, All departments menu, footer communities and the Services and Deals entries, from live counts
         * @description Replaces every literal department or community list in the storefront. Generated from the live catalog taxonomy and
         *     the eligible-only counts (live, RESOLVED tax decision, in stock, real photo), so nav, footer, sitemap and the home
         *     agree. A department with no eligible product is not linked. `bar` is the largest departments by count (at most 7);
         *     `all` is every department with at least one eligible product. Labels are short display labels derived from the
         *     catalog full names (staff can edit them in Home settings) in the requested locale, falling back to the catalog name.
         *     `services.available` is true whenever any provider exists in the market; `deals.available` and `brand.available`
         *     follow their module rules. Communities appear only above the staff thresholds (default 3 communities, each with 8
         *     eligible products and 2 sellers).
         */
        get: operations["getSiteNavigation"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/site/departments": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Catalog departments with eligible counts, display labels and a real product photo
         * @description The single source of department choices: the nav, the department tiles and the staff tile-rule picker all read this.
         *     Only departments with at least one eligible product are listed (`includeEmpty=true`, staff picker only, adds the
         *     empty ones with `count: 0` and no `href`).
         */
        get: operations["listSiteDepartments"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/site/communities": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Visible communities (above the thresholds) with canonical keys, locale labels and a real product photo
         * @description A community is the optional facet over the product `community` attribute. Case and alias variants (`nigerian`,
         *     `Nigerian`) merge into one canonical key through the community registry. The list is empty unless the module
         *     threshold is met (default 3 communities each with 8 eligible products and 2 sellers); below it a community is absent
         *     from home, nav, footer and sitemap. The photo is the best eligible product of the community unless staff uploaded an
         *     editorial image that passes the real-photo check. `label` and `href` come from the same `key`.
         */
        get: operations["listSiteCommunities"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/site/communities/{slug}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Resolve a /communities/{slug} route
         * @description 200 with the community when it is visible. An alias or a case variant answers 200 with `canonical: false`; the
         *     storefront redirects (308) to `community.key`. A community below the thresholds, or an unknown one, answers 404 with
         *     problem type `community.not-visible`; the storefront shows its 404 (never a zero-result page).
         */
        get: operations["getSiteCommunity"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/site/sitemap": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Department and community URLs for the sitemap, from the same counts as the home and the nav
         * @description Only entries with eligible products (and communities above the thresholds). `lastmod` is the newest eligible product
         *     change in that entry. The sitemap and the home read one snapshot, so they cannot disagree.
         */
        get: operations["getSiteSitemapSources"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/home/recently-viewed": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Product cards for the products this browser viewed last
         * @description The storefront remembers viewed ATINs in the browser (nothing is stored server side) and asks for their cards here.
         *     Order is kept (most recent first); a product is listed once (variant ATINs collapse to their product, at most 12 cards); unknown, unavailable, out-of-stock, held-for-tax and photo-less products are dropped. The
         *     storefront hides the rail when `items` is empty. A short rail also carries `fill` (a Sponsored or editorial tile; see
         *     `RailFill`); this rail is never topped up with products the shopper did not open.
         */
        get: operations["getRecentlyViewed"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/home/ad-events": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Count an impression or a click on a paid home module
         * @description The storefront reports each paid module (`HomeBlock.sponsored`) once per view (impression, when at least half of
         *     it was visible) and on click. Counted per placement and UTC day by content; nothing identifies the shopper.
         *     Sponsored product cards are not reported here: they use `POST /v1/search/clicks`.
         */
        post: operations["recordHomeAdEvent"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/newsletter/subscriptions": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Subscribe to the weekly newsletter (double opt-in) */
        post: operations["subscribeNewsletter"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/legal": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * The legal center index (the current version of every published document)
         * @description One row per published document, in the legal center's order (the storefront groups them: Customers, Payments and
         *     money, Sellers and providers, Privacy and cookies, Policies). Public and cacheable.
         */
        get: operations["listLegalDocuments"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/legal/{key}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * A legal document (current version, or an archived one with `version`), placeholders filled in
         * @description Keys: see `LegalDocumentKey` (twenty-one documents). English is binding; other locales (fr, es, ar, yo) fall
         *     back to English with `translationFallback: true`. Unknown keys and versions are 404. Public and cacheable.
         */
        get: operations["getLegalDocument"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/help/articles": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Published help articles (the hub excluded), by topic and text, a page at a time
         * @description Load the next page with `cursor` = the previous page's `nextCursor` (infinite scroll). Public and cacheable.
         */
        get: operations["listHelpArticles"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/help/articles/{slug}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** A published help page (`help-center` is the hub at /help) */
        get: operations["getHelpArticle"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/consent/cookie-policy": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Cookie categories and the cookie table (banner, preferences and the Cookie Notice) */
        get: operations["getCookiePolicy"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/consent/records": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Store the visitor's cookie choice (auditable; GPC and "Do not sell or share" force advertising off)
         * @description The subject is the signed-in user or the session's anonymous id (never chosen by the client). The browser's
         *     `Sec-GPC: 1` header is forwarded; required categories are always on.
         */
        post: operations["recordConsent"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/privacy/requests": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Make a privacy request (access, delete, correct, opt out); answered within 45 days
         * @description A signed-in customer's account is attached to the request; identity is verified by email.
         */
        post: operations["submitPrivacyRequest"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/delivery-coverage": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Active AfroTransact Delivery coverage areas, platform pickup hubs, and current location status */
        get: operations["getDeliveryCoverage"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/delivery-location": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Current deliver-to location of the session
         * @description A first visit with no stored location is detected silently from the edge's visitor-location headers (CF-IPPostalCode, else CF-IPLatitude/CF-IPLongitude; the country must be the market's) or the configured local override, stored as `source: detected`. A location the shopper chose is never replaced by detection.
         */
        get: operations["getDeliveryLocation"];
        /**
         * Change the deliver-to location by ZIP or device coordinates (updates every delivery promise)
         * @description Coordinates come from an explicit click on "Use my current location" and are reverse-geocoded to a ZIP by the geo service; they are not stored. `suggestionId` applies a place picked from `GET /v1/geo/address-suggestions?kind=place` (a city has no ZIP of its own: the ZIP at its centre is used). The result is `source: chosen`.
         */
        put: operations["setDeliveryLocation"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/delivery-location/interest": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Leave an email to hear when AfroTransact reaches the session's place (write-only, always 202) */
        post: operations["notifyWhenAvailable"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/geo/address-suggestions": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Address autocomplete (geo service — Google Places (New) with a key, else OpenStreetMap Nominatim)
         * @description One call per keystroke of an address field. The first answer carries a `sessionToken`; send it with every following keystroke of the same address entry and with `GET /v1/geo/address-suggestions/{id}` for the picked suggestion, then start a new entry without one (Google Places bills the keystrokes and the Place Details call as one session). Google suggestions come back with `resolved: false` (street line only) and are resolved when picked; Nominatim and fixture suggestions are resolved already. Suggestions are restricted to `country`, by default the market's.
         */
        get: operations["suggestAddresses"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/geo/address-suggestions/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Structured address of a picked suggestion (Google Place Details, closing the autocomplete session) */
        get: operations["resolveAddressSuggestion"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/search": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Search products with filters, facet counts and delivery promises
         * @description Every typed word must match (prefix, synonym or typo tolerance). Facet counts for a dimension are computed
         *     with every other active filter applied (disjunctive faceting). Sponsored products (S240) take fixed slots
         *     and carry `sponsor` (advertiser, reason and a click token); a page with ads is `Cache-Control: private,
         *     no-store`. Report clicks with POST /v1/search/clicks using `searchId`.
         */
        get: operations["search"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/search/clicks": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Report a click on a search result (organic or sponsored)
         * @description Counted once per search and product; a sponsored click with a valid, unexpired adToken is charged once per token. Clients fire and forget (navigation never waits on it).
         */
        post: operations["recordSearchClick"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/search/suggestions": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Typeahead — completed phrases (first scoped to a department) and up to five products */
        get: operations["suggest"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/products/{atin}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Product detail with buy box, other offers, availability and delivery promise */
        get: operations["getProduct"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/products/{atin}/stock-alerts": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * "Email me when available" for an out-of-stock product
         * @description **Public: no sign-in, no account.** Arms a back-in-stock alert for the requested variant (the product's first
         *     variant for a product ATIN). A guest's typed email is subscribed with the BFF's own service token; a signed-in
         *     shopper's alert belongs to their account with their own token (it lists under `/v1/account/stock-alerts`), and
         *     their email defaults to the account's. A guest alert is not merged into an account later, even if the email
         *     matches a sign-in.
         *
         *     The answer is the same `201` whether the address is new, already subscribed, at its cap of open alerts or
         *     belongs to an account: it never reveals either. Nothing is emailed at subscription time; the email goes out
         *     once when the item is back, in the language of the request's `Accept-Language` (en, fr, es, ar, yo), with a
         *     one-click unsubscribe link. The address is validated (a plain `name@domain.tld`, at most 254 characters) and
         *     stored lower-cased; no other free text is kept.
         *
         *     Rate limits per hour, counted per client IP (20), per email address (10) and per variant (300): over any of
         *     them the answer is `429` with `Retry-After`.
         */
        post: operations["createStockAlert"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/products/{atin}/reviews": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * A product's published reviews with its rating, sorted and paged
         * @description catalog `GET /v1/public/products/{atin}/reviews`. Reviews are always verified purchases; reviewers show as first
         *     name and last initial. `rating` covers every published review whatever the `stars` filter.
         */
        get: operations["listProductReviews"];
        put?: never;
        /**
         * Review a product I received
         * @description 403 `REVIEW_NOT_VERIFIED_PURCHASE` unless a shipment of mine with this product was delivered; 409
         *     `REVIEW_ALREADY_EXISTS` (one review per product: edit it). Each photo is `{assetId}` for a new upload (`POST /v1/review-photos/uploads`, PUT the file, then
         *     `…/complete`) or `{url}` for a photo the review already has. The review is published at
         *     once (`status` PUBLISHED) or, when the automatic checks flag it, waits for moderation (PENDING).
         */
        post: operations["writeProductReview"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/products/{atin}/reviews/mine": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Can I review this product, and my review of it
         * @description `eligible` is true when the product was delivered to me and I have not reviewed it. `reason` says why not:
         *     `not-purchased` or `already-reviewed`. My review is returned in any state, with the reason when moderation refused
         *     or removed it.
         */
        get: operations["getMyProductReview"];
        /**
         * Edit my review (within 30 days of writing it)
         * @description The checks run again: a clean edit stays public, a flagged one goes to moderation, and an edit of a review
         *     moderation refused or removed always does. 409 `REVIEW_EDIT_WINDOW_CLOSED` after 30 days. Each photo is `{assetId}` for a new upload (`POST /v1/review-photos/uploads`, PUT the file, then
         *     `…/complete`) or `{url}` for a photo the review already has.
         */
        put: operations["editMyProductReview"];
        post?: never;
        /**
         * Delete my review (any time)
         * @description The product's rating is recomputed and I can review the product again.
         */
        delete: operations["deleteMyProductReview"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/reviews/{reviewId}/reports": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Report a published review
         * @description One report per person and review (a repeat answers 200 with `created: false`). Reports reach Trust & Safety's
         *     moderation queue; the review stays public until they decide. Not my own review (403).
         */
        post: operations["reportReview"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/review-photos/uploads": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Signed direct upload for a review photo (JPEG, PNG or WebP, at most 8 MB)
         * @description Returns a short-lived URL from the media service (public, moderated images). PUT the file there with the given
         *     headers, call `…/uploads/{assetId}/complete`, then send the review with `photos: [{assetId}]`.
         */
        post: operations["requestReviewPhotoUpload"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/review-photos/uploads/{assetId}/complete": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Check the uploaded photo (real type and size) and finalise it
         * @description `status` READY means media published the photo; otherwise it is still being checked or was refused and the review
         *     cannot use it.
         */
        post: operations["completeReviewPhotoUpload"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/cart": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Current cart (guest or customer), one package per seller and fulfilment method */
        get: operations["getCart"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/cart/items": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Add an offer to the cart (merged into an existing line for the same offer) */
        post: operations["addToCart"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/cart/items/{lineId}": {
        parameters: {
            query?: never;
            header?: never;
            path: {
                lineId: components["parameters"]["LineId"];
            };
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        /** Remove a line */
        delete: operations["removeCartLine"];
        options?: never;
        head?: never;
        /** Change a line's quantity and/or whether it is selected for checkout */
        patch: operations["updateCartLine"];
        trace?: never;
    };
    "/v1/cart/selection": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        /** Select or deselect every line for checkout */
        put: operations["selectAllCartLines"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/cart/items/{lineId}/save-for-later": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Move a line to "Saved for later" */
        post: operations["saveForLater"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/cart/saved/{savedId}/move-to-cart": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Move a saved item back to the cart (quantity 1, subject to stock) */
        post: operations["moveToCart"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/cart/saved/{savedId}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        /** Delete a saved item */
        delete: operations["removeSaved"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/me": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Who is signed in (guest sessions return authenticated=false) */
        get: operations["getMe"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/session/policy": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * When this session is signed out (idle timeout, session length, warning) and when it expires now
         * @description The sign-out policy of the caller's audience (`customer-web`, `customer-app`, `seller`, `staff`, `driver`), edited
         *     by staff in the staff console (Developer tools, Identity & access, Sign-out). Web apps use it to show "You'll be
         *     signed out in N seconds" and to know when the session ends; mobile apps use it to run their own idle timer.
         *
         *     **Web (cookie) sessions** get `lastActivityAt` and `expiresAt` = the earlier of `lastActivityAt + idleTimeoutSeconds`
         *     and sign-in + `absoluteTimeoutSeconds`. `lastActivityAt` can lag the person's real last input by up to 30 seconds
         *     (activity is written at most that often), so the session can end up to 30 s earlier than a client's own timer, never
         *     later; call `POST /v1/session/activity` on real input and re-read this after it.
         *
         *     **Bearer (app) callers** get `expiresAt` and `lastActivityAt` = null: the idle timeout is enforced on the device (the
         *     app signs out after `idleTimeoutSeconds` without input) and the session length by the lifetime of the refresh
         *     token, which identity sets per client, not from this policy. Send `X-App: driver` from the driver app; anything else
         *     is the customer app.
         *
         *     Reading the policy never counts as activity, with or without `X-Background`. An expired web session gets 401
         *     `SESSION_IDLE_TIMEOUT` or `SESSION_ABSOLUTE_TIMEOUT`, like every other route.
         */
        get: operations["getSessionPolicy"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/session/activity": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Tell the server the person is using the app (keeps a reading user signed in)
         * @description Web apps send this on real user input (pointer, key, touch, scroll, visibility regained, the "Stay signed in"
         *     button), throttled client-side to about once a minute, so a person who is only reading a page is not signed out
         *     by the idle timeout. It moves `lastActivityAt` forward (server-side at most once per 5 seconds) and answers 204.
         *     Do not send it from timers or polling.
         *
         *     **Background polling must not keep a session alive.** Every request the app makes without the person doing
         *     anything (TanStack Query `refetchInterval`, notification counts, "still there?" checks, token or health pings) must
         *     carry `X-Background: 1`. Such a request is checked against the policy like any other (an expired session is
         *     refused with 401 `SESSION_IDLE_TIMEOUT` or `SESSION_ABSOLUTE_TIMEOUT`) but does not count as activity and extends
         *     nothing. Every other `/v1` request counts as activity, so an ordinary click that calls the API needs nothing extra.
         *     Cookie sessions only: apps with a bearer token enforce their own idle timer.
         */
        post: operations["reportSessionActivity"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/auth/login": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Redirect to identity's hosted sign-in (authorization code + PKCE)
         * @description Every web app (storefront, Seller Center, staff console) signs in here: credentials, two-step verification,
         *     passkeys, social sign-in and account creation all happen on identity's hosted pages, so one identity
         *     session signs the person in to every app (SSO). The callback is the calling app's own
         *     `<origin>/api/bff/v1/auth/oidc/callback` (the session cookie stays on that app's host), chosen from
         *     `returnTo`.
         */
        get: operations["startHostedLogin"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/auth/oidc/{provider}/authorize": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Start sign-in with an external identity provider (only providers enabled in site config)
         * @description Generates `code_verifier`, `state` and `nonce`, stores them in the session and redirects to
         *     `{identity}/oauth2/authorize?response_type=code&client_id=gateway-bff&scope=openid%20email%20profile&code_challenge=…&code_challenge_method=S256&state=…&nonce=…&idp_hint={provider}`.
         */
        get: operations["startSocialLogin"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/auth/oidc/callback": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Authorization-code callback — exchanges the code (with the PKCE verifier), creates the session, redirects to returnTo */
        get: operations["completeLogin"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/auth/native/password": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Sign in inside the customer or driver app with email and password
         * @description The native apps show their own sign-in form instead of identity's hosted page. The BFF checks the credentials
         *     with identity's first-party sign-in API and either asks for a second factor (`MFA_REQUIRED`, continue at
         *     `/v1/auth/native/mfa/verify`; only for people who enrolled a factor: authenticator app, email codes), asks the person to set one
         *     up first (`MFA_ENROLMENT_REQUIRED`: MFA is mandatory for them and nothing is enrolled, no code is sent; continue at
         *     `/v1/auth/native/mfa/enrol/*`) or redeems the one-time login ticket for the app's own authorization-code + PKCE
         *     request and returns the authorization `code` (`AUTHENTICATED`). The app exchanges the code with its PKCE
         *     verifier at identity's `/oauth2/token` and receives its own access and refresh tokens. A wrong password is 401
         *     `INVALID_CREDENTIALS` (no token was sent, so the app shows it on the form), repeated failures 429 `RATE_LIMITED`.
         */
        post: operations["nativePasswordSignIn"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/auth/native/mfa/sms": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Text a sign-in code for a second-factor step (only while identity's SMS flag is on; off by default) */
        post: operations["nativeSendSmsCode"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/auth/native/mfa/verify": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Verify the second factor and get the authorization code */
        post: operations["nativeVerifySecondFactor"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/auth/native/mfa/email": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Email a sign-in code for a second-factor step (people who turned email codes on)
         * @description "Send me an email code instead" when both an authenticator and email codes are on; when email is the only
         *     factor identity already sent the code with the password step. Resends are throttled (one per 30 seconds,
         *     five per hour).
         */
        post: operations["nativeSendEmailCode"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/auth/native/mfa/enrol/totp": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Forced enrolment (MFA_ENROLMENT_REQUIRED) - start the authenticator app
         * @description MFA is mandatory for this person (staff, or their portal's Auth setting) and nothing is set up yet. No code was
         *     sent. They must set up the authenticator app or email codes with the `challengeId` before they get a session.
         */
        post: operations["nativeEnrolTotp"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/auth/native/mfa/enrol/totp/confirm": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Forced enrolment - confirm the authenticator with a code and sign in */
        post: operations["nativeConfirmEnrolTotp"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/auth/native/mfa/enrol/email": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Forced enrolment - email a first code to the verified account email */
        post: operations["nativeEnrolEmail"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/auth/native/mfa/enrol/email/confirm": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Forced enrolment - confirm the emailed code, turn email codes on and sign in */
        post: operations["nativeConfirmEnrolEmail"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/auth/sign-out": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * End the session (revokes the tokens at identity) and get identity's end-session URL
         * @description Clears the `at_session` cookie and revokes the refresh and access tokens. For a web session `redirectTo` is
         *     identity's RP-initiated logout endpoint (`/connect/logout` with `id_token_hint`, `client_id` and the calling
         *     app's registered `post_logout_redirect_uri`, `<origin>/api/bff/v1/auth/signed-out/<app>`, chosen from the
         *     request's `Origin`): navigating there ends the identity session too, so every app is signed out (single
         *     sign-out), and identity then sends the browser to `GET /v1/auth/signed-out/{app}`. Without an ID token to
         *     end (the session had already expired) `redirectTo` is that signed-out URL directly. `redirectTo` is null for
         *     native apps (bearer token).
         */
        post: operations["signOut"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/auth/signed-out/{app}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Where identity returns the browser after single sign-out (each app's registered post-logout URI)
         * @description Registered at identity as the `gateway-bff` client's `post_logout_redirect_uri` for each web app
         *     (`<app origin>/api/bff/v1/auth/signed-out/<app>`). `state` carries the path the person signed out on
         *     (from `SignOutRequest.returnTo`).
         *
         *     - `storefront`: back to that page (or the home page) with `signedOut=1`, where the storefront shows a
         *       "You're signed out" toast. No sign-in wall.
         *     - `seller-center`, `staff-console`: straight to that app's own sign-in, i.e. identity's hosted sign-in page
         *       branded for the app (`prompt=login`, `notice=signed_out`), which returns to the app (that page, or its
         *       home page) after signing in.
         */
        get: operations["signedOut"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/account/addresses": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Saved delivery addresses of the signed-in customer */
        get: operations["listAddresses"];
        put?: never;
        /** Add an address (validated and standardised by the geo service) */
        post: operations["createAddress"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/account/addresses/{addressId}": {
        parameters: {
            query?: never;
            header?: never;
            path: {
                addressId: string;
            };
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        /** Remove a saved address */
        delete: operations["deleteAddress"];
        options?: never;
        head?: never;
        /** Edit a saved address (re-validated by geo) */
        patch: operations["updateAddress"];
        trace?: never;
    };
    "/v1/account/addresses/{addressId}/default": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Make an address the default for checkout */
        post: operations["setDefaultAddress"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/account/phone/verification": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Text a 6-digit code to the account phone number
         * @description identity `POST /v1/me/phone/verification`. 10-minute expiry; at most one code per 30 seconds and five per hour (429 with `Retry-After`). 422 `PHONE_MISSING` without a phone; 409 `CONFLICT` when already verified.
         */
        post: operations["startPhoneVerification"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/account/phone/verification/confirm": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Confirm the account phone number with the SMS code
         * @description identity `POST /v1/me/phone/verification/confirm`. Wrong code: 422 `INVALID_CODE` on `code`; expired, used, too many attempts or the phone changed since: 410 `CHALLENGE_EXPIRED` (send a new code).
         */
        post: operations["confirmPhoneVerification"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/account/payment-methods": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Saved Stripe payment methods (brand, last 4, expiry only) */
        get: operations["listPaymentMethods"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/account/payment-methods/setup-intents": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Stripe SetupIntent client secret for the Payment Element (card, US bank account, Cash App Pay)
         * @description payments `POST /v1/customers/me/setup-intents`; `types` defaults to card and US bank account (ACH).
         */
        post: operations["createSetupIntent"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/account/payment-methods/{paymentMethodId}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        /** Detach a payment method from the Stripe customer (409 for the default method — choose another first) */
        delete: operations["deletePaymentMethod"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/account/orders": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Orders of the signed-in customer, newest first */
        get: operations["listOrders"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/account/orders/{orderNumber}/shipments/{shipmentId}/cancel": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Cancel a shipment that has not shipped yet (releases the payment authorisation for it)
         * @description orders `POST /v1/orders/{number}/shipments/{id}/cancel` — until the shipment is packed; later 409.
         */
        post: operations["cancelShipment"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/account/stock-alerts": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** My back-in-stock alerts (active and already sent), newest first */
        get: operations["listStockAlerts"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/account/stock-alerts/{atin}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        /** Stop a back-in-stock alert for a variant */
        delete: operations["removeStockAlert"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/delivery-runs/locations": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Locations with delivery runs (active ones)
         * @description delivery-runs `GET /v1/public/locations`. Public data, cached for a minute.
         */
        get: operations["listRunLocations"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/delivery-runs/locations/{slug}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Location page data (upcoming runs, WhatsApp community link, social and share links)
         * @description delivery-runs `GET /v1/public/locations/{slug}`. `shareLinks` and the run links carry UTM attribution
         *     (`utm_source`, `utm_medium`, `utm_campaign`) so orders and sign-ups can be traced to the channel that shared them.
         */
        get: operations["getRunLocation"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/delivery-runs/locations/{slug}/visits": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Count a visit that arrived with UTM tags (best effort)
         * @description delivery-runs `POST /v1/public/locations/{slug}/visits`. The storefront sends it once per visit to a location page
         *     or run link whose address has `utm_*` tags, so staff can see visits and sign-ups per source in Pre-orders ->
         *     Delivery runs. Only the three tags (and the run viewed) are sent: no cookie, address or visitor id. A visit
         *     without tags is accepted and not counted. The storefront ignores failures.
         */
        post: operations["countRunLocationVisit"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/delivery-runs/subscriptions": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Get run alerts for a location by email (double opt-in)
         * @description delivery-runs `POST /v1/public/subscriptions {locationId, email, source}`. Always 202 for a valid email (whether
         *     or not it was known). Nothing else is sent until the link in the confirmation email is used
         *     (`POST /v1/delivery-runs/subscriptions/confirm`); only the email channel is consented to this way. A signed-in
         *     shopper chooses channels from the account screen instead (`POST /v1/account/run-subscriptions`). Rate limited
         *     like other lookups.
         */
        post: operations["subscribeRunAlerts"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/delivery-runs/subscriptions/confirm": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Confirm an email subscription (token of the confirmation link)
         * @description delivery-runs `POST /v1/public/subscriptions/confirm {token}`; the storefront page
         *     `/delivery-runs/subscriptions/confirm?token=` calls it. Confirming twice is fine; an unknown token is a 422 on
         *     `token`. Records the email consent. Rate limited like other lookups.
         */
        post: operations["confirmRunAlerts"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/delivery-runs/subscriptions/unsubscribe": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Unsubscribe from a message link (token), per channel or all
         * @description delivery-runs `POST /v1/public/subscriptions/unsubscribe {token, channels}`; the storefront page
         *     `/delivery-runs/subscriptions/unsubscribe?token=` calls it, and every run alert carries such a link. No
         *     channels withdraws all of them. Withdrawal is recorded with its time on the consent record. Rate limited like
         *     other lookups.
         */
        post: operations["unsubscribeRunAlerts"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/account/run-subscriptions": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** My delivery alerts (per location and channel, with consent records) */
        get: operations["listMyRunSubscriptions"];
        put?: never;
        /**
         * Turn on delivery alerts for a location and channels (consent recorded, active at once)
         * @description delivery-runs `POST /v1/me/run-subscriptions`. Adds the channels to an existing subscription. SMS and WhatsApp
         *     also need a verified phone number on the account; WhatsApp messages are only sent from approved templates to
         *     shoppers who opted in here.
         */
        post: operations["subscribeMyRunAlerts"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/account/run-subscriptions/{locationId}": {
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
         * Turn off delivery alerts for a location (some channels, or all)
         * @description delivery-runs `DELETE /v1/me/run-subscriptions/{locationId}`. No `channel` withdraws all channels.
         */
        delete: operations["unsubscribeMyRunAlerts"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/delivery-runs/advertorials": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Advertorials for the shopper's deliver-to place (windows and runs that take orders now)
         * @description delivery-runs `GET /v1/public/advertorials`. The place is the explicit `zip`, `lat`/`lng` or
         *     `country`+`region`(+`city`) when given, else the session's delivery location; with no place at all the list is
         *     empty. One variant per advertorial (the same `visitor` keeps theirs), higher priority first. Each carries the
         *     countdown target (the close or cutoff) and a link with UTM and order attribution (`src=page&cr=adv-...`); the
         *     storefront counts a `VIEW` once per visit and a `CLICK` on the button
         *     (`POST /v1/delivery-runs/advertorials/{advertorialId}/events`) and expires the card at `expiresAt`.
         */
        get: operations["listRunAdvertorials"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/delivery-runs/advertorials/{advertorialId}/events": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Count a view or a click on an advertorial
         * @description delivery-runs `POST /v1/public/advertorials/{id}/events {type, visitor}` with the client address. Best effort: the
         *     storefront sends `VIEW` once per visit and `CLICK` on the button, and ignores a failure. Only an advertorial that
         *     is live and whose window or run takes orders counts, and one visitor counts once per kind in a time window; any
         *     other post answers 204 without counting. Rate limited like other lookups.
         */
        post: operations["recordRunAdvertorialEvent"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/account/credit": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * My credit balance and history, newest first
         * @description payments `GET /v1/credit/me` and `/v1/credit/me/entries` with the shopper's token. The balance is the sum of the
         *     ledger. Each entry has a `kind` (GRANT, SPEND, REFUND, ADJUSTMENT) and a `source` (REFERRAL, GIFT_CARD, MEMBERSHIP,
         *     REFUND, STAFF, PROMO, ORDER); the storefront words them in the shopper's language. Page backwards with
         *     `before` = the previous page's `nextBefore`.
         */
        get: operations["getAccountCredit"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/account/referral": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * My referral code, share link, the offer, my friends and what I earned
         * @description payments `GET /v1/referrals/me` and `/v1/referrals/me/friends` with the shopper's token. The code is created on
         *     first use and never changes; `shareUrl` is the storefront link that opens sign-up with the code filled in.
         *     Friends are shown by first name and last initial. A referral held for a check shows as `WAITING`: the shopper
         *     never sees the check or a staff decision. `asFriend` is the shopper's own referral when someone referred them.
         */
        get: operations["getAccountReferral"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/membership/tiers": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * The membership tiers a shopper can join (public)
         * @description payments `GET /v1/memberships/tiers`; only published tiers, entry tier first.
         */
        get: operations["getMembershipOffer"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/account/membership": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** My membership, what it gives, what I used and the refund rule */
        get: operations["getAccountMembership"];
        /**
         * Change my plan (upgrade now with proration; a lower tier or another interval at the end of the period)
         * @description Requires `Idempotency-Key`. Naming my current plan takes a scheduled change back. 404 `MEMBERSHIP_NOT_FOUND`;
         *     409 `MEMBERSHIP_PAST_DUE`, `MEMBERSHIP_NO_CHANGE`, `MEMBERSHIP_COMPLIMENTARY`.
         */
        put: operations["changeAccountMembership"];
        /**
         * Join a tier on a saved card (a trial first when I am eligible)
         * @description Requires `Idempotency-Key` (16 to 64 characters); replaying it returns the original result. A first-time member
         *     on a card that never had a trial starts the tier's trial and pays nothing now; otherwise the first period is
         *     charged. 409 `MEMBERSHIP_EXISTS` when already a member, `MEMBERSHIP_TIER_UNAVAILABLE`; 422 `MEMBERSHIP_NO_CARD`,
         *     `MEMBERSHIP_CHARGE_FAILED` (nothing was charged).
         */
        post: operations["joinAccountMembership"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/account/membership/cancel": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Cancel my membership (benefits run to the end of the period) or cancel with a refund
         * @description The refund rule: a full refund to the card when canceling within the window after a charge and before any benefit
         *     was used (the account's `refund` says whether it applies); the membership then ends now. Otherwise 409
         *     `MEMBERSHIP_REFUND_NOT_ELIGIBLE` and nothing changes. Without `refund` the membership stops renewing and the
         *     benefits last to the end of the paid period.
         */
        post: operations["cancelAccountMembership"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/account/membership/resume": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Take back a cancellation or a scheduled change */
        post: operations["resumeAccountMembership"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/account/membership/benefits": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** The benefits I used (fees waived, cashback, monthly credit), newest first */
        get: operations["listAccountMembershipBenefits"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/cart/membership": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * What membership does for my cart; if I am not a member, "Join Plus to save $X on this order"
         * @description Priced by payments with the delivery options the shopper would get. Delivery fees are waived by the tier's rules
         *     (order minimum, per-order cap); pickup never is. Best effort: without an answer `waivers` is empty
         *     and there is no `upsell`.
         */
        get: operations["getCartMembershipSavings"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/gift-cards/config": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Gift card amount limits, preset amounts and terms (staff settings)
         * @description Default limits are 10.00 to 500.00; gift cards never expire. Staff change them without a release.
         */
        get: operations["getGiftCardConfig"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/account/gift-cards": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** The gift cards I bought, newest first (never with the code) */
        get: operations["listMyGiftCards"];
        put?: never;
        /**
         * Start buying a gift card; confirm the card payment with the client secret
         * @description Requires `Idempotency-Key`. payments creates the card (PENDING_PAYMENT) and a PaymentIntent for it: confirm
         *     `clientSecret` with Stripe Elements (a card; credit cannot pay for a gift card), then
         *     `POST /v1/account/gift-cards/{giftCardId}/confirm`. The code is generated and emailed on `sendAt` (now when
         *     omitted). 422 `errors.amountMinor` when the amount is outside the staff-set limits.
         */
        post: operations["buyGiftCard"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/account/gift-cards/{giftCardId}/confirm": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * After the payment was confirmed, capture it and issue the card
         * @description Idempotent; the payments webhook does the same, so either order works.
         */
        post: operations["confirmGiftCard"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/account/gift-cards/redeem": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Redeem a gift card code into my credit, once
         * @description 404 `GIFT_CARD_INVALID` for a wrong code; 409 `GIFT_CARD_REDEEMED` when it was redeemed already. Wrong codes
         *     are counted per shopper and per network address: over the limit the answer is 429 `RATE_LIMITED` with
         *     `Retry-After`, even for a right code.
         */
        post: operations["redeemGiftCard"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/me/delivery-quotes": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** My quote requests, newest first */
        get: operations["listMyDeliveryQuotes"];
        put?: never;
        /**
         * Ask for a delivery quote for my cart and a saved address
         * @description Snapshots the cart lines and packages and the address (city, state and ZIP are kept for customer care; the street
         *     only as a hash), and opens a case in the staff queue. Idempotent: the same cart and address returns the same
         *     request while it is open or within a short window, so a double click or a retry never makes two. A signed-out
         *     shopper gets 401 and signs in first. Over the hourly limit the answer is 429 `RATE_LIMITED` with `Retry-After`.
         */
        post: operations["requestDeliveryQuote"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/me/delivery-quotes/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** One of my quote requests (404 for anyone else's) */
        get: operations["getMyDeliveryQuote"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/checkout/tax-estimate": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Estimated tax for a ZIP code, before an address exists (cart page, a new shopper)
         * @description The same tax-returns quote as the checkout summary, for the selected cart lines at each package's first
         *     delivery option, in the place the ZIP code is in. No coupon, membership or delivery choice is known yet, so the
         *     final tax can differ; the checkout shows the estimate that is locked (`taxQuoteId`). With no `zip` the place the site
         *     already knows is used, in priority order: the signed-in shopper's saved address, the place chosen under "Deliver
         *     to", the place detected from the edge's headers, the market's default (see `taxPlaceSource` and
         *     `taxPlacePrecision`); only a visitor with none of them gets `NEEDS_ADDRESS` (the client shows a ZIP code input;
         *     never $0.00).
         */
        get: operations["getCheckoutTaxEstimate"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/checkout/summary": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Checkout view of the selected cart lines (addresses, payment methods, per-package delivery options, tax) */
        get: operations["getCheckoutSummary"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/cart/preorder-fulfilment": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        /**
         * Choose door delivery or pickup for the cart's pre-order package of a window
         * @description Relayed to the cart service (`PUT /v1/cart/preorder-fulfilment {windowId, fulfilment}`). The fee is the
         *     window's effective door fee (Back office → Pre-orders → Settings → payment, or the window's override) or the
         *     pickup fee; only options the window offers (`preorder.options[]`) are accepted.
         */
        put: operations["setPreorderFulfilment"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/preorders/resolve": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * The pre-order window covering the shopper's delivery location (or an explicit place)
         * @description Without `country`/`region` the BFF uses the session's delivery location (`/v1/delivery-location`: market
         *     country, state, city); `place.source` says which (`session`, `default` or `query`). delivery-runs
         *     `GET /v1/public/preorders/resolve` answers: the first OPEN, else UPCOMING, else CLOSED window that covers the
         *     place, whether pre-order is `on` (master switch, window active, area on; metro cities never), the countdown
         *     target, creatives, live count and the fallback when off. Cached 30 seconds.
         */
        get: operations["resolvePreorder"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/preorders/open": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Open and upcoming windows for the /pre-orders page
         * @description delivery-runs `GET /v1/public/preorders/open`. Cached 30 seconds.
         */
        get: operations["listOpenPreorders"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/preorders/waitlist": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Hear when a pre-order opens in an area (email, double opt-in)
         * @description delivery-runs `POST /v1/public/subscriptions {email, area, country, region, city, source: preorder-waitlist}`.
         *     The place defaults to the session's delivery location. Always 202 for a valid email (whether or not it was
         *     known); notifications sends the confirmation link, then `preorder.waitlist.opened` when a window opens.
         *     Rate limited like other lookups.
         */
        post: operations["joinPreorderWaitlist"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/preorders/waitlist/unsubscribe": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Leave a pre-order waitlist (token from the waitlist email's unsubscribe link)
         * @description delivery-runs `POST /v1/public/preorders/waitlist/unsubscribe {token}` (no sign-in). The storefront page
         *     `/pre-orders/waitlist/unsubscribe?token=` calls it. Leaving twice is fine (200 again); an unknown token is a 422
         *     on `token`. Rate limited like other lookups.
         */
        post: operations["leavePreorderWaitlist"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/checkout/orders": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Place the order (orders saga — payment authorisation, stock reservation, shipment split)
         * @description Requires `Idempotency-Key`. Replaying the same key with the same body returns the original result (201);
         *     the same key with a different body fails with 409 `IDEMPOTENCY_CONFLICT`. The payment is authorised now
         *     and captured per shipment when it ships.
         *
         *     orders `POST /v1/checkout` creates the PaymentIntent and always returns its `paymentClientSecret`
         *     (`status: awaiting_payment`): confirm it with Stripe.js / PaymentSheet (a saved method, a wallet or a new
         *     method from PaymentSheet — `paymentMethodId` may be any Stripe PaymentMethod id), then call
         *     `POST /v1/checkout/orders/{orderNumber}/confirm`. 202 means the saga is still preparing — poll
         *     `GET /v1/checkout/orders/{orderNumber}`.
         *
         *     Send the `taxQuoteId` of the summary the shopper is looking at: orders then never charges more than the total
         *     that summary showed (409 `CHECKOUT_TOTAL_CHANGED` instead, before any payment is created). Without a valid
         *     one the order is placed without that guarantee, or refused with 422 `CHECKOUT_QUOTE_REQUIRED` where the
         *     deployment requires it. An address without a state or ZIP code is refused with `errors.addressId`.
         */
        post: operations["placeOrder"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/account/payment-methods/{paymentMethodId}/default": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Make a saved payment method the default (payments POST /v1/customers/me/payment-methods/{id}/default) */
        post: operations["setDefaultPaymentMethod"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/account/payment-sheet": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Stripe customer id and ephemeral key so PaymentSheet (customer app) can list and reuse saved methods
         * @description payments `POST /v1/customers/me/ephemeral-keys` (planned: payments does not issue ephemeral keys yet, so this answers 503 `UPSTREAM_UNAVAILABLE` until it does).
         */
        post: operations["createPaymentSheetKeys"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/account/orders/{orderNumber}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** One of my orders with shipments, lines, tracking numbers, timelines and handover codes */
        get: operations["getOrder"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/account/orders/{orderNumber}/tracking": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Shipment tracking (orders timeline + carrier-gateway scans) — the customer app's tracking screen */
        get: operations["trackOrder"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/account/security": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Login & security — second factors, passkeys, signed-in sessions, push devices and linked accounts */
        get: operations["getSecurity"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/account/password": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        /** Change the password (identity PUT /v1/me/password; the current password is required when one is set) */
        put: operations["changePassword"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/account/mfa/totp": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Start authenticator-app enrolment (render otpauthUri as a QR code) */
        post: operations["startTotp"];
        /** Turn off the authenticator app (needs the account password; 403 while MFA is mandatory and it is the last factor) */
        delete: operations["disableTotp"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/account/mfa/totp/confirm": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Confirm the authenticator app with a code; returns recovery codes the first time */
        post: operations["confirmTotp"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/account/mfa/sms": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Text a code to the account phone to turn on SMS sign-in codes (409 CONFLICT while identity's SMS flag is off) */
        post: operations["startSmsMfa"];
        /** Turn off SMS sign-in codes (needs the account password) */
        delete: operations["disableSmsMfa"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/account/mfa/sms/confirm": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Confirm SMS sign-in codes; returns recovery codes the first time */
        post: operations["confirmSmsMfa"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/account/mfa/email": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Email a first code to the verified account email to turn on email sign-in codes */
        post: operations["startEmailMfa"];
        /** Turn off email sign-in codes (needs the account password; 403 while MFA is mandatory and it is the last factor) */
        delete: operations["disableEmailMfa"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/account/mfa/email/confirm": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Confirm the emailed code and turn email codes on; returns recovery codes the first time */
        post: operations["confirmEmailMfa"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/account/mfa/prompt/dismiss": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Not now: hide the "Secure your account" reminder until the reminder interval has passed */
        post: operations["dismissMfaPrompt"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/account/mfa/recovery-codes": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** New recovery codes (the old ones stop working) */
        post: operations["regenerateRecoveryCodes"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/account/passkeys/{credentialId}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        /** Remove a passkey (409 for the last sign-in method) */
        delete: operations["removePasskey"];
        options?: never;
        head?: never;
        /** Rename a passkey (identity PATCH /v1/me/passkeys/{credentialId}) */
        patch: operations["renamePasskey"];
        trace?: never;
    };
    "/v1/account/sessions/{sessionId}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        /** Sign out one device */
        delete: operations["revokeSession"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/account/sessions/revoke-others": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Sign out every other device */
        post: operations["revokeOtherSessions"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/account/devices/{deviceId}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        /** Stop push notifications to a device */
        delete: operations["removeDevice"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/account/linked-accounts/{provider}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        /** Unlink a Google, Apple or Facebook sign-in (409 for the last sign-in method) */
        delete: operations["unlinkAccount"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/account/trusted-browsers": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        /** Forget every browser trusted to skip two-step verification */
        delete: operations["forgetTrustedBrowsers"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/account/trusted-browsers/{browserId}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        /** Forget one trusted browser (it asks for the second factor at the next sign-in) */
        delete: operations["forgetTrustedBrowser"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/account/sign-in-activity": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Recent sign-ins of the account across every app (identity's sign-in audit trail, newest first) */
        get: operations["getSignInActivity"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/account/profile": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * The signed-in person's profile with organisation memberships, platform roles and job title
         * @description `kind` says which settings apply: `customer` (storefront), `seller` (Seller Center / Provider Hub member) or
         *     `staff`. Email is read-only (identity has no change-email flow); `emailManaged` marks staff company addresses.
         */
        get: operations["getAccountProfile"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        /**
         * Change name, mobile number or job title (identity PATCH /v1/me and PUT /v1/me/work-profile)
         * @description A new mobile number must be verified again by SMS. Job title is for back-office members only.
         */
        patch: operations["updateAccountProfile"];
        trace?: never;
    };
    "/v1/account/preferences": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Language, time zone, date and number format and default table density */
        get: operations["getAccountPreferences"];
        /** Replace the display preferences (notification switches are kept) */
        put: operations["saveAccountPreferences"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/account/tour-progress": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Guided-tour progress of the signed-in person (identity GET /v1/me/tour-progress)
         * @description Seller Center, Provider Hub and staff console tours keep what a person finished, skipped or asked not to see again here, so it follows them to another browser or device. Tour ids are namespaced by app (sc.orders, st.settings). No personal data. autoStartEnabled is the platform flag that lets first-time tours start by themselves.
         */
        get: operations["getTourProgress"];
        /**
         * Merge what the browser kept into the server copy, once per browser (identity PUT /v1/me/tour-progress)
         * @description Fills gaps and moves to newer content versions only; what the server already holds for a version stands. At most 100 items.
         */
        put: operations["mergeTourProgress"];
        post?: never;
        /** Reset all of my tour progress */
        delete: operations["resetTourProgress"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/account/tour-progress/{tourId}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        /**
         * Save one tour's progress (idempotent upsert; identity PUT /v1/me/tour-progress/{tourId})
         * @description A newer content version replaces an older one, an older one is ignored, and for the same version IN_PROGRESS never undoes COMPLETED or DISMISSED. Answers what is stored.
         */
        put: operations["saveTourProgress"];
        post?: never;
        /** Forget one tour's progress */
        delete: operations["resetOneTourProgress"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/account/alerts": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Back-office alert topics per channel and personal quiet hours (notifications /v1/preferences/{id}/alerts)
         * @description Seller Center and Provider Hub members get the seller topics (new orders, low stock, payouts, compliance,
         *     claims); staff get theirs (assigned queues, escalations, approvals). 403 for accounts with neither.
         */
        get: operations["getAlertPreferences"];
        /** Change alert topics and quiet hours */
        put: operations["saveAlertPreferences"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/account/orgs/{orgId}/leave": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Leave an organisation (members who are not an owner) */
        post: operations["leaveOrganisation"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/account/notification-preferences": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Notification switches */
        get: operations["getNotificationPreferences"];
        /** Replace the notification switches */
        put: operations["saveNotificationPreferences"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/account/bookings": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** My service bookings (bookings GET /v1/bookings/mine) */
        get: operations["listMyBookings"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/account/bookings/{bookingId}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** One of my bookings */
        get: operations["getMyBooking"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/account/bookings/{bookingId}/cancellation-quote": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Exactly what cancelling now refunds or keeps (shown before cancelling) */
        get: operations["getBookingCancellationQuote"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/account/bookings/{bookingId}/cancel": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Cancel a booking; the refund follows the policy it was booked under */
        post: operations["cancelMyBooking"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/account/bookings/{bookingId}/reschedule": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Ask for a new time (a start time from the slots endpoint) */
        post: operations["rescheduleMyBooking"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/account/bookings/{bookingId}/new-time/{decision}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Accept or decline the time the provider proposed */
        post: operations["answerProposedTime"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/account/bookings/{bookingId}/review": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Rate a completed booking once (1–5 stars) */
        post: operations["reviewMyBooking"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/account/bookings/{bookingId}/payment/sync": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** I confirmed the deposit with Stripe.js / PaymentSheet — refresh the booking */
        post: operations["syncBookingPayment"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/checkout/orders/{orderNumber}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Checkout status of one of my orders (poll after 202 or while the payment is processing) */
        get: operations["getCheckoutStatus"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/checkout/orders/{orderNumber}/confirm": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** I confirmed the payment with Stripe.js / PaymentSheet — continue the saga without waiting for the webhook */
        post: operations["confirmCheckoutPayment"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/pay-links/{orderNumber}/lookup": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * The pay-now page of a late pre-order add (no session; the SMS link's signed token is the credential)
         * @description Customer service texts a pay-now link to AfroTransact's own page (/orders/{orderNumber}/pay?token=…); customers never get a Stripe-hosted page. While the order awaits payment the answer carries the client secret of its existing manual-capture PaymentIntent, which the page confirms with Stripe Elements (stripe.confirmPayment, redirect if_required). A paid order is status paid without a client secret; an unknown order or a wrong token is 404 PAY_LINK_NOT_FOUND; an expired or voided one is 410 PAY_LINK_EXPIRED. Rate-limited per IP.
         */
        post: operations["lookupPayLink"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/pay-links/{orderNumber}/confirm": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * After stripe.confirmPayment on the pay-now page — place the order once the payment is authorised
         * @description Orders reads the PaymentIntent from Stripe and places the order when it is authorised (idempotent; the webhook does the same). Answers like lookup; failureMessage after a decline (the customer may try again on the same PaymentIntent until the link expires).
         */
        post: operations["confirmPayLink"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/services/search": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * In-person services that serve the visitor's place (the deliver-to location; zip overrides)
         * @description Services are in person only. A provider is listed when it serves the place: a service that comes to you when
         *     you are within the provider's own radius, a shop you go to when it is within `radiusMiles` of you (your choice,
         *     any value 1-1000 or `any`; omitted = the category's default, staff-editable), or a named area/zone. There is no
         *     platform distance limit. Results are ranked per `sort` (nearest first by default) and carry the distance.
         *     `coverage` is LOCAL, NONE (nothing within the distance searched) or ANY (no location). `radiusMiles` in the
         *     response is the distance searched (0 = any distance) and `radiusDefault` says it was the category default.
         *     `categories` counts the services per category at the place; categories with no services are not listed.
         */
        get: operations["searchServices"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/services/suggest": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Search-box suggestions (service types and provider names containing q) */
        get: operations["suggestServices"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/services/alerts": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Tell me when a provider joins (email; works signed out)
         * @description Opens an alert for the visitor's deliver-to place, optionally for one category. The address is emailed once,
         *     when a provider starts serving the place. Always 202 for a valid request; a repeat reveals nothing.
         */
        post: operations["alertServices"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/services/{serviceId}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** A bookable service with add-ons, team and cancellation policy */
        get: operations["getService"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/services/{serviceId}/days": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Days with open slots (live from the provider's hours and bookings) */
        get: operations["getServiceDays"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/services/{serviceId}/slots": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Open start times on a day */
        get: operations["getServiceSlots"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/services/{serviceId}/summary": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Deposit now, balance later and the cancellation policy for the chosen options */
        get: operations["getBookingQuote"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/service-providers/{orgId}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** A provider's page — bookings profile and services */
        get: operations["getProviderPage"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/storefronts": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Storefronts that belong in the sitemap
         * @description Published storefronts of approved sellers that have at least one sellable product (a store with nothing to buy is not listed). Public, cached for a minute.
         */
        get: operations["listStorefronts"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/storefronts/{slug}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * A seller's or provider's public storefront (/b/{slug})
         * @description Public, cached for a minute. 404 when there is no such page, the seller has not published it, or the organisation
         *     is not approved (or suspended): the storefront shows a 404 page. Everything is sanitised: plain text, https links on
         *     an allowed host, images only from AfroTransact media.
         */
        get: operations["getStorefront"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/storefronts/{slug}/products": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * The storefront's All products grid (search within the store, filters, sort, pages)
         * @description Same rules as the storefront (only sellable products). 404 like the storefront.
         */
        get: operations["getStorefrontProducts"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/business-pages/{slug}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * A business's plain public page (what Stripe is given as its website)
         * @description Public, read-only. Name, description, logo and one brand colour from the business's application; providers also list their services. `indexable` is false until the business is approved, so search engines are kept off it.
         */
        get: operations["getBusinessPage"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/services/bookings": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Book a service; the deposit is held with Stripe (confirm `payment.clientSecret`, then sync the booking) */
        post: operations["bookService"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/lola/chat": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * One Lola turn as Server-Sent Events, relayed from ai-gateway as it streams
         * @description Events in order: `tool_call` {id, tool, label, arguments}, `tool_result` {id, tool, kind, data},
         *     `action_proposal` {proposal: {id, type: ADD_TO_CART|CHECKOUT|BOOK_SERVICE|START_RETURN, label, payload,
         *     requiresConfirmation}}, `token` {text} (one per fragment), `handoff` {handoffId, reason, summary}, then `done`
         *     {sessionId, message, products, proposals, suggestions, …}; a failure mid-stream sends `error` {code, detail}.
         *     Proposals are never executed by Lola: the client confirms them through the normal BFF routes. The deliver-to
         *     ZIP and Accept-Language are added when the request omits them. Requires a signed-in customer.
         */
        post: operations["chatWithLola"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/lola/sessions/{sessionId}/messages": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Stored (redacted) turns of one of my Lola conversations */
        get: operations["getLolaHistory"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/careers/jobs": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Open roles (careers page) */
        get: operations["listJobs"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/careers/uploads": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Signed direct upload for a résumé (PDF, at most 5 MB)
         * @description Returns a short-lived URL from the media service (private storage). PUT the file there with the given
         *     headers, then call `…/uploads/{assetId}/complete` and apply with `resumeAssetId`.
         */
        post: operations["requestResumeUpload"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/careers/uploads/{assetId}/complete": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Check the uploaded résumé (real type and size) and finalise it */
        post: operations["completeResumeUpload"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/careers/jobs/{jobId}/applications": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Apply for a role (résumé uploaded beforehand through the media service) */
        post: operations["applyToJob"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/me/help-requests/uploads": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Signed direct upload for one evidence photo (JPEG, PNG, WebP or HEIC, at most 10 MB)
         * @description Returns a short-lived URL from the media service (private storage). PUT the photo there with the given
         *     headers, then call `…/uploads/{assetId}/complete` and send `assetId` in `evidenceAssetIds` when opening the
         *     request (at most 5 photos per request).
         */
        post: operations["requestHelpEvidenceUpload"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/me/help-requests/uploads/{assetId}/complete": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Check the uploaded photo (real type and size) and finalise it */
        post: operations["completeHelpEvidenceUpload"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/me/help-requests": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** My help requests, newest first */
        get: operations["listHelpRequests"];
        put?: never;
        /**
         * Report a problem with an order of mine
         * @description Opens a dispute for staff to resolve; there is no automatic refund or return. The order must be the signed-in
         *     customer's (anything else is 404). Amount, currency and seller come from the order, never from the request;
         *     with `shipmentId` the claim covers that shipment's items, otherwise the order. Replaying an `Idempotency-Key`
         *     returns the request it already created.
         */
        post: operations["createHelpRequest"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/me/help-requests/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** One of my help requests with its status and the outcome staff recorded */
        get: operations["getHelpRequest"];
        put?: never;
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
        /** @enum {string} */
        NativeApp: "customer" | "driver";
        NativePasswordRequest: {
            app: components["schemas"]["NativeApp"];
            email: string;
            password: string;
            /** @description From an earlier verification with trustDevice=true */
            trustedDeviceToken?: string;
            /** @description PKCE S256 challenge of the app's verifier */
            codeChallenge: string;
            /** @description The app's redirect URI registered at identity */
            redirectUri: string;
        };
        NativeSmsRequest: {
            app: components["schemas"]["NativeApp"];
            /** Format: uuid */
            challengeId: string;
            codeChallenge: string;
            redirectUri: string;
        };
        NativeVerifyRequest: {
            app: components["schemas"]["NativeApp"];
            /** Format: uuid */
            challengeId: string;
            /**
             * @description SMS only while identity's SMS flag is on
             * @enum {string}
             */
            factor: "TOTP" | "EMAIL_OTP" | "SMS" | "RECOVERY_CODE";
            code: string;
            /** @description Return a trustedDeviceToken so this phone skips the second factor for 30 days */
            trustDevice?: boolean;
            codeChallenge: string;
            redirectUri: string;
        };
        NativeChallengeRequest: {
            app: components["schemas"]["NativeApp"];
            /** Format: uuid */
            challengeId: string;
            codeChallenge: string;
            redirectUri: string;
        };
        NativeEnrolConfirmRequest: {
            app: components["schemas"]["NativeApp"];
            /** Format: uuid */
            challengeId: string;
            code: string;
            codeChallenge: string;
            redirectUri: string;
        };
        NativeCodeSent: {
            /**
             * @description Masked destination
             * @example a••••@example.com
             */
            sentTo?: string;
            /** Format: date-time */
            expiresAt?: string;
        };
        NativeSignInResult: {
            /**
             * @description MFA_REQUIRED: the person enrolled a factor, ask for it. MFA_ENROLMENT_REQUIRED: MFA is mandatory for them and
             *     nothing is set up (no code was sent): enrol with `factors.enrolMethods`. AUTHENTICATED: exchange `code`.
             * @enum {string}
             */
            status: "MFA_REQUIRED" | "MFA_ENROLMENT_REQUIRED" | "AUTHENTICATED";
            /**
             * Format: uuid
             * @description MFA_REQUIRED and MFA_ENROLMENT_REQUIRED only
             */
            challengeId?: string;
            /** Format: date-time */
            challengeExpiresAt?: string;
            factors?: {
                totp?: boolean;
                /** @description Email codes are on; the code goes to emailHint */
                emailOtp?: boolean;
                emailHint?: string;
                /** @description Always false unless identity's SMS flag is on */
                sms?: boolean;
                smsHint?: string;
                recoveryCode?: boolean;
                /** @description MFA_ENROLMENT_REQUIRED only */
                enrolMethods?: ("TOTP" | "EMAIL_OTP")[];
            };
            /** @description Shown once after the first factor was enrolled (forced enrolment) */
            recoveryCodes?: string[];
            /** @description AUTHENTICATED only: show a gentle, dismissable "Secure your account" prompt (never blocking) */
            mfaSetupSuggested?: boolean;
            /** @description AUTHENTICATED only: authorization code to exchange at identity /oauth2/token with the PKCE verifier */
            code?: string;
            trustedDeviceToken?: string;
        };
        PayLinkToken: {
            /** @description The token of the SMS pay-now link */
            token: string;
        };
        /** @description The pay-now page of a late pre-order add (AfroTransact's own page; Stripe Elements) */
        PayLink: {
            orderNumber: string;
            /** @enum {string} */
            status: "awaiting_payment" | "paid";
            /** Format: int64 */
            totalMinor: number;
            /** Format: int64 */
            deliveryFeeMinor: number;
            currency: string;
            /** @description The order's PaymentIntent client secret; null once paid */
            clientSecret: string | null;
            /** @description Stripe publishable key for Stripe.js (empty locally = test form) */
            publishableKey: string;
            /** @description The last decline; the customer may try again */
            failureMessage?: string | null;
            /** Format: date-time */
            expiresAt?: string | null;
            windowName?: string | null;
            /** Format: date */
            deliversOn?: string | null;
            fulfilment?: string | null;
            lines: {
                title: string;
                quantity: number;
                /** Format: int64 */
                totalMinor: number;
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
             * @description Stable machine code: VALIDATION_FAILED, UNAUTHENTICATED, FORBIDDEN, NOT_FOUND, PRODUCT_NOT_FOUND, OFFER_NOT_FOUND,
             *     LINE_NOT_FOUND, SAVED_NOT_FOUND, STOCK_LIMIT, OUT_OF_STOCK, INVALID_CREDENTIALS, INVALID_CODE, CHALLENGE_EXPIRED,
             *     EMAIL_TAKEN, WEAK_PASSWORD, PROVIDER_DISABLED, ZIP_NOT_SERVICEABLE, PAYMENT_DECLINED, IDEMPOTENCY_CONFLICT,
             *     STOCK_CHANGED, RATE_LIMITED, UPSTREAM_UNAVAILABLE, PHONE_MISSING; product reviews (S324): REVIEW_NOT_VERIFIED_PURCHASE,
             *     REVIEW_ALREADY_EXISTS, REVIEW_EDIT_WINDOW_CLOSED; AfroTransact Delivery from the seller's store
             *     (S255, 422 on place order, `errors.deliverySelections` explains it): DELIVERY_OUT_OF_RANGE, DELIVERY_UNAVAILABLE,
             *     DELIVERY_PICKUP_UNAVAILABLE, DELIVERY_ADDRESS_NOT_LOCATED, FULFILMENT_UNAVAILABLE (the seller offers neither Seller pickup nor Fulfilled by AfroTransact for an item); CHECKOUT_ITEM_BLOCKED (422 on place order: a cart line
             *     has no definite tax decision yet; `detail` names the item in plain words, remove it from the cart or try again
             *     later; the summary lists it in `blockedLines`); the sign-out policy (401 on any `/v1` route except
             *     `/v1/auth/*`, the session is already ended and the person must sign in again): SESSION_IDLE_TIMEOUT (no real user
             *     activity for longer than the audience's idle timeout), SESSION_ABSOLUTE_TIMEOUT (the session reached its maximum
             *     length).
             */
            code?: string;
            errors?: {
                [key: string]: string;
            };
        } & {
            [key: string]: unknown;
        };
        StockProblem: components["schemas"]["Problem"] & {
            available: number;
            inCart: number;
            requested: number;
            maxQuantity?: number;
        };
        TotalChangedProblem: components["schemas"]["Problem"] & {
            /** @description The total the shopper saw */
            previousTotalMinor: number;
            /** @description The total orders would charge now */
            totalMinor: number;
            taxMinor: number;
            shippingMinor: number;
            subtotalMinor: number;
            discountMinor: number;
            currency: string;
            /** @description A quote lock for the new numbers */
            taxQuoteId?: string;
            /** Format: date-time */
            taxQuoteExpiresAt?: string;
        };
        /** @description The tax row for a ZIP code typed before an address exists. Same fields and meaning as on CheckoutSummary. */
        CartTaxEstimate: {
            /** @enum {string} */
            taxEstimateStatus: "ESTIMATED" | "UNAVAILABLE" | "NEEDS_ADDRESS";
            /** @enum {string} */
            taxUnavailableReason?: "NEEDS_ZIP" | "ADDRESS_INCOMPLETE" | "BLOCKED_ITEMS" | "SERVICE_UNAVAILABLE" | "FACTS_UNAVAILABLE" | "NO_ITEMS";
            taxMinor: number;
            taxRateLabel: string;
            /** @example Houston, TX */
            taxJurisdictionLabel: string;
            taxZip?: string;
            taxLines: components["schemas"]["CheckoutTaxLine"][];
            /** @description With BLOCKED_ITEMS: the cart lines that cannot be sold yet (name them and offer Remove; never ids). */
            blockedLines?: components["schemas"]["CheckoutBlockedLine"][];
            /**
             * @description Where the estimate's place came from, in priority order: SAVED_ADDRESS (the signed-in shopper's default address, else the first that can be taxed), the ZIP code sent, CHOSEN_PLACE (the "Deliver to" place the shopper chose), DETECTED_PLACE (the place detected from the edge's visitor-location headers) and DEFAULT_PLACE (the market's default, the same place the header shows). Absent when there is no place. A saved address that cannot be taxed falls through to the known place; only when there is none does the shopper get UNAVAILABLE / ADDRESS_INCOMPLETE. An address book that could not be read gets UNAVAILABLE / SERVICE_UNAVAILABLE (Retry). NEEDS_ADDRESS / NEEDS_ZIP (the ZIP input) is rare: no saved address and no place with a real ZIP. Additive: older clients ignore new values.
             * @enum {string}
             */
            taxPlaceSource?: "SAVED_ADDRESS" | "CHOSEN_PLACE" | "DETECTED_PLACE" | "DEFAULT_PLACE" | "ZIP";
            /**
             * @description How exactly the place is known: ZIP (a real ZIP: saved, chosen, typed or reported by the edge) or CITY (only the city and state were known; the ZIP is the city's representative one from geo's ZIP table, and tax-returns was told shipTo.precision CITY). The client says "based on your location" for a detected place and may say "approximate" for CITY. Absent when there is no place.
             * @enum {string}
             */
            taxPlacePrecision?: "ZIP" | "CITY";
            subtotalMinor: number;
            shippingMinor: number;
            /** @description Items + delivery + estimated tax, without a coupon or membership (not yet known) */
            totalMinor: number;
            currency: string;
        };
        /** @description AfroTransact product identifier (one per product and per variant). */
        Atin: string;
        /**
         * @description AFROTRANSACT = "Fulfilled by AfroTransact"; SELLER = "Ships from seller"; AFROTRANSACT_DELIVERY = "AfroTransact Delivery from <store city>" (the seller packs, an AfroTransact driver collects at the seller's store and delivers; priced by road distance at checkout, S255). The offer's `seller.city` is the store city.
         * @enum {string}
         */
        Fulfilment: "AFROTRANSACT" | "SELLER" | "AFROTRANSACT_DELIVERY";
        /**
         * @description PLATFORM = sold by AfroTransact Retail (first party); SELLER = independent seller.
         * @enum {string}
         */
        SellerKind: "PLATFORM" | "SELLER";
        /**
         * @description LOW_STOCK when 1–5 units are available.
         * @enum {string}
         */
        StockStatus: "IN_STOCK" | "LOW_STOCK" | "OUT_OF_STOCK";
        /** @enum {string} */
        PriceBucket: "u10" | "10-25" | "25-50" | "o50";
        /**
         * @default relevance
         * @enum {string}
         */
        SearchSort: "relevance" | "price_asc" | "price_desc" | "rating" | "fastest";
        /** @enum {string} */
        IdentityProviderId: "google" | "apple" | "facebook";
        /**
         * @description How an offer or package is delivered and, only with a real basis, when. `basis` is PROMISE (the promise service
         *     dated it from the seller's configured handling time, the offer's ship-from ZIP, the shopper's place and the
         *     business calendar with weekends and federal holidays: `label` is a window such as "Nov 18 – 20" and
         *     `earliestDate`/`latestDate` are its ISO dates) or NONE (no real basis: `label` is empty, `reason` says what is
         *     missing and no client may show a date; show the method, or "Delivery date shown at checkout" for NO_PLACE). The
         *     BFF never derives a date from a constant or from "today plus N days".
         */
        DeliveryPromise: {
            /** @description Calendar days to the earliest date; meaningless (0) unless basis is PROMISE */
            days: number;
            /**
             * @description Window label, e.g. "Nov 18 – 20" or "Wed, Nov 18"; EMPTY when basis is NONE
             * @example Nov 18 – 20
             */
            label: string;
            /**
             * @description The method, plain "Delivery"; never wording that says AfroTransact collects or delivers
             * @example Delivery
             */
            prefix: string;
            free: boolean;
            /** @description The flat delivery fee staff set (orders shipping settings); no carrier is ever named */
            feeMinor: number;
            /**
             * @description The promise service's order-by countdown for the window; null when it gave none
             * @example Order within 4 hrs 12 mins
             */
            cutoff: string | null;
            /** @enum {string} */
            basis: "PROMISE" | "NONE";
            /**
             * @description Why there is no date: NO_PLACE (the shopper's ZIP is not known), NO_ORIGIN (no handling time or ship-from ZIP on the offer, AfroTransact Delivery from a store, or no fulfilment centre), NO_SERVICE (no promise service in this deployment), UNAVAILABLE (the promise service could not promise it)
             * @enum {string}
             */
            reason?: "NO_PLACE" | "NO_ORIGIN" | "NO_SERVICE" | "UNAVAILABLE";
            /** Format: date */
            earliestDate?: string;
            /** Format: date */
            latestDate?: string;
        };
        Seller: {
            id: string;
            name: string;
            kind: components["schemas"]["SellerKind"];
            city: string;
        };
        Offer: {
            /** @description offers-service offer id (add it to the cart as offerId) */
            offerId: string;
            seller: components["schemas"]["Seller"];
            priceMinor: number;
            listPriceMinor: number | null;
            currency: string;
            fulfilment: components["schemas"]["Fulfilment"];
            availableQty: number;
            stockStatus: components["schemas"]["StockStatus"];
            delivery: components["schemas"]["DeliveryPromise"];
            /** @description true when deliverable to the shopper destination, false when outside delivery coverage */
            deliverable?: boolean;
            /** @description Plain-language reason when deliverable is false */
            deliveryIssue?: string;
            /** @description Dynamic summary of active local delivery coverage areas */
            deliveryCoverageHint?: string;
        };
        /** @description Product card data (search hit, rail item, typeahead product). Superset of the search service Hit. */
        ProductSummary: {
            atin: components["schemas"]["Atin"];
            title: string;
            brand: string;
            community: string;
            department: string;
            unit: string;
            rating: number;
            reviewCount: number;
            imageUrl: string | null;
            /** @description Buy-box offer */
            offerId: string;
            priceMinor: number;
            listPriceMinor: number | null;
            currency: string;
            sellerName: string;
            sellerKind: components["schemas"]["SellerKind"];
            sellerCity: string;
            fulfilment: components["schemas"]["Fulfilment"];
            availableQty: number;
            inStock: boolean;
            lowStock: boolean;
            stockStatus: components["schemas"]["StockStatus"];
            delivery: components["schemas"]["DeliveryPromise"];
            /** @description true when deliverable to the shopper destination, false when outside delivery coverage */
            deliverable?: boolean;
            /** @description Plain-language reason when deliverable is false */
            deliveryIssue?: string;
            /** @description Dynamic summary of active local delivery coverage areas */
            deliveryCoverageHint?: string;
            offerCount: number;
            minOfferPriceMinor: number;
            /** @description Present on sponsored products — render "Sponsored · {advertiser}" with the reason. */
            sponsor: {
                advertiser: string;
                campaignId?: string;
                /** @description 1-based position the ad won */
                slot?: number;
                /** @description Send back as adToken with POST /v1/search/clicks */
                adToken?: string;
                /** @description Home sponsored products only: the search the ad came from; send it as searchId with the click */
                searchId?: string;
                reason?: components["schemas"]["SponsorReason"];
            } | null;
        };
        /** @description Why this ad was shown (no bids or prices are disclosed) */
        SponsorReason: {
            /** @enum {string} */
            targeting: "KEYWORD" | "CATEGORY";
            matched: string;
            qualityScore: number;
            auctionRank: number;
            competitors: number;
            eligibility: string[];
            summary: string;
        };
        SearchClickRequest: {
            searchId: string;
            q?: string;
            atin: string;
            /** @description 1-based position on the page */
            position: number;
            /** @description sponsor.adToken of a sponsored product */
            adToken?: string;
        };
        SearchClickResult: {
            recorded: boolean;
            duplicate: boolean;
            sponsored: boolean;
            /** @enum {string} */
            adStatus?: "BILLABLE" | "DUPLICATE" | "EXPIRED";
        };
        VariantOption: {
            atin: components["schemas"]["Atin"];
            label: string;
            selected: boolean;
            available: boolean;
            priceMinor: number;
            /** @description The variant's value per dimension as the seller wrote it ({"Size": "UK 12", "Color": "Indigo adire"}); match Size to a size chart row */
            options: {
                [key: string]: string;
            };
        };
        /** @enum {string} */
        SizeChartUnit: "CM" | "IN";
        /**
         * @description The seller's size chart of a sized product (fashion). Values are in `unitSystem`; `alternateValues` of every row are
         *     the same values converted to `alternateUnit` (one decimal), so the page can offer a cm / in switch. A value is a single
         *     number (min equals max) or a range. Match a row to the shopper's variant by `size` ignoring case.
         */
        ProductSizeChart: {
            name: string;
            unitSystem: components["schemas"]["SizeChartUnit"];
            alternateUnit: components["schemas"]["SizeChartUnit"];
            columns: {
                key: string;
                label: string;
                unit: components["schemas"]["SizeChartUnit"];
            }[];
            rows: {
                size: string;
                values: {
                    [key: string]: components["schemas"]["SizeChartValue"];
                };
                alternateValues: {
                    [key: string]: components["schemas"]["SizeChartValue"];
                };
            }[];
            /** @description The product's own fit note, else the chart's; null when neither says */
            fitNote: ("RUNS_SMALL" | "TRUE_TO_SIZE" | "RUNS_LARGE") | null;
            howToMeasure: string | null;
        };
        SizeChartValue: {
            min: number;
            max: number;
        };
        /** @description Average stars over a product's published reviews, how many there are and how many gave 1, 2, 3, 4 and 5 stars */
        ReviewRating: {
            average: number;
            count: number;
            /** @description Reviews that gave 1, 2, 3, 4 and 5 stars, in that order */
            breakdown: number[];
        };
        ReviewPhoto: {
            /** Format: uri */
            url: string;
        };
        /** @description The seller's single public reply */
        ReviewReply: {
            text: string;
            /** Format: date-time */
            at: string;
        };
        /** @description A published review. Always a verified purchase; the reviewer shows as first name and last initial */
        PublicReview: {
            /** Format: uuid */
            id: string;
            /** @example Adaeze N. */
            reviewerName: string;
            rating: number;
            title: string | null;
            text: string | null;
            photos: components["schemas"]["ReviewPhoto"][];
            verifiedPurchase: boolean;
            /** Format: date-time */
            createdAt: string;
            reply: components["schemas"]["ReviewReply"] | null;
        };
        ProductReviewsPage: {
            rating: components["schemas"]["ReviewRating"];
            items: components["schemas"]["PublicReview"][];
            /** Format: int64 */
            total: number;
            page: number;
            size: number;
        };
        /** @description Why moderation refused or removed a review */
        ReviewModeration: {
            /** @enum {string} */
            reasonCode: "ABUSIVE" | "PERSONAL_INFORMATION" | "SPAM" | "OFF_TOPIC" | "CONFLICT_OF_INTEREST" | "OTHER";
            /** @description The reason in words for the shopper */
            reason: string;
            note: string | null;
        };
        /**
         * @description The shopper's own review in any state: PUBLISHED, PENDING (waiting for moderation) or REJECTED / REMOVED
         *     (`moderation` says why; editing it sends it back to moderation).
         */
        OwnReview: {
            /** Format: uuid */
            id: string;
            reviewerName: string;
            rating: number;
            title: string | null;
            text: string | null;
            photos: components["schemas"]["ReviewPhoto"][];
            /** @enum {string} */
            status: "PUBLISHED" | "PENDING" | "REJECTED" | "REMOVED";
            /** Format: date-time */
            createdAt: string;
            /** Format: date-time */
            updatedAt: string;
            /** Format: date-time */
            editableUntil: string;
            editable: boolean;
            moderation: components["schemas"]["ReviewModeration"] | null;
            reply: components["schemas"]["ReviewReply"] | null;
        };
        MyReview: {
            /** @description The product was delivered to me and I have not reviewed it */
            eligible: boolean;
            /** @enum {string|null} */
            reason: "not-purchased" | "already-reviewed" | null;
            review: components["schemas"]["OwnReview"] | null;
        };
        /** @description A new upload (`assetId`) or a photo the review already has (`url`) */
        ReviewPhotoInput: {
            assetId?: string;
            /** Format: uri */
            url?: string;
        };
        ReviewInput: {
            rating: number;
            title?: string;
            text?: string;
            photos?: components["schemas"]["ReviewPhotoInput"][];
        };
        ReviewReportRequest: {
            /** @enum {string} */
            reasonCode: "ABUSIVE" | "PERSONAL_INFORMATION" | "SPAM" | "OFF_TOPIC" | "CONFLICT_OF_INTEREST" | "OTHER";
            /** @description Required for OTHER */
            details?: string;
        };
        ReviewReportResult: {
            created: boolean;
        };
        ReviewPhotoAsset: {
            assetId: string;
            /** Format: uri */
            url: string | null;
            /** @description READY when media published the photo */
            status: string;
        };
        ProductDetail: {
            /** @description The seller's size chart of a sized product (fashion); null for the others */
            sizeChart: components["schemas"]["ProductSizeChart"] | null;
            product: {
                atin: components["schemas"]["Atin"];
                variantAtin?: components["schemas"]["Atin"];
                title: string;
                brand: string;
                community: string;
                department: string;
                unit: string;
                bullets: string[];
                rating: number;
                reviewCount: number;
                images: {
                    url: string | null;
                    alt: string;
                }[];
                variants: components["schemas"]["VariantOption"][];
            };
            /** @description Winning offer, or null when the product is currently unavailable */
            buyBox: components["schemas"]["Offer"] | null;
            otherOffers: components["schemas"]["Offer"][];
            shipsFrom: string;
            soldBy: string;
            returnsPolicy: string;
            unitPriceLabel: string;
        };
        StockAlertRequest: {
            /**
             * Format: email
             * @description Where to send the one back-in-stock email. Required for guests; signed-in shoppers default to their account's address.
             */
            email?: string;
        };
        StockAlert: {
            atin: components["schemas"]["Atin"];
            /** @enum {string} */
            status: "subscribed";
        };
        /**
         * @description A way to reach a subscriber; each is consented to separately (WhatsApp only from approved templates)
         * @enum {string}
         */
        RunChannel: "EMAIL" | "SMS" | "PUSH" | "WHATSAPP";
        /** @description Where orders are collected when the drop mode is PICKUP_POINT */
        RunPickupPoint: {
            [key: string]: unknown;
        } | null;
        RunLocation: {
            /** Format: uuid */
            id: string;
            /** @example lubbock */
            slug: string;
            /** @example Lubbock */
            name: string;
            /** @example US */
            market: string;
            /** @example TX */
            state?: string | null;
            /** @example America/Chicago */
            timeZone: string;
            /** @description Coverage as delivery-runs keeps it (ZIP list, polygon or radius) */
            area?: {
                [key: string]: unknown;
            };
            /** @description Delivery fee when the run sets none */
            defaultFeeMinor: number;
            /** @example USD */
            currency: string;
            /** @enum {string} */
            dropMode: "DOORSTEP" | "PICKUP_POINT";
            pickupPoint?: components["schemas"]["RunPickupPoint"];
            /** @description The location's WhatsApp community invite */
            whatsappInviteUrl?: string | null;
            socialLinks?: {
                [key: string]: string;
            };
        };
        /** @description A delivery run as shoppers see it */
        RunPublic: {
            /** Format: uuid */
            runId: string;
            /** Format: uuid */
            locationId: string;
            locationSlug?: string;
            town?: string;
            status: string;
            /** Format: date-time */
            windowStart: string;
            /** Format: date-time */
            windowEnd: string;
            /**
             * Format: date-time
             * @description Orders close at this time
             */
            cutoffAt: string;
            feeMinor: number;
            currency: string;
            /** @enum {string} */
            dropMode?: "DOORSTEP" | "PICKUP_POINT";
            pickupPoint?: components["schemas"]["RunPickupPoint"];
            acceptingOrders: boolean;
            /** @description Orders left (null = not limited) */
            ordersLeft?: number | null;
            /** @description No room left; checkout offers the next run */
            full: boolean;
            /** @description Link to the run on the location page, with attribution */
            runUrl?: string;
        };
        RunLocationPage: {
            location: components["schemas"]["RunLocation"];
            runs: components["schemas"]["RunPublic"][];
            /** @description The location page URL */
            locationUrl: string;
            /** @description Share URLs per channel, each with UTM attribution */
            shareLinks?: {
                [key: string]: string;
            };
        };
        /** @description Consent for one channel with its record */
        RunConsent: {
            channel: components["schemas"]["RunChannel"];
            granted: boolean;
            /** Format: date-time */
            consentedAt?: string | null;
            /** @description Where the consent was given (location-page, account, ...) */
            source?: string | null;
            /** Format: date-time */
            withdrawnAt?: string | null;
        };
        RunSubscription: {
            /** Format: uuid */
            id: string;
            /** Format: uuid */
            locationId: string;
            /** @description PENDING_CONFIRMATION, ACTIVE or UNSUBSCRIBED */
            status: string;
            consents: components["schemas"]["RunConsent"][];
            /** Format: date-time */
            createdAt?: string | null;
            /** Format: date-time */
            confirmedAt?: string | null;
        };
        /** @description An advertorial served to the shopper's place, one variant */
        RunAdvertorial: {
            /** Format: uuid */
            id: string;
            /** @enum {string} */
            source: "WINDOW" | "RUN";
            /** @description The pre-order window or delivery run it promotes */
            sourceId: string;
            /** @example A */
            variant?: string;
            /** @description Window code; null for runs */
            code?: string | null;
            /** @example Lubbock, TX */
            place?: string | null;
            headline: string;
            body?: string;
            ctaLabel: string;
            /** @description With UTM and order attribution (src=page&cr=adv-...) */
            ctaUrl: string;
            imageUrl?: string | null;
            /**
             * Format: date-time
             * @description The live countdown counts down to this
             */
            countdownTarget?: string | null;
            /** Format: date-time */
            expiresAt: string;
            deliveryDisplay?: string | null;
            feeDisplay?: string | null;
            /** @description Up to four products staff chose; the card links each to its product page (/p/{atin}). The price is not kept: the product page shows today's. */
            featuredProducts?: components["schemas"]["RunFeaturedProduct"][];
        };
        RunFeaturedProduct: {
            /** @example ATSHEA0001 */
            atin: string;
            title: string;
            /** @description An https picture */
            imageUrl?: string | null;
        };
        RunVisitRequest: {
            /**
             * Format: uuid
             * @description The run the visitor was looking at, if any
             */
            runId?: string;
            /** @example whatsapp */
            utmSource?: string;
            /** @example social */
            utmMedium?: string;
            /** @example delivery-run-bastrop-tx-20261024 */
            utmCampaign?: string;
        };
        StockAlertItem: {
            atin: components["schemas"]["Atin"];
            productTitle: string;
            /**
             * @description notified = the back-in-stock email was sent
             * @enum {string}
             */
            status: "active" | "notified";
            /** Format: date-time */
            createdAt: string;
            /** Format: date-time */
            notifiedAt: string | null;
        };
        ResumeUpload: {
            assetId: string;
            /** Format: int64 */
            maxBytes: number;
            upload: {
                method: string;
                url: string;
                headers: {
                    [key: string]: string;
                };
                /** Format: date-time */
                expiresAt?: string | null;
            };
        };
        ResumeAsset: {
            assetId: string;
            contentType: string;
            /** Format: int64 */
            bytes: number;
            /** @enum {string} */
            status: "READY";
        };
        HelpEvidenceUpload: {
            assetId: string;
            /** Format: int64 */
            maxBytes: number;
            upload: {
                method: string;
                url: string;
                headers: {
                    [key: string]: string;
                };
                /** Format: date-time */
                expiresAt?: string | null;
            };
        };
        HelpEvidenceAsset: {
            assetId: string;
            contentType: string;
            /** Format: int64 */
            bytes: number;
            /** @enum {string} */
            status: "READY";
        };
        /** @enum {string} */
        HelpRequestType: "ITEM_NOT_RECEIVED" | "DAMAGED_ITEM" | "WRONG_ITEM" | "NOT_AS_DESCRIBED" | "OTHER";
        CreateHelpRequest: {
            /** @description An order of the signed-in customer */
            orderNumber: string;
            /** @description The shipment (package) the problem is about; omit for the whole order */
            shipmentId?: string;
            type: components["schemas"]["HelpRequestType"];
            description: string;
            /** @description Photos uploaded and completed through `/v1/me/help-requests/uploads` */
            evidenceAssetIds?: string[];
        };
        /** @description A help request in the customer's words. Never carries internal ids, seller identities or staff names. */
        HelpRequest: {
            /** @description Use in the URL of this request; show `reference` to people */
            id: string;
            /** @example CLM-0001 */
            reference: string;
            orderNumber: string;
            type: components["schemas"]["HelpRequestType"];
            /**
             * @description RECEIVED (we have it), IN_REVIEW (our team is looking into it), RESOLVED (refunded), CLOSED (reviewed, no refund), WITHDRAWN
             * @enum {string}
             */
            status: "RECEIVED" | "IN_REVIEW" | "RESOLVED" | "CLOSED" | "WITHDRAWN";
            /** @description The status in plain English */
            statusLabel: string;
            description: string;
            evidenceCount: number;
            /** Format: int64 */
            claimedMinor: number;
            currency: string;
            /** @description Set once staff have decided */
            resolution: {
                /** @enum {string} */
                outcome: "REFUNDED" | "NOT_REFUNDED";
                /** @description What staff told the customer */
                note: string;
                /**
                 * Format: int64
                 * @description Goes back to whoever paid, in the same way they paid
                 */
                refundMinor: number | null;
                /** Format: date-time */
                decidedAt: string | null;
            } | null;
            /** Format: date-time */
            createdAt: string;
            /** Format: date-time */
            updatedAt: string;
        };
        HelpRequestPage: {
            items: components["schemas"]["HelpRequest"][];
            nextCursor: string | null;
        };
        FacetBucket: {
            value: string;
            label: string;
            count: number;
        };
        SearchPage: {
            hits: components["schemas"]["ProductSummary"][];
            total: number;
            page: number;
            size: number;
            pageCount: number;
            facets: {
                department: components["schemas"]["FacetBucket"][];
                community: components["schemas"]["FacetBucket"][];
                fulfilment: components["schemas"]["FacetBucket"][];
                sellerKind: components["schemas"]["FacetBucket"][];
                rating: components["schemas"]["FacetBucket"][];
                price: components["schemas"]["FacetBucket"][];
                delivery: components["schemas"]["FacetBucket"][];
            };
            deliverToLabel: string;
            tookMs: number;
            /** @description Services matching the typed words (first page of a text search only; at most four, best match first) */
            services: {
                serviceId: string;
                orgId: string;
                name: string;
                providerName: string;
                category: string;
                durationMinutes: number;
                /** Format: int64 */
                priceFromMinor: number;
                currency: string;
                location: string;
            }[];
            /** @description Identifies this search for click reporting (POST /v1/search/clicks) */
            searchId?: string;
        };
        Suggestions: {
            query: string;
            /** @description Completed phrases; the first may be scoped to the top product's department. */
            phrases: {
                text: string;
                department: string | null;
            }[];
            products: components["schemas"]["ProductSummary"][];
        };
        CartLine: {
            lineId: string;
            atin: components["schemas"]["Atin"];
            offerId: string;
            title: string;
            unit: string;
            department: string;
            imageUrl: string | null;
            priceMinor: number;
            lineTotalMinor: number;
            quantity: number;
            /** @description min(available stock, 99) */
            maxQuantity: number;
            availableQty: number;
            stockStatus: components["schemas"]["StockStatus"];
            selected: boolean;
            /** @description Catalog product type or attribute perishable: hand delivery with a code, no safe place */
            perishable?: boolean;
            /** @description Catalog product type code for sales-tax category mapping */
            productType?: string;
            /** @description false when this line cannot be delivered to the shopper destination */
            deliverable?: boolean;
            /** @description Plain-language reason when deliverable is false */
            deliveryIssue?: string;
        };
        DeliveryOption: {
            /**
             * @description Launch shipping (listing rules section 3): `afrotransact_delivery` ("Delivered by AfroTransact": AfroTransact collects from the seller and delivers; one flat fee set by staff, free for a member whose plan waives it), `pickup` ("Pick up", $0), `seller_ships` ("Shipped by the seller": only while the staff switch is on, off by default, and only for a seller that set its own flat per-order charge; the seller keeps it, no plan waives it), `quote_required` (the address
             *     is outside every delivery zone: "Too far for standard delivery. Ask us for a quote"; disabled for payment,
             *     the order cannot be placed with it) and `carrier` (retired with seller self-shipping: never offered, whatever
             *     the old staff switch says). There is no express. No label ever names a carrier.
             * @enum {string}
             */
            key: "carrier" | "afrotransact_delivery" | "pickup" | "seller_ships" | "quote_required";
            label: string;
            /** @description The window label of this option ("Nov 18 – 20"); EMPTY when there is no real basis for a date, never a guess */
            eta: string;
            feeMinor: number;
            free: boolean;
            /** @description true when the staff delivery fee could not be read: feeMinor is not a price and the order cannot be placed until it is known */
            feeUnknown?: boolean;
            /**
             * Format: date
             * @description Promise service date range for this option; absent (and eta empty) when there is no real basis for a date
             */
            earliestDate?: string;
            /** Format: date */
            latestDate?: string;
            /** @example Order within 3 h 12 min */
            cutoffLabel?: string;
            feeRule?: components["schemas"]["DeliveryFeeRuleRef"];
        };
        /**
         * @description The staff delivery fee rule behind a fee (ADR 0005 §3, staff manage them under Settings → Delivery fees): the
         *     delivery method, the rule and its version, the amount and where it came from. The cart and checkout show it next
         *     to the fee; the order keeps the rule it was charged by, so later edits never change it.
         */
        DeliveryFeeRuleRef: {
            /** @enum {string} */
            method: "AFROTRANSACT_DELIVERY" | "CARRIER" | "PICKUP";
            ruleId?: string;
            ruleVersion: number;
            currency?: string;
            amountMinor: number;
            /** @enum {string} */
            source?: "RULE" | "WINDOW_OVERRIDE" | "CARRIER_QUOTE" | "CARRIER_FALLBACK";
            /** @example 10–40 mi */
            band?: string;
            distanceMiles?: number;
        };
        CartPackage: {
            /** @description {sellerId}:{fulfilment} */
            packageId: string;
            seller: components["schemas"]["Seller"];
            fulfilment: components["schemas"]["Fulfilment"];
            heading: string;
            shipsFrom: string;
            delivery: components["schemas"]["DeliveryPromise"];
            deliveryOptions: components["schemas"]["DeliveryOption"][];
            lines: components["schemas"]["CartLine"][];
            itemCount: number;
            subtotalMinor: number;
            freeShippingNudge: {
                remainingMinor: number;
                thresholdMinor: number;
            } | null;
            /** @description Pre-order block (packageId ends in `:preorder`); null for packages that ship now */
            preorder?: components["schemas"]["CartPreorder"] | null;
        };
        SavedItem: {
            savedId: string;
            atin: components["schemas"]["Atin"];
            offerId: string;
            title: string;
            imageUrl: string | null;
            priceMinor: number;
            available: boolean;
        };
        Cart: {
            cartId: string;
            currency: string;
            packages: components["schemas"]["CartPackage"][];
            saved: components["schemas"]["SavedItem"][];
            itemCount: number;
            selectedCount: number;
            subtotalMinor: number;
            allSelected: boolean;
            sellerCount: number;
            /** @description Count of cart lines that cannot be delivered to the current destination */
            undeliverableCount?: number;
            /** @description Dynamic summary of active local delivery coverage areas */
            deliveryCoverageHint?: string;
            destinationZip?: string;
            destinationLabel?: string;
        };
        AddToCartRequest: {
            /** @description The offers-service offer id (buy box or Other sellers; validated as buyable), or a product / variant ATIN when offers has none */
            offerId: string;
            quantity: number;
        };
        UpdateCartLineRequest: {
            quantity?: number;
            selected?: boolean;
        };
        /** @enum {string} */
        Tone: "ink" | "gold" | "green" | "sand";
        Announcement: {
            id: string;
            tone: components["schemas"]["Tone"];
            icon: string;
            text: string;
            cta: string;
            href: string;
        };
        HeroSlide: {
            id: string;
            theme: components["schemas"]["Tone"];
            kicker: string;
            title: string;
            sub: string;
            cta: string;
            href: string;
            /** @description "AfroTransact" or "Sponsored" */
            label: string;
            imageUrl: string | null;
            /**
             * Format: date-time
             * @description Present only when the slide is scheduled to start (it is already active when served)
             */
            startsAt?: string;
            /**
             * Format: date-time
             * @description Present only when the slide is scheduled to end
             */
            endsAt?: string;
        };
        Tile: {
            id: string;
            title: string;
            cta: string;
            href: string;
            cells: {
                /** @description The product title for a rule cell */
                label: string;
                /** @description /p/{atin} for a rule cell */
                href: string;
                /** @description A real product photograph for a rule cell */
                imageUrl: string | null;
                /** @description The product a rule cell resolved to; absent on fixed-image cells */
                atin?: string;
            }[];
        };
        Banner: {
            id: string;
            slot: string;
            advertiser: string;
            title: string;
            sub: string;
            cta: string;
            href: string;
            imageUrl: string | null;
        };
        Rail: {
            id: string;
            title: string;
            href: string;
            items: components["schemas"]["ProductSummary"][];
            fill?: components["schemas"]["RailFill"];
        };
        /**
         * @description The one tile that fills the columns a short rail leaves empty, resolved by the gateway together with the rail (no second
         *     request). Order of preference: more relevant eligible products (appended to `items`, never here), then a Sponsored tile
         *     (a paid `rail_fill` placement, then the sponsored-products auction), then a staff editorial `rail_fill` placement.
         *     When nothing qualifies the field is absent and the storefront narrows the rail: no placeholder, no empty box.
         *     A tile with `sponsored: true` always names its advertiser and is labelled "Sponsored". `imageUrl` is present only when
         *     it is a real photograph; `products` are in stock with a real photo. Impressions and clicks use the existing ad
         *     mechanism: `POST /v1/home/ad-events` with `id` for a placement tile, `POST /v1/search/clicks` with `searchId` and the
         *     product's `sponsor.adToken` for auction products.
         */
        RailFill: {
            /** @enum {string} */
            kind: "placement" | "sponsored-products";
            /** @description Placement id (kind placement); counted through /v1/home/ad-events. */
            id?: string;
            sponsored: boolean;
            advertiser?: string;
            title: string;
            body?: string;
            cta?: string;
            href: string;
            imageUrl?: string | null;
            products?: components["schemas"]["ProductSummary"][];
            searchId?: string;
            maxPerSession?: number;
        };
        /** @description Label per locale. `en` is always present; a missing locale falls back to `en`, never to a key. */
        LocaleLabels: {
            en: string;
            fr?: string;
            es?: string;
            ar?: string;
            yo?: string;
        };
        SiteDepartment: {
            /**
             * @description Stable slug of the catalog department, for example groceries-food.
             * @example groceries-food
             */
            key: string;
            /**
             * @description Catalog full name (the `department` search filter value)
             * @example Groceries & Food
             */
            name: string;
            /**
             * @description Short display label in the requested locale (derived from the full name, staff-editable).
             * @example Groceries
             */
            label: string;
            labels: components["schemas"]["LocaleLabels"];
            /** @description i18n key `dept.<key>` when the storefront catalog has one. */
            labelKey?: string;
            /** @description Eligible products */
            count: number;
            /** @description Distinct sellers of those products */
            sellers: number;
            /**
             * @description Absent when count is 0 (not linked).
             * @example /s?dept=Groceries+%26+Food
             */
            href?: string;
            /** @description Photo of the best eligible product of the department; never an icon or emoji */
            imageUrl?: string | null;
        };
        SiteCommunity: {
            /**
             * @description Canonical slug from the registry (lowercase), for example nigerian.
             * @example nigerian
             */
            key: string;
            label: string;
            labels: components["schemas"]["LocaleLabels"];
            count: number;
            sellers: number;
            /** @example /communities/nigerian */
            href: string;
            /** @description A real top product photo */
            imageUrl?: string | null;
            /** @enum {string} */
            imageSource?: "product" | "editorial" | "none";
        };
        SiteServices: {
            /** @description True whenever any provider exists in the market */
            available: boolean;
            providers?: number;
            /** @example /services */
            href: string;
        };
        SiteNavigation: {
            bar: components["schemas"]["SiteDepartment"][];
            all: components["schemas"]["SiteDepartment"][];
            communities: components["schemas"]["SiteCommunity"][];
            services: components["schemas"]["SiteServices"];
            deals: {
                available: boolean;
            };
            brand: {
                available: boolean;
            };
            /** Format: date-time */
            generatedAt: string;
        };
        SitemapEntry: {
            href: string;
            count: number;
            /** Format: date-time */
            lastmod?: string;
        };
        /** @description A bookable service (provider, from price, real photo, city). Needs no physical product. */
        ServiceCard: {
            id: string;
            title: string;
            provider: string;
            city?: string;
            /** Format: int64 */
            fromPriceMinor?: number | null;
            currency?: string;
            /** @description Null when there is no real photo: render text only, never an icon or emoji. */
            imageUrl?: string | null;
            href: string;
        };
        HomeTracking: {
            module: string;
            position: number;
            variant: string;
        };
        /** @description What the storefront needs to continue the visit. */
        HomeVisit: {
            /** @description The visit window the page was composed for (echo of X-Visit-Window */
            window: string;
            /** @description Short keys of the items this page shows. A refresh inside one visit must REPLACE the cookie entry of the same `visit.window` instead of appending, or the page would reshuffle on refresh. Guests append them to the `at_hs` cookie (keep the last 3 loads, about 120 keys) and send it back as X-Home-Seen. Not the product ids. */
            seen: string[];
            /** @description True when the order is the default one (crawler */
            deterministic?: boolean;
        };
        HomeModuleDecision: {
            module: string;
            /** @description Staff-readable module name */
            label: string;
            shown: boolean;
            order?: number;
            /** @enum {string} */
            reason: "shown" | "disabled-by-staff" | "not-enough-products" | "not-enough-sellers" | "not-fresh-enough" | "not-enough-departments" | "no-shopper-signal" | "nothing-to-show" | "sponsored-cap" | "page-full";
            /** @description Sentence in staff words, naming modules and units, never ids. */
            detail: string;
            /** @description Live count against the threshold */
            have?: number;
            need?: number;
            units?: string[];
            /** @description Eligible items in the variety pool */
            pool?: number;
            /** @description Items shown after the shuffle and guards */
            picked?: number;
            band?: string;
        };
        /** @description Staff only (session with marketing access and debug=1). */
        HomeDebug: {
            /** @description Replay with ?seed=...: same visitor, window, variant and as-of produce the same view. */
            seed: string;
            visitor?: string;
            visitWindow?: string;
            /** @description Items remembered from earlier loads */
            noveltyMemory?: number;
            /** @enum {string} */
            dynamic?: "off" | "shadow" | "on";
            decisions: components["schemas"]["HomeModuleDecision"][];
        };
        /**
         * @description One module of the home page body, in the order staff set. `type` decides which fields are filled; clients ignore
         *     types they do not know. Paid modules (`brand-banner`, `sponsored-products`, `ad-row`, `advertorial`, `banner`) always carry
         *     `sponsored: true` and the `advertiser`; the placement `id` is what impressions and clicks are reported against
         *     (`POST /v1/home/ad-events`). Sponsored products are reported with the existing search click endpoint (`searchId`,
         *     the card's `sponsor.adToken`).
         */
        HomeBlock: {
            id: string;
            /** @description rail, banner, brand-banner, sponsored-products, ad-row, advertorial, deals, based-on-orders, recently-viewed, preorders, services-near-you, community-spotlight, seller-spotlight, membership-promo, signin-promo, occasions, brand-hero, sell-band, department-tiles, community-tiles, service-cards */
            type: string;
            sponsored: boolean;
            advertiser?: string;
            title?: string;
            sub?: string;
            body?: string;
            cta?: string;
            href?: string;
            imageUrl?: string | null;
            logoUrl?: string | null;
            tone?: string;
            rail?: components["schemas"]["Rail"];
            products?: components["schemas"]["ProductSummary"][];
            ads?: {
                imageUrl: string;
                alt: string;
                href: string;
                advertiser: string;
            }[];
            cells?: {
                label: string;
                href: string;
                imageUrl: string | null;
                sub?: string;
                /** @description Department or community key the label and href were both made from. */
                key?: string;
                labelKey?: string;
                labels?: components["schemas"]["LocaleLabels"];
                count?: number;
            }[];
            /**
             * Format: date-time
             * @description When a deals module ends (countdown)
             */
            endsAt?: string;
            /** @description The search a sponsored products module came from; send it with each click */
            searchId?: string;
            /** @description Most times one browser session shows this paid module (0 = no cap) */
            maxPerSession?: number;
            /** @description Registry module that produced a generated block (hero, deals, department-tiles, communities, services-near-you, new-arrivals, top-sellers, groceries-rail, department-rail, preorder, plus, brand-hero, sell-band). */
            module?: string;
            /**
             * @description `shared` blocks are the same for every visitor of a market, region, locale and variant and hold no personal field; `visitor` blocks (continue shopping, recently viewed) depend on the visitor.
             * @enum {string}
             */
            scope?: "shared" | "visitor";
            /** @description i18n key in contracts/i18n/home-copy.json. When present `title` is empty. */
            titleKey?: string;
            /** @description Values for {city}, {department}, {community}, {day}. */
            titleParams?: {
                [key: string]: string;
            };
            subKey?: string;
            ctaKey?: string;
            bodyKey?: string;
            services?: components["schemas"]["ServiceCard"][];
            /** @description True when the block has no real photo and must render as text (a brand hero, a hero slide without an image). */
            textOnly?: boolean;
            tracking?: components["schemas"]["HomeTracking"];
        };
        Home: {
            /**
             * @description 2 when the dynamic home composed the page.
             * @enum {integer}
             */
            version?: 1 | 2;
            /** Format: date-time */
            generatedAt?: string;
            locale?: string;
            variant?: string;
            visit?: components["schemas"]["HomeVisit"];
            debug?: components["schemas"]["HomeDebug"];
            announcements: components["schemas"]["Announcement"][];
            hero: components["schemas"]["HeroSlide"][];
            tiles: components["schemas"]["Tile"][];
            blocks: components["schemas"]["HomeBlock"][];
            deliverTo: components["schemas"]["DeliveryLocation"];
        };
        DeliveryLocation: {
            /** @description Internal: delivery promises, runs and content targeting use it; never shown as the headline. */
            zip: string;
            city: string;
            state: string;
            /**
             * @description The header value: the city only, never the ZIP.
             * @example Houston
             */
            label: string;
            serviceable: boolean;
            /** @description Why the place is not served, in plain words (only when serviceable is false). */
            message?: string;
            /**
             * @description `chosen` the shopper picked it; `detected` approximated from the request's edge location headers (or the local override) on the first visit; `default` the market's default.
             * @enum {string}
             */
            source?: "chosen" | "detected" | "default";
        };
        DeliveryCoverageArea: {
            /** @enum {string} */
            kind: "CITY" | "ZONE" | "STATE";
            name: string;
            radiusMiles: number;
            state?: string;
            country?: string;
        };
        DeliveryPickupPoint: {
            id: string;
            name: string;
            kind: string;
            address: string;
            city: string;
            state: string;
            postalCode: string;
            readyHours: number;
        };
        DeliveryCoverage: {
            location: components["schemas"]["DeliveryLocation"];
            areas: components["schemas"]["DeliveryCoverageArea"][];
            pickupPoints: components["schemas"]["DeliveryPickupPoint"][];
            carrierNames: string[];
            carrierShippingEnabled: boolean;
        };
        PostalAddress: {
            line1: string;
            line2: string;
            city: string;
            state: string;
            zip: string;
            country: string;
            lat: number | null;
            lon: number | null;
        };
        AddressSuggestions: {
            suggestions: {
                id: string;
                label: string;
                secondary: string;
                address: components["schemas"]["PostalAddress"];
                /** @enum {string} */
                source: "google" | "osm" | "fixture" | "geo";
                /** @description false: `address` holds the street line only; resolve the suggestion when picked */
                resolved: boolean;
            }[];
            /** @description Required attribution text (e.g. © OpenStreetMap contributors) */
            attribution: string;
            /** @description Autocomplete session of this address entry (Google Places billing) */
            sessionToken: string;
        };
        MaintenanceStatus: {
            active: boolean;
            /**
             * @description SHOPPERS pauses the storefront and apps; ALL also pauses Seller Center.
             * @enum {string}
             */
            scope?: "SHOPPERS" | "ALL";
            title?: string;
            /** @description What customers are told. */
            message?: string;
            /**
             * Format: date-time
             * @description Omitted when unknown or already past.
             */
            expectedBackAt?: string;
        };
        SiteConfig: {
            revision: number;
            /** @description Enabled social profiles only, in display order. */
            socials: {
                /** @enum {string} */
                network: "tiktok" | "instagram" | "facebook" | "x" | "youtube" | "linkedin" | "whatsapp";
                /** Format: uri */
                url: string;
                label: string;
            }[];
            contacts: {
                phone: string;
                /** @description The support phone in E.164 (+18335550199); also the number of the WhatsApp chat button in the storefront and Seller Center. Empty when not set (the button is then hidden). */
                phoneE164: string;
                supportEmail?: string;
                privacyEmail: string;
                accessibilityEmail: string;
                legalEmail: string;
                pressEmail: string;
                partnersEmail: string;
                address: string;
            };
            legal: {
                key: string;
                title: string;
                version: string;
                /** Format: date */
                effective: string;
                href: string;
            }[];
            identityProviders: {
                id: components["schemas"]["IdentityProviderId"];
                name: string;
                enabled: boolean;
            }[];
            locales: {
                code: string;
                name: string;
                /** @enum {string} */
                dir: "ltr" | "rtl";
            }[];
            market: {
                code: string;
                currency: string;
                country: string;
            };
            appLinks: {
                ios: string | null;
                android: string | null;
            };
            paymentMethods: string[];
            smsProgramName: string;
            /** @description Whether AfroTransact+ membership is live and shown on the storefront. */
            membershipEnabled?: boolean;
        };
        NewsletterRequest: {
            /** Format: email */
            email: string;
        };
        NewsletterResponse: {
            /** @enum {string} */
            status: "pending_confirmation" | "subscribed";
        };
        /**
         * @description A document of the legal center (content-service LegalDocumentType keys; also the storefront slugs under /legal/)
         * @enum {string}
         */
        LegalDocumentKey: "conditions-of-use" | "privacy" | "cookies" | "privacy-choices" | "returns" | "seller-terms" | "prohibited-items" | "accessibility" | "sms-terms" | "gift-card-terms" | "store-credit-terms" | "membership-terms" | "referral-terms" | "preorder-delivery-terms" | "community-guidelines" | "ip-policy" | "provider-terms" | "payments-terms" | "subprocessors" | "data-processing" | "seller-fees";
        /** @description The current version of one legal document */
        LegalSummary: {
            key: components["schemas"]["LegalDocumentKey"];
            /** @example Conditions of Use */
            title: string;
            /** @example 3.2 */
            version: string;
            /** Format: date */
            effectiveDate: string;
            /** @example /legal/conditions-of-use */
            href: string;
            draftBanner: boolean;
        };
        LegalIndex: {
            documents: components["schemas"]["LegalSummary"][];
        };
        /** @description A rendered legal document (Markdown body with `##` sections; `outline` lists their anchors) */
        LegalPage: {
            /** @example conditions-of-use */
            key: string;
            /** @example Conditions of Use */
            title: string;
            /** @example 3.2 */
            version: string;
            /** Format: date */
            effectiveDate: string;
            /** @enum {string} */
            status: "CURRENT" | "ARCHIVED";
            /** @description Show "Draft for legal counsel review" until counsel signs off */
            draftBanner: boolean;
            /** @description Locale of the body (en when the translation falls back) */
            locale: string;
            /** @description The requested locale has no reviewed translation; the binding English text is served */
            translationFallback: boolean;
            /** @description Markdown */
            body: string;
            outline: components["schemas"]["LegalHeading"][];
            /** @description Every version, newest first */
            versions: components["schemas"]["LegalVersionRef"][];
            /** @example /legal/conditions-of-use */
            href: string;
        };
        /** @enum {string} */
        HelpTopicKey: "ORDERS_DELIVERY" | "RETURNS_REFUNDS" | "ACCOUNT_PAYMENTS" | "SELLING" | "COMPANY";
        HelpSection: {
            /** @example Pickup */
            heading: string;
            /** @description Markdown (paragraphs, `-` lists, **bold**, [links](…)); email addresses become mailto links */
            body: string;
        };
        /** @description A help page — a title and its sections (Shop design info page) */
        HelpArticle: {
            /** @example shipping */
            slug: string;
            topic: components["schemas"]["HelpTopicKey"];
            /** @example Orders & delivery */
            topicTitle: string;
            /** @example Shipping & delivery */
            title: string;
            summary: string;
            sections: components["schemas"]["HelpSection"][];
            /** Format: date-time */
            updatedAt: string;
        };
        HelpArticleSummary: {
            slug: string;
            topic: components["schemas"]["HelpTopicKey"];
            topicTitle: string;
            title: string;
            summary: string;
            /** Format: date-time */
            updatedAt: string;
        };
        HelpTopicCount: {
            key: components["schemas"]["HelpTopicKey"];
            /** @example Orders & delivery */
            title: string;
            count: number;
        };
        HelpArticlePage: {
            items: components["schemas"]["HelpArticleSummary"][];
            /** @description Topics with at least one published article, in display order */
            topics: components["schemas"]["HelpTopicCount"][];
            /** @description Cursor of the next page; null on the last page */
            nextCursor: string | null;
        };
        LegalHeading: {
            /** @example notifications-email-and-text-messages */
            id: string;
            title: string;
        };
        LegalVersionRef: {
            version: string;
            /** Format: date */
            effectiveDate: string;
            /** @enum {string} */
            status: "CURRENT" | "ARCHIVED";
            changeSummary?: string | null;
        };
        CookiePolicy: {
            /** @example 2.1 */
            noticeVersion: string;
            /** Format: date */
            effectiveDate: string;
            /** @example /legal/cookies */
            noticeHref: string;
            categories: components["schemas"]["CookieCategory"][];
            cookies: components["schemas"]["CookieDefinition"][];
        };
        CookieCategory: {
            /** @example analytics */
            key: string;
            name: string;
            description: string;
            /** @description Always on (strictly necessary) */
            required: boolean;
            /** @description Switched off and locked by Global Privacy Control or a sale/sharing opt-out */
            gpcOptOut: boolean;
        };
        CookieDefinition: {
            /** @example _gcl_au */
            name: string;
            provider: string;
            purpose: string;
            duration: string;
            category: string;
        };
        ConsentRequest: {
            /** @description Choice per category key (unknown keys are rejected) */
            categories: {
                [key: string]: boolean;
            };
            /** @description Do not sell or share my personal information */
            saleOptOut?: boolean;
            /** @description navigator.globalPrivacyControl (the Sec-GPC header is also read) */
            gpc?: boolean;
            /**
             * @default banner
             * @enum {string}
             */
            source: "banner" | "preferences" | "privacy-choices";
        };
        ConsentRecord: {
            /** Format: uuid */
            id: string;
            categories: {
                [key: string]: boolean;
            };
            gpc: boolean;
            saleOptOut: boolean;
            /** @description Cookie Notice version the choice was made under */
            policyVersion: string;
            /** Format: date-time */
            recordedAt: string;
        };
        PrivacyRequest: {
            /** @enum {string} */
            type: "access" | "delete" | "correct" | "optout";
            /**
             * Format: email
             * @description Email on the requester's account
             */
            email: string;
            /**
             * @description US state of residence (DC included)
             * @example TX
             */
            state: string;
            details?: string;
            /** @example en */
            locale?: string;
        };
        PrivacyRequestReceipt: {
            /** @example PR-100001 */
            reference: string;
            /** @enum {string} */
            type: "access" | "delete" | "correct" | "optout";
            /** @enum {string} */
            status: "RECEIVED" | "COMPLETED" | "DENIED";
            /** Format: date-time */
            submittedAt: string;
            /**
             * Format: date-time
             * @description Response deadline (45 days)
             */
            dueAt: string;
        };
        /** @description A back office the signed-in person can open from the storefront (links use each app's configured URL). */
        BackOffice: {
            /**
             * @description Seller Center and Provider Hub are the Seller Center app (SELLER_CENTER_URL); the staff console is STAFF_CONSOLE_URL.
             * @enum {string}
             */
            app: "seller-center" | "provider-hub" | "staff-console";
            /**
             * @description `active`: an approved (or suspended) organisation, or staff. `application`: a seller or provider application still in progress ("Continue your seller application"), which opens Seller Center onboarding.
             * @enum {string}
             */
            state: "active" | "application";
        };
        Me: {
            authenticated: boolean;
            user: {
                id: string;
                firstName: string;
                lastName: string;
                email: string;
                initials: string;
                roles: string[];
                /** @description Masked account phone (•••• 0142); absent when identity is unavailable or no phone is set */
                phone?: string;
                /** @description Whether the account phone passed SMS verification */
                phoneVerified?: boolean;
                /**
                 * @description The person's back offices, for the storefront account menu and the customer app's account screen:
                 *     Seller Center for a seller organisation, Provider Hub for a provider organisation, the staff console
                 *     for staff. A person is always also a shopper; this only adds links (the storefront acts as the person,
                 *     never as their organisation). Empty for shoppers only.
                 */
                backOffices: components["schemas"]["BackOffice"][];
            } | null;
            /** @description Badges for the account menu. */
            counts: {
                orders: number;
                addresses: number;
                paymentMethods: number;
            } | null;
            /** @description The sign-out policy of this web session (the same as `GET /v1/session/policy`); absent for guests and for bearer (app) callers, which ask `GET /v1/session/policy` with `X-App`. */
            session?: components["schemas"]["SessionPolicy"];
            /**
             * @description Present on a guest answer for ten minutes after the sign-out policy ended the session, so the app can say why even when a parallel request received the 401.
             * @enum {string}
             */
            signedOutReason?: "SESSION_IDLE_TIMEOUT" | "SESSION_ABSOLUTE_TIMEOUT";
        };
        /** @description When the caller is signed out. Times are RFC 3339 instants; seconds are whole seconds. */
        SessionPolicy: {
            /**
             * @description Whose policy applies: the web app the person signed in at (storefront `customer-web`, Seller Center and Provider Hub `seller`, staff console `staff`), or the mobile app (`customer-app`, `driver`).
             * @enum {string}
             */
            audience: "customer-web" | "customer-app" | "seller" | "staff" | "driver";
            /**
             * Format: int64
             * @description Seconds without real user activity before sign-out
             */
            idleTimeoutSeconds: number;
            /**
             * Format: int64
             * @description Seconds after sign-in before sign-out, however active
             */
            absoluteTimeoutSeconds: number;
            /**
             * Format: int64
             * @description Show "You'll be signed out in N seconds" this long before the idle timeout. 0 means no warning (audiences whose idle timeout is a day or more).
             */
            warnSeconds: number;
            /**
             * Format: date-time
             * @description Last real user activity as the server knows it (may lag by up to 30 s); null for bearer callers.
             */
            lastActivityAt: string | null;
            /**
             * Format: date-time
             * @description min(lastActivityAt + idleTimeoutSeconds, sign-in + absoluteTimeoutSeconds) for cookie sessions; null for bearer callers (idle is enforced on the device, the session length by the refresh token lifetime).
             */
            expiresAt: string | null;
        };
        SignOutRequest: {
            /** @description The path to come back to on the calling app: the storefront returns there signed out (send it only for pages a guest may see); Seller Center and the staff console return there after signing in again. Anything but a relative path is ignored. */
            returnTo?: string;
        };
        SignOutResult: {
            /** @description Where the browser goes next: identity's end-session URL (ends the identity session, then `GET /v1/auth/signed-out/{app}` on the calling app), or that signed-out URL directly when there is no identity session to end; null for native apps. */
            redirectTo: string | null;
        };
        PhoneCodeSent: {
            /** @description Masked phone, e.g. •••• 0142 */
            sentTo: string;
            /** Format: date-time */
            expiresAt: string;
        };
        PhoneVerification: {
            phoneVerified: boolean;
            /** Format: date-time */
            verifiedAt?: string;
        };
        AddressInput: {
            name: string;
            phone: string;
            line1: string;
            line2?: string;
            city: string;
            state: string;
            zip: string;
            isDefault?: boolean;
            /** @description The address suggestion the person picked (from autocomplete); Google Maps then treats the address as found without a second lookup */
            placeId?: string;
        };
        Address: {
            id: string;
            name: string;
            phone: string;
            line1: string;
            line2: string;
            city: string;
            state: string;
            zip: string;
            isDefault: boolean;
            /** @description Only on the response to a save, when Google Maps could not find the address (plain words, with how to correct it). The address is saved anyway: a notice never blocks. */
            notice?: string;
        };
        AddressPage: {
            items: components["schemas"]["Address"][];
            nextCursor: string | null;
        };
        PaymentMethod: {
            id: string;
            /** @enum {string} */
            type: "card" | "us_bank_account" | "cashapp" | "link" | "amazon_pay";
            brand: string | null;
            last4: string | null;
            label: string;
            expires: string | null;
            isDefault: boolean;
        };
        PaymentMethodPage: {
            items: components["schemas"]["PaymentMethod"][];
            nextCursor: string | null;
        };
        OrderSummary: {
            orderNumber: string;
            placedAt: string;
            totalMinor: number;
            currency: string;
            shipTo: string;
            status: string;
            shipments: {
                shipmentId: string;
                label: string;
                status: string;
                items: string;
                /** @description Who sells and ships this shipment */
                sellerName?: string;
                /** @description What is in the shipment (name, photo, quantity) */
                lines?: {
                    title: string;
                    quantity: number;
                    imageUrl?: string | null;
                    productAtin?: string;
                }[];
                /** @description The customer can still cancel it: before the parcel is packed and inside the cancellation window */
                cancellable?: boolean;
                /**
                 * Format: date-time
                 * @description When Cancel stops being offered; null when it is not offered now
                 */
                cancellableUntil?: string | null;
                carrier?: string | null;
                trackingNumber?: string | null;
                promisedBy?: string | null;
                deliveredAt?: string | null;
                /** @description One-time handover code (hand delivery or perishables) */
                deliveryCode?: string | null;
                /** @description A problem can be reported with this shipment (there is no self-service return; link to `/account/help/new`) */
                returnable?: boolean;
                /** Format: date-time */
                returnWindowEndsAt?: string | null;
                /** @description Report a problem is the only route (e.g. perishables, window closed) */
                problemReportOnly?: boolean;
            }[];
        };
        OrderPage: {
            items: components["schemas"]["OrderSummary"][];
            nextCursor: string | null;
        };
        CheckoutCouponSellerShare: {
            sellerOrgId: string;
            sellerName?: string;
            discountMinor: number;
            /**
             * @description Who pays this slice at settlement
             * @enum {string}
             */
            funding: "platform" | "seller";
        };
        CheckoutCouponOfferDiscount: {
            offerId: string;
            sellerOrgId?: string;
            discountMinor: number;
        };
        CheckoutCoupon: {
            code: string;
            applicable: boolean;
            rejection?: string | null;
            message?: string;
            discountMinor: number;
            shippingDiscountMinor: number;
            /** @enum {string} */
            funding?: "platform" | "seller";
            /** @description Seller org when funding is seller */
            fundedByOrg?: string;
            offerDiscounts?: components["schemas"]["CheckoutCouponOfferDiscount"][];
            /** @description Per-seller discount totals for settlement preview */
            sellerShares?: components["schemas"]["CheckoutCouponSellerShare"][];
        };
        CheckoutSummary: {
            packages: (components["schemas"]["CartPackage"] & {
                /**
                 * Format: int64
                 * @description The part of this package's delivery fee the membership waives (S323)
                 */
                membershipWaivedMinor: number;
                localDelivery?: components["schemas"]["CheckoutLocalDelivery"];
                pickupPoints?: {
                    id: string;
                    name: string;
                    address: string;
                    hours: string;
                    ready: string;
                    /** @enum {string} */
                    setBy: "platform" | "seller";
                    /**
                     * @description carrier-gateway pickup location kind
                     * @enum {string}
                     */
                    kind?: "PLATFORM_COUNTER" | "LOCKER" | "SELLER";
                    /** @description Straight-line miles from the delivery address; null when either isn't located */
                    distanceMiles?: number | null;
                }[];
                /**
                 * @description Why the package has no pickup option; absent when it has one. Machine-readable, no ids; clients word it for the shopper. SELLER_NOT_ENABLED means the seller has not turned on customer pickup in Seller Center.
                 * @enum {string}
                 */
                pickupUnavailableReason?: "NEEDS_ADDRESS" | "SELLER_NOT_ENABLED" | "TOO_FAR" | "OTHER_AREA" | "NO_PLATFORM_POINT" | "LOOKUP_FAILED";
                /** @description The seller offers neither Seller pickup (for this address) nor Fulfilled by AfroTransact for this package, so it cannot be bought (the summary has canPlaceOrder false). Sellers do not ship themselves. Never true while the pickup facts are unknown (no address yet, lookup failed). */
                noFulfilment?: boolean;
                /**
                 * @description Why the package cannot be delivered; absent when it can. SELLER_PICKUP_ONLY is a seller's own "Pick up" offer (it has no delivery option); ADDRESS means delivery cannot reach the chosen address (outside every delivery zone, beyond the store's range, or the store cannot be served). Machine-readable; clients word it, and pickup is never chosen for the shopper because of it.
                 * @enum {string}
                 */
                deliveryUnavailableReason?: "SELLER_PICKUP_ONLY" | "ADDRESS";
            })[];
            addresses: components["schemas"]["Address"][];
            paymentMethods: components["schemas"]["PaymentMethod"][];
            subtotalMinor: number;
            shippingMinor: number;
            /** @description Item discount from coupon */
            discountMinor: number;
            /** @description Shipping discount from coupon (e.g. free shipping) */
            shippingDiscountMinor: number;
            coupon?: components["schemas"]["CheckoutCoupon"];
            /** @description Estimated sales tax on the lines that can be sold; a blocked line carries none */
            taxMinor: number;
            /**
             * @description Display text only (a rate, or the plain sentence for the state below). Clients word the tax row from taxEstimateStatus and taxUnavailableReason, not from this text.
             * @example 8.25% TX
             */
            taxRateLabel: string;
            /**
             * @description ESTIMATED: every line has a RESOLVED tax decision and taxMinor is the estimate, from the same tax-returns quote orders asks for when the order is placed (an all-exempt basket is a real 0, each exempt line carries its reason). NEEDS_ADDRESS: no destination yet; the client shows a ZIP code input (GET /v1/checkout/tax-estimate), never an amount. UNAVAILABLE: no estimate (see taxUnavailableReason); taxMinor is 0 and must not be shown as an amount; canPlaceOrder is false. The shopper is never told the tax is calculated later.
             * @enum {string}
             */
            taxEstimateStatus: "ESTIMATED" | "UNAVAILABLE" | "NEEDS_ADDRESS";
            /**
             * @description Why there is no estimate. NEEDS_ZIP (with NEEDS_ADDRESS); ADDRESS_INCOMPLETE: the chosen address has no state or ZIP code, the shopper completes it; BLOCKED_ITEMS: see blockedLines; SERVICE_UNAVAILABLE and FACTS_UNAVAILABLE: tax-returns or catalog did not answer, the client shows "We couldn't work out your tax right now. Try again." with a Retry button (refetch the summary) and Place order stays blocked. Absent when ESTIMATED.
             * @enum {string}
             */
            taxUnavailableReason?: "NEEDS_ZIP" | "ADDRESS_INCOMPLETE" | "BLOCKED_ITEMS" | "SERVICE_UNAVAILABLE" | "FACTS_UNAVAILABLE" | "NO_ITEMS";
            /**
             * @description Where the estimate was worked out, from the delivery address; empty without an estimate. The storefront shows "Estimated tax" with it.
             * @example Houston, TX
             */
            taxJurisdictionLabel?: string;
            /**
             * @description The ZIP code the estimate was worked out for.
             * @example 77002
             */
            taxZip?: string;
            /** @description Quote lock: a signed token for the tax and total shown, bound to the cart lines, address, delivery options and coupon and valid until taxQuoteExpiresAt (15 minutes). Send it with Place order; orders then never charges more than totalMinor (409 CHECKOUT_TOTAL_CHANGED instead). Absent without an estimate. Refetch the summary when it expires. */
            taxQuoteId?: string;
            /** Format: date-time */
            taxQuoteExpiresAt?: string;
            /** @description The estimate per cart line, for mixed baskets (exempt, taxable, blocked); empty without an estimate */
            taxLines?: components["schemas"]["CheckoutTaxLine"][];
            /** @description How the delivery charge was attributed to lines for the estimate. For packages mixing taxable and exempt items the method is an OPEN LEGAL DECISION (open decision 5) until the tax adviser approves it (approved stays false). */
            shippingTaxAllocation?: components["schemas"]["ShippingTaxAllocation"];
            /** @description Cart lines that cannot be sold yet because their tax decision is not definite. Checkout cannot be placed while any remains; the shopper removes them (Remove). Never defaulted, estimated or dropped silently. Empty when nothing is blocked. */
            blockedLines?: components["schemas"]["CheckoutBlockedLine"][];
            /** @description false while a blocked line remains (placing the order is refused with CHECKOUT_ITEM_BLOCKED), a package is too far for standard delivery (quote_required) or the delivery fee is not known */
            canPlaceOrder?: boolean;
            /** @description Plain words for what delivery stops the order (a quote_required package, or an unknown fee); absent otherwise */
            deliveryBlockedReason?: string;
            totalMinor: number;
            currency: string;
            sellerCount: number;
            /** @description Stripe publishable key for Stripe.js (Payment / Express Checkout Elements) */
            publishableKey?: string;
            /** @description Optional checkout_cross_sell placement from content (product rail) */
            crossSell?: components["schemas"]["Rail"];
            /** @description What my AfroTransact credit would pay of this order (S320); absent when I have no credit */
            credit?: components["schemas"]["CheckoutCredit"];
            /**
             * Format: int64
             * @description The delivery fee my membership waives on this order (S323): shippingMinor stays the fees as priced and totalMinor is lower by this amount
             */
            membershipWaivedMinor: number;
            /** @description Which fees were waived ("fee waived: membership") or, when I am not a member, the upsell "Join Plus to save $X on this order"; absent when there is nothing to say */
            membership?: components["schemas"]["MembershipSavings"];
        };
        CheckoutTaxLine: {
            lineId: string;
            /** @enum {string} */
            status: "TAXABLE" | "EXEMPT" | "BLOCKED";
            /** Format: int64 */
            taxMinor: number;
            /**
             * Format: int64
             * @description This line's share of its package's delivery charge
             */
            shippingMinor: number;
            /** @description Why an EXEMPT line carries no tax, in plain English from tax-returns' stored decision (category and the rule's wording, no codes or ids). Present only when the decision is RESOLVED and EXEMPT. */
            exemptReason?: string;
        };
        ShippingTaxAllocation: {
            /**
             * @description PROPORTIONAL splits a package's delivery by net item value; FIRST_LINE is the rollback
             * @enum {string}
             */
            method: "PROPORTIONAL" | "FIRST_LINE";
            /** @description Always false until the tax adviser approves the mixed-basket method (open legal decision 5) */
            approved: boolean;
            note: string;
        };
        /** @description A cart line that cannot be sold yet. `message` is for the shopper: it names the item and what happens next, with no ids and no tax terms. */
        CheckoutBlockedLine: {
            lineId: string;
            /** @description Remove it from the cart with this offer */
            offerId: string;
            atin: string;
            title: string;
            packageId: string;
            /** @example We can't sell Gift card yet. We're still checking its details. Remove it from your cart to continue, or try again later. */
            message: string;
            /** @enum {string} */
            action: "REMOVE";
        };
        /**
         * @description AfroTransact Delivery from the seller's store (S255), quoted for the chosen address: geo road distance from the
         *     store's pickup location, payments' delivery pricing. Present on AFROTRANSACT_DELIVERY packages only. When
         *     `available` is false the package can't be delivered to this address: remove it or choose another address.
         */
        CheckoutLocalDelivery: {
            available: boolean;
            /** @description The delivery charge (the package's shipping); null when not available or not quoted */
            chargeMinor: number | null;
            roadMiles: number | null;
            durationMinutes: number | null;
            /** @example Houston, TX */
            fromCity: string;
            /**
             * @description QUOTE_UNAVAILABLE: geo or payments could not answer now; the price is set when you place the order
             * @enum {string|null}
             */
            unavailableReason: "OUT_OF_RANGE" | "UNAVAILABLE" | "PICKUP_UNAVAILABLE" | "ADDRESS_NOT_LOCATED" | "QUOTE_UNAVAILABLE" | null;
            /** @example Ama's Market is 31 miles from Houston, TX: too far for AfroTransact Delivery. */
            message: string | null;
            maxRadiusMiles: number | null;
            /** @description The package's offers (remove them to check out without this package) */
            offerIds: string[];
        };
        /** @description AfroTransact Delivery from the seller's store (S255), as charged at checkout */
        OrderLocalDelivery: {
            roadMiles: number | null;
            durationMinutes: number | null;
            chargeMinor: number;
        };
        /**
         * @description Last-touch marketing source (`src` = ig | fb | tt | wa | email | sms | app | hero | ribbon | pdp | page, `cr`
         *     creative or comm slot, `po` window code). Stored on the order and echoed in `orders.order.placed`. Malformed
         *     values are dropped; without a body value the BFF reads the `at_attr` cookie.
         */
        Attribution: {
            /** @example ig */
            src?: string;
            /** @example story */
            cr?: string;
            /** @example LBK-7 */
            po?: string;
        };
        /** @description Settings placements (all on by default) */
        PreorderPlacements: {
            ribbon?: boolean;
            hero?: boolean;
            badge?: boolean;
            pdp?: boolean;
            cart?: boolean;
            family?: boolean;
        };
        PreorderPlace: {
            /** @example US */
            country: string;
            /** @example TX */
            region: string;
            /** @example Lubbock */
            city: string;
            /**
             * @description Where the BFF took the place from
             * @enum {string}
             */
            source?: "query" | "session" | "default";
        };
        PreorderCreative: {
            url?: string;
            width?: number;
            height?: number;
        } | null;
        /**
         * @description Money and payment setup of a window, all money in minor units: the window's doorFeeOverride / pickupFeeOverride,
         *     else the staff delivery fee rules (Settings → Delivery fees: AfroTransact delivery by distance band, pickup fee).
         */
        PreorderTerms: {
            door?: boolean;
            pickup?: boolean;
            /** @example 799 */
            doorFeeMinor?: number;
            /** @example 0 */
            pickupFeeMinor?: number;
            /** @example USD */
            currency?: string;
            /** @example 10am–2pm */
            pickupWindow?: string;
            allowedMethods?: ("CARD" | "WALLET" | "ACH")[];
        };
        /** @description A window as the storefront shows it (no PII); relayed from delivery-runs. */
        PreorderWindowCard: components["schemas"]["PreorderTerms"] & {
            id?: string;
            /** @example LBK-7 */
            code?: string;
            /** @example Lubbock Pre-order #7 */
            name?: string;
            ribbon?: string;
            headline?: string;
            categories?: string[];
            departments?: string[];
            /** Format: date-time */
            opensAt?: string;
            /** Format: date-time */
            closesAt?: string;
            /** Format: date */
            deliversOn?: string;
            /** @example America/Chicago */
            timeZone?: string;
            showCount?: boolean;
            /** @description Paid pre-orders so far; null when hidden or not open yet */
            count?: number | null;
            creatives?: {
                hero?: components["schemas"]["PreorderCreative"];
                pdp?: components["schemas"]["PreorderCreative"];
            };
        };
        PreorderListItem: {
            id?: string;
            code?: string;
            name?: string;
            /** @example Lubbock, TX */
            where?: string;
            /** @enum {string} */
            stage?: "UPCOMING" | "OPEN";
            /** Format: date-time */
            opensAt?: string;
            /** Format: date-time */
            closesAt?: string;
            /** Format: date */
            deliversOn?: string;
            timeZone?: string;
            place?: components["schemas"]["PreorderPlace"];
            zip?: string | null;
            heroUrl?: string | null;
            doorFeeMinor?: number;
            currency?: string;
        };
        PreorderResolution: {
            place: components["schemas"]["PreorderPlace"];
            /** @description Next-day metro city (geo zones) — never pre-order */
            metro: boolean;
            /** @description A published window covers the place (even when switched off) */
            covered: boolean;
            /** @description Window found, master switch on, window active and the area switched on */
            on: boolean;
            /** @description UPCOMING, OPEN or CLOSED; null without a window */
            stage?: string | null;
            /** @description closesAt when open, opensAt when upcoming, the delivery day when closed */
            countdownTo?: string | null;
            window?: components["schemas"]["PreorderWindowCard"] | null;
            /**
             * @description What the storefront does when `on` is false
             * @enum {string}
             */
            fallback: "SHIP" | "WAITLIST";
            placements: components["schemas"]["PreorderPlacements"];
            /** @description "Missed it? Call …" */
            supportPhone?: string;
        };
        /** @description Pre-order block of a PREORDER package (relayed from the cart service), money in minor units. */
        CartPreorder: components["schemas"]["PreorderTerms"] & {
            /** @description The window id, or the run id when kind is RUN */
            windowId?: string;
            /**
             * @description WINDOW, or RUN for a delivery run staff scheduled (S261; closesAt is then its order cutoff)
             * @enum {string}
             */
            kind?: "WINDOW" | "RUN";
            /** @description RUN: orders the run needs to go ahead */
            minOrders?: number;
            /** @description RUN: orders holding a slot now (counts toward the minimum and the capacity) */
            ordersSoFar?: number;
            /** @description RUN: ordersSoFar has reached minOrders */
            minimumMet?: boolean;
            code?: string;
            name?: string;
            /** @enum {string} */
            stage?: "UPCOMING" | "OPEN" | "CLOSED";
            /** Format: date-time */
            opensAt?: string;
            /** Format: date-time */
            closesAt?: string;
            /** Format: date */
            deliversOn?: string;
            timeZone?: string;
            /** @enum {string} */
            fulfilment?: "DOOR" | "PICKUP";
            /** @description Fee of the chosen fulfilment */
            feeMinor?: number;
            feeRule?: components["schemas"]["DeliveryFeeRuleRef"];
            options?: {
                /** @enum {string} */
                fulfilment: "DOOR" | "PICKUP";
                feeMinor: number;
                rule?: components["schemas"]["DeliveryFeeRuleRef"];
            }[];
        };
        PlaceOrderRequest: {
            attribution?: components["schemas"]["Attribution"];
            addressId: string;
            /** @description A saved Stripe PaymentMethod id (or a new one from PaymentSheet); omit when paying with a wallet or newPaymentMethod */
            paymentMethodId?: string;
            /** @enum {string} */
            wallet?: "apple_pay" | "google_pay" | "link";
            /** @description Pay with a new method entered in Stripe's Payment Element (deferred-intent flow). Send neither paymentMethodId nor wallet; the storefront calls elements.submit() first, then confirms paymentClientSecret with stripe.confirmPayment({elements}) */
            newPaymentMethod?: boolean;
            /** @description With newPaymentMethod, save the method on the shopper's Stripe Customer for future purchases (the order's PaymentIntent gets setup_future_usage=off_session, so the Payment Element is created with setupFutureUsage off_session) */
            savePaymentMethod?: boolean;
            gift?: boolean;
            /**
             * @description Pay with my AfroTransact credit first (S320). Credit is spent, up to the order total, when the order is placed
             *     (once per order, never more than the balance); the card pays only the rest. When credit pays everything
             *     (`summary.credit.cardDueMinor` is 0) no payment method is needed: send none, the answer has no
             *     `paymentClientSecret`, and the order is placed without a card (then `POST …/confirm` returns `placed`).
             */
            useCredit?: boolean;
            /** @description Coupon validated and redeemed by orders with the offers service (released if the order fails or is cancelled); 422 with errors.couponCode when it does not apply */
            couponCode?: string;
            /** @description The `taxQuoteId` of the summary the shopper is looking at. With it orders never charges more than that summary's `totalMinor` (409 `CHECKOUT_TOTAL_CHANGED` with the new numbers instead, before any payment is created). After a 409, send the `taxQuoteId` the problem carries (or of a refreshed summary) with a NEW Idempotency-Key once the shopper has confirmed the new total. */
            taxQuoteId?: string;
            /** @description Optional approved delivery quote id when checking out quoted items directly without cart lines. */
            quoteId?: string;
            deliverySelections: {
                packageId: string;
                /**
                 * @description quote_required is refused (422 deliverySelections); carrier is retired; seller_ships only while the staff switch is on (off by default) and the seller set a charge, else 422 SELF_SHIPPING_UNAVAILABLE on deliverySelections
                 * @enum {string}
                 */
                option: "carrier" | "afrotransact_delivery" | "pickup" | "seller_ships";
                pickupPointId?: string;
                /**
                 * @description An agreed delivery quote (`POST /v1/me/delivery-quotes`) to use as this package's shipping charge. It must be
                 *     the shopper's own, for exactly this cart and address, ready and not expired, and is used once. Not for pickup.
                 *     422 `DELIVERY_QUOTE_VOID` (`extra.reason` changed, expired, used, not_ready or not_found) when it can't be used;
                 *     the checkout then offers to ask for a new quote.
                 */
                quoteId?: string;
                preferences?: {
                    /** @enum {string} */
                    handover?: "hand" | "door" | "desk";
                    safePlace?: string;
                    instructions?: string;
                    /** @enum {string} */
                    contact?: "text" | "call" | "none";
                };
            }[];
        };
        DeliveryQuoteRequestBody: {
            /** @description A saved address */
            addressId: string;
            /** @description Part of the cart to quote (default every line) */
            lines?: {
                variantAtin: string;
                quantity: number;
            }[];
            /**
             * @description How customer care may reach the shopper (default EMAIL)
             * @enum {string}
             */
            contact?: "EMAIL" | "PHONE" | "SMS";
            note?: string;
        };
        /**
         * @description A shopper's quote request and its answer. `statusLabel` is the plain word to show: Requested, Being quoted,
         *     Quote ready, Expired, Declined (or Used). The amount shows once agreed; who agreed it and why never does.
         */
        DeliveryQuoteRequest: {
            /** Format: uuid */
            id: string;
            /** @example DQ-2026-K7M2XQ */
            reference: string;
            /** @enum {string} */
            status: "REQUESTED" | "IN_PROGRESS" | "READY" | "EXPIRED" | "DECLINED" | "USED";
            /** @enum {string} */
            statusLabel: "Requested" | "Being quoted" | "Quote ready" | "Expired" | "Declined" | "Used";
            /**
             * Format: int64
             * @description The agreed delivery charge; null until the quote is ready
             */
            amountMinor: number | null;
            currency: string;
            /**
             * Format: date-time
             * @description When a ready quote stops being usable
             */
            expiresAt: string | null;
            /** @description The quote can be applied at checkout right now */
            usable: boolean;
            /**
             * @description City, state and ZIP of the address
             * @example Marfa, TX 79843
             */
            place: string;
            packages: {
                packageId: string;
                sellerName: string | null;
                fulfilment: string;
                itemCount: number;
            }[];
            lines: {
                variantAtin: string;
                title: string | null;
                packageId: string;
                quantity: number;
                /** Format: int64 */
                unitPriceMinor: number;
            }[];
            /** @enum {string} */
            contact: "EMAIL" | "PHONE" | "SMS";
            note: string | null;
            /** Format: date-time */
            createdAt: string;
            /** Format: date-time */
            updatedAt: string;
            /** @description Where it stands and what to do next */
            message: string;
        };
        /** @description One line of the credit history; the balance is the sum of the lines. The storefront words it from kind and source. */
        CreditEntry: {
            /** Format: uuid */
            id: string;
            /** @enum {string} */
            kind: "GRANT" | "SPEND" | "REFUND" | "ADJUSTMENT";
            /** @enum {string} */
            source: "REFERRAL" | "GIFT_CARD" | "MEMBERSHIP" | "REFUND" | "STAFF" | "PROMO" | "ORDER";
            /**
             * Format: int64
             * @description Signed: credit added is positive, credit spent negative
             */
            amountMinor: number;
            currency: string;
            /** Format: int64 */
            balanceAfterMinor: number;
            /** Format: date-time */
            createdAt: string;
        };
        CreditAccount: {
            /** Format: int64 */
            balanceMinor: number;
            currency: string;
            entries: components["schemas"]["CreditEntry"][];
            /** @description Pass as `before` for older entries; null on the last page */
            nextBefore: string | null;
        };
        /** @description One benefit of a tier. Only the numbers the benefit takes are set. */
        MembershipBenefit: {
            /** @enum {string} */
            code: "FREE_DELIVERY" | "FREE_SHIPPING" | "CASHBACK" | "MEMBER_PRICES" | "EARLY_ACCESS" | "PRIORITY_SUPPORT" | "BOOSTED_REWARDS" | "MONTHLY_CREDIT";
            /**
             * Format: int64
             * @description Goods subtotal an order needs (free delivery
             */
            minOrderMinor: number | null;
            /**
             * Format: int64
             * @description The most the benefit is worth on one order; null for no cap
             */
            capMinor: number | null;
            /** @description Hundredths of a percent (cashback share */
            percentBps: number | null;
            /** @description Hours before everyone else a member can order from pre-order windows and delivery runs */
            hours: number | null;
            /**
             * Format: int64
             * @description Credit granted each month
             */
            amountMinor: number | null;
        };
        MembershipTier: {
            code: string;
            /** @example Plus */
            name: string;
            description: string;
            /** @description Lower is the entry tier; a higher order is an upgrade */
            sortOrder: number;
            currency: string;
            /** Format: int64 */
            monthlyPriceMinor: number;
            /** Format: int64 */
            yearlyPriceMinor: number;
            trialDays: number;
            benefits: components["schemas"]["MembershipBenefit"][];
        };
        MembershipOffer: {
            tiers: components["schemas"]["MembershipTier"][];
        };
        MembershipSummary: {
            /**
             * @description PAST_DUE: a renewal failed and retries run; the benefits stay until it lapses
             * @enum {string}
             */
            status: "TRIALING" | "ACTIVE" | "PAST_DUE" | "CANCELED" | "LAPSED" | "EXPIRED";
            /** @enum {string} */
            source: "PAID" | "COMPLIMENTARY";
            tierCode: string;
            tierName: string;
            /** @enum {string} */
            interval: "MONTHLY" | "YEARLY";
            /**
             * Format: int64
             * @description What I pay each period
             */
            priceMinor: number;
            currency: string;
            /** Format: date-time */
            startedAt: string;
            /**
             * Format: date-time
             * @description The renewal date
             */
            periodEnd: string;
            /** Format: date-time */
            trialEnd: string | null;
            cancelAtPeriodEnd: boolean;
            /** Format: date-time */
            endedAt: string | null;
            pendingTierCode: string | null;
            pendingTierName: string | null;
            /** @enum {string|null} */
            pendingInterval: "MONTHLY" | "YEARLY" | null;
            /** Format: date-time */
            nextRetryAt: string | null;
            freeDaysGranted: number;
        };
        MembershipCharge: {
            /** @enum {string} */
            kind: "JOIN" | "RENEWAL" | "UPGRADE";
            /** Format: int64 */
            amountMinor: number;
            currency: string;
            /** @enum {string} */
            status: "SUCCEEDED" | "FAILED" | "REFUNDED";
            /** Format: int64 */
            refundedMinor: number;
            /** Format: date-time */
            periodEnd: string | null;
            /** Format: date-time */
            createdAt: string;
        };
        MembershipUsage: {
            benefit: string;
            /** Format: int64 */
            uses: number;
            /** Format: int64 */
            amountMinor: number;
            currency: string;
        };
        /** @description A full refund to the card when canceling within the window after a charge and before any benefit was used */
        MembershipRefundRule: {
            eligible: boolean;
            /** @enum {string} */
            reason: "OK" | "NOT_PAID" | "WINDOW_PASSED" | "BENEFIT_USED" | "DISABLED";
            /** Format: int64 */
            amountMinor: number;
            currency: string;
            /** Format: date-time */
            until: string | null;
            windowDays: number;
        };
        /** @description The saved card that is billed (display data only) */
        MembershipCard: {
            brand: string | null;
            last4: string | null;
            expMonth: number | null;
            expYear: number | null;
        };
        MembershipAccount: {
            /** @description I have the benefits now (trialing */
            member: boolean;
            membership: components["schemas"]["MembershipSummary"] | null;
            tier: components["schemas"]["MembershipTier"] | null;
            /** @description The tier a scheduled change moves to at the end of the period */
            pendingTier: components["schemas"]["MembershipTier"] | null;
            charges: components["schemas"]["MembershipCharge"][];
            usage: components["schemas"]["MembershipUsage"][];
            refund: components["schemas"]["MembershipRefundRule"];
            /** @description Joining a tier with a trial starts one */
            trialAvailable: boolean;
            card: components["schemas"]["MembershipCard"] | null;
            /** @description The tiers I can join or move to */
            tiers: components["schemas"]["MembershipTier"][];
        };
        MembershipPlanRequest: {
            tierCode: string;
            /** @enum {string} */
            interval: "MONTHLY" | "YEARLY";
            /** @description The saved card to bill; the default card when absent */
            paymentMethodId?: string;
        };
        MembershipCancelRequest: {
            /** @description Also refund the latest fee and end the membership now (only when the refund rule allows it) */
            refund?: boolean;
        };
        MembershipBenefitUse: {
            benefit: string;
            tierName: string;
            /** Format: int64 */
            amountMinor: number;
            currency: string;
            /** Format: date-time */
            createdAt: string;
        };
        MembershipBenefitUsePage: {
            items: components["schemas"]["MembershipBenefitUse"][];
            nextCursor: string | null;
        };
        /** @description A delivery fee the membership waived on one package ("fee waived: membership") */
        MembershipWaiver: {
            packageId: string;
            seller: string;
            /** @enum {string} */
            benefit: "FREE_DELIVERY" | "FREE_SHIPPING";
            /** Format: int64 */
            waivedMinor: number;
        };
        /** @description "Join Plus to save $X on this order" */
        MembershipUpsell: {
            tierCode: string;
            tierName: string;
            /** Format: int64 */
            monthlyPriceMinor: number;
            /** Format: int64 */
            yearlyPriceMinor: number;
            trialDays: number;
            /** Format: int64 */
            savingMinor: number;
            currency: string;
        };
        MembershipSavings: {
            member: boolean;
            tierName: string | null;
            waivers: components["schemas"]["MembershipWaiver"][];
            /** Format: int64 */
            totalWaivedMinor: number;
            /**
             * Format: int64
             * @description The credit I earn on this order once it is delivered (cashback); 0 without cashback or during a trial. Credit only buys products and services.
             */
            cashbackMinor: number;
            upsell: components["schemas"]["MembershipUpsell"] | null;
        };
        /** @description The shipping fee the shopper's membership waived on this shipment, with the tier and benefit */
        OrderMembershipWaiver: {
            tierName: string;
            benefit: string;
            /** Format: int64 */
            waivedMinor: number;
        };
        /** @description What the shopper's credit would pay of this order if used (payments decides when the order is placed) */
        CheckoutCredit: {
            /** Format: int64 */
            availableMinor: number;
            /**
             * Format: int64
             * @description The balance up to the total, leaving at least 0.50 for the card or paying everything
             */
            appliedMinor: number;
            /**
             * Format: int64
             * @description What the card pays then; 0 means no payment method is needed
             */
            cardDueMinor: number;
        };
        /** @description What one side earns */
        ReferralRewardTerms: {
            /** @enum {string} */
            type: "CREDIT" | "MEMBERSHIP_DAYS";
            /**
             * Format: int64
             * @description Credit in minor units; 0 for membership days
             */
            creditMinor: number;
            /** @description Free membership days; 0 for credit */
            membershipDays: number;
        };
        /** @description The offer in force. AfroTransact pays both sides; credit only buys products and services. */
        ReferralProgram: {
            /** @description false while staff have switched the program off */
            enabled: boolean;
            referrerReward: components["schemas"]["ReferralRewardTerms"];
            referredReward: components["schemas"]["ReferralRewardTerms"];
            /**
             * Format: int64
             * @description The friend's delivered order must be worth at least this
             */
            minOrderMinor: number;
            /** @description Rewards are granted this many days after delivery */
            returnWindowDays: number;
            /** @description Days after sign-up in which the friend can still qualify */
            validityDays: number;
            currency: string;
        };
        ReferralEarnings: {
            /** @description Friends who signed up with my code */
            invited: number;
            /** @description Referrals not finished yet */
            open: number;
            /** @description Referrals that paid me a reward */
            rewarded: number;
            /**
             * Format: int64
             * @description Credit I earned from referrals
             */
            earnedMinor: number;
            /** @description Free membership days I earned from referrals */
            membershipDays: number;
            /**
             * Format: int64
             * @description Credit promised for friends who qualified, granted after the return window
             */
            pendingMinor: number;
        };
        ReferralFriend: {
            /** Format: uuid */
            id: string;
            /** @description First name and last initial; null on my own referral */
            friendName: string | null;
            /**
             * @description PENDING: no qualifying order yet. WAITING: qualified, rewards after the return window (or under a check). CLOSED: not eligible.
             * @enum {string}
             */
            status: "PENDING" | "WAITING" | "REWARDED" | "EXPIRED" | "CLOSED";
            /** Format: date-time */
            signedUpAt: string;
            /** Format: date-time */
            expiresAt: string;
            /**
             * Format: date-time
             * @description When the reward is due, once the friend qualified
             */
            eligibleAt: string | null;
            reward: components["schemas"]["ReferralFriendReward"] | null;
        };
        ReferralFriendReward: {
            terms: components["schemas"]["ReferralRewardTerms"];
            granted: boolean;
            /** Format: date-time */
            grantedAt: string | null;
        };
        AccountReferral: {
            /** @description Eight characters, for example KDM7XR3Q */
            code: string;
            /** @description The same as shown, KDM7-XR3Q */
            displayCode: string;
            /**
             * Format: uri
             * @description The storefront link that opens sign-up with the code filled in
             */
            shareUrl: string;
            program: components["schemas"]["ReferralProgram"];
            earnings: components["schemas"]["ReferralEarnings"];
            friends: components["schemas"]["ReferralFriend"][];
            asFriend: components["schemas"]["ReferralFriend"] | null;
        };
        GiftCardConfig: {
            /** Format: int64 */
            minMinor: number;
            /** Format: int64 */
            maxMinor: number;
            currency: string;
            /** @description The Stripe publishable key the buy page creates its Payment Element with (cards only) */
            publishableKey: string;
            presetsMinor: number[];
            /** @description Staff-written terms by language (en, fr, es, ar, yo); empty means the page shows its built-in terms */
            terms: {
                [key: string]: string;
            };
        };
        /** @description A gift card as its buyer sees it. The code is never returned; the recipient gets it by email on the send date. */
        GiftCard: {
            /** Format: uuid */
            id: string;
            /** @enum {string} */
            status: "PENDING_PAYMENT" | "ACTIVE" | "REDEEMED" | "VOID" | "PAYMENT_FAILED";
            /** Format: int64 */
            amountMinor: number;
            currency: string;
            recipientEmail: string;
            recipientName?: string | null;
            senderName?: string | null;
            message?: string | null;
            /** Format: date-time */
            sendAt: string;
            /** @enum {string} */
            deliveryStatus: "SCHEDULED" | "SENT";
            /** Format: date-time */
            sentAt?: string | null;
            redeemed: boolean;
            /** Format: date-time */
            createdAt: string;
        };
        GiftCardPage: {
            items: components["schemas"]["GiftCard"][];
            nextCursor: string | null;
        };
        GiftCardPurchase: components["schemas"]["GiftCard"] & {
            /** @description Confirm the payment with Stripe Elements; null when it was already paid */
            clientSecret: string | null;
            publishableKey: string;
        };
        GiftCardPurchaseRequest: {
            /**
             * Format: int64
             * @description Within the staff-set limits (default 10.00 to 500.00)
             */
            amountMinor: number;
            recipientEmail: string;
            recipientName?: string;
            senderName?: string;
            message?: string;
            /**
             * Format: date-time
             * @description When to email the card; omit to send it now (at most a year ahead)
             */
            sendAt?: string;
            /**
             * @description Language of the email
             * @enum {string}
             */
            locale?: "en" | "fr" | "es" | "ar" | "yo";
        };
        GiftCardRedeemRequest: {
            /** @example ABCD-EFGH-JKLM-2345 */
            code: string;
        };
        GiftCardRedemption: {
            /** Format: int64 */
            redeemedMinor: number;
            /**
             * Format: int64
             * @description The credit balance after redeeming
             */
            balanceMinor: number;
            currency: string;
        };
        OrderConfirmation: {
            orderNumber: string;
            /**
             * @description awaiting_payment: confirm paymentClientSecret with Stripe, then POST …/confirm; processing: poll
             * @enum {string}
             */
            status: "placed" | "awaiting_payment" | "processing" | "requires_action";
            /** @description The order's PaymentIntent client secret (always present once orders created it) */
            paymentClientSecret?: string | null;
            totalMinor: number;
            currency: string;
            /**
             * Format: int64
             * @description The part of the total paid with AfroTransact credit (S320); the card pays the rest
             */
            creditMinor?: number;
            /** @description The "You're in" facts when the order holds a pre-order package (relayed from orders) */
            preorder?: {
                /** @example LBK-1042 */
                number?: string;
                windowName?: string;
                /** Format: date */
                deliversOn?: string;
                /** Format: date-time */
                closesAt?: string;
                timeZone?: string;
                /** @description Units in the same order that ship now */
                otherItemCount?: number;
            } | null;
            shipments: {
                shipmentId: string;
                label: string;
                eta: string;
                /** @description One-time handover code for AfroTransact Delivery */
                deliveryCode?: string | null;
            }[];
        };
        Job: {
            id: string;
            title: string;
            team: string;
            location: string;
            type: string;
            pay: string;
            summary: string;
            responsibilities: string[];
            requirements: string[];
        };
        /**
         * @description The résumé is uploaded beforehand through the media service; send its asset id as `resumeAssetId` (the content
         *     service requires it and answers 422 `errors.resumeAssetId` otherwise). `resumeFileName` is the original file
         *     name, kept for display.
         */
        JobApplication: {
            name: string;
            /** Format: email */
            email: string;
            /** @description Empty or an https://linkedin.com/ URL */
            linkedin: string;
            /** @enum {string} */
            workAuthorization: "Yes" | "Yes, with sponsorship" | "No";
            /** @description Media-service asset id of the uploaded résumé (PDF) */
            resumeAssetId?: string;
            resumeFileName?: string;
            coverNote?: string;
            /** @constant */
            consent: true;
        };
        ApplicationReceipt: {
            /** @description Application reference issued by the content service */
            reference: string;
            jobId: string;
        };
        PaymentSheetKeys: {
            customerId: string;
            ephemeralKey: string;
            publishableKey: string;
        };
        /**
         * @description How AfroTransact handed the parcel over, shown on a delivered shipment (a driver, or AfroTransact staff with a photo).
         *     Null for old seller-shipped orders (history), carrier deliveries, pickups and deliveries staff
         *     confirmed by hand. It is never shown for an order AfroTransact did not deliver. The photo and signature links are
         *     short-lived (about 5 minutes): read the order again for fresh ones. The driver's GPS position is for staff only.
         */
        DeliveryProof: {
            /**
             * @description To the customer (who gave their code), to someone else (name, relationship, signature), left in a safe place, or PHOTO: delivered by AfroTransact staff with a photo (the recipient name is optional)
             * @enum {string}
             */
            method: "CUSTOMER" | "SOMEONE_ELSE" | "SAFE_PLACE" | "PHOTO";
            recipientName: string | null;
            relationship: string | null;
            safePlace: string | null;
            /**
             * Format: uri
             * @description Proof photo; null when none or it cannot be shown right now
             */
            photoUrl: string | null;
            /** @description Every proof photo that can be shown right now, in order (the first is photoUrl) */
            photoUrls: string[];
            /**
             * Format: uri
             * @description Recipient's signature (someone-else handovers)
             */
            signatureUrl: string | null;
            /**
             * Format: date-time
             * @description When it was delivered
             */
            at: string;
        } | null;
        TimelineEvent: {
            status: string;
            label: string;
            at: string;
        };
        OrderLineView: {
            lineId: string;
            atin: string;
            /** @description The product page's ATIN (atin is the variant's); "Rate this item" opens its reviews (S324). Empty for old orders */
            productAtin?: string;
            title: string;
            imageUrl: string | null;
            quantity: number;
            unitPriceMinor: number;
            itemsMinor: number;
            /** @description Refunded on this line so far (returns, cancellations, claims) */
            refundedMinor?: number;
        };
        /** @description What was charged and refunded (payments); shippingTaxMinor is the part of the tax charged on delivery */
        OrderPayment: {
            status: string;
            capturedMinor: number;
            refundedMinor: number;
            refundableMinor: number;
            shippingTaxMinor: number;
            /**
             * Format: int64
             * @description The part of the order paid with AfroTransact credit (S320); the card paid the rest
             */
            creditMinor: number;
            /** @description Staff chose credit, with a reason, for the card part of this order's refunds (customers cannot choose); otherwise the card part goes back to the card */
            cardRefundsAsCredit: boolean;
        };
        OrderDetail: {
            orderNumber: string;
            placedAt: string;
            status: string;
            currency: string;
            itemsMinor: number;
            shippingMinor: number;
            taxMinor: number;
            discountMinor: number;
            totalMinor: number;
            shipTo: string;
            shippingAddress: {
                name: string;
                line1: string;
                line2: string;
                city: string;
                state: string;
                zip: string;
            } | null;
            shipments: {
                shipmentId: string;
                label: string;
                /** @description placed, confirmed, packed, ready, picked_up, in_transit, out_for_delivery, delivered, delivery_failed, returned, cancelled */
                status: string;
                statusLabel: string;
                items: string;
                sellerName: string;
                /**
                 * @description An order the seller shipped themselves before self-shipping was retired is legacy_seller_shipped (history only, never produced for a new order)
                 * @enum {string}
                 */
                deliveryMethod: "carrier" | "express" | "seller_ships" | "legacy_seller_shipped" | "afrotransact_delivery" | "pickup";
                /**
                 * @description Who moves it. Two modes exist: Seller pickup and Fulfilled by AfroTransact (afrotransact_delivery from the seller's location, fulfilled_by_afrotransact from AfroTransact stock); legacy_seller_shipped is history. The app says AfroTransact delivers, and shows delivery proof, only for afrotransact_delivery, fulfilled_by_afrotransact and preorder_run
                 * @enum {string}
                 */
                fulfilmentMode: "seller_ships" | "legacy_seller_shipped" | "afrotransact_delivery" | "fulfilled_by_afrotransact" | "pickup" | "preorder_run";
                /** @description Cancel is offered: before the parcel is packed and inside the cancellation window */
                cancellable: boolean;
                /**
                 * Format: date-time
                 * @description When Cancel stops being offered (the window's end); null when it is not offered now
                 */
                cancellableUntil?: string | null;
                carrier: string | null;
                trackingNumber: string | null;
                promisedFrom: string | null;
                promisedBy: string | null;
                deliveredAt: string | null;
                proof?: components["schemas"]["DeliveryProof"];
                /** @description One-time handover code (hand delivery or perishables) */
                deliveryCode: string | null;
                lines: components["schemas"]["OrderLineView"][];
                timeline: components["schemas"]["TimelineEvent"][];
                /** @description A problem can be reported with this shipment (there is no self-service return; link to `/account/help/new`) */
                returnable?: boolean;
                /** Format: date-time */
                returnWindowEndsAt?: string | null;
                /** @description Report a problem is the only route */
                problemReportOnly?: boolean;
                /** @description AfroTransact Delivery from the seller's store (S255); null for other shipments */
                localDelivery?: components["schemas"]["OrderLocalDelivery"] | null;
                /**
                 * @description The delivery fee rule the shipping was charged by, as it was when the order was placed (ADR 0005 §3):
                 *     later edits of the rule never change it. Null for flat rates and for AfroTransact Delivery from a
                 *     seller's store (see localDelivery).
                 */
                deliveryFeeRule?: components["schemas"]["DeliveryFeeRuleRef"] | null;
                /** @description The shipping fee the shopper's membership waived on this shipment, with tier and benefit (S323); null when none */
                membershipWaiver?: components["schemas"]["OrderMembershipWaiver"] | null;
                /** @description Where a pickup shipment is collected (carrier-gateway pickup location); null for other shipments */
                pickup?: null | {
                    id: string;
                    name: string;
                    address: string;
                    hours: string;
                    ready: string;
                    /** @enum {string} */
                    setBy: "platform" | "seller";
                };
            }[];
            payment?: components["schemas"]["OrderPayment"];
        };
        OrderTracking: {
            orderNumber: string;
            placedAt: string;
            totalMinor: number;
            currency: string;
            shipments: {
                shipmentId: string;
                label: string;
                status: string;
                eta: string | null;
                /** @enum {string} */
                method: "carrier" | "express" | "seller_ships" | "legacy_seller_shipped" | "afrotransact_delivery" | "pickup";
                /**
                 * @description Who moves it. Two modes exist: Seller pickup and Fulfilled by AfroTransact (afrotransact_delivery from the seller's location, fulfilled_by_afrotransact from AfroTransact stock); legacy_seller_shipped is history. The app names AfroTransact as the deliverer, and shows proof, only for afrotransact_delivery, fulfilled_by_afrotransact and preorder_run
                 * @enum {string}
                 */
                fulfilmentMode: "seller_ships" | "legacy_seller_shipped" | "afrotransact_delivery" | "fulfilled_by_afrotransact" | "pickup" | "preorder_run";
                proof: components["schemas"]["DeliveryProof"];
                /** @enum {string|null} */
                handover: "hand" | "door" | "desk" | null;
                perishable: boolean;
                deliveryCode: string | null;
                driver: {
                    name: string;
                    initials: string;
                } | null;
                /** @description Never filled for customers: carrier names are not shown to them */
                carrier: string | null;
                trackingNumber: string | null;
                items: {
                    atin: string;
                    title: string;
                    quantity: number;
                    priceMinor: number;
                    returnable: boolean;
                }[];
                timeline: components["schemas"]["TimelineEvent"][];
            }[];
        };
        PasswordConfirmation: {
            /** @description The account password */
            currentPassword: string;
        };
        CodeInput: {
            code: string;
        };
        TotpSetup: {
            secret: string;
            otpauthUri: string;
        };
        RecoveryCodes: {
            /** @description Shown once; empty when existing codes were kept */
            recoveryCodes: string[];
        };
        LinkedAccounts: {
            accounts: {
                provider: string;
                email: string | null;
                canUnlink: boolean;
            }[];
            hasPassword: boolean;
        };
        SecurityOverview: {
            mfa: {
                totp: boolean;
                /** @description Email codes are on (a code is emailed at sign-in) */
                emailOtp: boolean;
                /** @description Always false while SMS codes are switched off */
                sms: boolean;
                smsPhone: string | null;
                recoveryCodesLeft: number;
                /** @description Two-step verification is mandatory for this person (staff, or their portal's Auth setting): they cannot turn off their last factor */
                required: boolean;
                /** @description Two-step verification may be turned off altogether (never when required) */
                mayDisable: boolean;
                /** @description The authenticator app may be turned off now (when required */
                mayRemoveTotp: boolean;
                /** @description Email codes may be turned off now (when required */
                mayRemoveEmailOtp: boolean;
                /** @description SMS codes may be turned off now */
                mayRemoveSms: boolean;
                /** @description Show the gentle, dismissable "Secure your account" reminder */
                setupSuggested: boolean;
                /** @description SMS codes are offered at all (feature flag */
                smsAvailable: boolean;
            };
            passkeys: components["schemas"]["Passkey"][];
            /** @description Browsers that skip the second factor until expiresAt ("Trust this browser") */
            trustedBrowsers: {
                id: string;
                /** @description Browser and system from the user agent, e.g. "Chrome on macOS" */
                label: string;
                createdAt: string | null;
                expiresAt: string | null;
            }[];
            sessions: {
                id: string;
                clientName: string;
                signedInAt: string | null;
                lastActiveAt: string | null;
                current: boolean;
            }[];
            devices: {
                id: string;
                platform: string;
                deviceName: string;
                lastSeenAt: string | null;
            }[];
            linkedAccounts: components["schemas"]["LinkedAccounts"];
            /** @description identity's hosted passkey registration page (/webauthn/register) */
            passkeyRegistrationUrl: string;
        };
        Passkey: {
            credentialId: string;
            label: string;
            createdAt: string | null;
            lastUsedAt: string | null;
        };
        SignInEvent: {
            /** Format: date-time */
            at: string;
            /** @description PASSWORD, MFA_TOTP, MFA_SMS, MFA_RECOVERY_CODE, PASSKEY, LOGIN_TICKET */
            method: string;
            /** @description SUCCEEDED, FAILED, MFA_REQUIRED, LOCKED, BLOCKED, … */
            outcome: string;
            /** @description Which app signed in, e.g. "AfroTransact web" or "Driver app" */
            app: string;
            /** @description Browser and system from the user agent */
            device: string;
            ip: string | null;
        };
        AccountProfile: {
            id: string;
            /** @enum {string} */
            kind: "customer" | "seller" | "staff";
            firstName: string;
            lastName: string;
            email: string;
            emailVerified: boolean;
            /** @description A company (staff) address managed by AfroTransact IT */
            emailManaged: boolean;
            initials: string;
            /** @description The account's mobile number (E.164) */
            phone: string | null;
            phoneVerified: boolean;
            jobTitle: string | null;
            /** @description Seller and provider organisations with this person's role (read-only) */
            memberships: {
                orgId: string;
                name: string;
                /** @enum {string} */
                kind: "SELLER" | "PROVIDER" | "BOTH";
                status: string;
                roleKey: string;
                roleLabel: string;
                owner: boolean;
                /** @description The organisation this person currently acts for */
                active: boolean;
            }[];
            /** @description Platform (staff) roles (read-only) */
            roles: {
                key: string;
                label: string;
            }[];
        };
        AccountProfileInput: {
            firstName?: string;
            lastName?: string;
            phone?: string;
            jobTitle?: string | null;
        };
        AccountPreferences: {
            /** @description BCP 47 tag, e.g. en-US or fr-CA; null = platform default */
            locale: string | null;
            /** @description IANA zone, e.g. America/Chicago; null = market zone */
            timeZone: string | null;
            /** @enum {string} */
            dateFormat: "AUTO" | "MDY" | "DMY" | "YMD";
            /** @enum {string} */
            numberFormat: "AUTO" | "COMMA_DOT" | "DOT_COMMA" | "SPACE_COMMA";
            /** @enum {string} */
            tableDensity: "COMFORTABLE" | "COMPACT";
        };
        TourProgress: {
            /** @description Namespaced by app, e.g. sc.orders or st.settings */
            tourId: string;
            /** @description Version of the tour text the person last dealt with */
            contentVersion: number;
            /** @enum {string} */
            status: "IN_PROGRESS" | "COMPLETED" | "DISMISSED";
            lastStep: string | null;
            /** Format: date-time */
            updatedAt: string;
        };
        TourProgressList: {
            items: components["schemas"]["TourProgress"][];
            /** @description Platform flag; false means first-time tours never start by themselves */
            autoStartEnabled: boolean;
        };
        TourProgressInput: {
            contentVersion: number;
            /** @enum {string} */
            status: "IN_PROGRESS" | "COMPLETED" | "DISMISSED";
            lastStep?: string | null;
        };
        TourProgressMerge: {
            items: {
                tourId: string;
                contentVersion: number;
                /** @enum {string} */
                status: "IN_PROGRESS" | "COMPLETED" | "DISMISSED";
                lastStep?: string | null;
            }[];
        };
        AlertPreference: {
            /** @enum {string} */
            topic: "seller.orders" | "seller.inventory" | "seller.payouts" | "seller.compliance" | "seller.claims" | "staff.assigned" | "staff.escalations" | "staff.approvals";
            /** @enum {string} */
            channel: "email" | "sms";
            enabled: boolean;
            /** @description Always on (the platform must reach you on this channel) */
            locked: boolean;
        };
        QuietHours: {
            enabled: boolean;
            start: string;
            end: string;
        };
        AlertPreferences: {
            /** @enum {string} */
            audience: "seller" | "staff";
            preferences: components["schemas"]["AlertPreference"][];
            quietHours: components["schemas"]["QuietHours"];
        };
        AlertPreferencesInput: {
            preferences: {
                topic: string;
                /** @enum {string} */
                channel: "email" | "sms";
                enabled: boolean;
            }[];
            quietHours?: components["schemas"]["QuietHours"];
        };
        NotificationPreferences: {
            email: boolean;
            sms: boolean;
            push: boolean;
            marketingOptIn: boolean;
        };
        ServicePolicy: {
            /**
             * @example FLEXIBLE
             * @example MODERATE
             * @example STRICT
             * @example CUSTOM
             */
            kind: string;
            label: string;
            text: string;
        };
        ServiceMember: {
            id: string;
            displayName: string;
        };
        /** @enum {string} */
        ServiceMode: "IN_PERSON" | "AT_HOME";
        ServiceListingArea: {
            baseCity: string;
            baseState: string;
            distanceMiles: number;
            /** @description Metro zone of the base city */
            zone?: string;
            /** @description Cities served, the visitor's first */
            serves: string[];
        };
        ServiceListing: {
            serviceId: string;
            orgId: string;
            name: string;
            providerName: string;
            description: string;
            category: string;
            durationMinutes: number;
            priceFromMinor: number;
            depositMinor: number;
            currency: string;
            modes: components["schemas"]["ServiceMode"][];
            /** @description 0 without reviews (show no rating) */
            rating: number;
            ratingCount: number;
            /**
             * Format: date-time
             * @description UTC instant; format in the visitor's time zone
             */
            nextAvailable: string | null;
            location: string;
            /**
             * @description Comes to you, you go to them, or both. Never online.
             * @enum {string}
             */
            delivery: "AT_CUSTOMER" | "AT_PROVIDER" | "BOTH";
            /** @description The service photo; empty = show the provider monogram */
            imageUrl: string;
            area: components["schemas"]["ServiceListingArea"] | null;
        };
        ServiceSearch: {
            zip: string;
            city: string;
            state: string;
            zone?: string;
            /** @enum {string} */
            coverage: "LOCAL" | "NONE" | "ANY";
            services: components["schemas"]["ServiceListing"][];
            /** @description Miles searched for shops the shopper goes to; 0 = any distance */
            radiusMiles: number;
            /** @description true = the category default, the shopper chose nothing */
            radiusDefault: boolean;
            categories: {
                category: string;
                count: number;
            }[];
        };
        ServiceDetail: {
            id: string;
            orgId: string;
            providerName: string;
            name: string;
            description: string;
            category: string;
            durationMinutes: number;
            priceMinor: number;
            depositMinor: number;
            balanceMinor: number;
            currency: string;
            modes: components["schemas"]["ServiceMode"][];
            addOns: {
                id: string;
                name: string;
                priceMinor: number;
                extraMinutes: number;
            }[];
            policy: components["schemas"]["ServicePolicy"];
            instantBooking: boolean;
            team: components["schemas"]["ServiceMember"][];
        };
        AvailableDay: {
            /** Format: date */
            date: string;
            slots: number;
        };
        AvailableSlot: {
            /** Format: date-time */
            start: string;
            /** Format: date-time */
            end: string;
            memberIds: string[];
        };
        BookingQuote: {
            serviceId: string;
            serviceName: string;
            providerName: string;
            durationMinutes: number;
            priceMinor: number;
            depositNowMinor: number;
            balanceLaterMinor: number;
            currency: string;
            mode: string;
            addOns: string[];
            policy: string;
            policyText: string;
            instantBooking: boolean;
            providerAnswersWithinMinutes: number | null;
        };
        BusinessPage: {
            slug: string;
            /** @enum {string} */
            kind: "SELLER" | "PROVIDER";
            name: string;
            description: string | null;
            /** @description #rrggbb, or null for the platform colour */
            brandColor: string | null;
            logoUrl: string | null;
            contactEmail: string | null;
            /** @description False until the business is approved */
            indexable: boolean;
            /** @description A seller's live products (at most twelve, best match first); empty for providers */
            products: components["schemas"]["ProductSummary"][];
            services: {
                serviceId: string;
                name: string;
                durationMinutes: number;
                /** Format: int64 */
                priceMinor: number;
                currency: string;
            }[];
        };
        /**
         * @description How a seller's storefront (`/b/{slug}`) looks and which sections it has. Stored by the seller service as opaque
         *     JSON (draft and published); gateway-bff validates and sanitises every field on the way in and again on the way out.
         *     Plain text only (line breaks allowed, no HTML); image URLs must be AfroTransact media; links must be https on an allowed host.
         */
        StoreConfig: {
            /** @enum {integer} */
            schemaVersion: 1;
            theme: {
                /** @enum {string} */
                preset: "clean" | "warm-market" | "bold" | "midnight" | "heritage" | "fresh";
                /** @description Accent colour. Null uses the preset. Rejected (422 STORE_ACCENT_LOW_CONTRAST) when text on it, or it on the canvas, fails WCAG AA; the text colour on it is computed, never chosen. */
                accent: string | null;
            };
            hero: {
                /** @enum {string} */
                style: "image" | "colour" | "split";
                tagline: string;
                bannerUrl: string | null;
                /** @description Percent: where the banner stays in view when cropped */
                focalX: number;
                focalY: number;
            };
            announcement: {
                text: string;
                href: string | null;
            };
            grid: {
                /** @enum {integer} */
                columns: 3 | 4;
            };
            /** @description Order and visibility of the optional sections of the organisation's kind. The header and hero are always present, and All products for a seller. */
            sections: {
                /**
                 * @description A seller has announcement, featured, categories, about, policies, reviews; a provider has announcement, about, services, book, schedule, team, reviews. Any other id for the kind is 422.
                 * @enum {string}
                 */
                id: "announcement" | "featured" | "categories" | "about" | "policies" | "reviews" | "services" | "book" | "schedule" | "team";
                enabled: boolean;
            }[];
            /** @description ATINs the seller picked; only the sellable ones are shown */
            featured: string[];
            categories: {
                /** @enum {string} */
                mode: "auto" | "chosen";
                chosen: string[];
            };
            about: {
                heading: string;
                body: string;
                photoUrl: string | null;
            };
            policies: {
                shipping: string;
                returns: string;
            };
            contact: {
                /**
                 * @deprecated
                 * @description Deprecated and ignored: always false. The login email is never shown; customers write to the seller through AfroTransact messages
                 */
                showEmail: boolean;
                /** @description Stored for the seller only. Never on the public page, in search or in structured data; a customer sees it on their order for Pick up and FBA coordination */
                phone: string;
                hours: string;
            };
            pickup: {
                /** @description Show that customers can collect orders, and the ZIP, when the seller has turned pickup on in Settings > Pickup */
                show: boolean;
            };
            social: {
                /**
                 * @description website cannot be chosen any more: a stored one may stay or be removed, and is hidden on the public page until the store has earned it
                 * @enum {string}
                 */
                network: "instagram" | "facebook" | "tiktok" | "x" | "youtube" | "whatsapp" | "website";
                url: string;
            }[];
        };
        StorefrontCategory: {
            name: string;
            count: number;
        };
        StorefrontProducts: {
            hits: components["schemas"]["ProductSummary"][];
            /** Format: int64 */
            total: number;
            page: number;
            size: number;
            pageCount: number;
            categories: components["schemas"]["StorefrontCategory"][];
            prices: {
                value: string;
                label: string;
                count: number;
            }[];
        };
        StorefrontList: {
            items: {
                /** @enum {string} */
                kind: "SELLER" | "PROVIDER";
                slug: string;
                /** Format: date-time */
                publishedAt: string;
            }[];
        };
        /**
         * @description What makes a provider's page bookable, from bookings' public view of the provider: nothing here is invented. Services are in person
         *     (IN_PERSON or AT_HOME): there are no virtual services. `hours` is Monday first in the provider's time zone and EMPTY when no hours are
         *     set (the page then shows no schedule, never "closed"). `area` has no address, base ZIP or coordinates.
         */
        StorefrontProvider: {
            orgId: string;
            timeZone: string;
            location: string;
            instantBooking: boolean;
            policyLabel: string;
            policyText: string;
            services: {
                /** @description Book it with the existing booking flow: GET /v1/services/{id}/days|slots|summary, POST /v1/services/bookings */
                id: string;
                name: string;
                description: string;
                category: string;
                durationMinutes: number;
                /** Format: int64 */
                priceMinor: number;
                /** Format: int64 */
                depositMinor: number;
                currency: string;
                modes: ("IN_PERSON" | "AT_HOME")[];
                /** @description Only AfroTransact media */
                imageUrl: string | null;
            }[];
            hours: {
                /** @enum {string} */
                day: "MONDAY" | "TUESDAY" | "WEDNESDAY" | "THURSDAY" | "FRIDAY" | "SATURDAY" | "SUNDAY";
                ranges: {
                    /** @description HH:mm local */
                    start: string;
                    /** @description HH:mm local, exclusive */
                    end: string;
                }[];
            }[];
            area: {
                baseCity: string;
                baseState: string;
                radiusMiles: number;
                servedCities: string[];
                extraAreas: string[];
            } | null;
            /** @description Team members customers can book */
            team: {
                id: string;
                displayName: string;
            }[];
        };
        /**
         * @description A seller's public storefront: the published settings plus real data, in one response. Only sellable products
         *     appear (in stock, a real photograph, a resolved tax decision). `reviews` is null when the products have no
         *     reviews (never "0 reviews"). Carrier names and fulfilment details are never present.
         */
        Storefront: {
            /**
             * @description A provider's page has `provider` and no products, categories or featured
             * @enum {string}
             */
            kind: "SELLER" | "PROVIDER";
            /** @description Present on a provider's page when bookings could be read */
            provider: components["schemas"]["StorefrontProvider"] | null;
            slug: string;
            name: string;
            logoUrl: string | null;
            /** @description The business description (used when About has no text) */
            description: string | null;
            config: components["schemas"]["StoreConfig"];
            /** @description True for the seller's draft preview */
            preview: boolean;
            /** @description Approved, published and at least one live product; the storefront adds the environment rules */
            indexable: boolean;
            /** @description True only for an approved organisation */
            verified: boolean;
            /** @description Year the organisation joined AfroTransact */
            sellingSinceYear: number | null;
            /**
             * @deprecated
             * @description Always null: a login email is never public
             */
            contactEmail: string | null;
            /** @description Only when the seller shows it AND pickup is on in Settings > Pickup */
            pickup: {
                zip: string;
            } | null;
            categories: components["schemas"]["StorefrontCategory"][];
            featured: components["schemas"]["ProductSummary"][];
            /** @description Backend aggregate over REAL reviews only (a seller: catalog, all published reviews of its products; a provider: bookings, approved reviews). Null unless count is at least 1: never "0 reviews". */
            reviews: {
                average: number;
                count: number;
            } | null;
            products: components["schemas"]["StorefrontProducts"];
        };
        ProviderPage: {
            orgId: string;
            displayName: string;
            timeZone: string;
            location: string;
            policy: components["schemas"]["ServicePolicy"];
            instantBooking: boolean;
            team: components["schemas"]["ServiceMember"][];
            services: components["schemas"]["ServiceDetail"][];
        };
        CancellationQuote: {
            refundSharePercent: number;
            depositMinor: number;
            refundMinor: number;
            keptMinor: number;
            /** @description The balance hold on the card is released */
            releaseHold: boolean;
            policy: string;
            explanation: string;
            currency: string;
        };
        CustomerBooking: {
            id: string;
            reference: string;
            orgId: string;
            /** @description PENDING_PAYMENT, REQUESTED, CONFIRMED, COMPLETED, NO_SHOW, DECLINED, EXPIRED, RESCHEDULE_REQUESTED, RESCHEDULE_PROPOSED, CANCELLED_CUSTOMER, CANCELLED_PROVIDER */
            status: string;
            statusLabel: string;
            startAt: string;
            endAt: string;
            proposedStartAt: string | null;
            location: string;
            notes: string;
            service: {
                serviceId: string;
                name: string;
                durationMinutes: number;
                priceMinor: number;
                depositMinor: number;
                balanceMinor: number;
                currency: string;
                mode: string;
                providerName: string;
                memberName: string;
                addOns: string[];
            };
            policy: components["schemas"]["ServicePolicy"];
            payment: {
                state: string;
                depositCapturedMinor: number;
                refundedMinor: number;
                balanceState: string;
            };
            canCancel: boolean;
            canReschedule: boolean;
            canReview: boolean;
            awaitingPayment: boolean;
        };
        BookingRequest: {
            serviceId: string;
            /** @description Preferred team member; empty = anyone free */
            memberId?: string;
            /**
             * Format: date-time
             * @description A start time from the slots endpoint
             */
            startAt: string;
            mode: components["schemas"]["ServiceMode"];
            addOnIds?: string[];
            /** @description Required for home visits */
            location?: string;
            notes?: string;
        };
        BookingCreated: {
            booking: components["schemas"]["CustomerBooking"];
            /** @description Present when a deposit must be confirmed with Stripe.js / PaymentSheet */
            payment: {
                clientSecret: string;
                publishableKey: string;
            } | null;
        };
        BookingReview: {
            bookingId: string;
            rating: number;
            text: string;
        };
        LolaChatRequest: {
            /** @description From a previous turn's done event; omit to start a conversation */
            sessionId?: string;
            message: string;
            zip?: string;
            language?: string;
        };
        LolaTurn: {
            /**
             * @example user
             * @example assistant
             */
            role: string;
            content: string;
            at: string;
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
                /**
                 * @example {
                 *       "type": "https://developers.afrotransact.com/problems/bff.validation-failed",
                 *       "title": "Validation failed",
                 *       "status": 422,
                 *       "code": "VALIDATION_FAILED",
                 *       "detail": "One or more fields are invalid.",
                 *       "errors": {
                 *         "email": "Enter a valid email address"
                 *       }
                 *     }
                 */
                "application/problem+json": components["schemas"]["Problem"];
            };
        };
        /** @description Requested quantity exceeds available stock (STOCK_LIMIT) or the item is out of stock (OUT_OF_STOCK) */
        StockProblem: {
            headers: {
                [name: string]: unknown;
            };
            content: {
                /**
                 * @example {
                 *       "type": "https://developers.afrotransact.com/problems/bff.stock-limit",
                 *       "title": "Not enough stock",
                 *       "status": 409,
                 *       "code": "STOCK_LIMIT",
                 *       "detail": "Only 3 available — 3 already in your cart.",
                 *       "available": 3,
                 *       "inCart": 3,
                 *       "requested": 4,
                 *       "maxQuantity": 3
                 *     }
                 */
                "application/problem+json": components["schemas"]["StockProblem"];
            };
        };
        /** @description Rate limited */
        TooManyRequests: {
            headers: {
                "Retry-After"?: number;
                [name: string]: unknown;
            };
            content: {
                "application/problem+json": components["schemas"]["Problem"];
            };
        };
        /** @description The updated cart */
        Cart: {
            headers: {
                [name: string]: unknown;
            };
            content: {
                "application/json": components["schemas"]["Cart"];
            };
        };
        /** @description Redirect to identity /oauth2/authorize (authorization code + PKCE S256, state, nonce) */
        AuthorizeRedirect: {
            headers: {
                Location?: string;
                [name: string]: unknown;
            };
            content?: never;
        };
    };
    parameters: {
        Atin: components["schemas"]["Atin"];
        LineId: string;
        SavedId: string;
        BookingId: string;
        ServiceId: string;
        /** @description Makes retries safe (the same key replays the same result); derived per customer and minute when omitted. */
        OptionalIdempotencyKey: string;
        /** @description Where to return after sign-in: a path on the storefront, or an absolute URL on Seller Center's or the staff console's origin (sign-in then completes on that app's own callback). Any other absolute or protocol-relative URL is replaced by the storefront home page. */
        ReturnTo: string;
    };
    requestBodies: never;
    headers: never;
    pathItems: never;
}
export type $defs = Record<string, never>;
export interface operations {
    getMaintenance: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Maintenance status */
            200: {
                headers: {
                    /** @example no-store */
                    "Cache-Control"?: string;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["MaintenanceStatus"];
                };
            };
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
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PictureRules"];
                };
            };
        };
    };
    getSiteConfig: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Current configuration */
            200: {
                headers: {
                    ETag?: string;
                    /** @example public, max-age=60, stale-while-revalidate=600 */
                    "Cache-Control"?: string;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SiteConfig"];
                };
            };
            /** @description Not modified */
            304: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    getHome: {
        parameters: {
            query?: {
                /** @description Language of department and community labels (default: Accept-Language, then en). */
                locale?: "en" | "fr" | "es" | "ar" | "yo";
                /** @description Staff session only: include `debug`. Ignored (no field) for everyone else. */
                debug?: boolean;
                /** @description Staff session only: replay a variety seed (`debug.seed` of an earlier view). */
                seed?: string;
            };
            header?: {
                /** @description Opaque first-party visitor id (cookie `at_vid`, set by the storefront). Absent: the page is the deterministic default. */
                "X-Visitor-Id"?: string;
                /** @description Opaque id of the current visit (cookie `at_visit`, 30 minute sliding expiry, new on a new visit). Part of the variety seed. */
                "X-Visit-Window"?: string;
                /** @description Guests: comma separated item keys (`Home.visit.seen`) of the last few home loads, kept in a first-party cookie. Signed-in shoppers: ignored, the server remembers. */
                "X-Home-Seen"?: string;
                /** @description Additive (S425): comma separated ATINs the visitor already has in Recently viewed and in the cart. Discovery modules leave them out. Read from the request only, never stored or logged: guest history stays in the browser. */
                "X-Home-Exclude"?: string;
                /** @description Experiment variant assigned by the Worker cookie; part of the shared cache key. */
                "X-Home-Variant"?: string;
                /** @description Set by the Worker for known crawlers and for noindex variants: deterministic page, no randomness. */
                "X-Crawler"?: boolean;
            };
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Placements */
            200: {
                headers: {
                    /** @description `private, no-store` for visitors; `public, max-age=60, stale-while-revalidate=300` for crawlers. */
                    "Cache-Control"?: string;
                    Vary?: string;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Home"];
                };
            };
        };
    };
    recordHomeModuleEvent: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    /** @example department-tiles */
                    module: string;
                    /** @enum {string} */
                    event: "impression" | "click";
                    position?: number;
                    variant?: string;
                    /** @enum {string} */
                    target?: "product" | "department" | "community" | "service" | "other";
                };
            };
        };
        responses: {
            /** @description Counted */
            202: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            422: components["responses"]["ValidationProblem"];
        };
    };
    getSiteNavigation: {
        parameters: {
            query?: {
                locale?: "en" | "fr" | "es" | "ar" | "yo";
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Navigation */
            200: {
                headers: {
                    /** @example public, max-age=60, stale-while-revalidate=300 */
                    "Cache-Control"?: string;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SiteNavigation"];
                };
            };
        };
    };
    listSiteDepartments: {
        parameters: {
            query?: {
                locale?: "en" | "fr" | "es" | "ar" | "yo";
                includeEmpty?: boolean;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Departments */
            200: {
                headers: {
                    /** @example public, max-age=60, stale-while-revalidate=300 */
                    "Cache-Control"?: string;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        departments: components["schemas"]["SiteDepartment"][];
                        /** Format: date-time */
                        generatedAt: string;
                    };
                };
            };
        };
    };
    listSiteCommunities: {
        parameters: {
            query?: {
                locale?: "en" | "fr" | "es" | "ar" | "yo";
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Communities */
            200: {
                headers: {
                    /** @example public, max-age=60, stale-while-revalidate=300 */
                    "Cache-Control"?: string;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        communities: components["schemas"]["SiteCommunity"][];
                        /** Format: date-time */
                        generatedAt: string;
                    };
                };
            };
        };
    };
    getSiteCommunity: {
        parameters: {
            query?: {
                locale?: "en" | "fr" | "es" | "ar" | "yo";
            };
            header?: never;
            path: {
                slug: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Visible community */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        community: components["schemas"]["SiteCommunity"];
                        /** @description True when the requested slug is the canonical key; false means redirect to community.key. */
                        canonical: boolean;
                    };
                };
            };
            404: components["responses"]["Problem"];
        };
    };
    getSiteSitemapSources: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Entries */
            200: {
                headers: {
                    /** @example public, max-age=300 */
                    "Cache-Control"?: string;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        departments: components["schemas"]["SitemapEntry"][];
                        communities: components["schemas"]["SitemapEntry"][];
                    };
                };
            };
        };
    };
    getRecentlyViewed: {
        parameters: {
            query: {
                /** @description Comma separated ATINs (product or variant), most recent first; at most 20 are used. */
                atins: string;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Cards */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        items: components["schemas"]["ProductSummary"][];
                        fill?: components["schemas"]["RailFill"];
                    };
                };
            };
        };
    };
    recordHomeAdEvent: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    /** @example plc_home_brand_demo */
                    placementId: string;
                    /** @enum {string} */
                    event: "impression" | "click";
                };
            };
        };
        responses: {
            /** @description Counted */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            400: components["responses"]["Problem"];
        };
    };
    subscribeNewsletter: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["NewsletterRequest"];
            };
        };
        responses: {
            /** @description Confirmation email sent */
            202: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["NewsletterResponse"];
                };
            };
            422: components["responses"]["ValidationProblem"];
            429: components["responses"]["TooManyRequests"];
        };
    };
    listLegalDocuments: {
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
                    /** @example public, max-age=60 */
                    "Cache-Control"?: string;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["LegalIndex"];
                };
            };
            503: components["responses"]["Problem"];
        };
    };
    getLegalDocument: {
        parameters: {
            query?: {
                /**
                 * @description An archived or the current version
                 * @example 3.1
                 */
                version?: string;
                locale?: string;
            };
            header?: never;
            path: {
                /** @example sms-terms */
                key: components["schemas"]["LegalDocumentKey"];
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description The document */
            200: {
                headers: {
                    /** @example public, max-age=60 */
                    "Cache-Control"?: string;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["LegalPage"];
                };
            };
            404: components["responses"]["Problem"];
        };
    };
    listHelpArticles: {
        parameters: {
            query?: {
                topic?: components["schemas"]["HelpTopicKey"];
                /** @description Matches titles, summaries and section text */
                q?: string;
                /** @description The previous page's nextCursor */
                cursor?: string;
                limit?: number;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description One page of articles and the topics with published articles */
            200: {
                headers: {
                    /** @example public, max-age=60 */
                    "Cache-Control"?: string;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HelpArticlePage"];
                };
            };
            422: components["responses"]["Problem"];
        };
    };
    getHelpArticle: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                /** @example shipping */
                slug: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description The page */
            200: {
                headers: {
                    /** @example public, max-age=60 */
                    "Cache-Control"?: string;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HelpArticle"];
                };
            };
            404: components["responses"]["Problem"];
        };
    };
    getCookiePolicy: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Categories in display order and every cookie we use */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["CookiePolicy"];
                };
            };
        };
    };
    recordConsent: {
        parameters: {
            query?: never;
            header?: {
                "Sec-GPC"?: "1";
            };
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ConsentRequest"];
            };
        };
        responses: {
            /** @description Stored decision after normalisation */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ConsentRecord"];
                };
            };
            422: components["responses"]["ValidationProblem"];
            429: components["responses"]["TooManyRequests"];
        };
    };
    submitPrivacyRequest: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["PrivacyRequest"];
            };
        };
        responses: {
            /** @description Request received */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PrivacyRequestReceipt"];
                };
            };
            422: components["responses"]["ValidationProblem"];
            429: components["responses"]["TooManyRequests"];
        };
    };
    getDeliveryCoverage: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Delivery coverage */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["DeliveryCoverage"];
                };
            };
        };
    };
    getDeliveryLocation: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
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
                    "application/json": components["schemas"]["DeliveryLocation"];
                };
            };
        };
    };
    setDeliveryLocation: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    zip: string;
                } | {
                    lat: number;
                    lon: number;
                } | {
                    suggestionId: string;
                    sessionToken?: string;
                };
            };
        };
        responses: {
            /** @description Updated location */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["DeliveryLocation"];
                };
            };
            422: components["responses"]["ValidationProblem"];
        };
    };
    notifyWhenAvailable: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    email: string;
                    name?: string;
                    source?: string;
                };
            };
        };
        responses: {
            /** @description Saved */
            202: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        saved?: boolean;
                    };
                };
            };
            422: components["responses"]["ValidationProblem"];
            429: components["responses"]["TooManyRequests"];
        };
    };
    suggestAddresses: {
        parameters: {
            query: {
                q: string;
                /** @description ISO 3166-1 alpha-2 country; default: the market's (US) */
                country?: string;
                /** @description Session token of the previous answer of this address entry (omit on the first keystroke) */
                sessionToken?: string;
                /** @description `place` is the deliver-to picker: up to 4 cities (`label` the city, `secondary` its state, so "Georgetown, TX" and "Georgetown, KY" are told apart), then streets (`label` the street line, `secondary` "City, ST"); a five-digit ZIP answers its city. The ZIP is never the label. Omitted: street addresses and ZIP codes. */
                kind?: "place";
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Up to 5 suggestions (6 for `kind=place`) and the session token */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AddressSuggestions"];
                };
            };
            422: components["responses"]["ValidationProblem"];
            429: components["responses"]["TooManyRequests"];
        };
    };
    resolveAddressSuggestion: {
        parameters: {
            query?: {
                /** @description The session token of the suggestions */
                sessionToken?: string;
            };
            header?: never;
            path: {
                /** @description Suggestion id (g:…, o:…, f:…) */
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Street, unit, city, state, ZIP, country and coordinates */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PostalAddress"];
                };
            };
            404: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            429: components["responses"]["TooManyRequests"];
        };
    };
    search: {
        parameters: {
            query?: {
                q?: string;
                department?: string;
                community?: string;
                fulfilment?: components["schemas"]["Fulfilment"];
                sellerKind?: components["schemas"]["SellerKind"];
                minRating?: number;
                price?: components["schemas"]["PriceBucket"];
                /** @description Delivery within N business days to the deliver-to ZIP */
                maxDays?: number;
                sort?: components["schemas"]["SearchSort"];
                page?: number;
                size?: number;
                /** @description Blend sponsored products into the page (results pages). Send false for machine-made queries. */
                ads?: boolean;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description One page of results */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SearchPage"];
                };
            };
            400: components["responses"]["Problem"];
            502: components["responses"]["Problem"];
        };
    };
    recordSearchClick: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["SearchClickRequest"];
            };
        };
        responses: {
            /** @description Recorded, or recognised as a duplicate */
            202: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SearchClickResult"];
                };
            };
            400: components["responses"]["Problem"];
            422: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    suggest: {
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
            /** @description Suggestions */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Suggestions"];
                };
            };
        };
    };
    getProduct: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                atin: components["parameters"]["Atin"];
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Product detail */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProductDetail"];
                };
            };
            404: components["responses"]["Problem"];
        };
    };
    createStockAlert: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                atin: components["parameters"]["Atin"];
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["StockAlertRequest"];
            };
        };
        responses: {
            /** @description Subscribed */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StockAlert"];
                };
            };
            404: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            429: components["responses"]["TooManyRequests"];
            503: components["responses"]["Problem"];
        };
    };
    listProductReviews: {
        parameters: {
            query?: {
                sort?: "recent" | "highest" | "lowest";
                /** @description Only reviews with this rating */
                stars?: number;
                page?: number;
                size?: number;
            };
            header?: never;
            path: {
                atin: components["parameters"]["Atin"];
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description One page of reviews and the rating */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProductReviewsPage"];
                };
            };
            404: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
        };
    };
    writeProductReview: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                atin: components["parameters"]["Atin"];
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ReviewInput"];
            };
        };
        responses: {
            /** @description The review */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["OwnReview"];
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
    getMyProductReview: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                atin: components["parameters"]["Atin"];
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description My standing with the product */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["MyReview"];
                };
            };
            401: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    editMyProductReview: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                atin: components["parameters"]["Atin"];
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ReviewInput"];
            };
        };
        responses: {
            /** @description The updated review */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["OwnReview"];
                };
            };
            401: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
        };
    };
    deleteMyProductReview: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                atin: components["parameters"]["Atin"];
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
            404: components["responses"]["Problem"];
        };
    };
    reportReview: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                reviewId: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ReviewReportRequest"];
            };
        };
        responses: {
            /** @description Already reported */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ReviewReportResult"];
                };
            };
            /** @description Reported */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ReviewReportResult"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            429: components["responses"]["TooManyRequests"];
        };
    };
    requestReviewPhotoUpload: {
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
                    /** Format: int64 */
                    size: number;
                };
            };
        };
        responses: {
            /** @description Upload instructions */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ResumeUpload"];
                };
            };
            401: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            429: components["responses"]["TooManyRequests"];
        };
    };
    completeReviewPhotoUpload: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                assetId: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description The photo */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ReviewPhotoAsset"];
                };
            };
            401: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            429: components["responses"]["TooManyRequests"];
        };
    };
    getCart: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: components["responses"]["Cart"];
        };
    };
    addToCart: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["AddToCartRequest"];
            };
        };
        responses: {
            200: components["responses"]["Cart"];
            404: components["responses"]["Problem"];
            409: components["responses"]["StockProblem"];
            422: components["responses"]["ValidationProblem"];
        };
    };
    removeCartLine: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                lineId: components["parameters"]["LineId"];
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: components["responses"]["Cart"];
            404: components["responses"]["Problem"];
        };
    };
    updateCartLine: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                lineId: components["parameters"]["LineId"];
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["UpdateCartLineRequest"];
            };
        };
        responses: {
            200: components["responses"]["Cart"];
            404: components["responses"]["Problem"];
            409: components["responses"]["StockProblem"];
            422: components["responses"]["ValidationProblem"];
        };
    };
    selectAllCartLines: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    selected: boolean;
                };
            };
        };
        responses: {
            200: components["responses"]["Cart"];
        };
    };
    saveForLater: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                lineId: components["parameters"]["LineId"];
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: components["responses"]["Cart"];
            404: components["responses"]["Problem"];
        };
    };
    moveToCart: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                savedId: components["parameters"]["SavedId"];
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: components["responses"]["Cart"];
            404: components["responses"]["Problem"];
            409: components["responses"]["StockProblem"];
        };
    };
    removeSaved: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                savedId: components["parameters"]["SavedId"];
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: components["responses"]["Cart"];
            404: components["responses"]["Problem"];
        };
    };
    getMe: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Session principal and account menu counts */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Me"];
                };
            };
        };
    };
    getSessionPolicy: {
        parameters: {
            query?: never;
            header?: {
                /** @description Bearer callers only. `driver` for the driver app; omitted or anything else is the customer app. */
                "X-App"?: "customer" | "driver";
            };
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description The policy in force */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SessionPolicy"];
                };
            };
            401: components["responses"]["Problem"];
        };
    };
    reportSessionActivity: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Recorded */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            401: components["responses"]["Problem"];
        };
    };
    startHostedLogin: {
        parameters: {
            query?: {
                /** @description Where to return after sign-in: a path on the storefront, or an absolute URL on Seller Center's or the staff console's origin (sign-in then completes on that app's own callback). Any other absolute or protocol-relative URL is replaced by the storefront home page. */
                returnTo?: components["parameters"]["ReturnTo"];
                /** @description OIDC prompt. `create` opens identity's sign-up page ("Create account"); `login` asks to sign in again. */
                prompt?: "login" | "create";
                /** @description Email to prefill on identity's pages (OIDC login_hint). */
                login_hint?: string;
                /** @description Organisation invitation token from an invite link; the account created on identity's sign-up page joins the organisation without an email code. */
                invitation?: string;
                /** @description Referral code from a friend's share link (S322); identity's sign-up page shows it filled in, and both are rewarded after the new customer's first delivered order. */
                referral?: string;
                /**
                 * @description Entry point the person came from (S286). `sell` ("Start selling") and `provide` ("Offer your services")
                 *     brand identity's sign-up page for it ("Create your account to start selling") and add the seller or
                 *     provider applicant role to the account it creates. Other values are dropped.
                 */
                intent?: "sell" | "provide";
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            302: components["responses"]["AuthorizeRedirect"];
        };
    };
    startSocialLogin: {
        parameters: {
            query?: {
                /** @description Where to return after sign-in: a path on the storefront, or an absolute URL on Seller Center's or the staff console's origin (sign-in then completes on that app's own callback). Any other absolute or protocol-relative URL is replaced by the storefront home page. */
                returnTo?: components["parameters"]["ReturnTo"];
            };
            header?: never;
            path: {
                provider: components["schemas"]["IdentityProviderId"];
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            302: components["responses"]["AuthorizeRedirect"];
            404: components["responses"]["Problem"];
        };
    };
    completeLogin: {
        parameters: {
            query: {
                code: string;
                state: string;
                error?: string;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Signed in; redirect to the original returnTo on the app that started sign-in (or the storefront's /signin?error=… on failure) */
            302: {
                headers: {
                    Location?: string;
                    /** @description at_session=…; HttpOnly; Secure; SameSite=Lax; Path=/ */
                    "Set-Cookie"?: string;
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    nativePasswordSignIn: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["NativePasswordRequest"];
            };
        };
        responses: {
            /** @description Second factor needed, or signed in */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["NativeSignInResult"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            422: components["responses"]["Problem"];
            429: components["responses"]["Problem"];
        };
    };
    nativeSendSmsCode: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["NativeSmsRequest"];
            };
        };
        responses: {
            /** @description Code sent */
            202: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        /**
                         * @description Masked phone
                         * @example •••• 0142
                         */
                        sentTo?: string;
                        /** Format: date-time */
                        expiresAt?: string;
                    };
                };
            };
            410: components["responses"]["Problem"];
            429: components["responses"]["Problem"];
        };
    };
    nativeVerifySecondFactor: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["NativeVerifyRequest"];
            };
        };
        responses: {
            /** @description Signed in */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["NativeSignInResult"];
                };
            };
            410: components["responses"]["Problem"];
            422: components["responses"]["Problem"];
            429: components["responses"]["Problem"];
        };
    };
    nativeSendEmailCode: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["NativeChallengeRequest"];
            };
        };
        responses: {
            /** @description Code sent */
            202: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["NativeCodeSent"];
                };
            };
            410: components["responses"]["Problem"];
            422: components["responses"]["Problem"];
            429: components["responses"]["Problem"];
        };
    };
    nativeEnrolTotp: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["NativeChallengeRequest"];
            };
        };
        responses: {
            /** @description Secret and otpauth URI (render as a QR code) */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["TotpSetup"];
                };
            };
            410: components["responses"]["Problem"];
            429: components["responses"]["Problem"];
        };
    };
    nativeConfirmEnrolTotp: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["NativeEnrolConfirmRequest"];
            };
        };
        responses: {
            /** @description Signed in (`recoveryCodes` are shown once) */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["NativeSignInResult"];
                };
            };
            410: components["responses"]["Problem"];
            422: components["responses"]["Problem"];
            429: components["responses"]["Problem"];
        };
    };
    nativeEnrolEmail: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["NativeChallengeRequest"];
            };
        };
        responses: {
            /** @description Code sent */
            202: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["NativeCodeSent"];
                };
            };
            410: components["responses"]["Problem"];
            422: components["responses"]["Problem"];
            429: components["responses"]["Problem"];
        };
    };
    nativeConfirmEnrolEmail: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["NativeEnrolConfirmRequest"];
            };
        };
        responses: {
            /** @description Signed in (`recoveryCodes` are shown once) */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["NativeSignInResult"];
                };
            };
            410: components["responses"]["Problem"];
            422: components["responses"]["Problem"];
            429: components["responses"]["Problem"];
        };
    };
    signOut: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: {
            content: {
                "application/json": components["schemas"]["SignOutRequest"];
            };
        };
        responses: {
            /** @description Signed out */
            200: {
                headers: {
                    "Set-Cookie"?: string;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SignOutResult"];
                };
            };
        };
    };
    signedOut: {
        parameters: {
            query?: {
                /** @description The path on the app to come back to (a relative path; anything else is ignored). */
                state?: string;
            };
            header?: never;
            path: {
                app: "storefront" | "seller-center" | "staff-console";
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description To the storefront page with `signedOut=1`, or to identity's sign-in for Seller Center and the staff console */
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
    listAddresses: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Saved addresses */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AddressPage"];
                };
            };
            401: components["responses"]["Problem"];
        };
    };
    createAddress: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["AddressInput"];
            };
        };
        responses: {
            /** @description Created */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Address"];
                };
            };
            401: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
        };
    };
    deleteAddress: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                addressId: string;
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
            404: components["responses"]["Problem"];
        };
    };
    updateAddress: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                addressId: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["AddressInput"];
            };
        };
        responses: {
            /** @description Updated */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Address"];
                };
            };
            401: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
        };
    };
    setDefaultAddress: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                addressId: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Now the default */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Address"];
                };
            };
            401: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
        };
    };
    startPhoneVerification: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Code sent */
            202: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PhoneCodeSent"];
                };
            };
            401: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            422: components["responses"]["Problem"];
            429: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    confirmPhoneVerification: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    code: string;
                };
            };
        };
        responses: {
            /** @description Verified */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PhoneVerification"];
                };
            };
            401: components["responses"]["Problem"];
            410: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            429: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    listPaymentMethods: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Payment methods */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PaymentMethodPage"];
                };
            };
            401: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    createSetupIntent: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: {
            content: {
                "application/json": {
                    types?: ("card" | "us_bank_account" | "cashapp" | "link")[];
                };
            };
        };
        responses: {
            /** @description SetupIntent */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        clientSecret: string;
                        publishableKey: string;
                    };
                };
            };
            401: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            503: components["responses"]["Problem"];
        };
    };
    deletePaymentMethod: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                paymentMethodId: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Detached */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            401: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    listOrders: {
        parameters: {
            query?: {
                cursor?: string;
                limit?: number;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Orders, newest first */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["OrderPage"];
                };
            };
            401: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            503: components["responses"]["Problem"];
        };
    };
    cancelShipment: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                orderNumber: string;
                shipmentId: string;
            };
            cookie?: never;
        };
        requestBody?: {
            content: {
                "application/json": {
                    reason?: string;
                };
            };
        };
        responses: {
            /** @description Updated order */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["OrderSummary"];
                };
            };
            401: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
        };
    };
    listStockAlerts: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Alerts */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        items: components["schemas"]["StockAlertItem"][];
                    };
                };
            };
            401: components["responses"]["Problem"];
        };
    };
    removeStockAlert: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                atin: components["parameters"]["Atin"];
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
            404: components["responses"]["Problem"];
        };
    };
    listRunLocations: {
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
                    "application/json": {
                        items: components["schemas"]["RunLocation"][];
                    };
                };
            };
            503: components["responses"]["Problem"];
        };
    };
    getRunLocation: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                slug: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Location page */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["RunLocationPage"];
                };
            };
            404: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    countRunLocationVisit: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                slug: string;
            };
            cookie?: never;
        };
        requestBody?: {
            content: {
                "application/json": components["schemas"]["RunVisitRequest"];
            };
        };
        responses: {
            /** @description Counted, or nothing to count */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            404: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            429: components["responses"]["TooManyRequests"];
            503: components["responses"]["Problem"];
        };
    };
    subscribeRunAlerts: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    /** Format: uuid */
                    locationId: string;
                    /** Format: email */
                    email: string;
                    /**
                     * @description Where the sign-up happened, kept on the consent record (default storefront)
                     * @example location-page
                     */
                    source?: string;
                    /**
                     * @description utm_source the visitor arrived with; counted as a sign-up of that source once confirmed
                     * @example whatsapp
                     */
                    utmSource?: string;
                    /** @example social */
                    utmMedium?: string;
                    utmCampaign?: string;
                };
            };
        };
        responses: {
            /** @description Accepted; the confirmation link is on its way */
            202: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        /** @enum {string} */
                        status: "CONFIRMATION_SENT";
                    };
                };
            };
            422: components["responses"]["ValidationProblem"];
            429: components["responses"]["TooManyRequests"];
            503: components["responses"]["Problem"];
        };
    };
    confirmRunAlerts: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    token: string;
                };
            };
        };
        responses: {
            /** @description Confirmed */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["RunSubscription"];
                };
            };
            422: components["responses"]["ValidationProblem"];
            429: components["responses"]["TooManyRequests"];
            503: components["responses"]["Problem"];
        };
    };
    unsubscribeRunAlerts: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    token: string;
                    channels?: components["schemas"]["RunChannel"][];
                };
            };
        };
        responses: {
            /** @description Withdrawn */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["RunSubscription"];
                };
            };
            422: components["responses"]["ValidationProblem"];
            429: components["responses"]["TooManyRequests"];
            503: components["responses"]["Problem"];
        };
    };
    listMyRunSubscriptions: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Subscriptions */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        items: components["schemas"]["RunSubscription"][];
                    };
                };
            };
            401: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    subscribeMyRunAlerts: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    /** Format: uuid */
                    locationId: string;
                    channels: components["schemas"]["RunChannel"][];
                    /** @example account */
                    source?: string;
                    /**
                     * @description utm_source the shopper arrived with (counted as a sign-up)
                     * @example whatsapp
                     */
                    utmSource?: string;
                    /** @example social */
                    utmMedium?: string;
                    utmCampaign?: string;
                };
            };
        };
        responses: {
            /** @description Subscription */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["RunSubscription"];
                };
            };
            401: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            503: components["responses"]["Problem"];
        };
    };
    unsubscribeMyRunAlerts: {
        parameters: {
            query?: {
                channel?: components["schemas"]["RunChannel"][];
            };
            header?: never;
            path: {
                locationId: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Subscription with the withdrawals recorded */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["RunSubscription"];
                };
            };
            401: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            503: components["responses"]["Problem"];
        };
    };
    listRunAdvertorials: {
        parameters: {
            query?: {
                zip?: string;
                lat?: number;
                lng?: number;
                country?: string;
                region?: string;
                city?: string;
                /** @description An anonymous id the storefront keeps per browser, so A/B variants stay stable */
                visitor?: string;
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
                    "Cache-Control"?: string;
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        items: components["schemas"]["RunAdvertorial"][];
                    };
                };
            };
            422: components["responses"]["ValidationProblem"];
            503: components["responses"]["Problem"];
        };
    };
    recordRunAdvertorialEvent: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                advertorialId: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    /** @enum {string} */
                    type: "VIEW" | "CLICK";
                    /** @description The anonymous id the storefront keeps per browser (the one that keeps A/B variants stable) */
                    visitor?: string;
                };
            };
        };
        responses: {
            /** @description Counted */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            404: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            429: components["responses"]["TooManyRequests"];
            503: components["responses"]["Problem"];
        };
    };
    getAccountCredit: {
        parameters: {
            query?: {
                /** @description Entries older than this */
                before?: string;
                limit?: number;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Balance and a page of history */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["CreditAccount"];
                };
            };
            401: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            503: components["responses"]["Problem"];
        };
    };
    getAccountReferral: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description The referral page */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AccountReferral"];
                };
            };
            401: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    getMembershipOffer: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Tiers */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["MembershipOffer"];
                };
            };
            503: components["responses"]["Problem"];
        };
    };
    getAccountMembership: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description My membership (`member` false and `membership` null when I am not a member) */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["MembershipAccount"];
                };
            };
            401: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    changeAccountMembership: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": string;
            };
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["MembershipPlanRequest"];
            };
        };
        responses: {
            /** @description Changed or scheduled */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["MembershipAccount"];
                };
            };
            401: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            503: components["responses"]["Problem"];
        };
    };
    joinAccountMembership: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": string;
            };
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["MembershipPlanRequest"];
            };
        };
        responses: {
            /** @description Joined */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["MembershipAccount"];
                };
            };
            401: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            503: components["responses"]["Problem"];
        };
    };
    cancelAccountMembership: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: {
            content: {
                "application/json": components["schemas"]["MembershipCancelRequest"];
            };
        };
        responses: {
            /** @description Canceled */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["MembershipAccount"];
                };
            };
            401: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    resumeAccountMembership: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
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
                    "application/json": components["schemas"]["MembershipAccount"];
                };
            };
            401: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    listAccountMembershipBenefits: {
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
            /** @description Benefits used */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["MembershipBenefitUsePage"];
                };
            };
            401: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    getCartMembershipSavings: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Savings */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["MembershipSavings"];
                };
            };
            401: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    getGiftCardConfig: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Limits and terms */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["GiftCardConfig"];
                };
            };
            401: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    listMyGiftCards: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description My gift cards */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["GiftCardPage"];
                };
            };
            401: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    buyGiftCard: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": string;
            };
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["GiftCardPurchaseRequest"];
            };
        };
        responses: {
            /** @description Card created, payment pending */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["GiftCardPurchase"];
                };
            };
            401: components["responses"]["Problem"];
            402: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            503: components["responses"]["Problem"];
        };
    };
    confirmGiftCard: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                giftCardId: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description The card (ACTIVE once paid) */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["GiftCard"];
                };
            };
            401: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    redeemGiftCard: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["GiftCardRedeemRequest"];
            };
        };
        responses: {
            /** @description Redeemed */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["GiftCardRedemption"];
                };
            };
            401: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            429: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    listMyDeliveryQuotes: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description My requests */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        items: components["schemas"]["DeliveryQuoteRequest"][];
                    };
                };
            };
            401: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    requestDeliveryQuote: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["DeliveryQuoteRequestBody"];
            };
        };
        responses: {
            /** @description The request (new or the existing one) */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["DeliveryQuoteRequest"];
                };
            };
            401: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            429: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    getMyDeliveryQuote: {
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
                    "application/json": components["schemas"]["DeliveryQuoteRequest"];
                };
            };
            401: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    getCheckoutTaxEstimate: {
        parameters: {
            query?: {
                zip?: string;
                /** @description Per-package delivery option keys, as for the summary. */
                packageDelivery?: string[];
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description The estimate (or why there is none) */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["CartTaxEstimate"];
                };
            };
            422: components["responses"]["ValidationProblem"];
            503: components["responses"]["Problem"];
        };
    };
    getCheckoutSummary: {
        parameters: {
            query?: {
                addressId?: string;
                /**
                 * @description Per-package delivery option keys for shipping and estimated tax (repeat the parameter or comma-separate
                 *     entries). Each value is `packageId:optionKey` (for example `pkg_1:ground,pkg_2:pickup`).
                 */
                packageDelivery?: string[];
                /** @description Optional coupon to price against the cart (offers validate; does not redeem until place order). */
                couponCode?: string;
                /** @description Optional delivery quote id when checking out quoted items directly without cart lines. */
                quoteId?: string;
            };
            header?: never;
            path?: never;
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
                    "application/json": components["schemas"]["CheckoutSummary"];
                };
            };
            401: components["responses"]["Problem"];
            409: components["responses"]["StockProblem"];
            503: components["responses"]["Problem"];
        };
    };
    setPreorderFulfilment: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    windowId: string;
                    /** @enum {string} */
                    fulfilment: "DOOR" | "PICKUP";
                };
            };
        };
        responses: {
            200: components["responses"]["Cart"];
            404: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            503: components["responses"]["Problem"];
        };
    };
    resolvePreorder: {
        parameters: {
            query?: {
                /** @description ISO 3166-1 alpha-2 (default the market) */
                country?: string;
                /** @description State / region code */
                region?: string;
                city?: string;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Resolution */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PreorderResolution"];
                };
            };
            422: components["responses"]["ValidationProblem"];
            503: components["responses"]["Problem"];
        };
    };
    listOpenPreorders: {
        parameters: {
            query?: never;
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
                    "application/json": {
                        windows: components["schemas"]["PreorderListItem"][];
                        placements: components["schemas"]["PreorderPlacements"];
                    };
                };
            };
            503: components["responses"]["Problem"];
        };
    };
    joinPreorderWaitlist: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    /** Format: email */
                    email: string;
                    place?: components["schemas"]["PreorderPlace"];
                };
            };
        };
        responses: {
            /** @description Accepted */
            202: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        /** @enum {string} */
                        status: "subscribed";
                        /** @example Lubbock */
                        city: string;
                        /** @example US/TX/Lubbock */
                        area?: string;
                    };
                };
            };
            422: components["responses"]["ValidationProblem"];
            429: components["responses"]["TooManyRequests"];
            503: components["responses"]["Problem"];
        };
    };
    leavePreorderWaitlist: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    token: string;
                };
            };
        };
        responses: {
            /** @description Off the waitlist */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        /** @enum {string} */
                        status: "unsubscribed";
                    };
                };
            };
            422: components["responses"]["ValidationProblem"];
            429: components["responses"]["TooManyRequests"];
            503: components["responses"]["Problem"];
        };
    };
    placeOrder: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": string;
            };
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["PlaceOrderRequest"];
            };
        };
        responses: {
            /** @description Order placed */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["OrderConfirmation"];
                };
            };
            /** @description Further action required (3-D Secure); confirm with Stripe.js and poll the order */
            202: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["OrderConfirmation"];
                };
            };
            401: components["responses"]["Problem"];
            402: components["responses"]["Problem"];
            /**
             * @description `STOCK_LIMIT` / `STOCK_CHANGED` (a stock problem), `IDEMPOTENCY_CONFLICT`, or `CHECKOUT_TOTAL_CHANGED`: the
             *     order would cost more than the total the shopper saw (tax, delivery, coupon or a price changed since), so
             *     nothing was charged. The problem carries the new numbers and a fresh `taxQuoteId`; the storefront shows the
             *     new total and asks the shopper to confirm, then places the order again with a NEW Idempotency-Key.
             */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/problem+json": components["schemas"]["StockProblem"] | components["schemas"]["TotalChangedProblem"];
                };
            };
            422: components["responses"]["ValidationProblem"];
            503: components["responses"]["Problem"];
        };
    };
    setDefaultPaymentMethod: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                paymentMethodId: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Now the default */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PaymentMethod"];
                };
            };
            401: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    createPaymentSheetKeys: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Keys */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PaymentSheetKeys"];
                };
            };
            401: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    getOrder: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                orderNumber: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Order */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["OrderDetail"];
                };
            };
            401: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    trackOrder: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                orderNumber: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Tracking */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["OrderTracking"];
                };
            };
            401: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    getSecurity: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Overview */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SecurityOverview"];
                };
            };
            401: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    changePassword: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    currentPassword?: string;
                    newPassword: string;
                };
            };
        };
        responses: {
            /** @description Changed */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            401: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            429: components["responses"]["TooManyRequests"];
            503: components["responses"]["Problem"];
        };
    };
    startTotp: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Secret */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["TotpSetup"];
                };
            };
            401: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    disableTotp: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["PasswordConfirmation"];
            };
        };
        responses: {
            /** @description Off */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            429: components["responses"]["TooManyRequests"];
            503: components["responses"]["Problem"];
        };
    };
    confirmTotp: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["CodeInput"];
            };
        };
        responses: {
            /** @description On */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["RecoveryCodes"];
                };
            };
            401: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            429: components["responses"]["TooManyRequests"];
            503: components["responses"]["Problem"];
        };
    };
    startSmsMfa: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Code sent */
            202: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        /** Format: date-time */
                        codeExpiresAt: string | null;
                    };
                };
            };
            401: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            429: components["responses"]["TooManyRequests"];
            503: components["responses"]["Problem"];
        };
    };
    disableSmsMfa: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["PasswordConfirmation"];
            };
        };
        responses: {
            /** @description Off */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            429: components["responses"]["TooManyRequests"];
            503: components["responses"]["Problem"];
        };
    };
    confirmSmsMfa: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["CodeInput"];
            };
        };
        responses: {
            /** @description On */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["RecoveryCodes"];
                };
            };
            401: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            429: components["responses"]["TooManyRequests"];
            503: components["responses"]["Problem"];
        };
    };
    startEmailMfa: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Code sent */
            202: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        /** Format: date-time */
                        codeExpiresAt: string | null;
                    };
                };
            };
            401: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            429: components["responses"]["TooManyRequests"];
            503: components["responses"]["Problem"];
        };
    };
    disableEmailMfa: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["PasswordConfirmation"];
            };
        };
        responses: {
            /** @description Off */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            429: components["responses"]["TooManyRequests"];
            503: components["responses"]["Problem"];
        };
    };
    confirmEmailMfa: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["CodeInput"];
            };
        };
        responses: {
            /** @description On */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["RecoveryCodes"];
                };
            };
            401: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            429: components["responses"]["TooManyRequests"];
            503: components["responses"]["Problem"];
        };
    };
    dismissMfaPrompt: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Dismissed */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            401: components["responses"]["Problem"];
            429: components["responses"]["TooManyRequests"];
            503: components["responses"]["Problem"];
        };
    };
    regenerateRecoveryCodes: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Codes, shown once */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["RecoveryCodes"];
                };
            };
            401: components["responses"]["Problem"];
            429: components["responses"]["TooManyRequests"];
            503: components["responses"]["Problem"];
        };
    };
    removePasskey: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                credentialId: string;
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
            404: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    renamePasskey: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                credentialId: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    label: string;
                };
            };
        };
        responses: {
            /** @description Renamed */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Passkey"];
                };
            };
            401: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            503: components["responses"]["Problem"];
        };
    };
    revokeSession: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                sessionId: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Signed out */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            401: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    revokeOtherSessions: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description How many were signed out */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        revoked: number;
                    };
                };
            };
            401: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    removeDevice: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                deviceId: string;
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
            404: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    unlinkAccount: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                provider: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Linked accounts */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["LinkedAccounts"];
                };
            };
            401: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    forgetTrustedBrowsers: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Forgotten */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            401: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    forgetTrustedBrowser: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                browserId: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Forgotten */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            401: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    getSignInActivity: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Up to 20 recent sign-in events */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        items: components["schemas"]["SignInEvent"][];
                    };
                };
            };
            401: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    getAccountProfile: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Profile */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AccountProfile"];
                };
            };
            401: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    updateAccountProfile: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["AccountProfileInput"];
            };
        };
        responses: {
            /** @description Profile */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AccountProfile"];
                };
            };
            401: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            503: components["responses"]["Problem"];
        };
    };
    getAccountPreferences: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Preferences */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AccountPreferences"];
                };
            };
            401: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    saveAccountPreferences: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["AccountPreferences"];
            };
        };
        responses: {
            /** @description Saved */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AccountPreferences"];
                };
            };
            401: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            503: components["responses"]["Problem"];
        };
    };
    getTourProgress: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Progress */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["TourProgressList"];
                };
            };
            401: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    mergeTourProgress: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["TourProgressMerge"];
            };
        };
        responses: {
            /** @description Progress afterwards */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["TourProgressList"];
                };
            };
            401: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            503: components["responses"]["Problem"];
        };
    };
    resetTourProgress: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Reset (also when there was nothing) */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            401: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    saveTourProgress: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                tourId: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["TourProgressInput"];
            };
        };
        responses: {
            /** @description Stored progress */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["TourProgress"];
                };
            };
            401: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            503: components["responses"]["Problem"];
        };
    };
    resetOneTourProgress: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                tourId: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Forgotten (also when there was nothing) */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            401: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    getAlertPreferences: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Alert preferences */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AlertPreferences"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    saveAlertPreferences: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["AlertPreferencesInput"];
            };
        };
        responses: {
            /** @description Saved */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AlertPreferences"];
                };
            };
            401: components["responses"]["Problem"];
            403: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            503: components["responses"]["Problem"];
        };
    };
    leaveOrganisation: {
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
            /** @description Left */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            401: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    getNotificationPreferences: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Switches */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["NotificationPreferences"];
                };
            };
            401: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    saveNotificationPreferences: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["NotificationPreferences"];
            };
        };
        responses: {
            /** @description Saved */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["NotificationPreferences"];
                };
            };
            401: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            503: components["responses"]["Problem"];
        };
    };
    listMyBookings: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Bookings */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        items: components["schemas"]["CustomerBooking"][];
                    };
                };
            };
            401: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    getMyBooking: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                bookingId: components["parameters"]["BookingId"];
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Booking */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["CustomerBooking"];
                };
            };
            401: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    getBookingCancellationQuote: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                bookingId: components["parameters"]["BookingId"];
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Quote */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["CancellationQuote"];
                };
            };
            401: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    cancelMyBooking: {
        parameters: {
            query?: never;
            header?: {
                /** @description Makes retries safe (the same key replays the same result); derived per customer and minute when omitted. */
                "Idempotency-Key"?: components["parameters"]["OptionalIdempotencyKey"];
            };
            path: {
                bookingId: components["parameters"]["BookingId"];
            };
            cookie?: never;
        };
        requestBody?: {
            content: {
                "application/json": {
                    reason?: string;
                };
            };
        };
        responses: {
            /** @description Cancelled */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        booking: components["schemas"]["CustomerBooking"];
                        applied: components["schemas"]["CancellationQuote"];
                    };
                };
            };
            401: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    rescheduleMyBooking: {
        parameters: {
            query?: never;
            header?: {
                /** @description Makes retries safe (the same key replays the same result); derived per customer and minute when omitted. */
                "Idempotency-Key"?: components["parameters"]["OptionalIdempotencyKey"];
            };
            path: {
                bookingId: components["parameters"]["BookingId"];
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    /** Format: date-time */
                    startAt: string;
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
                    "application/json": components["schemas"]["CustomerBooking"];
                };
            };
            401: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            503: components["responses"]["Problem"];
        };
    };
    answerProposedTime: {
        parameters: {
            query?: never;
            header?: {
                /** @description Makes retries safe (the same key replays the same result); derived per customer and minute when omitted. */
                "Idempotency-Key"?: components["parameters"]["OptionalIdempotencyKey"];
            };
            path: {
                bookingId: components["parameters"]["BookingId"];
                decision: "accept" | "decline";
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Updated */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["CustomerBooking"];
                };
            };
            401: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    reviewMyBooking: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                bookingId: components["parameters"]["BookingId"];
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    rating: number;
                    text?: string;
                };
            };
        };
        responses: {
            /** @description Thanks */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["BookingReview"];
                };
            };
            401: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            503: components["responses"]["Problem"];
        };
    };
    syncBookingPayment: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                bookingId: components["parameters"]["BookingId"];
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Booking */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["CustomerBooking"];
                };
            };
            401: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    getCheckoutStatus: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                orderNumber: string;
            };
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
                    "application/json": components["schemas"]["OrderConfirmation"];
                };
            };
            401: components["responses"]["Problem"];
            402: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    confirmCheckoutPayment: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                orderNumber: string;
            };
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
                    "application/json": components["schemas"]["OrderConfirmation"];
                };
            };
            401: components["responses"]["Problem"];
            402: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    lookupPayLink: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                orderNumber: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["PayLinkToken"];
            };
        };
        responses: {
            /** @description The order and, while awaiting payment, its client secret */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PayLink"];
                };
            };
            404: components["responses"]["Problem"];
            410: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            429: components["responses"]["TooManyRequests"];
            503: components["responses"]["Problem"];
        };
    };
    confirmPayLink: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                orderNumber: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["PayLinkToken"];
            };
        };
        responses: {
            /** @description awaiting_payment or paid */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PayLink"];
                };
            };
            404: components["responses"]["Problem"];
            410: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            429: components["responses"]["TooManyRequests"];
            503: components["responses"]["Problem"];
        };
    };
    searchServices: {
        parameters: {
            query?: {
                q?: string;
                category?: string;
                zip?: string;
                sort?: "NEAREST" | "SOONEST" | "PRICE" | "RATING";
                /** @description How far the shopper will go to a shop, in miles (1-1000), or `any` / `0` for any distance. Omitted = the category default. */
                radiusMiles?: string;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Services */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ServiceSearch"];
                };
            };
            422: components["responses"]["ValidationProblem"];
            503: components["responses"]["Problem"];
        };
    };
    suggestServices: {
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
            /** @description Suggestions */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": string[];
                };
            };
            503: components["responses"]["Problem"];
        };
    };
    alertServices: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    /** @description Optional when signed in */
                    email?: string;
                    category?: string;
                };
            };
        };
        responses: {
            /** @description Accepted */
            202: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        accepted: boolean;
                    };
                };
            };
            422: components["responses"]["ValidationProblem"];
            429: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    getService: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                serviceId: components["parameters"]["ServiceId"];
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Service */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ServiceDetail"];
                };
            };
            404: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    getServiceDays: {
        parameters: {
            query?: {
                from?: string;
                days?: number;
                memberId?: string;
                /** @description Comma-separated add-on ids */
                addOnIds?: string;
            };
            header?: never;
            path: {
                serviceId: components["parameters"]["ServiceId"];
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Days */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        days: components["schemas"]["AvailableDay"][];
                    };
                };
            };
            404: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            503: components["responses"]["Problem"];
        };
    };
    getServiceSlots: {
        parameters: {
            query: {
                date: string;
                memberId?: string;
                /** @description Comma-separated add-on ids */
                addOnIds?: string;
            };
            header?: never;
            path: {
                serviceId: components["parameters"]["ServiceId"];
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Slots */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        slots: components["schemas"]["AvailableSlot"][];
                    };
                };
            };
            404: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            503: components["responses"]["Problem"];
        };
    };
    getBookingQuote: {
        parameters: {
            query?: {
                /** @description Comma-separated add-on ids */
                addOnIds?: string;
                mode?: "IN_PERSON" | "AT_HOME";
            };
            header?: never;
            path: {
                serviceId: components["parameters"]["ServiceId"];
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Quote */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["BookingQuote"];
                };
            };
            404: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            503: components["responses"]["Problem"];
        };
    };
    getProviderPage: {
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
            /** @description Provider */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProviderPage"];
                };
            };
            404: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    listStorefronts: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Stores */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["StorefrontList"];
                };
            };
            503: components["responses"]["Problem"];
        };
    };
    getStorefront: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                slug: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Storefront */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Storefront"];
                };
            };
            404: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    getStorefrontProducts: {
        parameters: {
            query?: {
                q?: string;
                category?: string;
                price?: "u10" | "10-25" | "25-50" | "o50";
                sort?: "relevance" | "price_asc" | "price_desc" | "rating" | "newest";
                /** @description Only products with a real was-price above the price (still in stock only). A provider's page has no products: always empty. */
                onSale?: boolean;
                page?: number;
                size?: number;
            };
            header?: never;
            path: {
                slug: string;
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
                    "application/json": components["schemas"]["StorefrontProducts"];
                };
            };
            400: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    getBusinessPage: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                slug: string;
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
                    "application/json": components["schemas"]["BusinessPage"];
                };
            };
            404: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    bookService: {
        parameters: {
            query?: never;
            header?: {
                /** @description Makes retries safe (the same key replays the same result); derived per customer and minute when omitted. */
                "Idempotency-Key"?: components["parameters"]["OptionalIdempotencyKey"];
            };
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["BookingRequest"];
            };
        };
        responses: {
            /** @description Booked (awaiting the deposit) */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["BookingCreated"];
                };
            };
            401: components["responses"]["Problem"];
            402: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            503: components["responses"]["Problem"];
        };
    };
    chatWithLola: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["LolaChatRequest"];
            };
        };
        responses: {
            /** @description Event stream */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "text/event-stream": string;
                };
            };
            401: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            429: components["responses"]["TooManyRequests"];
            503: components["responses"]["Problem"];
        };
    };
    getLolaHistory: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                sessionId: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Turns */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        items: components["schemas"]["LolaTurn"][];
                    };
                };
            };
            401: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
    listJobs: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Open roles */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        jobs: components["schemas"]["Job"][];
                    };
                };
            };
        };
    };
    requestResumeUpload: {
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
                    contentType: "application/pdf";
                    /** Format: int64 */
                    size: number;
                };
            };
        };
        responses: {
            /** @description Upload instructions */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ResumeUpload"];
                };
            };
            422: components["responses"]["ValidationProblem"];
            429: components["responses"]["TooManyRequests"];
        };
    };
    completeResumeUpload: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                assetId: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Résumé ready; use assetId as resumeAssetId */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ResumeAsset"];
                };
            };
            404: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
        };
    };
    applyToJob: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                jobId: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["JobApplication"];
            };
        };
        responses: {
            /** @description Application received */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ApplicationReceipt"];
                };
            };
            404: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
        };
    };
    requestHelpEvidenceUpload: {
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
                    contentType: "image/jpeg" | "image/png" | "image/webp" | "image/heic";
                    /** Format: int64 */
                    size: number;
                };
            };
        };
        responses: {
            /** @description Upload instructions */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HelpEvidenceUpload"];
                };
            };
            401: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            429: components["responses"]["TooManyRequests"];
            503: components["responses"]["Problem"];
        };
    };
    completeHelpEvidenceUpload: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                assetId: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Photo ready; use assetId in evidenceAssetIds */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HelpEvidenceAsset"];
                };
            };
            401: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            429: components["responses"]["TooManyRequests"];
            503: components["responses"]["Problem"];
        };
    };
    listHelpRequests: {
        parameters: {
            query?: {
                cursor?: string;
                limit?: number;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description Help requests */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HelpRequestPage"];
                };
            };
            401: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            503: components["responses"]["Problem"];
        };
    };
    createHelpRequest: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": string;
            };
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["CreateHelpRequest"];
            };
        };
        responses: {
            /** @description Request received */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HelpRequest"];
                };
            };
            401: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            409: components["responses"]["Problem"];
            422: components["responses"]["ValidationProblem"];
            503: components["responses"]["Problem"];
        };
    };
    getHelpRequest: {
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
            /** @description Help request */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["HelpRequest"];
                };
            };
            401: components["responses"]["Problem"];
            404: components["responses"]["Problem"];
            503: components["responses"]["Problem"];
        };
    };
}
