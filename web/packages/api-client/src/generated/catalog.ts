// GENERATED from contracts/openapi/catalog.yaml by openapi-typescript — do not edit by hand.
// Regenerate with: pnpm --filter @afrotransact/api-client generate
/* eslint-disable */

export interface paths {
    "/v1/brands": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Brands for the product form's brand combobox
         * @description Approved brands whose scope covers the category or product type (or an ancestor of it), plus the organisation's own pending brands there; the organisation's most used first, then the most popular. Never brands of unrelated departments. 422 when neither category nor productType is sent. q ignores case, accents and punctuation.
         */
        get: operations["listBrands"];
        put?: never;
        /**
         * Add a brand the seller typed (pending staff review)
         * @description Returns the existing brand (created=false) when the registry already has this name in the category, ignoring case, accents and punctuation. Otherwise creates a PENDING brand scoped to the category's department, usable at once by this organisation, recorded in the audit trail and queued for staff (approve, merge into an existing brand or reject). 201 when created, 200 for a match. 422 with fieldErrors on attributes.brand when the name is not allowed (a web address, an e-mail address, profanity, odd characters, no letters) or a limit is reached (new brands per organisation per day, brands awaiting review); a name that matches an existing brand is never refused by a limit.
         */
        post: operations["createBrand"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/brands/similar": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Did you mean: the brand a typed name is, or close names
         * @description For the brand combobox while the seller types a name that is not listed. exact is the brand the name already is in this category (case, accents and punctuation ignored); similar lists close names (one or two typing mistakes, or the same name with a few letters more). 422 with fieldErrors when the name could not be added (a web address, an e-mail address, profanity, odd characters).
         */
        get: operations["suggestBrands"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/categories": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Full active category tree (department › category › product type)
         * @description includeRetired=true also lists retired nodes, for consumers that resolve the category of an existing product. forSeller=true (signed in, catalog:write) limits the tree to the departments the caller's organisation may sell in; 503 catalog.scope-unavailable when seller-service cannot say.
         */
        get: operations["tree"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/category-requests": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Review queue of category requests (catalog:taxonomy) */
        get: operations["queue"];
        put?: never;
        /** Request a new category (products can be built against it right away) */
        post: operations["request"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/category-requests/mine": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** My organisation's category requests */
        get: operations["sellerCatalogScope"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/category-requests/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** One category request with the products waiting on it (catalog:taxonomy) */
        get: operations["requestDetail"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/category-requests/{id}/approval-preview": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** What approving would create, without creating it (catalog:taxonomy) */
        post: operations["previewApproval"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/category-requests/{id}/approve": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Approve a category request, creating its category and product type in one step; waiting products move into listing review */
        post: operations["approve_1"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/category-requests/{id}/reject": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Reject a category request; waiting products are rejected with the note */
        post: operations["reject_1"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/identifiers/gtin/{code}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Validate a GTIN and find an existing product page that already uses it
         * @description Needs catalog:read (service tokens such as offers-service, any principal type) or catalog:write (sellers in the product builder).
         */
        get: operations["check"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/identifiers/gtin/{code}/prefill": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Prefill the product builder from a GTIN (GS1, Open Food Facts)
         * @description Validates the GTIN-8/12/13/14 check digit (422 with a suggested fix), then asks the product-data providers in order (GS1 Verified when configured, then Open Food Facts for groceries) and returns title, brand, net content, images and category hints in our taxonomy. `importedFrom` marks imported fields (they stay editable); `found=false` means manual entry. When a product page already uses the GTIN, `existingAtin` is set and no provider is called. Answers are cached per GTIN. Needs catalog:write or catalog:read.
         */
        get: operations["prefillGtin"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/products/image-tasks": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * My Improve your image tasks
         * @description The organisation's live listings whose main image passes with a warning (IMPROVE) or breaks a rule (FAIL), failing ones first, with the reasons in plain words and, for failing ones, the end of the grace period (60 days by default). Live listings stay live; after the grace period they are limited only when the owner has switched the hide step on. Nothing is deleted and the listing can still be edited; a new main image must pass the rules.
         */
        get: operations["listImageTasks"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/image-quality/report": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Image quality report (staff, catalog:moderate)
         * @description Listings per state, how many are not scored yet, the reasons, the failing listings and how many the hide step would limit now (a dry run; read it on the seeded catalog before the hide flag is enabled).
         */
        get: operations["imageQualityReport"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/image-quality/rescore": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Score the next batch of listings now (staff, catalog:moderate)
         * @description The back-fill job runs by itself (a batch per interval, resumable, rate limited); this runs one batch at once.
         */
        post: operations["rescoreImagesNow"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/image-quality/hide": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * The hide step (staff, catalog:moderate)
         * @description With dryRun=true (the default) only counts the failing listings past the grace period. Without it the step runs only when at.catalog.images.hide-failing is on (a separate flag, off until the owner switches it on); it never deletes anything.
         */
        post: operations["hideFailingImages"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/image-library/attach": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Attach matching library images to the organisation's listings by SKU
         * @description Looks up the organisation's library images (media) for the SKUs of its listings (all, or those in skus) and applies them: SKU.MAIN and SKU.PT01-PT08 of the first of a product's SKUs that has a MAIN image replace the product images in that order; on products with several variants a variant SKU's MAIN sets that variant's image. Images held by moderation are skipped. Each changed product is validated again like an edit (catalog.product.updated); taken-down listings and products whose new main image media rejects or holds (under 1000 px on its longest side, not on white, ...) are skipped with media's plain reason. Products without matches are left unchanged. 503 catalog.media-unavailable when media cannot be reached.
         */
        post: operations["attachLibraryImages"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/image-library/usage": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Which of the organisation's SKUs use these image URLs, and which of these SKUs exist
         * @description For the image library page (used by). An image counts for every SKU of a product whose images include it and for the variant whose image or swatch it is.
         */
        post: operations["imageUsage"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/imports": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** The organisation's uploads, newest first (upload history) */
        get: operations["listImports"];
        put?: never;
        /**
         * Upload and validate a .xlsx or .csv file
         * @description Every row is validated (required fields, allowed values, numbers and units, GTIN check digit, duplicate SKUs in the file and against the organisation's listings, image URL format). 422 catalog.upload-rejected when the file cannot be read (format, 10 MB (25 MB for PRICE_QTY), 5,000 rows (50,000 for PRICE_QTY), missing required columns); nothing is stored then. mode=OFFER matches each row to an existing page (barcode, ATIN or brand and part number) and PRICE_QTY reads a price and quantity feed, one row per listing named by Seller SKU first, else ATIN, else a barcode that matches exactly one of the organisation's own listings (a barcode that matches more than one fails that row with the plain message "This barcode matches more than one of your listings. Use your SKU.") (S393, S394). 409 catalog.import-already-running (one active upload per mode) and catalog.import-daily-limit (20 a day). fileSha256 and sameFileAs say when the organisation uploaded the same file before. Starts nothing: see POST /v1/imports/{id}/start.
         */
        post: operations["uploadImport"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/imports/template": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Download an upload template
         * @description Generated from the product type definitions: a product type's template (productType, or the product type of categoryId) or the generic one. xlsx: Products sheet with required columns marked *, a note per column and dropdowns; Instructions, Example and hidden Lists sheets. csv: "#" comment lines and the header row.
         */
        get: operations["importTemplate"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/imports/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** An upload with its validation counts and import progress */
        get: operations["getImport"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/imports/{id}/report": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Download the error report
         * @description The uploaded rows with Row, Row status, Result and Errors columns; cells starting with = + - @ are prefixed with ' (formula injection)
         */
        get: operations["importReport"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/imports/{id}/rows": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Rows of an upload (preview)
         * @description In file order; status filters the preview (ERROR = errors only), outcome the import result
         */
        get: operations["importRows"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/imports/{id}/start": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Start the import
         * @description Runs in the background (poll GET /v1/imports/{id}); resumable and idempotent per row. 409 catalog.import-has-errors when rows have errors and validOnly is false; starting again returns the upload as it is.
         */
        post: operations["startImport"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/internal/bakery-claims": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Organisations whose listings say the seller is a bakery (service scope catalog:bakery-claims.read)
         * @description seller-service opens a PENDING food service application for each; the answer is never auto-approved.
         */
        get: operations["bakeryClaims"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/labels": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Render one label
         * @description Needs catalog:write or catalog:read. Invalid data (GTIN / SSCC check digits, GS1 AI rules, too long for the label) is a 422 with fieldErrors.
         */
        post: operations["renderLabel"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/labels/batch": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Render a batch of labels as one PDF or ZPL
         * @description Up to 500 labels and 2000 printed labels (copies included). Field errors are keyed labels[i].field. Needs catalog:write or catalog:read.
         */
        post: operations["renderLabelBatch"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/labels/units/{atin}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Unit label of a product or variant ATIN
         * @description Platform (AfroTransact Retail) stock with a vendor GTIN keeps the manufacturer barcode; every other unit gets the stock owner's AT-FN code (ATF + 7, Code 128), issued once per owner and variant. Sellers print for their own organisation; staff and service clients may pass orgId (default: the product's owner). Needs catalog:write; service clients (inventory-service) and staff may use catalog:read. The AT-FN code is returned as data in the X-Unit-Label-Code header (absent for manufacturer barcodes).
         */
        get: operations["unitLabel"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/product-drafts": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * The organisation's drafts, most recently saved first
         * @description Server-driven: q searches title and category path, kind=new leaves out the unsaved edits of existing products, sort is updatedAt|title|categoryPath[,asc|desc] (default updatedAt,desc), page is 0-based, size is at most 100. The body stays a plain array; X-Total-Count is the number of drafts matching q and kind.
         */
        get: operations["listDrafts"];
        put?: never;
        /** Save a new draft (Save draft, or the first autosave) */
        post: operations["createDraft"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/product-drafts/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Get a draft with its payload */
        get: operations["getDraft"];
        /**
         * Autosave a draft
         * @description 409 catalog.draft-changed when the draft was saved elsewhere since version
         */
        put: operations["saveDraft"];
        post?: never;
        /** Discard a draft */
        delete: operations["deleteDraft"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/product-reviews": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Product reviews by state, newest first (catalog:moderate) */
        get: operations["listProductReviews"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/product-reviews/{reviewId}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** One product review (catalog:moderate) */
        get: operations["getProductReview"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/product-reviews/{reviewId}/approve": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Publish a review
         * @description A pending review becomes public and counts in the rating; also reinstates a rejected or removed one. Approving a published review changes nothing. catalog.review.published.
         */
        post: operations["approveProductReview"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/product-reviews/{reviewId}/reject": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Reject a review that is waiting for moderation
         * @description The customer sees the reason and may edit the review (which goes back to moderation). 409 catalog.review-not-pending for a published review - remove it instead. 422 without a note for reasonCode OTHER. catalog.review.rejected.
         */
        post: operations["rejectProductReview"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/product-reviews/{reviewId}/remove": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Take a review down, published or not
         * @description It stops being public and counting in the rating; the customer sees the reason. catalog.review.removed.
         */
        post: operations["removeProductReview"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/product-reviews/{reviewId}/reply": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Reply to a published review, once (catalog:write, members of the owning organisation)
         * @description 409 catalog.review-not-published before approval, 409 catalog.review-already-replied the second time; catalog.review.replied. The reply is public and cannot be edited.
         */
        post: operations["replyToProductReview"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/product-reviews/{reviewId}/reports": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Report a published review (signed-in customer, or a member of the product's seller)
         * @description One report per reporter and review: a repeated report returns 200 with created=false. The first report of a text queues the review in trust-ops (catalog.review.reported); sellers can report but never edit or hide a review.
         */
        post: operations["reportProductReview"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/seller/catalog-scope": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Departments my organisation may list in (every department), and whether any sells sized goods
         * @description A seller may list in any department, so exempt is always true, every department is returned and there are no requests. hasSizing is true when a department has a product type with the sizing trait. Never calls seller-service.
         */
        get: operations["mine"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/listing-rules": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * The listing rules of a category
         * @description Kind of product, approval level and the status of every field (required, required_or_exemption, document, optional, hidden) for the category code (the category above the product type, such as dairy-eggs); the code general answers the general goods rules for a requested category. 404 for a code the rules do not know.
         */
        get: operations["getListingRules"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/product-types": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * All product-type schemas
         * @description forSeller=true limits them to the product types used in the caller's departments.
         */
        get: operations["productTypes"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/product-types/{code}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Product-type schema: required details, variation themes, identifier rule */
        get: operations["productType"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/products": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** List products (own organisation; staff may filter by org) */
        get: operations["list"];
        put?: never;
        /**
         * Create a product and submit it for review
         * @description The listing owner (seller org or AfroTransact Retail) is derived from the token.
         */
        post: operations["create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/products/atin/{atin}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Get a product by ATIN */
        get: operations["byAtin"];
        put?: never;
        post?: never;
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
        get?: never;
        put?: never;
        /**
         * Review a product I received (signed-in customer)
         * @description 403 catalog.review-not-verified-purchase without a delivered order line for the product; 409 catalog.review-already-exists the second time. The review is published at once or, when the automatic checks (profanity, links, personal data) flag it, waits for moderation (status PENDING). Publishes catalog.review.published or catalog.review.submitted.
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
         * My standing with a product: may I review it, and my review (signed-in customer)
         * @description eligible is true when orders-service says the customer received the product and they have no live review yet. A review in any state is returned, with the moderation reason when it was refused or removed. 503 catalog.purchase-check-unavailable when orders cannot answer.
         */
        get: operations["myProductReview"];
        /**
         * Edit my review within 30 days (signed-in customer)
         * @description The checks run again. 409 catalog.review-edit-window-closed after the window. An edit of a rejected or removed review always goes back to moderation.
         */
        put: operations["editProductReview"];
        post?: never;
        /**
         * Delete my review (signed-in customer)
         * @description Any time. The rating is recomputed; the customer can review the product again.
         */
        delete: operations["deleteProductReview"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/taxonomy/import": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Import the category tax tree (idempotent, audited; catalog:taxonomy)
         * @description Loads departments, categories (taxProfileId, taxStatus), product types and the tax questions of every category from the category tax dataset (tools/taxonomy/category_tax_map.json, bundled with the service, or the posted `dataset`). Creates what is missing and refreshes the tax questions; names, placement, statuses and detail questions staff changed are left alone unless `force` is set. `dryRun` reports without writing. Every run that changes something is audited with the reason.
         */
        post: operations["importTaxonomy"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/image-library/sku-list": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Download my SKU list (CSV)
         * @description One line per variant of the organisation: SKU, whether the service generated it, ATIN, barcode, title and options. Name library image files after the SKU (SKU.MAIN.jpg, SKU.PT01.jpg); bulk updates match by SKU, else GTIN, else ATIN.
         */
        get: operations["downloadSkuList"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/tax-evidence/{id}/file": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** The stored file of an evidence record (owner or staff) */
        get: operations["downloadTaxEvidenceFile"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/products/{id}/tax-readiness": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Tax publish gate of a product, per variant (owner or staff)
         * @description Calls tax-returns POST /v1/tax/classifications/resolve for every variant with its facts and the seller's behaviour facts. A product goes live only when status is READY. Missing facts are listed in plain words; the tax is never guessed (TX-10).
         */
        get: operations["productTaxReadiness"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/tax-gate/live-without-decision": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Live listings without a resolved tax decision (staff, tax:read)
         * @description The audit behind catalog_live_without_tax_decision: live products that have a variant whose tax gate is not READY or that tax-returns does not answer RESOLVED for. Always empty when the publish gate holds; the sweep closes anything listed here (POST /v1/tax-gate/sweep runs it now).
         */
        get: operations["liveWithoutTaxDecision"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/tax-gate/sweep": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Run the tax gate sweep now (staff, tax:classify-admin)
         * @description The repair path behind the scheduled sweep. Closes every live listing whose variants tax-returns (the decision checkout reads) does not answer RESOLVED for, re-reports facts tax-returns has no record of so they reach the Tax review queue, and reopens held listings that are now resolved. Safe to repeat.
         */
        post: operations["runSweep"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/variants/{atin}/tax-evidence": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** The evidence files of a variant (owner or staff) */
        get: operations["listTaxEvidence"];
        put?: never;
        /**
         * Upload the proof for an exemption fact (label photo, Drug Facts, Supplement Facts)
         * @description Stored with the variant and shown to tax review. Allowed: PDF, JPEG, PNG up to 10 MB. Re-uploading a fact adds a version; earlier files are kept for audit.
         */
        post: operations["uploadTaxEvidence"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/products/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Get a product by id */
        get: operations["get"];
        /**
         * Edit a product (one-step form in edit mode)
         * @description Owner or staff. The whole content is validated again; variants are matched by sellerSku, else GTIN, else ATIN (new variants get ATINs and, when sellerSku is empty, a generated one; a published listing keeps its category and variants). A rejected listing goes back to review. Publishes catalog.product.updated, plus catalog.product.terms_changed when prices, quantities or listing terms changed and catalog.product.resubmitted when a rejected listing is resubmitted. 409 when version is stale.
         */
        put: operations["updateProduct"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/products/{id}/approve": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Approve a product in review (catalog:moderate)
         * @description Only a product in review can be approved, and only through the selling approval and the tax gate. Any other status (already live, say) is a 409 with a plain message and changes nothing.
         */
        post: operations["approve"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/products/{id}/flags": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Flag a live listing for review (catalog:moderate)
         * @description Staff flags are source STAFF; service clients (principal type SERVICE) are AUTOMATED. Publishes catalog.product.flagged; trust-ops queues it as a live-listing moderation item.
         */
        post: operations["flag"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/products/{id}/pause": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Pause a live product */
        post: operations["pause"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/products/{id}/preorder-flags": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        /**
         * Set the pre-order flags of a product (S272)
         * @description preorderEligible: may be sold in a community pre-order window (default true for food). shipsNow: always ships now by carrier, never as a pre-order. Owner or staff; publishes catalog.product.updated.
         */
        put: operations["preorderFlags"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/products/{id}/price": {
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
         * Update a listing variant's price
         * @description Owner or staff. Updates priceMinor (and clears a stale compareAtMinor at or below the new price) without re-validating product attributes or listing details. Publishes catalog.product.updated and catalog.product.terms_changed. 409 when version is stale.
         */
        patch: operations["updateProductPrice"];
        trace?: never;
    };
    "/v1/products/{id}/reject": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Reject a product with a note (catalog:moderate) */
        post: operations["reject"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/products/{id}/restore": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Reverse a takedown (catalog:moderate)
         * @description Returns the listing to its status before the takedown (LIVE or PAUSED) and publishes catalog.product.reinstated. Idempotent.
         */
        post: operations["restore"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/products/{id}/resume": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Resume a paused product */
        post: operations["resume"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/products/{id}/takedown": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Take a live or paused listing down with a reason (catalog:moderate)
         * @description Status becomes TAKEN_DOWN: hidden from public reads and the owner cannot resume it. Publishes catalog.product.taken_down. Idempotent.
         */
        post: operations["takeDown"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/public/products/{atin}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** A live product page by product ATIN */
        get: operations["product"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/public/products/{atin}/rating": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** A live product's rating: average, count and star breakdown */
        get: operations["productRating"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/public/sellers/{orgId}/rating": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * A seller's rating: average, count and star breakdown over every published review of its products
         * @description Computed from the reviews themselves. count 0 means no reviews; callers show no rating then.
         */
        get: operations["sellerRating"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/public/products/{atin}/reports": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Report a live listing by product ATIN (any signed-in user)
         * @description One report per user and listing: a repeated report returns 200 with the earlier report (created=false) and publishes nothing. Listings that are not publicly visible return 404.
         */
        post: operations["reportListing"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/public/products/{atin}/reviews": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Published reviews of a live product, with its rating
         * @description Sorted NEWEST (default), HIGHEST or LOWEST, optionally only reviews with the given stars. Reviewers show as first name and last initial, always Verified purchase.
         */
        get: operations["publicProductReviews"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/public/variants/{atin}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** A live variant (with its product) by variant ATIN — used by cart and checkout */
        get: operations["variant"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/seller/reviews": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Published reviews of my products, newest first (catalog:write)
         * @description Sellers see their own organisation; staff name it with orgId. The customer's identity is left out. unanswered=true lists reviews without a reply.
         */
        get: operations["listSellerReviews"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/search-export/products": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Products as catalog.product.* event payloads, keyset-paged by id, for the search index rebuild
         * @description Service clients with catalog:read (the indexer-service client) and staff. Each item is the payload the indexer would have received for the product's current state (sellerHidden while the owner's listings are hidden), the time that state last changed (version) and the stored rating. Page with after = nextAfter until nextAfter is null. Read-only; publishes nothing.
         */
        get: operations["searchExportProducts"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/size-charts": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * The organisation's size charts, newest change first
         * @description Sellers see their own organisation's charts. productTypeId (a product-type category node) or productType (its code) keeps the charts made for that type and the ones made for any. Staff may pass ownerOrgId to read one organisation's charts; without it they read every organisation's (platform-wide staff only). Retired charts are left out unless includeRetired.
         */
        get: operations["listSizeCharts"];
        put?: never;
        /**
         * Write a new size chart
         * @description 422 with fieldErrors such as rows[2].values.bust, columns[0].label or name when the chart breaks a rule; the name must differ (ignoring case) from the organisation's other active charts.
         */
        post: operations["createSizeChart"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/size-charts/import": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Upload size charts from a .xlsx or .csv file
         * @description Rows with the same chart name make one chart. A chart whose name matches one of the organisation's active charts is updated (re-uploading the file changes nothing), others are created. Each chart is saved whole or not at all. dryRun=true validates and reports without saving (applied=false). 200 with per-row messages (unknown or duplicate size, a measurement that is not a number, min above max, a missing value ...); 422 catalog.upload-rejected when the file cannot be read at all (format, 10 MB, 5,000 rows, missing Size chart name / Size column, no measurement column). Pass productType / productTypeId to say which type the charts are made for (the template's).
         */
        post: operations["importSizeCharts"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/size-charts/import-template": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Download the size chart upload template
         * @description One row per size and one column per measurement. With productType (or productTypeId, a product-type category node) the columns are that type's suggested measurements (bust, waist, hip ...); without, a generic template. Any extra column a seller adds is a measurement. xlsx has a Size charts sheet, an Instructions and an Example sheet; csv has "#" comment lines and the header row.
         */
        get: operations["sizeChartImportTemplate"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/size-charts/suggestions": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * What a product type suggests for a size chart
         * @description The sizes (XS to 3XL ...) and the measurement columns (bust, waist, hip ...) staff configured in the product type's sizing trait, to pre-fill the chart editor and offer as size chips. Sellers may use, rename or extend them. sized=false for a product type without sizes. Pass productTypeId (a product-type category node) or productType (its code).
         */
        get: operations["getSizeChartSuggestions"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/size-charts/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** One size chart */
        get: operations["getSizeChart"];
        /**
         * Replace a size chart's content
         * @description Send the version you loaded; 409 catalog.size-chart-changed when it changed since. The products that use the chart keep it, so every size they still sell must keep a row (422 on rows). A retired chart cannot be edited.
         */
        put: operations["updateSizeChart"];
        post?: never;
        /**
         * Retire a size chart
         * @description A chart is never deleted: the products that use it keep showing it, but it can no longer be linked to products and its name is free again. Returns the retired chart.
         */
        delete: operations["retireSizeChart"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/size-charts/{id}/duplicate": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Copy a size chart under a new name */
        post: operations["duplicateSizeChart"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/taxonomy/audit": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Audit trail of taxonomy changes, newest first */
        get: operations["taxonomyAudit"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/taxonomy/brands": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Brands by status, name and scope with their usage
         * @description status is a comma-separated list (PENDING is the review queue); q ignores case, accents and punctuation; scope narrows to brands applying to a taxonomy node. counts holds brands per status.
         */
        get: operations["listBrandRegistry"];
        put?: never;
        /**
         * Add an approved brand
         * @description 409 catalog.brand-exists when the name exists in an overlapping scope.
         */
        post: operations["createRegistryBrand"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/taxonomy/brands/bulk": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Add many approved brands at once
         * @description Entries that exist or are invalid are reported per entry; the rest are created.
         */
        post: operations["createRegistryBrands"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/taxonomy/brands/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** One brand with usage and scope */
        get: operations["getBrandRegistryEntry"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        /**
         * Edit a brand's name and scope
         * @description A rename follows to the listings. 422 Nothing to change when nothing differs. If-Match: the version read with the brand (412 catalog.version-mismatch when it changed since, 428 when missing). Every change carries a reason and is audited with the taxonomy changes.
         */
        patch: operations["updateRegistryBrand"];
        trace?: never;
    };
    "/v1/taxonomy/brands/{id}/approve": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Approve a pending brand
         * @description If-Match: the version read with the brand (412 catalog.version-mismatch when it changed since, 428 when missing). Every change carries a reason and is audited with the taxonomy changes.
         */
        post: operations["approveRegistryBrand"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/taxonomy/brands/{id}/merge": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Merge a brand into an existing approved brand
         * @description Listings that hold the brand are re-pointed and show the target's name; the target's scope grows by the scope of the merged brand. If-Match: the version read with the brand (412 catalog.version-mismatch when it changed since, 428 when missing). Every change carries a reason and is audited with the taxonomy changes.
         */
        post: operations["mergeRegistryBrand"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/taxonomy/brands/{id}/reject": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Reject a pending brand
         * @description If-Match: the version read with the brand (412 catalog.version-mismatch when it changed since, 428 when missing). Every change carries a reason and is audited with the taxonomy changes.
         */
        post: operations["rejectRegistryBrand"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/taxonomy/brands/{id}/retire": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Retire an approved brand
         * @description If-Match: the version read with the brand (412 catalog.version-mismatch when it changed since, 428 when missing). Every change carries a reason and is audited with the taxonomy changes.
         */
        post: operations["retireRegistryBrand"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/taxonomy/nodes": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Create a department, category or product type
         * @description A product type uses an existing schema (productType) or defines a new one (newProductType). 422 for duplicate names or codes, a wrong parent level or a retired parent.
         */
        post: operations["createNode"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/taxonomy/nodes/{id}": {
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
         * Rename a node; the paths below it follow
         * @description If-Match: the version read with the record (412 catalog.version-mismatch when it changed since, 428 when missing). Every change carries a reason.
         */
        patch: operations["renameNode"];
        trace?: never;
    };
    "/v1/taxonomy/nodes/{id}/move": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Move a category to another department or a product type to another category
         * @description If-Match: the version read with the record (412 catalog.version-mismatch when it changed since, 428 when missing). Every change carries a reason.
         */
        post: operations["moveNode"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/taxonomy/nodes/{id}/restore": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Restore a retired node
         * @description If-Match: the version read with the record (412 catalog.version-mismatch when it changed since, 428 when missing). Every change carries a reason.
         */
        post: operations["restoreNode"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/taxonomy/nodes/{id}/retire": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Retire a node (soft)
         * @description 409 catalog.taxonomy-in-use while the node or anything under it has products. A retired node stays on existing products but cannot be chosen for new ones. If-Match: the version read with the record (412 catalog.version-mismatch when it changed since, 428 when missing). Every change carries a reason.
         */
        post: operations["retireNode"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/taxonomy/product-types": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Product-type schemas with where they are used */
        get: operations["listTaxonomyProductTypes"];
        put?: never;
        /** Create a product-type schema */
        post: operations["createProductType"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/taxonomy/product-types/{code}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** One product-type schema with every attribute, including those that do not apply */
        get: operations["getTaxonomyProductType"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        /**
         * Edit a product type: label, identifier rule, traits (including sizing), attributes and variations
         * @description Only the fields sent change. Sales-tax question (tax_class) wording and choices are owned by tax-returns and cannot be edited. If-Match: the version read with the record (412 catalog.version-mismatch when it changed since, 428 when missing). Every change carries a reason.
         */
        patch: operations["updateProductType"];
        trace?: never;
    };
    "/v1/taxonomy/reorder": {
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
         * @description ids is every child of the parent, retired ones included; 412 when the list changed.
         */
        post: operations["reorderNodes"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/taxonomy/tree": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** The whole tree with retired nodes, product counts and the pending-request count */
        get: operations["taxonomyTree"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/variants/{atin}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * A variant in any status with its product, by variant ATIN
         * @description Service clients and staff with catalog:read (retail-service links draft AfroTransact Retail products before they go live); members of the owning organisation with catalog:write. Unlike GET /v1/public/variants/{atin}, drafts, products in review, paused, rejected, taken-down and hidden products are returned with their status. 404 catalog.variant-not-found.
         */
        get: operations["variantAnyStatus"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/catalog/matches": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Find the existing product page for a barcode (the optional exact shortcut, S381)
         * @description One call for the Seller Center form and bulk upload (docs/engineering/bulk-upload-and-images.md, section 3.2).
         *     The GTIN is cleaned (spaces and dashes dropped), an ISBN-10 becomes the ISBN-13, the check digit is verified and
         *     the code is normalised to 14 digits (`gtin14`), so the UPC `012345678905` and the EAN `0012345678905` meet on the
         *     same variant. Reserved numbers (store prefixes 02, 04, 20 to 29, coupons 981 to 984 and 99; staff-editable) answer
         *     `RESTRICTED`. A seller without a barcode searches by name instead (`/v1/catalog/matches/candidates`); a barcode is
         *     never required. A match returns the ATIN of the child (variant) and the page summary; the seller never edits page content. `canOffer` and `blockers` say whether the caller's
         *     organisation may sell it (page not live, department or brand approval, brand retired or rejected); offers
         *     re-checks at offer creation and also refuses an open duplicate (`offers.offer-exists`) and a full plan
         *     (`offers.listing-limit-reached`). The number of sellers is not known to catalog; the BFF reads it from offers.
         *     Needs catalog:write (sellers) or catalog:read (service clients). Records metrics only
         *     (`catalog_match_total{result}`), never the barcode.
         */
        post: operations["match"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/catalog/matches/candidates": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Is your product already on AfroTransact? Up to six pages for a name, no barcode needed
         * @description Search-first matching (docs/engineering/product-matching-without-barcode.md). One text: what the seller is selling,
         *     with the size and the brand inside it ("Tilda basmati rice 5kg"). The category is optional (the chip): omitted, catalog
         *     suggests the one most of the best pages share. Recall comes from the search index (Meilisearch or Elasticsearch,
         *     through search-service); ranking is on catalog's own data, so only live pages with a real photo are returned, best
         *     first, at most six, scored below the show threshold dropped. `SAME_NAME` is exact (the normalised name, brand and
         *     size are equal in the category); `SIMILAR` is fuzzy and is only a suggestion: both need the seller's click, and a
         *     page that states a size needs the one-tap size confirmation. Nothing about any seller is returned (no name, price,
         *     stock or cost). When the search index cannot be asked or knows nothing, catalog matches on its own tables (live pages, same words) and counts `catalog_candidates_fallback_total{reason}`; only when that fails too is `searchUnavailable` true, with no suggestions, never a guess. Limited per
         *     organisation per hour (422 `catalog.match-rate-limited`). Needs catalog:write (sellers) or catalog:read.
         */
        post: operations["matchCandidates"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/catalog/matches/decisions": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Record the seller's answer to the candidate list
         * @description `SELL_EXISTING`: the variant must have been in the list for the same `query` and `categoryId`, and when its page
         *     states a size `sizeConfirmed` must be true (422 `catalog.match-size-unconfirmed`; a seller whose size is different asks for it to be added with `POST /v1/catalog/matches/size-requests` instead of being stopped); the answer says whether the
         *     organisation may sell it (`canOffer` with `blockers`), and the next step is the price, quantity and condition form.
         *     `NONE_OF_THESE`: stored with the pages that were shown. When one of them scored as likely, `possibleDuplicateQueued`
         *     is true and staff are asked to compare the new page with it later; it never blocks adding the page. Limited to a
         *     number of `NONE_OF_THESE` answers per organisation per day (422 `catalog.match-rate-limited`).
         */
        post: operations["matchDecision"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/catalog/matches/size-requests": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Sell a different size of a page that exists - ask for it to be added as a variant
         * @description For a seller whose product is on the page but in another size, weight or pack ("the page is 5 kg, I sell 1 kg").
         *     Nobody creates a duplicate page: the size is added as one more variant (its own ATIN) under the page, after catalogue
         *     staff check it like any new variant (a `NEW_VARIANT` change request, payload `source: SELLER_SIZE`). The variant must
         *     have been in the list for the same `query` and `categoryId`, and the organisation must be allowed to sell on the page
         *     (a blocker is 422 `catalog.variant-request-blocked`). The size is read like the sizes in names (`5 kg` = `5000 g`):
         *     a size the page already has answers `ALREADY_ON_PAGE` with the variant to sell, the same size asked twice answers
         *     `ALREADY_REQUESTED`. A page without variations takes a `Size` variation when staff approve (its only variant keeps its
         *     own size as its option); a page that varies by something else (colour, size and colour) answers 422
         *     `catalog.variant-theme-unsupported` and the seller adds the product as new. The variant needs no barcode. Limited to a
         *     number of waiting requests per organisation (422 `catalog.match-rate-limited`; withdrawing or an answer frees a place).
         *     When staff apply it the request carries `resultAtin` (GET /v1/change-requests) and the seller adds price, stock and
         *     shipping with the normal offer form. Needs catalog:write (sellers) or catalog:read.
         */
        post: operations["matchSizeRequest"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/catalog/offer-eligibility": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * May this organisation attach an offer to this variant? (service clients, S383)
         * @description Used by offers-service before it creates an offer on an ATIN. The same checks as `canOffer` in `/v1/catalog/matches`,
         *     for one variant: the page is live with every variant's tax decision resolved (fail closed), the brand is not
         *     RETIRED or REJECTED, the organisation's department scope covers the category, and the selling approval for the brand
         *     or category is granted (`SellingPublishGate.evaluate`, the gate the product writer uses). Also returns the
         *     conditions the category allows and the page owner. `sellerOrgId` is honoured for service and staff tokens only;
         *     a seller always asks for its own organisation. 404 `catalog.variant-not-found` for an unknown ATIN.
         */
        post: operations["offerEligibility"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/products/{atin}/change-requests": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * The change requests on a product page (the page owner sees all, other sellers their own, staff all)
         * @description Newest first. The first creator's content stays until staff apply a change; the owner is shown the request but is not the approver.
         */
        get: operations["listPageChangeRequests"];
        put?: never;
        /**
         * Suggest an edit, report a wrong match or a duplicate page (S385)
         * @description Any seller with an offer on the page may suggest `IMAGE_ADD`, `IMAGE_REPLACE`, `TITLE`, `ATTRIBUTE`, `DESCRIPTION`,
         *     `CATEGORY`, `BRAND` or `NEW_VARIANT`; a seller shown the match card files `WRONG_MATCH`; any seller files
         *     `DUPLICATE_PAGE`. The page is never changed by this call. One open request per (page, type, field, requester):
         *     409 `catalog.change-request-exists`. 403 `catalog.not-your-offer` when the caller has no offer on the page
         *     (WRONG_MATCH and DUPLICATE_PAGE need none). 422 `catalog.change-request-invalid` with `errors` for a payload
         *     that does not fit the type. Publishes `catalog.change_request.created`. While a `WRONG_MATCH` is open, creating a
         *     page with the same GTIN answers 409 `catalog.wrong-match-open`: "We are checking this barcode. We will tell you
         *     within 2 business days." (the number of days is a setting).
         */
        post: operations["fileChangeRequest"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/change-requests/mine": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * The organisation's own change requests, with the decision and its reason
         * @description The seller reads Waiting (PENDING), Applied (APPLIED) or Not applied, because ... (REJECTED with `reason`).
         */
        get: operations["listMyChangeRequests"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/change-requests/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** One change request (the requester, the page owner or staff) */
        get: operations["getChangeRequest"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/change-requests/{id}/withdraw": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** The requester withdraws a request that is still waiting */
        post: operations["withdrawChangeRequest"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/change-requests": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Staff queue of change requests (catalog:moderate)
         * @description Oldest first by default (the SLA clock), server-side paging. `overdue` is true past the SLA (2 business days, a setting).
         */
        get: operations["listChangeRequests"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/change-requests/{id}/decision": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Approve (apply) or reject a change request with a reason (catalog:moderate)
         * @description The reason is required (3 or more characters) for both outcomes; it is shown to the requester. Approving applies
         *     the change to the page, increases its `version`, publishes `catalog.product.updated` and notifies the owner.
         *     Image changes pass the image checks first (422 `catalog.change-request-image-rejected`). **Applying never changes
         *     the product's status** (the live gate stays the only way to LIVE); a `CATEGORY` change to a different tax profile
         *     is refused with 422 `catalog.change-request-needs-tax-review`. An image that media holds for staff cannot be applied
         *     until the held image review queue decided it (409 `catalog.change-request-image-held`). `NEW_VARIANT` adds a child ATIN
         *     to the page (its tax facts are copied from the page's first variant and evaluated again); on a page that is on sale it
         *     is refused with `catalog.change-request-needs-tax-review` unless `resolutionParams.holdPageForTax` is true, which takes
         *     the page off sale through the live gate until tax review approves the new variant; the new ATIN is in the decided
         *     event (`resultAtin`). `WRONG_MATCH` is resolved with `CORRECT_GTIN`, `MOVE_VARIANT` (the variant keeps its ATIN and
         *     joins another page; its offers follow) or `SPLIT_VARIANT` (the variant keeps its ATIN and becomes the only variant of a
         *     new page in review) or rejected; `DUPLICATE_PAGE` with `MERGE` (offers move to the surviving
         *     page, the old ATIN redirects) or rejected. Deciding twice is 409 `catalog.change-request-decided`. Publishes
         *     `catalog.change_request.decided` (who, what, why).
         */
        post: operations["decideChangeRequest"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/gtin-exemptions/mine": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * The organisation's requests to sell an item without a barcode
         * @description While PENDING the page is `PENDING_EXEMPTION` and not live; the seller reads "We are checking that this item has no barcode."
         */
        get: operations["listMyGtinExemptions"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/gtin-exemptions": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Staff queue of no-barcode exemption requests (catalog:moderate)
         * @description Oldest first. Each request carries duplicate hints (title, brand and part number similarity) so staff can spot a page that already exists.
         */
        get: operations["listGtinExemptions"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/gtin-exemptions/{id}/decision": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /**
         * Approve or reject a no-barcode exemption with a reason (catalog:moderate)
         * @description Approving moves the page from `PENDING_EXEMPTION` to `IN_REVIEW` (never LIVE: the normal review and the tax gate
         *     still apply). Rejecting rejects the page with the reason. The reason (3 or more characters) is required and the
         *     decision is audited. 409 `catalog.exemption-decided` when already decided.
         */
        post: operations["decideGtinExemption"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/review-queue": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * One queue for staff - change requests and no-barcode exemptions, with age and SLA (catalog:moderate)
         * @description Merged, oldest first, server-side paging. Held images are listed by media-service (`GET /v1/assets?status=FLAGGED`)
         *     and are not part of this response yet. `overdue` is true when the item is past its SLA; the gauge
         *     `catalog_change_request_open` and `catalog_change_request_oldest_age_seconds` back the alert at 3 business days.
         */
        get: operations["reviewQueue"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/public/products/{atin}/redirect": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Where an ATIN went after two duplicate pages were merged
         * @description Anonymous. 200 with the surviving page ATIN, 404 when the ATIN was never merged away.
         */
        get: operations["atinRedirect"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/public/picture-rules": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * The picture rules in force (public)
         * @description Read by media, search, the indexer and the gateway (Go services) with a 30 second cache, and by Seller Center to word its messages. Nothing here is secret: it is the rule sellers are held to. The ETag is the stored version.
         */
        get: operations["getPublicPictureRules"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/catalog/picture-rules": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** The picture rules, who changed them last and the audit trail (catalog:moderate or catalog:picture-rules.manage) */
        get: operations["getPictureRulesSetting"];
        /**
         * Change the profile and overrides (catalog:picture-rules.manage; reason and the version loaded as If-Match)
         * @description 409 `catalog.concurrent-update` when the version is stale; 422 for an invalid value or a missing reason. An empty `overrides` object returns every knob to the profile's value.
         */
        put: operations["updatePictureRulesSetting"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/v1/catalog/settings": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /**
         * Matching, exemption and review-queue settings (catalog:moderate)
         * @description Every threshold of S381 to S387 lives here and is editable by staff; nothing is hard-coded. Defaults come from configuration until staff save a value.
         */
        get: operations["getCatalogSettings"];
        /**
         * Save the settings (catalog:moderate, audited by `updatedBy` and `version`)
         * @description 409 `catalog.concurrent-update` when `version` is stale; 422 for an invalid value (for example a reserved prefix that is not digits).
         */
        put: operations["updateCatalogSettings"];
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
        };
        PictureRulesChange: {
            /** Format: int64 */
            version: number;
            /** @enum {string|null} */
            previousProfile?: "strict" | "startup" | "testing" | null;
            /** @enum {string} */
            profile: "strict" | "startup" | "testing";
            overridden: string[];
            /** @description The staff member's id (the BFF names them) */
            changedBy: string;
            /** Format: date-time */
            changedAt: string;
            reason: string;
        };
        PictureRulesView: {
            rules: components["schemas"]["PictureRules"];
            overrides: components["schemas"]["PictureOverrides"];
            /** @description The staff member's id (the BFF names them) */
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
        /** @description Description, condition, search keywords, fulfilment, package, handling time and ship-from, and the seller's tax behaviour facts */
        ListingDetails: {
            /** @description Behaviour facts of this seller's listing (owner OFFER): sold_heated, heated_by_seller, utensils_provided. seller_is_bakery comes from the seller profile. */
            sellerBehaviour?: {
                [key: string]: unknown;
            };
            description?: string;
            /** @enum {string} */
            condition?: "NEW" | "RENEWED" | "USED_LIKE_NEW" | "USED_VERY_GOOD" | "USED_GOOD" | "USED_ACCEPTABLE";
            keywords?: string[];
            /** @enum {string} */
            fulfilment?: "SELLER" | "AFROTRANSACT";
            packaging?: components["schemas"]["PackageDimensions"];
            /**
             * Format: int32
             * @description Business days from order to dispatch, 1–30 (default 2)
             */
            handlingDays?: number;
            shipFrom?: components["schemas"]["ShipFrom"];
            /**
             * Format: uuid
             * @description The seller's size chart for this product (POST /v1/size-charts). Required when the product type's sizing trait says sizeChartRequired; every size the variants sell needs a row in it. Must be a chart of the same organisation.
             */
            sizeChartId?: string;
            /**
             * @description How the sizes fit; shown beside the size chart (defaults to the chart's own fit note)
             * @enum {string}
             */
            fitNote?: "RUNS_SMALL" | "TRUE_TO_SIZE" | "RUNS_LARGE";
            /** @description The dangerous goods answer (aerosol, flammable, battery, candle, cleaner). Required where the category's rules ask the question, ignored elsewhere. true marks the listing; fulfilment by AfroTransact and carrier-gated flows read it. */
            dangerousGoods?: boolean;
            /** @description Documents uploaded on the form. Kept and marked PENDING_REVIEW for the approval engine; they never block the listing here. */
            documents?: components["schemas"]["ListingDocument"][];
            /** @description Rule field id to the reason the seller cannot provide a field the rules mark required_or_exemption */
            exemptions?: {
                [key: string]: string;
            };
        };
        /** @description A document uploaded on the product form, reviewed by the approval engine */
        ListingDocument: {
            kind: string;
            url: string;
            fileName?: string;
            contentType: string;
            /** Format: int64 */
            bytes?: number;
            /** Format: date */
            expiresOn?: string;
            /** @description PENDING_REVIEW until the approval engine decides; set by the server */
            status?: string;
        };
        /** @description One field of the matrix for this category. A hidden field is not shown and a submitted value is ignored. A required_or_exemption field may be left empty when listing.exemptions gives a reason. */
        ListingRuleField: {
            id?: string;
            group?: string;
            label?: string;
            /** @enum {string} */
            status?: "required" | "required_or_exemption" | "document" | "optional" | "hidden";
            note?: string;
            control?: string;
            attributeKey?: string;
            options?: string[];
            units?: string[];
            perVariant?: boolean;
        };
        /** @description The listing rules of one category, from the single rules source. replacedAttributeKeys are the per-product-type detail keys the rules own. */
        ListingRules: {
            categoryCode?: string;
            categoryName?: string;
            department?: string;
            kind?: string;
            kindName?: string;
            approval?: string;
            note?: string;
            provisional?: boolean;
            fields?: components["schemas"]["ListingRuleField"][];
            replacedAttributeKeys?: string[];
        };
        /** @description Packed size (inches) and weight (pounds) */
        PackageDimensions: {
            /** Format: double */
            lengthIn?: number;
            /** Format: double */
            widthIn?: number;
            /** Format: double */
            heightIn?: number;
            /** Format: double */
            weightLb?: number;
        };
        /** @description A picture of the listing, by public URL or, for a photo held for review, by media asset id. Give url or assetId. */
        ProductImage: {
            /** @description Public URL. Empty while the photo is held for review (then assetId is set); send assetId instead of url for such a photo */
            url?: string;
            /** Format: int32 */
            width?: number;
            /** Format: int32 */
            height?: number;
            /** Format: int64 */
            bytes?: number;
            contentType?: string;
            /** @description Optional alternative text (what the picture shows), stored with the image */
            alt?: string;
            /** @description LABEL for the label photo (ingredients and nutrition panel, Supplement Facts, Drug Facts); absent for a product picture */
            role?: string;
            /** @description Media asset id of a photo uploaded to media-service (S390). Send it instead of url for a photo that is held for review (it has no public URL): catalog asks media (the asset must belong to the seller), publishes the photo into the listing when it is cleared and keeps the listing off sale while it is held. A photo that media already published may also be given by id: catalog replaces it with its public URL. Rejected, unknown or another seller's assets are refused (422, images[i], or variants[i].images in a variant's own pictures). A variant's own pictures can be given by id too: they are held the same way, and the listing stays off sale while any of them is held (422 ImageHeld on approve or resume). */
            assetId?: string;
            /** @description Response only. True while the photo is held for review ("We are checking your photo"); the listing is saved and can be submitted but is not live until the photo is cleared */
            readonly held?: boolean;
        };
        /** @description The seller's ship-from location (snapshot) */
        ShipFrom: {
            locationId?: string;
            label?: string;
            city?: string;
            region?: string;
            country?: string;
            postalCode?: string;
        };
        /** @description Inline price update for one variant without re-validating product attributes or listing details */
        UpdatePriceRequest: {
            /** Format: int64 */
            priceMinor: number;
            /** @description Target variant ATIN; optional when the product has exactly one variant */
            variantAtin?: string;
            /**
             * Format: int64
             * @description Expected product version (409 when the product changed since)
             */
            version?: number;
        };
        /** @description The whole editable content of a product (one-step form in edit mode). Variants are matched by sellerSku; a published listing keeps its category and variants */
        UpdateProductRequest: {
            /** Format: uuid */
            categoryId?: string;
            title: string;
            attributes?: {
                [key: string]: string;
            };
            images: components["schemas"]["ProductImage"][];
            variationTheme?: string;
            variants: components["schemas"]["VariantRequest"][];
            preorderEligible?: boolean;
            shipsNow?: boolean;
            listing?: components["schemas"]["ListingDetails"];
            /**
             * Format: int64
             * @description The version the edit is based on (409 when the product changed since)
             */
            version?: number;
            /** Format: uuid */
            draftId?: string;
        };
        /** @description sellerSku is optional (generated, stable and organisation-prefixed, when empty). Variants are matched by sellerSku, else gtin, else atin. */
        VariantRequest: {
            options: {
                [key: string]: string;
            };
            /** @description The seller's own SKU. Optional; when empty the service generates one (see Variant.sellerSkuGenerated). */
            sellerSku?: string;
            /** @description Existing variant ATIN, used to match a variant when sellerSku and gtin are absent (bulk update) */
            atin?: string;
            /** @description Product tax facts of this variant by fact id (owner VARIANT): net_weight_oz, servings_per_package, juice_percent, label_type, is_candy... Evidence files are uploaded through the tax-evidence endpoint, not sent here. */
            taxFacts?: {
                [key: string]: unknown;
            };
            gtin?: string;
            gtinExempt?: boolean;
            /** Format: int64 */
            priceMinor?: number;
            /** Format: int32 */
            quantity?: number;
            /**
             * Format: int64
             * @description "Was" price shown struck through; above priceMinor
             */
            compareAtMinor?: number;
            /** @description Images of this variant only (e.g. its colour) */
            images?: components["schemas"]["ProductImage"][];
            packaging?: components["schemas"]["PackageDimensions"];
        };
        Product: {
            /** Format: uuid */
            id?: string;
            atin?: string;
            taxStatus?: components["schemas"]["VariantTaxStatus"];
            ownerKind?: string;
            ownerOrgId?: string;
            /** Format: uuid */
            categoryId?: string;
            /** Format: uuid */
            categoryRequestId?: string;
            productType?: string;
            title?: string;
            attributes?: {
                [key: string]: string;
            };
            images?: components["schemas"]["ProductImage"][];
            variationTheme?: string;
            variants?: components["schemas"]["Variant"][];
            status?: string;
            moderationNote?: string;
            /** Format: date-time */
            createdAt?: string;
            /** Format: date-time */
            updatedAt?: string;
            /** Format: int64 */
            version?: number;
            preorderEligible?: boolean;
            shipsNow?: boolean;
            listing?: components["schemas"]["ListingDetails"];
            /** @description What the catalog's state machine allows on this page now, whatever the caller's permissions: approve, reject, pause, resume, takedown, restore */
            allowedActions?: string[];
            /** @description True while the tax gate holds the listing (in review, not live, until tax review approves its tax details) */
            heldForTax?: boolean;
        };
        Variant: {
            /** Format: uuid */
            id?: string;
            atin?: string;
            sellerSku?: string;
            /** @description True when the service generated sellerSku because the seller left it empty */
            sellerSkuGenerated?: boolean;
            taxFacts?: {
                [key: string]: unknown;
            };
            taxStatus?: components["schemas"]["VariantTaxStatus"];
            /** @description Facts still needed before this variant can be published (empty when taxStatus is READY) */
            missingTaxFacts?: components["schemas"]["MissingTaxFact"][];
            gtin?: string;
            gtinExempt?: boolean;
            options?: {
                [key: string]: string;
            };
            /** Format: int64 */
            priceMinor?: number;
            currency?: string;
            /** Format: int32 */
            quantity?: number;
            /** Format: int64 */
            compareAtMinor?: number;
            images?: components["schemas"]["ProductImage"][];
            packaging?: components["schemas"]["PackageDimensions"];
        };
        /** @description Pre-order flags of a product (S272) */
        PreorderFlagsRequest: {
            preorderEligible: boolean;
            shipsNow: boolean;
        };
        JsonNode: {
            empty?: boolean;
            array?: boolean;
            null?: boolean;
            object?: boolean;
            float?: boolean;
            valueNode?: boolean;
            container?: boolean;
            missingNode?: boolean;
            /** @enum {string} */
            nodeType?: "ARRAY" | "BINARY" | "BOOLEAN" | "MISSING" | "NULL" | "NUMBER" | "OBJECT" | "POJO" | "STRING";
            string?: boolean;
            integralNumber?: boolean;
            pojo?: boolean;
            floatingPointNumber?: boolean;
            short?: boolean;
            int?: boolean;
            long?: boolean;
            double?: boolean;
            bigDecimal?: boolean;
            bigInteger?: boolean;
            /** @deprecated */
            textual?: boolean;
            boolean?: boolean;
            binary?: boolean;
            number?: boolean;
            embeddedValue?: boolean;
        };
        /** @description Autosave: replaces the payload when version still matches */
        SaveDraftRequest: {
            /** Format: int64 */
            version?: number;
            title?: string;
            categoryPath?: string;
            payload: components["schemas"]["JsonNode"];
        };
        ProductDraft: {
            /** Format: uuid */
            id?: string;
            /** Format: uuid */
            productId?: string;
            title?: string;
            categoryPath?: string;
            payload?: components["schemas"]["JsonNode"];
            /** Format: date-time */
            createdAt?: string;
            /** Format: date-time */
            updatedAt?: string;
            /** Format: int64 */
            version?: number;
        };
        /** @description Reason code required; details required for OTHER */
        ReportListingRequest: {
            /** @enum {string} */
            reasonCode: "PROHIBITED_ITEM" | "UNAPPROVED_HEALTH_CLAIM" | "RESTRICTED_INGREDIENT" | "COUNTERFEIT" | "IMAGE_POLICY" | "MISLEADING_CONTENT" | "LABELLING" | "SHIPPING_METHOD" | "DUPLICATE_LISTING" | "WRONG_CATEGORY" | "OTHER";
            details?: string;
        };
        /** @description A report or flag on a live listing (catalog.product.flagged) */
        ListingFlag: {
            /** Format: uuid */
            id?: string;
            /** Format: uuid */
            productId?: string;
            /** @enum {string} */
            source?: "CUSTOMER_REPORT" | "STAFF" | "AUTOMATED";
            /** @enum {string} */
            reasonCode?: "PROHIBITED_ITEM" | "UNAPPROVED_HEALTH_CLAIM" | "RESTRICTED_INGREDIENT" | "COUNTERFEIT" | "IMAGE_POLICY" | "MISLEADING_CONTENT" | "LABELLING" | "SHIPPING_METHOD" | "DUPLICATE_LISTING" | "WRONG_CATEGORY" | "OTHER";
            details?: string;
            riskLevel?: string;
            /** Format: date-time */
            createdAt?: string;
            created?: boolean;
        };
        /** @description Exactly one of categoryId or categoryRequestId. variationTheme empty (or absent) = a product without variations: exactly one variant without options */
        CreateProductRequest: {
            /** Format: uuid */
            categoryId?: string;
            /** Format: uuid */
            categoryRequestId?: string;
            title: string;
            attributes?: {
                [key: string]: string;
            };
            images: components["schemas"]["ProductImage"][];
            variationTheme?: string;
            variants: components["schemas"]["VariantRequest"][];
            currency?: string;
            /** @description May be sold in a pre-order window; default true for food product types */
            preorderEligible?: boolean;
            /** @description Always ships now by carrier (never a pre-order); default false */
            shipsNow?: boolean;
            listing?: components["schemas"]["ListingDetails"];
            /**
             * Format: uuid
             * @description The saved draft this submission comes from; deleted with the submission
             */
            draftId?: string;
        };
        /** @description Reason code required; note required for OTHER */
        TakedownRequest: {
            /** @enum {string} */
            reasonCode: "PROHIBITED_ITEM" | "UNAPPROVED_HEALTH_CLAIM" | "RESTRICTED_INGREDIENT" | "COUNTERFEIT" | "IMAGE_POLICY" | "MISLEADING_CONTENT" | "LABELLING" | "SHIPPING_METHOD" | "DUPLICATE_LISTING" | "WRONG_CATEGORY" | "OTHER";
            note?: string;
        };
        RestoreListingRequest: {
            note?: string;
        };
        ModerationNote: {
            note: string;
        };
        /** @description Reason code required; details required for OTHER */
        FlagListingRequest: {
            /** @enum {string} */
            reasonCode: "PROHIBITED_ITEM" | "UNAPPROVED_HEALTH_CLAIM" | "RESTRICTED_INGREDIENT" | "COUNTERFEIT" | "IMAGE_POLICY" | "MISLEADING_CONTENT" | "LABELLING" | "SHIPPING_METHOD" | "DUPLICATE_LISTING" | "WRONG_CATEGORY" | "OTHER";
            details?: string;
            riskLevel?: string;
        };
        /** @description A new draft; with productId it is the unsaved edit of that product (one per product: saving another replaces it) */
        CreateDraftRequest: {
            /** Format: uuid */
            productId?: string;
            title?: string;
            categoryPath?: string;
            /** @description The form's product input as entered (need not be valid) */
            payload: components["schemas"]["JsonNode"];
        };
        /** @description One label. UNIT/SHELF/CUSTOM: Code 128 of `data` (or EAN-13 of `gtin`); RETAIL: EAN-13 / UPC-A of `gtin` (GS1-128 (01) for GTIN-8/14); CASE: GS1-128 (01) `gtin` + (10) lot, (11) production, (15) best before, (17) expiry, (21) serial; PALLET: GS1-128 (00) `sscc` + optional (02) `gtin` with (37) `count`. `symbology` overrides the default. */
        LabelRequest: {
            /** @enum {string} */
            kind: "UNIT" | "RETAIL" | "SHELF" | "CASE" | "PALLET" | "CUSTOM";
            /** @enum {string} */
            symbology?: "CODE_128" | "GS1_128" | "EAN_13";
            /** @example ATF3XK8P2QL */
            data?: string;
            /** @example 9501101530003 */
            gtin?: string;
            /** @example 106141411234567897 */
            sscc?: string;
            lot?: string;
            /** Format: date */
            productionDate?: string;
            /** Format: date */
            bestBefore?: string;
            /** Format: date */
            expiry?: string;
            serial?: string;
            /** Format: int32 */
            count?: number;
            caption?: string;
            title?: string;
            lines?: string[];
            /**
             * Format: int32
             * @description 1–1000, default 1
             */
            copies?: number;
        };
        /** @description Up to 500 labels rendered as one PDF (pages or sheets) or one ZPL stream. */
        LabelBatchRequest: {
            labels: components["schemas"]["LabelRequest"][];
            /**
             * @description PDF: LABEL = one page per label (label printers, default), SHEET = tiled on paper
             * @enum {string}
             */
            layout?: "LABEL" | "SHEET";
            /**
             * @description PDF sheets: LETTER (default) or A4
             * @enum {string}
             */
            paper?: "LETTER" | "A4";
        };
        /** @description A bulk upload: validation counts and import progress */
        ProductImport: {
            /** Format: uuid */
            id?: string;
            reference?: string;
            fileName?: string;
            /** @enum {string} */
            format?: "XLSX" | "CSV";
            /** @enum {string} */
            mode?: "CREATE" | "UPDATE" | "OFFER" | "PRICE_QTY";
            productType?: string;
            /** @enum {string} */
            status?: "VALIDATED" | "QUEUED" | "RUNNING" | "COMPLETED" | "FAILED";
            validOnly?: boolean;
            /** Format: int32 */
            totalRows?: number;
            /** Format: int32 */
            validRows?: number;
            /** Format: int32 */
            warningRows?: number;
            /** Format: int32 */
            errorRows?: number;
            /** Format: int32 */
            productCount?: number;
            /** Format: int32 */
            processedRows?: number;
            /** Format: int32 */
            createdProducts?: number;
            /** Format: int32 */
            updatedProducts?: number;
            /** Format: int32 */
            failedRows?: number;
            header?: string[];
            fileWarnings?: string[];
            uploadedBy?: string;
            uploadedByName?: string;
            notifySeller?: boolean;
            /** Format: date-time */
            createdAt?: string;
            /** Format: date-time */
            startedAt?: string;
            /** Format: date-time */
            finishedAt?: string;
            /** @description SHA-256 of the uploaded file (S393) */
            fileSha256?: string;
            /**
             * Format: uuid
             * @description The organisation's earlier upload of the same file in the same mode: offer to show that result instead of running it again (S393)
             */
            sameFileAs?: string;
            /**
             * Format: int32
             * @description Rows that created an offer on an existing page
             */
            offersCreated?: number;
            /**
             * Format: int32
             * @description Valid rows that are not for sale yet: no resolved tax decision, a selling approval is missing, or moderation holds the image. Never live (S393)
             */
            heldRows?: number;
        };
        /** @description validOnly: import the valid and warning rows and skip the rows with errors (required when the upload has errors) */
        StartImportRequest: {
            validOnly?: boolean;
        };
        CreateCategoryRequest: {
            parentPath: string;
            name: string;
            exampleProduct: string;
            detailsNeeded: string;
        };
        CategoryRequest: {
            /** Format: uuid */
            id?: string;
            reference?: string;
            orgId?: string;
            path?: string;
            parentPath?: string;
            name?: string;
            exampleProduct?: string;
            detailsNeeded?: string;
            status?: string;
            /** Format: uuid */
            resolvedCategoryId?: string;
            decisionNote?: string;
            /** Format: date-time */
            createdAt?: string;
            /** Format: date-time */
            decidedAt?: string;
            /** Format: int64 */
            productsWaiting?: number;
        };
        RejectCategoryRequest: {
            note: string;
        };
        /** @description parentCategoryId is a department (a category named categoryName, default the requested name, is created for it) or a category. Give productType (an existing schema) or newProductType (a new one), not both. */
        ApproveCategoryRequest: {
            /** Format: uuid */
            parentCategoryId: string;
            categoryName?: string;
            productType?: string;
            newProductType?: components["schemas"]["TaxonomyNewProductType"];
            note?: string;
        };
        VariantLookup: {
            product?: components["schemas"]["Product"];
            variant?: components["schemas"]["Variant"];
        };
        PublicProduct: {
            /** Format: uuid */
            id?: string;
            atin?: string;
            ownerKind?: string;
            sellerOrgId?: string;
            /** Format: uuid */
            categoryId?: string;
            productType?: string;
            title?: string;
            attributes?: {
                [key: string]: string;
            };
            images?: components["schemas"]["ProductImage"][];
            variationTheme?: string;
            variants?: components["schemas"]["Variant"][];
            preorderEligible?: boolean;
            shipsNow?: boolean;
            /** @description Average stars, review count and star breakdown over the product's published reviews (S324); zeros without reviews */
            rating?: components["schemas"]["ProductRating"];
            /** @description The seller's size chart (columns, rows in the chart's unit and converted, fit note, how to measure) when the product has one */
            sizeChart?: components["schemas"]["PublicSizeChart"];
            /** @description The tax profile (category code) tax-returns decides this product's tax by; null while the category has none. Read by checkout and tax-returns, not for browsing. */
            categoryCode?: string | null;
            listing?: components["schemas"]["PublicListing"];
        };
        /** @description The seller's answers about how the item is sold (the tax behaviour facts); nothing else of the listing is public */
        PublicListing: {
            /** @description sold_heated, heated_by_seller, utensils_provided, seller_is_bakery by fact id; empty when none */
            sellerBehaviour?: {
                [key: string]: unknown;
            };
        };
        /** @description A review photo: the public https URL media-service gave the uploaded, moderated image */
        ReviewPhoto: {
            url: string;
        };
        /** @description Stars are required; title, text and up to 5 photos are optional. reviewerName is the shopper's account name: only the first name and last initial are kept */
        WriteReviewRequest: {
            reviewerName?: string;
            /** Format: int32 */
            rating: number;
            title?: string;
            text?: string;
            photos?: components["schemas"]["ReviewPhoto"][];
        };
        /** @description The whole review again (stars, title, text, photos) */
        EditReviewRequest: {
            /** Format: int32 */
            rating: number;
            title?: string;
            text?: string;
            photos?: components["schemas"]["ReviewPhoto"][];
        };
        /** @description Report a published review */
        ReviewReportRequest: {
            reasonCode: components["schemas"]["ReviewReasonCode"];
            details?: string;
        };
        /**
         * @description Why a review is reported or removed (OTHER needs a note when removing)
         * @enum {string}
         */
        ReviewReasonCode: "ABUSIVE" | "PERSONAL_INFORMATION" | "SPAM" | "OFF_TOPIC" | "CONFLICT_OF_INTEREST" | "OTHER";
        ReviewReportResult: {
            created: boolean;
            /** Format: int32 */
            reports: number;
        };
        /** @description The product owner's single public reply */
        ReviewReplyRequest: {
            text: string;
        };
        ReviewApproveRequest: {
            note?: string;
        };
        /** @description reasonCode is required; note is required for OTHER */
        ReviewRemoveRequest: {
            reasonCode: components["schemas"]["ReviewReasonCode"];
            note?: string;
        };
        /** @description Average stars over published reviews, the count and how many reviews gave 1, 2, 3, 4 and 5 stars */
        ProductRating: {
            /** @description Two decimals; 0 without reviews */
            average: number;
            /** Format: int32 */
            count: number;
            /** @description Counts for 1, 2, 3, 4 and 5 stars, in that order */
            breakdown: number[];
        };
        ReviewReply: {
            text: string;
            /** Format: date-time */
            at: string;
        };
        /** @description The last moderation decision: why a review was refused or removed */
        ReviewModeration: {
            by?: string;
            /** Format: date-time */
            at?: string;
            reasonCode?: components["schemas"]["ReviewReasonCode"];
            note?: string;
        };
        /** @description A published review as shoppers see it - Verified purchase, the reviewer's first name and last initial only */
        PublicReview: {
            /** Format: uuid */
            id: string;
            reviewerName: string;
            /** Format: int32 */
            rating: number;
            title?: string;
            text?: string;
            photos: components["schemas"]["ReviewPhoto"][];
            verifiedPurchase: boolean;
            /** Format: date-time */
            createdAt: string;
            reply?: components["schemas"]["ReviewReply"];
        };
        /** @description One page of published reviews and the product's rating */
        PublicReviewPage: {
            rating: components["schemas"]["ProductRating"];
            items: components["schemas"]["PublicReview"][];
            /** Format: int64 */
            total: number;
            /** Format: int32 */
            page: number;
            /** Format: int32 */
            size: number;
        };
        /** @description The customer's own review in any state; moderation says why it was refused */
        OwnReview: {
            /** Format: uuid */
            id: string;
            atin: string;
            productTitle: string;
            reviewerName: string;
            /** Format: int32 */
            rating: number;
            title?: string;
            text?: string;
            photos: components["schemas"]["ReviewPhoto"][];
            /** @enum {string} */
            status: "PENDING" | "PUBLISHED" | "REJECTED" | "REMOVED" | "DELETED";
            /** Format: date-time */
            createdAt: string;
            /** Format: date-time */
            updatedAt: string;
            /** Format: date-time */
            editableUntil: string;
            editable: boolean;
            moderation?: components["schemas"]["ReviewModeration"];
            reply?: components["schemas"]["ReviewReply"];
        };
        /** @description What the signed-in customer can do about a product: eligible means they received it and have not reviewed it yet; reason says why not (not-purchased, already-reviewed) */
        MyReview: {
            eligible: boolean;
            reason?: string;
            review?: components["schemas"]["OwnReview"];
        };
        /** @description A published review of the organisation's product, with the customer's identity left out */
        SellerReview: {
            /** Format: uuid */
            id: string;
            atin: string;
            productTitle: string;
            reviewerName: string;
            /** Format: int32 */
            rating: number;
            title?: string;
            text?: string;
            photos: components["schemas"]["ReviewPhoto"][];
            verifiedPurchase: boolean;
            /** Format: date-time */
            createdAt: string;
            /** Format: int32 */
            reportCount: number;
            reply?: components["schemas"]["ReviewReply"];
        };
        SellerReviewPage: {
            items: components["schemas"]["SellerReview"][];
            /** Format: int64 */
            total: number;
            /** Format: int32 */
            page: number;
            /** Format: int32 */
            size: number;
        };
        /** @description A review for moderation - the author's id, the delivering order, what the automatic checks found and the decision */
        ProductReview: {
            /** Format: uuid */
            id: string;
            /** Format: uuid */
            productId: string;
            atin: string;
            productTitle: string;
            sellerOrgId: string;
            customerId: string;
            reviewerName: string;
            orderNumber: string;
            /** Format: int32 */
            rating: number;
            title?: string;
            text?: string;
            photos: components["schemas"]["ReviewPhoto"][];
            /** @enum {string} */
            status: "PENDING" | "PUBLISHED" | "REJECTED" | "REMOVED" | "DELETED";
            flags: ("PROFANITY" | "LINK" | "EMAIL" | "PHONE")[];
            /** Format: date-time */
            createdAt: string;
            /** Format: date-time */
            updatedAt: string;
            /** Format: int32 */
            reportCount: number;
            moderation?: components["schemas"]["ReviewModeration"];
            reply?: components["schemas"]["ReviewReply"];
            /** Format: int64 */
            version: number;
        };
        ProductReviewPage: {
            items: components["schemas"]["ProductReview"][];
            /** Format: int64 */
            total: number;
            /** Format: int32 */
            page: number;
            /** Format: int32 */
            size: number;
        };
        PublicVariant: {
            product?: components["schemas"]["PublicProduct"];
            variant?: components["schemas"]["Variant"];
        };
        ProductPage: {
            items?: components["schemas"]["Product"][];
            /** Format: int64 */
            total?: number;
            /** Format: int32 */
            page?: number;
            /** Format: int32 */
            size?: number;
        };
        SearchExportPage: {
            items?: components["schemas"]["SearchExportItem"][];
            /**
             * Format: uuid
             * @description after for the next page; null on the last page
             */
            nextAfter?: string;
        };
        SearchExportItem: {
            product?: components["schemas"]["ProductEventPayload"];
            /**
             * Format: date-time
             * @description When the product's state last changed
             */
            version?: string;
            /** @description Null when the product never had a published review */
            rating?: components["schemas"]["SearchExportRating"];
        };
        SearchExportRating: {
            average?: number;
            /** Format: int32 */
            count?: number;
            /** Format: date-time */
            updatedAt?: string;
        };
        /** @description Payload of catalog.product.* events; consumed by offers, inventory, search indexer and trust-ops. */
        ProductEventPayload: {
            /** Format: uuid */
            productId?: string;
            atin?: string;
            ownerKind?: string;
            ownerOrgId?: string;
            status?: string;
            title?: string;
            /** Format: uuid */
            categoryId?: string;
            productTypeCode?: string;
            variants?: components["schemas"]["VariantPayload"][];
            note?: string;
            /** @description The owner's listings are hidden by seller-service compliance enforcement: keep the product out of public surfaces regardless of status */
            sellerHidden?: boolean;
            /** @description Takedown reason code on catalog.product.taken_down; null otherwise */
            reasonCode?: string;
            preorderEligible?: boolean;
            shipsNow?: boolean;
            /** @description Public URL of the main (first) image; null without images */
            imageUrl?: string;
            /** @description The brand attribute; null when absent */
            brand?: string;
            /** @description Diaspora communities from the community / communities attribute; empty when absent */
            communities?: string[];
            /** @description The listed item condition (NEW, RENEWED, USED_*) */
            condition?: string;
            /** @description SELLER or AFROTRANSACT (Fulfilled by AfroTransact) */
            fulfilment?: string;
            /** Format: int32 */
            handlingDays?: number;
            shipFrom?: components["schemas"]["ShipFromRef"];
            /** @description The shopper description (searched); null when none */
            description?: string;
            /** @description The seller's search keywords (searched, as well as the title and description) */
            keywords?: string[];
        };
        /** @description Variant part of the payload; compareAtMinor is the offer's list price ("was" price), may be null. */
        VariantPayload: {
            atin?: string;
            sellerSku?: string;
            gtin?: string;
            /** Format: int64 */
            priceMinor?: number;
            currency?: string;
            /** Format: int32 */
            quantity?: number;
            /** Format: int64 */
            compareAtMinor?: number;
        };
        /** @description The seller's ship-from location a listing ships from (snapshot of the seller-service address). */
        ShipFromRef: {
            locationId?: string;
            label?: string;
            city?: string;
            region?: string;
            country?: string;
            postalCode?: string;
        };
        AttributeDefinition: {
            key?: string;
            label?: string;
            options?: string[];
            required?: boolean;
            multiline?: boolean;
            /**
             * @description BOOLEAN, DECIMAL (with unit), INTEGER, PERCENT and FILE (evidence upload) are the typed tax facts; older kinds are unchanged
             * @enum {string}
             */
            kind?: "TEXT" | "MULTILINE" | "ENUM" | "NUMBER" | "BRAND" | "BOOLEAN" | "DECIMAL" | "INTEGER" | "PERCENT" | "FILE";
            units?: string[];
            /** @description Unit of a DECIMAL or PERCENT value, e.g. oz or % */
            unit?: string;
            /** @enum {string} */
            section?: "DETAILS" | "FOOD" | "REGULATED" | "TAX";
            help?: string;
            applies?: boolean;
            /** @description True when the attribute is a tax fact; its key is the fact id of contracts/openapi/tax-returns.yaml FactDefinition and the value is sent to /v1/tax/classifications/resolve */
            taxFact?: boolean;
            /**
             * @description VARIANT facts are stored on the variant (taxFacts); OFFER facts are the seller's behaviour and are stored with the listing (listing.sellerBehaviour)
             * @enum {string}
             */
            owner?: "VARIANT" | "OFFER";
            showWhen?: components["schemas"]["ShowCondition"];
            requiredWhen?: components["schemas"]["ShowCondition"];
            /** @description A FILE attribute that is proof for an exemption claim (uploaded through the tax-evidence endpoint) */
            evidence?: boolean;
            /** @description ENUM tax facts: the plain label of each option value */
            optionLabels?: {
                [key: string]: string;
            };
        };
        /** @description Expression tree: {all:[..]}, {any:[..]}, {not:..} or a leaf {op: isTrue|isFalse|eq|in|gt|gte|lt|lte, fact, value|values} over fact ids; null means always. Same grammar as tax-returns Condition. */
        ShowCondition: {
            [key: string]: unknown;
        } | null;
        /** @description Attributes carry kind (TEXT, MULTILINE, ENUM, NUMBER), units, the form section (DETAILS, FOOD, REGULATED) and a help line; traits decide the conditional form sections */
        ProductType: {
            code?: string;
            label?: string;
            identifierRule?: string;
            attributes?: components["schemas"]["AttributeDefinition"][];
            themes?: components["schemas"]["VariationTheme"][];
            traits?: components["schemas"]["ProductTypeTraits"];
        };
        ProductTypeTraits: {
            food?: boolean;
            perishable?: boolean;
            regulated?: boolean;
            preorder?: boolean;
            sizing?: components["schemas"]["SizingTrait"];
        };
        VariationDimension: {
            name?: string;
            options?: string[];
            allowCustomValues?: boolean;
        };
        VariationTheme: {
            name?: string;
            dimensions?: components["schemas"]["VariationDimension"][];
        };
        ProductDraftSummary: {
            /** Format: uuid */
            id?: string;
            /** Format: uuid */
            productId?: string;
            title?: string;
            categoryPath?: string;
            /** Format: date-time */
            updatedAt?: string;
            /** Format: int64 */
            version?: number;
            /**
             * Format: int32
             * @description How many of the five basics (category, title, a photo, a price, a description) the draft still lacks; 0 = ready to review
             */
            todo?: number;
        };
        BakeryClaims: {
            organisations?: string[];
        };
        ProductImportPage: {
            items?: components["schemas"]["ProductImport"][];
            /** Format: int64 */
            total?: number;
            /** Format: int32 */
            page?: number;
            /** Format: int32 */
            size?: number;
        };
        /** @description column = the column key (price, attr:material); null for the row */
        ImportRowMessage: {
            column?: string;
            /** Format: int32 */
            columnIndex?: number;
            /** @enum {string} */
            severity?: "ERROR" | "WARNING";
            message?: string;
        };
        ProductImportRow: {
            /** Format: int32 */
            rowNumber?: number;
            groupKey?: string;
            sku?: string;
            /** @enum {string} */
            status?: "VALID" | "WARNING" | "ERROR";
            /** @enum {string} */
            outcome?: "PENDING" | "CREATED" | "UPDATED" | "OFFER_CREATED" | "HELD" | "FAILED" | "SKIPPED";
            outcomeNote?: string;
            /** Format: uuid */
            productId?: string;
            /** @description The page or variant the row ended on or matched (offer rows, S393) */
            atin?: string;
            /**
             * Format: uuid
             * @description The offer the row created or changed
             */
            offerId?: string;
            messages?: components["schemas"]["ImportRowMessage"][];
            cells?: string[];
            /** @description The row's images as the preview shows them (S310) */
            images?: components["schemas"]["ImportRowImage"][];
        };
        /** @description One image of an upload row: where it comes from (LINK = an https URL cell, FILE = a library file name in an image cell, SKU = a library file named after the SKU) and what was found (FOUND = a library image, LINK = a link copied when the import runs, HELD = a library image held by moderation, MISSING = no such library image, BAD_LINK = not a usable https link) */
        ImportRowImage: {
            /** @enum {string} */
            slot: "MAIN" | "PT01" | "PT02" | "PT03" | "PT04" | "PT05" | "PT06" | "PT07" | "PT08" | "SWCH";
            /** @enum {string} */
            source: "LINK" | "FILE" | "SKU";
            /** @description The link, the file name or the matched library file name */
            ref: string;
            /** @enum {string} */
            state: "FOUND" | "LINK" | "HELD" | "MISSING" | "BAD_LINK";
            /** @description Thumbnail of a FOUND library image */
            url?: string;
            /** Format: int32 */
            width?: number;
            /** Format: int32 */
            height?: number;
            message?: string;
        };
        ProductImportRowPage: {
            items?: components["schemas"]["ProductImportRow"][];
            /** Format: int64 */
            total?: number;
            /** Format: int32 */
            page?: number;
            /** Format: int32 */
            size?: number;
        };
        GtinCheck: {
            digits?: string;
            /** @description The 14-digit match key (UPC-A and EAN-13 of one item are equal); null when the code is not valid */
            gtin14?: string;
            /**
             * @description MATCH when a page already uses the barcode, NO_MATCH, INVALID, RESTRICTED (store-use or coupon number)
             * @enum {string}
             */
            result?: "MATCH" | "NO_MATCH" | "INVALID" | "RESTRICTED";
            valid?: boolean;
            suggestion?: string;
            existingAtin?: string;
            message?: string;
        };
        CategoryHint: {
            /** Format: uuid */
            categoryId?: string;
            path?: string;
            level?: string;
            productTypeCode?: string;
            matchedOn?: string;
        };
        GtinPrefill: {
            gtin?: string;
            found?: boolean;
            existingAtin?: string;
            title?: string;
            brand?: string;
            netContent?: string;
            description?: string;
            imageUrls?: string[];
            importedFrom?: {
                [key: string]: string;
            };
            categoryHints?: components["schemas"]["CategoryHint"][];
            sources?: string[];
            cached?: boolean;
            message?: string;
        };
        /**
         * @description READY = the tax rules resolved to a chargeable decision and the review (if any) is approved. The others block publication: MISSING_FACTS, PENDING_REVIEW, BLOCKED, NEEDS_APPROVAL, REFINE_CODE, CONFLICT_OPEN (same meaning as tax-returns ResolveStatus) and REJECTED.
         * @enum {string}
         */
        VariantTaxStatus: "READY" | "MISSING_FACTS" | "PENDING_REVIEW" | "BLOCKED" | "NEEDS_APPROVAL" | "REFINE_CODE" | "CONFLICT_OPEN" | "REJECTED";
        MissingTaxFact: {
            factId: string;
            label?: string;
            /** @description Plain words for the seller */
            message: string;
        };
        /** @description What one run of the tax gate sweep did */
        TaxGateSweepResult: {
            /** Format: int32 */
            closed?: number;
            /** Format: int32 */
            closedByTaxReturns?: number;
            /** Format: int32 */
            reopened?: number;
            /** Format: int32 */
            announced?: number;
            /** Format: int32 */
            checked?: number;
            /** @description False when tax-returns could not be asked */
            taxReturnsReachable?: boolean;
            /**
             * Format: int32
             * @description Listings whose held-photo check was skipped because the image library (media) was unavailable; they stay as they were. Tax closing is never skipped.
             */
            photoCheckSkipped?: number;
        };
        /** @description Live listings that have a variant without a stored, resolved tax decision in tax-returns (the decision checkout reads). Must always be empty. */
        LiveWithoutTaxDecisionPage: {
            items?: components["schemas"]["LiveWithoutTaxDecisionItem"][];
            /** Format: int64 */
            total?: number;
            /** Format: int32 */
            page?: number;
            /** Format: int32 */
            size?: number;
            /** @description False when tax-returns could not be asked */
            taxReturnsChecked?: boolean;
        };
        LiveWithoutTaxDecisionItem: {
            /** Format: uuid */
            productId?: string;
            atin?: string;
            title?: string;
            ownerOrgId?: string;
            categoryName?: string;
            status?: string;
            /** Format: date-time */
            updatedAt?: string;
            variants?: components["schemas"]["LiveWithoutTaxDecisionVariant"][];
        };
        LiveWithoutTaxDecisionVariant: {
            atin?: string;
            sellerSku?: string;
            taxStatus?: string;
            /** @description What is missing, in plain words */
            reason?: string;
        };
        /** @description Publish gate for a product: it can go live only when status is READY (every variant READY) */
        TaxReadiness: {
            /** Format: uuid */
            productId?: string;
            status?: components["schemas"]["VariantTaxStatus"];
            categoryCode?: string;
            /** @description ACTIVE, NEEDS_APPROVAL, BLOCKED_BUNDLE, REFINE_CODE or CONFLICT_OPEN: the status gate of the category */
            categoryStatus?: string;
            /** @description Plain words when the category is not open for publishing */
            categoryMessage?: string;
            ruleVersion?: string;
            variants?: {
                atin?: string;
                sellerSku?: string;
                status?: components["schemas"]["VariantTaxStatus"];
                missingTaxFacts?: components["schemas"]["MissingTaxFact"][];
                reason?: string;
            }[];
        };
        TaxEvidence: {
            /** Format: uuid */
            id?: string;
            /** @description Re-uploading a fact adds a version */
            version?: number;
            /** Format: int64 */
            bytes?: number;
            atin?: string;
            factId?: string;
            fileName?: string;
            contentType?: string;
            url?: string;
            uploadedBy?: string;
            /** Format: date-time */
            uploadedAt?: string;
        };
        CategoryNode: {
            /** Format: uuid */
            id?: string;
            /** Format: uuid */
            parentId?: string;
            /** @description Stable machine code of the node (a department's code is what seller-service stores) */
            code?: string;
            name?: string;
            level?: string;
            productType?: string;
            path?: string;
            /** @description On a department, the evidence sellers must have on file to sell in it (FOOD_PERMIT, BEAUTY_LABELLING) */
            compliance?: string[];
            /** @description On a category node (the tax-bearing level of department > category > product type): the tax profile it uses, equal to the profile categoryCode of tax-returns (e.g. nuts-seeds). Absent on departments and product types. */
            taxProfileId?: string;
            /** @description Plain words for sellers when the category cannot take a submission (yet): why, and what happens next. Absent for open categories. */
            taxStatusMessage?: string;
            /**
             * @description Gate of the tax profile, read from tax-returns: sellers cannot publish into a category whose status is not ACTIVE
             * @enum {string}
             */
            taxStatus?: "ACTIVE" | "NEEDS_APPROVAL" | "BLOCKED_BUNDLE" | "REFINE_CODE" | "CONFLICT_OPEN";
        };
        SellerCatalogScope: {
            /** @description AfroTransact Retail and staff; every department is allowed */
            exempt?: boolean;
            departments?: components["schemas"]["SellerScopeDepartment"][];
            /** @description True when an allowed department has a product type with the sizing trait */
            hasSizing?: boolean;
            requests?: components["schemas"]["SellerScopeRequest"][];
        };
        SellerScopeDepartment: {
            /** Format: uuid */
            id?: string;
            code?: string;
            name?: string;
            hasSizing?: boolean;
        };
        SellerScopeRequest: {
            departmentCode?: string;
            departmentName?: string;
            /** @enum {string} */
            status?: "PENDING" | "APPROVED" | "REJECTED";
            needs?: string[];
            /** Format: date-time */
            createdAt?: string;
        };
        ImageTaskList: {
            items?: components["schemas"]["ImageTask"][];
        };
        /** @description An Improve your image task */
        ImageTask: {
            /** Format: uuid */
            productId?: string;
            atin?: string;
            title?: string;
            /** @enum {string} */
            state?: "IMPROVE" | "FAIL";
            reasons?: components["schemas"]["ImageReason"][];
            /**
             * Format: date-time
             * @description When the listing first failed (absent for IMPROVE)
             */
            failingSince?: string;
            /**
             * Format: date-time
             * @description End of the grace period (absent for IMPROVE)
             */
            hideAfter?: string;
            /** @description Whole days left of the grace period (absent for IMPROVE) */
            daysLeft?: number;
            /** @description The hide step has limited the listing */
            hidden?: boolean;
        };
        /** @description One finding in plain words; Seller Center translates by code (media's check codes plus NO_MAIN_IMAGE) */
        ImageReason: {
            code?: string;
            level?: string;
            message?: string;
        };
        ImageQualityReport: {
            /** @description Listings per state (OK, IMPROVE, FAIL) */
            counts?: {
                [key: string]: number;
            };
            /** Format: int64 */
            notScored?: number;
            reasons?: {
                [key: string]: number;
            };
            graceDays?: number;
            hideFlagOn?: boolean;
            /**
             * Format: int64
             * @description Failing listings past the grace period that the hide step would limit now
             */
            wouldHide?: number;
            /** @description Failing listings, oldest failure first (at most 200) */
            failing?: components["schemas"]["ImageQualityReportRow"][];
        };
        ImageQualityReportRow: {
            /** Format: uuid */
            productId?: string;
            atin?: string;
            ownerOrg?: string;
            title?: string;
            reasonCodes?: string[];
            /** Format: date-time */
            failingSince?: string;
            /** Format: date-time */
            hideAfter?: string;
            pastGrace?: boolean;
            hidden?: boolean;
        };
        ImageRescoreResult: {
            /** @description How many listings the batch scored */
            scored?: number;
        };
        ImageHideResult: {
            dryRun?: boolean;
            flagOn?: boolean;
            /** @description How many listings were (or would be) limited */
            listings?: number;
        };
        AttachLibraryImagesRequest: {
            /** @description Only listings with one of these SKUs (any variant); empty = every listing of the organisation */
            skus?: string[];
        };
        AttachLibraryImagesResult: {
            /** Format: int32 */
            productsUpdated: number;
            /** Format: int32 */
            imagesAttached: number;
            skipped: components["schemas"]["AttachSkipped"][];
        };
        AttachSkipped: {
            sku: string;
            reason: string;
        };
        ImageUsageRequest: {
            urls?: string[];
            skus?: string[];
        };
        ImageUsage: {
            usage: components["schemas"]["ImageUse"][];
            /** @description The requested SKUs that are SKUs of the organisation's listings (as stored) */
            knownSkus: string[];
        };
        ImageUse: {
            url: string;
            skus: string[];
        };
        BrandList: {
            /** Format: uuid */
            departmentId?: string;
            departmentName?: string;
            brands?: components["schemas"]["Brand"][];
        };
        Brand: {
            /** Format: uuid */
            id?: string;
            name?: string;
            /** @enum {string} */
            source?: "OWN" | "CATALOG";
            /** @enum {string} */
            status?: "APPROVED" | "PENDING";
            /** Format: int64 */
            ownProducts?: number;
            /** Format: int64 */
            products?: number;
        };
        /** @description parentId null orders the departments; ids must be every child of the parent, retired ones included */
        ReorderTaxonomyNodes: {
            /** Format: uuid */
            parentId?: string;
            ids: string[];
            reason: string;
        };
        TaxonomyNode: {
            /** @description Category nodes: the tax profile (category code of tax-returns) it uses; read-only here */
            taxProfileId?: string;
            /**
             * @description Category nodes: the gate of that profile; changed on the tax screens, never here
             * @enum {string}
             */
            taxStatus?: "ACTIVE" | "NEEDS_APPROVAL" | "BLOCKED_BUNDLE" | "REFINE_CODE" | "CONFLICT_OPEN";
            /** Format: uuid */
            id?: string;
            /** Format: uuid */
            parentId?: string;
            code?: string;
            name?: string;
            level?: string;
            productType?: string;
            productTypeLabel?: string;
            path?: string;
            /** Format: int32 */
            position?: number;
            active?: boolean;
            /** Format: date-time */
            retiredAt?: string;
            retiredReason?: string;
            /** Format: int64 */
            version?: number;
            /** Format: int64 */
            productCount?: number;
            /** Format: int64 */
            subtreeProductCount?: number;
            /** Format: int32 */
            childCount?: number;
        };
        CreateTaxonomyProductType: {
            code?: string;
            label: string;
            /** @enum {string} */
            identifierRule: "GTIN" | "ISBN";
            traits?: components["schemas"]["TaxonomyTraits"];
            attributes?: components["schemas"]["TaxonomyAttribute"][];
            basedOn?: string;
            reason: string;
        };
        /** @description One detail a product type asks for. applies=false keeps the definition but stops asking (brand is just an attribute; a Books type has none). */
        TaxonomyAttribute: {
            key: string;
            label: string;
            options?: string[];
            required?: boolean;
            /** @enum {string} */
            kind: "TEXT" | "MULTILINE" | "ENUM" | "NUMBER" | "BRAND";
            units?: string[];
            /** @enum {string} */
            section?: "DETAILS" | "FOOD" | "REGULATED";
            help?: string;
            applies?: boolean;
        };
        /** @description The flags replace the stored flags. sizing: absent leaves the sizing trait as it is, {enabled: false} switches it off; otherwise the fields sent change and the others keep their value (suggestedMeasurements, when sent, is the whole new list) */
        TaxonomyTraits: {
            food?: boolean;
            perishable?: boolean;
            regulated?: boolean;
            preorder?: boolean;
            sizing?: components["schemas"]["TaxonomySizing"];
        };
        /** @description A product-type schema as staff edit it: every attribute including the ones that do not apply, the version to send as If-Match, and where it is used */
        TaxonomyProductType: {
            code?: string;
            label?: string;
            identifierRule?: string;
            traits?: components["schemas"]["ProductTypeTraits"];
            attributes?: components["schemas"]["AttributeDefinition"][];
            themes?: components["schemas"]["VariationTheme"][];
            /** Format: int64 */
            version?: number;
            /** Format: date-time */
            updatedAt?: string;
            /** Format: int64 */
            productCount?: number;
            usedBy?: components["schemas"]["TaxonomyTypeUse"][];
        };
        TaxonomyTypeUse: {
            /** Format: uuid */
            nodeId?: string;
            path?: string;
            active?: boolean;
        };
        CreateTaxonomyNode: {
            /** @enum {string} */
            level: "DEPARTMENT" | "CATEGORY" | "PRODUCT_TYPE";
            /** Format: uuid */
            parentId?: string;
            name: string;
            code?: string;
            productType?: string;
            newProductType?: components["schemas"]["TaxonomyNewProductType"];
            reason: string;
        };
        TaxonomyNewProductType: {
            code?: string;
            label: string;
            /** @enum {string} */
            identifierRule: "GTIN" | "ISBN";
            traits?: components["schemas"]["TaxonomyTraits"];
            attributes?: components["schemas"]["TaxonomyAttribute"][];
            basedOn?: string;
        };
        TaxonomyReason: {
            reason: string;
        };
        MoveTaxonomyNode: {
            /** Format: uuid */
            parentId: string;
            reason: string;
        };
        /** @description What approving the request would create; nothing is created by asking */
        ApprovalPlan: {
            nodes?: components["schemas"]["PlannedNode"][];
            productType?: components["schemas"]["PlannedProductType"];
            /** Format: int64 */
            productsMoving?: number;
        };
        PlannedNode: {
            level?: string;
            name?: string;
            path?: string;
            created?: boolean;
        };
        PlannedProductType: {
            code?: string;
            label?: string;
            created?: boolean;
            /** Format: int32 */
            attributeCount?: number;
        };
        /** @description Only the fields sent change; attributes, when sent, is the whole new list */
        UpdateTaxonomyProductType: {
            label?: string;
            /** @enum {string} */
            identifierRule?: "GTIN" | "ISBN";
            traits?: components["schemas"]["TaxonomyTraits"];
            attributes?: components["schemas"]["TaxonomyAttribute"][];
            /** @description The whole new list of variation themes, when changing them */
            themes?: components["schemas"]["TaxonomyVariationTheme"][];
            reason: string;
        };
        RenameTaxonomyNode: {
            name: string;
            reason: string;
        };
        TaxonomyTree: {
            nodes?: components["schemas"]["TaxonomyNode"][];
            /** Format: int64 */
            pendingRequests?: number;
        };
        TaxonomyAuditEntry: {
            /** Format: uuid */
            id?: string;
            /** Format: date-time */
            at?: string;
            actorId?: string;
            action?: string;
            subjectKind?: string;
            subjectId?: string;
            subjectLabel?: string;
            reason?: string;
            details?: {
                [key: string]: unknown;
            };
        };
        /** @description A request with the products waiting on it and the department or category its requested path points to (null when the path does not exist) */
        CategoryRequestDetail: {
            request?: components["schemas"]["CategoryRequest"];
            products?: components["schemas"]["WaitingProduct"][];
            suggestedParent?: components["schemas"]["CategoryNode"];
        };
        WaitingProduct: {
            /** Format: uuid */
            id?: string;
            atin?: string;
            title?: string;
        };
        CreateBrandAdmin: {
            name: string;
            scope: string[];
            reason: string;
        };
        BrandAdmin: {
            /** Format: uuid */
            id?: string;
            name?: string;
            /** @enum {string} */
            status?: "APPROVED" | "PENDING" | "REJECTED" | "MERGED_INTO" | "RETIRED";
            /** Format: uuid */
            mergedIntoId?: string;
            mergedIntoName?: string;
            createdByOrg?: string;
            /** Format: date-time */
            createdAt?: string;
            /** Format: date-time */
            updatedAt?: string;
            /** Format: int64 */
            version?: number;
            decidedBy?: string;
            /** Format: date-time */
            decidedAt?: string;
            decisionReason?: string;
            /** Format: int64 */
            products?: number;
            /** Format: int64 */
            sellers?: number;
            scope?: components["schemas"]["BrandScopeNode"][];
            /** @description For a pending brand a seller typed in: close names it may duplicate (possible duplicate of ...); empty otherwise */
            similarNames?: string[];
        };
        BrandScopeNode: {
            /** Format: uuid */
            nodeId?: string;
            path?: string;
            /** @enum {string} */
            level?: "DEPARTMENT" | "CATEGORY" | "PRODUCT_TYPE";
        };
        MergeBrand: {
            /** Format: uuid */
            targetId?: string;
            reason: string;
        };
        /** @description One brand per entry (the console splits a pasted list on new lines and commas); duplicates and invalid names are reported per entry */
        CreateBrandsBulk: {
            names: string[];
            scope: string[];
            reason: string;
        };
        BulkBrandOutcome: {
            name?: string;
            /** @enum {string} */
            outcome?: "CREATED" | "EXISTS" | "INVALID";
            /** Format: uuid */
            brandId?: string;
            message?: string;
        };
        BulkBrandResult: {
            results?: components["schemas"]["BulkBrandOutcome"][];
            /** Format: int32 */
            created?: number;
            /** Format: int32 */
            existing?: number;
            /** Format: int32 */
            invalid?: number;
        };
        Usage: {
            usage?: components["schemas"]["ImageUse"][];
            knownSkus?: string[];
        };
        AttachResult: {
            /** Format: int32 */
            productsUpdated?: number;
            /** Format: int32 */
            imagesAttached?: number;
            skipped?: components["schemas"]["Skipped"][];
        };
        Skipped: {
            sku?: string;
            reason?: string;
        };
        /** @description What typing a name would do: the brand it already is (exact), or the close names the seller probably meant (similar, at most three). Never another seller's pending brand. */
        BrandSuggestions: {
            exact?: components["schemas"]["Brand"];
            similar?: components["schemas"]["Brand"][];
        };
        CreateBrandRequest: {
            name: string;
            productType?: string;
            category?: string;
        };
        CreatedBrand: {
            brand?: components["schemas"]["Brand"];
            created?: boolean;
        };
        /** @description Only the fields sent change; at least one must differ from the stored value */
        UpdateBrandAdmin: {
            name?: string;
            scope?: string[];
            reason: string;
        };
        BrandAdminList: {
            brands?: components["schemas"]["BrandAdmin"][];
            /** Format: int64 */
            total?: number;
            counts?: {
                [key: string]: number;
            };
        };
        /** @description One measurement of a chart (Bust, Foot length ...) */
        SizeChartColumn: {
            /** @description Stable key rows refer to; derived from the label when absent */
            key?: string;
            label: string;
            /**
             * @description Always the chart's unit; may be omitted
             * @enum {string}
             */
            unit?: "CM" | "IN";
        };
        /** @description A size chart as the seller writes it. productTypeCode and categoryId say what it was made for (both optional; a category implies its product type). The chart's unit is the unit of every value; the other unit is shown by conversion in responses. */
        SizeChartRequest: {
            name: string;
            /** @enum {string} */
            unitSystem: "CM" | "IN";
            productTypeCode?: string;
            /**
             * Format: uuid
             * @description A product-type (third level) category node
             */
            categoryId?: string;
            columns: components["schemas"]["SizeChartColumn"][];
            rows: components["schemas"]["SizeChartRowInput"][];
            /** @enum {string} */
            fitNote?: "RUNS_SMALL" | "TRUE_TO_SIZE" | "RUNS_LARGE";
            howToMeasure?: string;
            /**
             * Format: int64
             * @description PUT only: the version the editor loaded (409 when the chart changed since)
             */
            version?: number;
        };
        /** @description One size: its label and a value per column key */
        SizeChartRowInput: {
            size: string;
            values: {
                [key: string]: components["schemas"]["SizeChartValue"];
            };
        };
        /** @description A single value (max omitted or equal to min) or a range, in the chart's unit */
        SizeChartValue: {
            min: number;
            max?: number;
        };
        SizeChart: {
            /** Format: uuid */
            id?: string;
            ownerOrgId?: string;
            name?: string;
            /** @enum {string} */
            unitSystem?: "CM" | "IN";
            /** @enum {string} */
            alternateUnit?: "CM" | "IN";
            productTypeCode?: string;
            /** Format: uuid */
            categoryId?: string;
            columns?: components["schemas"]["SizeChartColumn"][];
            rows?: components["schemas"]["SizeChartRow"][];
            /** @enum {string} */
            fitNote?: "RUNS_SMALL" | "TRUE_TO_SIZE" | "RUNS_LARGE";
            howToMeasure?: string;
            retired?: boolean;
            /** Format: date-time */
            retiredAt?: string;
            /**
             * Format: int64
             * @description Products that use this chart
             */
            productCount?: number;
            /** Format: date-time */
            createdAt?: string;
            /** Format: date-time */
            updatedAt?: string;
            /**
             * Format: int64
             * @description Send back as version when saving (PUT)
             */
            version?: number;
        };
        SizeChartRow: {
            size?: string;
            /** @description Value per column key, in the chart's unit */
            values?: {
                [key: string]: components["schemas"]["SizeChartValue"];
            };
            /** @description The same values converted to alternateUnit, one decimal */
            alternateValues?: {
                [key: string]: components["schemas"]["SizeChartValue"];
            };
        };
        /** @description Marks the product type as sized: sellers attach size charts they write themselves and write their own size labels (the size variation then allows custom values). suggestedMeasurements pre-fill the seller's chart editor and the bulk template. */
        TaxonomySizing: {
            /** @description false switches sizing off; default true */
            enabled?: boolean;
            /** @description A listing needs a size chart whose rows cover every size it sells */
            sizeChartRequired?: boolean;
            /** @description The variation dimension that holds the size; default Size */
            sizeDimension?: string;
            suggestedMeasurements?: components["schemas"]["TaxonomySuggestedMeasurement"][];
        };
        TaxonomySuggestedMeasurement: {
            key?: string;
            label: string;
            /** @enum {string} */
            unit?: "CM" | "IN";
            help?: string;
        };
        SizingTrait: {
            sizeChartRequired?: boolean;
            sizeDimension?: string;
            suggestedMeasurements?: components["schemas"]["SuggestedMeasurement"][];
        };
        SuggestedMeasurement: {
            key?: string;
            label?: string;
            /** @enum {string} */
            unit?: "CM" | "IN";
            help?: string;
        };
        DuplicateSizeChartRequest: {
            /** @description Default: "<name> (copy)" */
            name?: string;
        };
        SizeChartImportChart: {
            name?: string;
            /** @description CREATE or UPDATE (what was done, or with dryRun what would be done), UNCHANGED (the same chart was already saved) or FAILED */
            action?: string;
            /**
             * Format: uuid
             * @description The saved chart; null for a dry run's new charts and failed ones
             */
            chartId?: string;
            rows?: number[];
            /** @description Why the chart failed; null otherwise */
            message?: string;
        };
        SizeChartImportMessage: {
            /** @description The column key: chart_name, unit, size, fit_note, how_to_measure or m:<measurement key>; null for the row */
            column?: string;
            /**
             * Format: int32
             * @description Position of the column in the uploaded header; -1 when none
             */
            columnIndex?: number;
            /** @description ERROR blocks the chart, WARNING is informational */
            severity?: string;
            message?: string;
        };
        /** @description Row-level result of a size chart upload */
        SizeChartImportReport: {
            /** @description false for a dry run: nothing was saved */
            applied?: boolean;
            fileName?: string;
            fileWarnings?: string[];
            /** Format: int32 */
            chartCount?: number;
            /** Format: int32 */
            created?: number;
            /** Format: int32 */
            updated?: number;
            /** Format: int32 */
            unchanged?: number;
            /** Format: int32 */
            failed?: number;
            /** Format: int32 */
            errorRows?: number;
            /** Format: int32 */
            warningRows?: number;
            charts?: components["schemas"]["SizeChartImportChart"][];
            rows?: components["schemas"]["SizeChartImportRow"][];
        };
        SizeChartImportRow: {
            /**
             * Format: int32
             * @description The row number in the spreadsheet (header = 1)
             */
            rowNumber?: number;
            chartName?: string;
            size?: string;
            /** @description VALID, WARNING or ERROR */
            status?: string;
            messages?: components["schemas"]["SizeChartImportMessage"][];
            cells?: string[];
        };
        TaxonomyVariationDimension: {
            name: string;
            options?: string[];
            /** @description Sellers may write values of their own; options are then suggestions */
            allowCustomValues?: boolean;
        };
        /** @description One way a product varies: one or two dimensions */
        TaxonomyVariationTheme: {
            name: string;
            dimensions: components["schemas"]["TaxonomyVariationDimension"][];
        };
        SizeChartPage: {
            items?: components["schemas"]["SizeChart"][];
            /** Format: int64 */
            total?: number;
            /** Format: int32 */
            page?: number;
            /** Format: int32 */
            size?: number;
        };
        SizeChartSuggestedMeasurement: {
            key?: string;
            label?: string;
            /** @enum {string} */
            unit?: "CM" | "IN";
            help?: string;
        };
        /** @description What the category suggests for the chart editor and the size input of the product form: size labels and measurement columns. All of it can be used, renamed or extended by the seller. */
        SizeChartSuggestions: {
            productTypeCode?: string;
            productTypeLabel?: string;
            /** @description false: this product type has no sizes and no size chart */
            sized?: boolean;
            /** @description A listing needs a size chart whose rows cover every size it sells */
            sizeChartRequired?: boolean;
            /** @description The variation dimension that holds the size, e.g. Size */
            sizeDimension?: string;
            /** @description Suggested size labels, in order (XS ... 3XL) */
            sizes?: string[];
            /** @description The seller may add size labels of their own */
            sizesAllowCustomValues?: boolean;
            /**
             * @description The unit to start a new chart in
             * @enum {string}
             */
            unitSystem?: "CM" | "IN";
            measurements?: components["schemas"]["SizeChartSuggestedMeasurement"][];
        };
        /** @description The size chart shown on the product page */
        PublicSizeChart: {
            name?: string;
            /** @enum {string} */
            unitSystem?: "CM" | "IN";
            /** @enum {string} */
            alternateUnit?: "CM" | "IN";
            columns?: components["schemas"]["SizeChartColumn"][];
            rows?: components["schemas"]["SizeChartRow"][];
            /**
             * @description The product's own fit note, else the chart's
             * @enum {string}
             */
            fitNote?: "RUNS_SMALL" | "TRUE_TO_SIZE" | "RUNS_LARGE";
            howToMeasure?: string;
        };
        /** @description A barcode (UPC, EAN, GTIN or ISBN), the optional exact shortcut. Without a barcode, search by name (CandidateSearchRequest). */
        MatchRequest: {
            /**
             * @description Digits with optional spaces or dashes; 8, 12, 13 or 14 digits, or an ISBN-10
             * @example 012345678905
             */
            gtin: string;
        };
        PageImage: {
            url?: string;
            /** Format: int32 */
            width?: number;
            /** Format: int32 */
            height?: number;
        };
        /** @description Why the organisation cannot do something, in plain words */
        Blocker: {
            /** @description Stable code, for example catalog.page-not-live, catalog.department-not-allowed, offers.selling-approval-required, catalog.brand-unavailable, catalog.wrong-match-open */
            code: string;
            message: string;
        };
        MatchResult: {
            /** @enum {string} */
            result: "MATCH" | "NO_MATCH" | "INVALID" | "RESTRICTED";
            /** @description The normalised 14-digit key (null for an unreadable code) */
            gtin14?: string;
            /** @description The cleaned input digits (an ISBN-10 shown as its ISBN-13) */
            digits?: string;
            /** @description ATIN of the matched child (variant); offers attach to this */
            atin?: string;
            /** @description ATIN of the product page */
            parentAtin?: string;
            productStatus?: string;
            title?: string;
            brand?: string;
            image?: components["schemas"]["PageImage"];
            /** @description Category path */
            category?: string;
            /** Format: uuid */
            categoryId?: string;
            variantOptions?: {
                [key: string]: string;
            };
            /** @description Every child of the matched page, so the seller may offer the others too. */
            variants?: components["schemas"]["MatchVariant"][];
            canOffer: boolean;
            blockers: components["schemas"]["Blocker"][];
            /** @description False when a new page with this barcode must not be created (a match exists, the barcode is invalid or restricted, or a wrong-match report on it is open) */
            canCreate: boolean;
            createBlockers: components["schemas"]["Blocker"][];
            /** @description A corrected barcode when only the check digit is wrong */
            suggestion?: string;
            /** @description Plain words for INVALID and RESTRICTED, for example "This number is for store use or coupons, not a product barcode." */
            message?: string;
            /** @description What the page's category allows (listing rules D9). NEW alone where condition is not asked (groceries, food, beauty, health, baby feeding, pet food, clothing, jewelry, digital, services and some home goods), so the form hides the condition field and the server uses NEW; every condition where used or renewed items make sense (electronics, books, toys, furniture and small appliances, kitchenware, sports and office goods). */
            allowedConditions?: components["schemas"]["ItemCondition"][];
        };
        MatchVariant: {
            atin?: string;
            options?: {
                [key: string]: string;
            };
            gtin14?: string;
        };
        /** @description What the seller is selling, as they would type it. The category is optional. */
        CandidateSearchRequest: {
            /**
             * @description The name, with the size and the brand inside it
             * @example Tilda basmati rice 5kg
             */
            query: string;
            /**
             * Format: uuid
             * @description The category chip, when the seller set it; omitted lets catalog suggest one
             */
            categoryId?: string;
            /** @description Service and staff tokens only */
            sellerOrgId?: string;
        };
        CandidateImage: {
            url?: string;
            /** Format: int32 */
            width?: number;
            /** Format: int32 */
            height?: number;
        };
        CandidateVariant: {
            atin?: string;
            options?: {
                [key: string]: string;
            };
        };
        MatchCategory: {
            /** Format: uuid */
            id?: string;
            path?: string;
        };
        /** @description One existing product page. Nothing about any seller - no name, price, stock or cost. */
        MatchCandidate: {
            /** @description ATIN of the page */
            parentAtin?: string;
            /** @description The variant to sell when the page has exactly one; otherwise the seller picks from variants */
            atin?: string;
            title?: string;
            brand?: string;
            image?: components["schemas"]["CandidateImage"];
            category?: string;
            /** @description The page's size in words, for the one-tap question ("5 kg"); null when it states none */
            sizeLabel?: string;
            variants?: components["schemas"]["CandidateVariant"][];
            /**
             * @description SAME_NAME: normalised name, brand and size are equal (exact). SIMILAR: a suggestion by name (fuzzy). Both need the seller's click.
             * @enum {string}
             */
            kind?: "SAME_NAME" | "SIMILAR";
            /** @description High enough to say "likely your product" */
            likely?: boolean;
            canOffer?: boolean;
            blockers?: components["schemas"]["Blocker"][];
            /** @description What the page's category allows (listing rules D9). NEW alone where condition is not asked (groceries, food, beauty, health, baby feeding, pet food, clothing, jewelry, digital, services and some home goods), so the form hides the condition field and the server uses NEW; every condition where used or renewed items make sense (electronics, books, toys, furniture and small appliances, kitchenware, sports and office goods). */
            allowedConditions?: components["schemas"]["ItemCondition"][];
        };
        CandidateSearchResult: {
            /** @description Best first, at most six */
            candidates: components["schemas"]["MatchCandidate"][];
            suggestedCategory?: components["schemas"]["MatchCategory"];
            category?: components["schemas"]["MatchCategory"];
            /** @description The name is too short to search yet */
            tooShort: boolean;
            /** @description Neither the search index nor the catalogue database could answer (the database match runs when the index fails or is empty); no suggestions, the seller may still add the product */
            searchUnavailable: boolean;
        };
        MatchDecisionRequest: {
            /** @enum {string} */
            choice: "SELL_EXISTING" | "NONE_OF_THESE";
            /** @description The same name the candidates were searched with */
            query: string;
            /** Format: uuid */
            categoryId?: string;
            /** @description SELL_EXISTING: the variant ATIN of a page that was shown */
            atin?: string;
            /** @description SELL_EXISTING: the seller tapped "yes, the same size"; required when the page states a size */
            sizeConfirmed?: boolean;
            /** @description Service and staff tokens only */
            sellerOrgId?: string;
        };
        MatchDecisionResult: {
            /** Format: uuid */
            decisionId?: string;
            /** @enum {string} */
            choice: "SELL_EXISTING" | "NONE_OF_THESE";
            atin?: string;
            canOffer: boolean;
            blockers: components["schemas"]["Blocker"][];
            /** @description NONE_OF_THESE: a likely page was shown, so staff will compare the new page with it */
            possibleDuplicateQueued: boolean;
        };
        OfferEligibilityRequest: {
            /** @description Variant ATIN */
            atin: string;
            /** @description Service and staff tokens only */
            sellerOrgId?: string;
        };
        OfferEligibility: {
            atin: string;
            productAtin?: string;
            canOffer: boolean;
            blockers: components["schemas"]["Blocker"][];
            /** @description Conditions the category allows (NEW only unless used items are allowed, listing rule D9) */
            allowedConditions?: ("NEW" | "RENEWED" | "USED_LIKE_NEW" | "USED_VERY_GOOD" | "USED_GOOD" | "USED_ACCEPTABLE")[];
            pageOwnerOrgId?: string;
        };
        /** @enum {string} */
        ItemCondition: "NEW" | "RENEWED" | "USED_LIKE_NEW" | "USED_VERY_GOOD" | "USED_GOOD" | "USED_ACCEPTABLE";
        /** @description The seller sells a different size, weight or pack of a page that was shown. Send the same query and category the list was searched with. */
        SizeRequestInput: {
            query: string;
            /** Format: uuid */
            categoryId?: string;
            /** @description The page ATIN, or one of its variant ATINs, as shown */
            atin: string;
            /**
             * @description Nothing but the size, with its unit or pack word - 1 kg, 500 ml, 6 pack. It is read like the sizes in names (5 kg = 5000 g).
             * @example 1 kg
             */
            size: string;
            /** @description Optional words for the reviewer */
            note?: string;
            /** @description Service and staff tokens only */
            sellerOrgId?: string;
        };
        SizeRequestResult: {
            /**
             * @description REQUESTED: filed, catalogue staff check it like any new variant. ALREADY_REQUESTED: the organisation already has a waiting request for this size on the page. ALREADY_ON_PAGE: the page already has this size, sell that variant (existingAtin).
             * @enum {string}
             */
            outcome: "REQUESTED" | "ALREADY_REQUESTED" | "ALREADY_ON_PAGE";
            /** @description The size in the canonical spelling, for example 1 kg */
            size?: string;
            /** Format: uuid */
            requestId?: string;
            /** @description ALREADY_ON_PAGE - the variant that has the size */
            existingAtin?: string;
            /** Format: date-time */
            reviewDueAt?: string;
            /** @description ALREADY_ON_PAGE - whether the organisation may sell that variant now */
            canOffer: boolean;
            blockers: components["schemas"]["Blocker"][];
        };
        /** @enum {string} */
        ChangeRequestType: "IMAGE_ADD" | "IMAGE_REPLACE" | "TITLE" | "ATTRIBUTE" | "DESCRIPTION" | "CATEGORY" | "BRAND" | "NEW_VARIANT" | "WRONG_MATCH" | "DUPLICATE_PAGE";
        /**
         * @description PENDING is Waiting, APPLIED is Applied, REJECTED is "Not applied, because ..."
         * @enum {string}
         */
        ChangeRequestStatus: "PENDING" | "APPLIED" | "REJECTED" | "WITHDRAWN";
        ChangeRequestInput: {
            type: components["schemas"]["ChangeRequestType"];
            /** @description The attribute key for ATTRIBUTE; the image slot (MAIN, OTHER) for image types; otherwise empty */
            field?: string;
            /**
             * @description By type. TITLE, DESCRIPTION, BRAND: {value}. ATTRIBUTE: {key, value}. CATEGORY: {categoryId}.
             *     IMAGE_ADD: {url, width, height, bytes, contentType}; IMAGE_REPLACE: the same plus {position}.
             *     NEW_VARIANT: {options, gtin?, gtinExempt?, sellerSku?, images?}. WRONG_MATCH: {gtin, variantAtin, correctGtin?}.
             *     DUPLICATE_PAGE: {duplicateOfAtin}.
             */
            payload?: {
                [key: string]: unknown;
            };
            /** @description Why, in the seller's words (shown to staff); at most `noteMaxLength` of the catalog settings (1000 by default, never above 5000) */
            note?: string;
        };
        ChangeRequest: {
            /** Format: uuid */
            id: string;
            /** @description The page ATIN the request is about */
            atin: string;
            /** Format: uuid */
            productId?: string;
            /** @description The page title at filing time */
            title?: string;
            type: components["schemas"]["ChangeRequestType"];
            field?: string;
            payload?: {
                [key: string]: unknown;
            };
            note?: string;
            status: components["schemas"]["ChangeRequestStatus"];
            requestedByOrg: string;
            requestedBy?: string;
            /** Format: date-time */
            requestedAt: string;
            /**
             * Format: date-time
             * @description Business-day SLA from filing
             */
            slaDueAt?: string;
            overdue?: boolean;
            /** Format: int64 */
            ageHours?: number;
            decidedBy?: string;
            /** Format: date-time */
            decidedAt?: string;
            /** @description Staff reason, shown to the requester */
            reason?: string;
            /** @description CORRECT_GTIN, MOVE_VARIANT, SPLIT_VARIANT or MERGE when staff resolved a WRONG_MATCH or DUPLICATE_PAGE */
            resolution?: string;
            /** Format: int64 */
            version: number;
            /** @description NEW_VARIANT that staff applied: the ATIN of the variant that now exists on the page, so the seller can add price and stock to it. Null otherwise. */
            resultAtin?: string;
        };
        ChangeRequestPage: {
            items?: components["schemas"]["ChangeRequest"][];
            /** Format: int64 */
            total?: number;
            /** Format: int32 */
            page?: number;
            /** Format: int32 */
            size?: number;
        };
        ChangeRequestDecisionInput: {
            /** @enum {string} */
            decision: "APPROVE" | "REJECT";
            reason: string;
            /**
             * @description Required to approve WRONG_MATCH or DUPLICATE_PAGE (NEW_VARIANT and the content types need none)
             * @enum {string}
             */
            resolution?: "CORRECT_GTIN" | "MOVE_VARIANT" | "SPLIT_VARIANT" | "MERGE";
            /** @description NEW_VARIANT: {holdPageForTax?}. CORRECT_GTIN: {gtin}. MOVE_VARIANT: {targetAtin, holdPageForTax?}. SPLIT_VARIANT: none (the variant is the one in the report). MERGE: {survivorAtin, variantMap?} */
            resolutionParams?: {
                [key: string]: unknown;
            };
            /** Format: int64 */
            expectedVersion?: number;
        };
        /** @enum {string} */
        ExemptionStatus: "PENDING" | "APPROVED" | "REJECTED";
        DuplicateHint: {
            atin?: string;
            title?: string;
            brand?: string;
            mpn?: string;
            /**
             * Format: double
             * @description 0 to 1
             */
            score?: number;
            matchedOn?: ("BRAND_MPN" | "TITLE")[];
        };
        GtinExemptionRequest: {
            /** Format: uuid */
            id: string;
            /** Format: uuid */
            productId?: string;
            productAtin: string;
            title?: string;
            brand?: string;
            mpn?: string;
            /** @description The seller's reason for having no barcode */
            sellerReason?: string;
            /** @enum {string} */
            requiredBecause?: "BRAND_GATED_CATEGORY" | "KNOWN_GS1_BRAND";
            status: components["schemas"]["ExemptionStatus"];
            requestedByOrg: string;
            /** Format: date-time */
            createdAt: string;
            /** Format: date-time */
            slaDueAt?: string;
            overdue?: boolean;
            /** Format: int64 */
            ageHours?: number;
            decidedBy?: string;
            /** Format: date-time */
            decidedAt?: string;
            reason?: string;
            /** @description What the seller reads while waiting */
            sellerMessage?: string;
            duplicateHints?: components["schemas"]["DuplicateHint"][];
        };
        GtinExemptionPage: {
            items?: components["schemas"]["GtinExemptionRequest"][];
            /** Format: int64 */
            total?: number;
            /** Format: int32 */
            page?: number;
            /** Format: int32 */
            size?: number;
        };
        ExemptionDecisionInput: {
            /** @enum {string} */
            decision: "APPROVE" | "REJECT";
            reason: string;
        };
        ReviewQueueItem: {
            /** @enum {string} */
            kind: "CHANGE_REQUEST" | "GTIN_EXEMPTION";
            /** Format: uuid */
            id: string;
            atin?: string;
            title?: string;
            /** @description The request type or "No barcode" */
            summary?: string;
            requestedByOrg?: string;
            /** Format: date-time */
            createdAt: string;
            /** Format: date-time */
            slaDueAt: string;
            overdue: boolean;
            /** Format: int64 */
            ageHours?: number;
        };
        ReviewQueuePage: {
            items?: components["schemas"]["ReviewQueueItem"][];
            /** Format: int64 */
            total?: number;
            /** Format: int32 */
            page?: number;
            /** Format: int32 */
            size?: number;
        };
        AtinRedirect: {
            atin: string;
            /** @description ATIN of the page that survived the merge */
            redirectTo: string;
        };
        /** @description Every threshold of matching, exemptions and the review queue, editable by staff */
        CatalogPolicySettings: {
            /** @description Prefixes of the GTIN (leading zeros of the 14-digit form dropped) that are store-use or coupon numbers; seeded with 02, 04, 20 to 29, 981 to 984 and 99 */
            reservedPrefixes: string[];
            /**
             * @description The product attribute that holds the manufacturer part number
             * @default model
             */
            mpnAttributeKey: string;
            /**
             * Format: int32
             * @default 2
             */
            reviewSlaBusinessDays: number;
            /**
             * Format: int32
             * @default 3
             */
            alertAfterBusinessDays: number;
            /**
             * Format: int32
             * @default 1000
             */
            noteMaxLength: number;
            /**
             * Format: int32
             * @description A brand with at least this many pages that carry barcodes counts as a known GS1 brand (a no-barcode item of it needs staff approval)
             * @default 1
             */
            knownGs1BrandMinPages: number;
            /** @description Category or product-type codes treated as brand-gated for no-barcode items, on top of the categories whose listing rules say brand_gated; a no-barcode item in them needs staff approval */
            exemptionGatedCategoryCodes: string[];
            /** @default true */
            exemptionRequiresApprovalForKnownBrands: boolean;
            updatedBy?: string;
            /** Format: date-time */
            updatedAt?: string;
            /** Format: int64 */
            version?: number;
        };
    };
    responses: never;
    parameters: never;
    requestBodies: never;
    headers: never;
    pathItems: never;
}
export type $defs = Record<string, never>;
export interface operations {
    listBrands: {
        parameters: {
            query?: {
                productType?: string;
                category?: string;
                q?: string;
                limit?: number;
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
                    "*/*": components["schemas"]["BrandList"];
                };
            };
        };
    };
    createBrand: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["CreateBrandRequest"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["CreatedBrand"];
                };
            };
        };
    };
    suggestBrands: {
        parameters: {
            query: {
                name: string;
                productType?: string;
                category?: string;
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
                    "*/*": components["schemas"]["BrandSuggestions"];
                };
            };
        };
    };
    tree: {
        parameters: {
            query?: {
                includeRetired?: boolean;
                forSeller?: boolean;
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
                    "*/*": components["schemas"]["CategoryNode"][];
                };
            };
        };
    };
    queue: {
        parameters: {
            query?: {
                status?: "PENDING_REVIEW" | "APPROVED" | "REJECTED";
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
                    "*/*": components["schemas"]["CategoryRequest"][];
                };
            };
        };
    };
    request: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["CreateCategoryRequest"];
            };
        };
        responses: {
            /** @description Created */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["CategoryRequest"];
                };
            };
        };
    };
    sellerCatalogScope: {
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
                    "*/*": components["schemas"]["CategoryRequest"][];
                };
            };
        };
    };
    requestDetail: {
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
                    "*/*": components["schemas"]["CategoryRequestDetail"];
                };
            };
        };
    };
    previewApproval: {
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
                "application/json": components["schemas"]["ApproveCategoryRequest"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["ApprovalPlan"];
                };
            };
        };
    };
    approve_1: {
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
                "application/json": components["schemas"]["ApproveCategoryRequest"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["CategoryRequest"];
                };
            };
        };
    };
    reject_1: {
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
                "application/json": components["schemas"]["RejectCategoryRequest"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["CategoryRequest"];
                };
            };
        };
    };
    check: {
        parameters: {
            query?: {
                isbn?: boolean;
            };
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
                    "*/*": components["schemas"]["GtinCheck"];
                };
            };
        };
    };
    prefillGtin: {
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
                    "*/*": components["schemas"]["GtinPrefill"];
                };
            };
        };
    };
    listImageTasks: {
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
                    "*/*": components["schemas"]["ImageTaskList"];
                };
            };
        };
    };
    imageQualityReport: {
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
                    "*/*": components["schemas"]["ImageQualityReport"];
                };
            };
        };
    };
    rescoreImagesNow: {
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
                    "*/*": components["schemas"]["ImageRescoreResult"];
                };
            };
        };
    };
    hideFailingImages: {
        parameters: {
            query?: {
                dryRun?: boolean;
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
                    "*/*": components["schemas"]["ImageHideResult"];
                };
            };
        };
    };
    attachLibraryImages: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: {
            content: {
                "application/json": components["schemas"]["AttachLibraryImagesRequest"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["AttachLibraryImagesResult"];
                };
            };
        };
    };
    imageUsage: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ImageUsageRequest"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["ImageUsage"];
                };
            };
        };
    };
    listImports: {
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
                    "*/*": components["schemas"]["ProductImportPage"];
                };
            };
        };
    };
    uploadImport: {
        parameters: {
            query?: {
                mode?: "CREATE" | "UPDATE" | "OFFER" | "PRICE_QTY";
                productType?: string;
                uploadedByName?: string;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: {
            content: {
                "multipart/form-data": {
                    /** Format: binary */
                    file: string;
                };
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["ProductImport"];
                };
            };
        };
    };
    importTemplate: {
        parameters: {
            query?: {
                productType?: string;
                categoryId?: string;
                /** @description OFFER (sell products already on AfroTransact: barcode, ATIN or brand and part number, with price, quantity, condition, shipping and handling; no image, title or attribute columns) and PRICE_QTY (Seller SKU, or ATIN, or a barcode that matches exactly one of the seller's listings, with price, list price and quantity) are generated server-side and do not depend on a category (S393, S394) */
                mode?: "CREATE" | "UPDATE" | "OFFER" | "PRICE_QTY";
                format?: string;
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
                    "*/*": string;
                };
            };
        };
    };
    getImport: {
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
                    "*/*": components["schemas"]["ProductImport"];
                };
            };
        };
    };
    importReport: {
        parameters: {
            query?: {
                format?: string;
            };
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
                    "*/*": string;
                };
            };
        };
    };
    importRows: {
        parameters: {
            query?: {
                status?: "VALID" | "WARNING" | "ERROR";
                outcome?: "PENDING" | "CREATED" | "UPDATED" | "FAILED" | "SKIPPED";
                page?: number;
                size?: number;
            };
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
                    "*/*": components["schemas"]["ProductImportRowPage"];
                };
            };
        };
    };
    startImport: {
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
                "application/json": components["schemas"]["StartImportRequest"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["ProductImport"];
                };
            };
        };
    };
    bakeryClaims: {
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
                    "*/*": components["schemas"]["BakeryClaims"];
                };
            };
        };
    };
    renderLabel: {
        parameters: {
            query?: {
                /** @description SVG (vector label), PNG (bare symbol, no text), ZPL (Zebra, 203 dpi), PDF (one page per label, or a sheet) */
                format?: "SVG" | "PNG" | "ZPL" | "PDF";
                layout?: "LABEL" | "SHEET";
                paper?: "LETTER" | "A4";
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["LabelRequest"];
            };
        };
        responses: {
            /** @description The label */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "image/svg+xml": string;
                    "image/png": string;
                    "text/plain": string;
                    "application/pdf": string;
                };
            };
        };
    };
    renderLabelBatch: {
        parameters: {
            query?: {
                format?: "PDF" | "ZPL";
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["LabelBatchRequest"];
            };
        };
        responses: {
            /** @description The labels */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/pdf": string;
                    "text/plain": string;
                };
            };
        };
    };
    unitLabel: {
        parameters: {
            query?: {
                /** @description SVG (vector label), PNG (bare symbol, no text), ZPL (Zebra, 203 dpi), PDF (one page per label, or a sheet) */
                format?: "SVG" | "PNG" | "ZPL" | "PDF";
                copies?: number;
                orgId?: string;
            };
            header?: never;
            path: {
                atin: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description The unit label */
            200: {
                headers: {
                    /** @description AT-FN code of the unit label (absent for a manufacturer barcode) */
                    "X-Unit-Label-Code"?: string;
                    [name: string]: unknown;
                };
                content: {
                    "image/svg+xml": string;
                    "image/png": string;
                    "text/plain": string;
                    "application/pdf": string;
                };
            };
        };
    };
    listDrafts: {
        parameters: {
            query?: {
                /** @description Search over title and category path */
                q?: string;
                /** @description new = drafts of products not created yet; all (default) = every draft */
                kind?: string;
                /** @description updatedAt | title | categoryPath, optionally ,asc or ,desc */
                sort?: string;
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
                    /** @description Drafts matching q and kind, in all pages */
                    "X-Total-Count"?: number;
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["ProductDraftSummary"][];
                };
            };
        };
    };
    createDraft: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["CreateDraftRequest"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["ProductDraft"];
                };
            };
        };
    };
    getDraft: {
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
                    "*/*": components["schemas"]["ProductDraft"];
                };
            };
        };
    };
    saveDraft: {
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
                "application/json": components["schemas"]["SaveDraftRequest"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["ProductDraft"];
                };
            };
        };
    };
    deleteDraft: {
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
                content?: never;
            };
        };
    };
    listProductReviews: {
        parameters: {
            query?: {
                status?: "PENDING" | "PUBLISHED" | "REJECTED" | "REMOVED" | "DELETED";
                atin?: string;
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
                    "*/*": components["schemas"]["ProductReviewPage"];
                };
            };
        };
    };
    getProductReview: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                reviewId: string;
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
                    "*/*": components["schemas"]["ProductReview"];
                };
            };
        };
    };
    approveProductReview: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                reviewId: string;
            };
            cookie?: never;
        };
        requestBody?: {
            content: {
                "application/json": components["schemas"]["ReviewApproveRequest"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["ProductReview"];
                };
            };
        };
    };
    rejectProductReview: {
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
                "application/json": components["schemas"]["ReviewRemoveRequest"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["ProductReview"];
                };
            };
        };
    };
    removeProductReview: {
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
                "application/json": components["schemas"]["ReviewRemoveRequest"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["ProductReview"];
                };
            };
        };
    };
    replyToProductReview: {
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
                "application/json": components["schemas"]["ReviewReplyRequest"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["SellerReview"];
                };
            };
        };
    };
    reportProductReview: {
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
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["ReviewReportResult"];
                };
            };
        };
    };
    mine: {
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
                    "*/*": components["schemas"]["SellerCatalogScope"];
                };
            };
        };
    };
    getListingRules: {
        parameters: {
            query: {
                categoryCode: string;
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
                    "*/*": components["schemas"]["ListingRules"];
                };
            };
            /** @description No rules for that category code */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    productTypes: {
        parameters: {
            query?: {
                forSeller?: boolean;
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
                    "*/*": components["schemas"]["ProductType"][];
                };
            };
        };
    };
    productType: {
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
                    "*/*": components["schemas"]["ProductType"];
                };
            };
        };
    };
    list: {
        parameters: {
            query?: {
                orgId?: string;
                status?: "IN_REVIEW" | "PENDING_CATEGORY_APPROVAL" | "LIVE" | "REJECTED" | "PAUSED" | "TAKEN_DOWN" | "PENDING_EXEMPTION" | "MERGED";
                q?: string;
                heldForTax?: boolean;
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
                    "*/*": components["schemas"]["ProductPage"];
                };
            };
        };
    };
    create: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["CreateProductRequest"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["Product"];
                };
            };
        };
    };
    byAtin: {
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
                    "*/*": components["schemas"]["Product"];
                };
            };
        };
    };
    writeProductReview: {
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
                "application/json": components["schemas"]["WriteReviewRequest"];
            };
        };
        responses: {
            /** @description Created */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["OwnReview"];
                };
            };
        };
    };
    myProductReview: {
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
                    "*/*": components["schemas"]["MyReview"];
                };
            };
        };
    };
    editProductReview: {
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
                "application/json": components["schemas"]["EditReviewRequest"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["OwnReview"];
                };
            };
        };
    };
    deleteProductReview: {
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
            /** @description No Content */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    importTaxonomy: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    /** @description The JSON of category_tax_map.json; omitted = the bundled dataset */
                    dataset?: {
                        [key: string]: unknown;
                    };
                    dryRun?: boolean;
                    force?: boolean;
                    reason: string;
                };
            };
        };
        responses: {
            /** @description What the import did or would do */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        ruleVersion?: string;
                        dryRun?: boolean;
                        force?: boolean;
                        departments?: number;
                        categories?: number;
                        productTypes?: number;
                        createdNodes?: number;
                        updatedNodes?: number;
                        unchangedNodes?: number;
                        createdTypes?: number;
                        updatedTypes?: number;
                        notes?: string[];
                    };
                };
            };
            /** @description A reason is needed */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    downloadSkuList: {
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
                    "text/csv": string;
                };
            };
        };
    };
    downloadTaxEvidenceFile: {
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
            /** @description The file (PDF, JPEG or PNG) */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    productTaxReadiness: {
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
                    "application/json": components["schemas"]["TaxReadiness"];
                };
            };
        };
    };
    liveWithoutTaxDecision: {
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
                    "application/json": components["schemas"]["LiveWithoutTaxDecisionPage"];
                };
            };
        };
    };
    runSweep: {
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
                    "application/json": components["schemas"]["TaxGateSweepResult"];
                };
            };
        };
    };
    listTaxEvidence: {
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
                    "application/json": components["schemas"]["TaxEvidence"][];
                };
            };
        };
    };
    uploadTaxEvidence: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                atin: string;
            };
            cookie?: never;
        };
        requestBody?: {
            content: {
                "multipart/form-data": {
                    factId: string;
                    /** Format: binary */
                    file: string;
                };
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["TaxEvidence"];
                };
            };
            /** @description catalog.tax-evidence-invalid (not an evidence fact, wrong type or too large) */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    get: {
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
                    "*/*": components["schemas"]["Product"];
                };
            };
        };
    };
    updateProduct: {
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
                "application/json": components["schemas"]["UpdateProductRequest"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["Product"];
                };
            };
        };
    };
    approve: {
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
                    "*/*": components["schemas"]["Product"];
                };
            };
        };
    };
    flag: {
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
                "application/json": components["schemas"]["FlagListingRequest"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["ListingFlag"];
                };
            };
        };
    };
    pause: {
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
                    "*/*": components["schemas"]["Product"];
                };
            };
        };
    };
    preorderFlags: {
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
                "application/json": components["schemas"]["PreorderFlagsRequest"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["Product"];
                };
            };
        };
    };
    updateProductPrice: {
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
                "application/json": components["schemas"]["UpdatePriceRequest"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["Product"];
                };
            };
        };
    };
    reject: {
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
                "application/json": components["schemas"]["ModerationNote"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["Product"];
                };
            };
        };
    };
    restore: {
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
                "application/json": components["schemas"]["RestoreListingRequest"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["Product"];
                };
            };
        };
    };
    resume: {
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
                    "*/*": components["schemas"]["Product"];
                };
            };
        };
    };
    takeDown: {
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
                "application/json": components["schemas"]["TakedownRequest"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["Product"];
                };
            };
        };
    };
    product: {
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
                    "*/*": components["schemas"]["PublicProduct"];
                };
            };
        };
    };
    productRating: {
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
                    "*/*": components["schemas"]["ProductRating"];
                };
            };
        };
    };
    sellerRating: {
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
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["ProductRating"];
                };
            };
        };
    };
    reportListing: {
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
                "application/json": components["schemas"]["ReportListingRequest"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["ListingFlag"];
                };
            };
        };
    };
    publicProductReviews: {
        parameters: {
            query?: {
                stars?: number;
                sort?: "NEWEST" | "HIGHEST" | "LOWEST";
                page?: number;
                size?: number;
            };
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
                    "*/*": components["schemas"]["PublicReviewPage"];
                };
            };
        };
    };
    variant: {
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
                    "*/*": components["schemas"]["PublicVariant"];
                };
            };
        };
    };
    listSellerReviews: {
        parameters: {
            query?: {
                orgId?: string;
                unanswered?: boolean;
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
                    "*/*": components["schemas"]["SellerReviewPage"];
                };
            };
        };
    };
    searchExportProducts: {
        parameters: {
            query?: {
                /** @description Only these statuses (default LIVE) */
                status?: ("IN_REVIEW" | "PENDING_CATEGORY_APPROVAL" | "LIVE" | "REJECTED" | "PAUSED" | "TAKEN_DOWN" | "PENDING_EXEMPTION" | "MERGED")[];
                /** @description Exclusive lower bound: the nextAfter of the previous page */
                after?: string;
                /** @description Only products changed (own data, rating or owner's listing visibility) at or after this instant */
                since?: string;
                /** @description Page size, 1 to 200 */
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
                    "*/*": components["schemas"]["SearchExportPage"];
                };
            };
        };
    };
    listSizeCharts: {
        parameters: {
            query?: {
                ownerOrgId?: string;
                productTypeId?: string;
                productType?: string;
                includeRetired?: boolean;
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
                    "*/*": components["schemas"]["SizeChartPage"];
                };
            };
        };
    };
    createSizeChart: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["SizeChartRequest"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["SizeChart"];
                };
            };
        };
    };
    importSizeCharts: {
        parameters: {
            query?: {
                productTypeId?: string;
                productType?: string;
                dryRun?: boolean;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: {
            content: {
                "multipart/form-data": {
                    /** Format: binary */
                    file: string;
                };
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["SizeChartImportReport"];
                };
            };
        };
    };
    sizeChartImportTemplate: {
        parameters: {
            query?: {
                productTypeId?: string;
                productType?: string;
                format?: string;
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
                    "*/*": string;
                };
            };
        };
    };
    getSizeChartSuggestions: {
        parameters: {
            query?: {
                productTypeId?: string;
                productType?: string;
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
                    "*/*": components["schemas"]["SizeChartSuggestions"];
                };
            };
        };
    };
    getSizeChart: {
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
                    "*/*": components["schemas"]["SizeChart"];
                };
            };
        };
    };
    updateSizeChart: {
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
                "application/json": components["schemas"]["SizeChartRequest"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["SizeChart"];
                };
            };
        };
    };
    retireSizeChart: {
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
                    "*/*": components["schemas"]["SizeChart"];
                };
            };
        };
    };
    duplicateSizeChart: {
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
                "application/json": components["schemas"]["DuplicateSizeChartRequest"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["SizeChart"];
                };
            };
        };
    };
    taxonomyAudit: {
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
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["TaxonomyAuditEntry"][];
                };
            };
        };
    };
    listBrandRegistry: {
        parameters: {
            query?: {
                status?: string;
                q?: string;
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
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["BrandAdminList"];
                };
            };
        };
    };
    createRegistryBrand: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["CreateBrandAdmin"];
            };
        };
        responses: {
            /** @description Created */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["BrandAdmin"];
                };
            };
        };
    };
    createRegistryBrands: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["CreateBrandsBulk"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["BulkBrandResult"];
                };
            };
        };
    };
    getBrandRegistryEntry: {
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
                    "*/*": components["schemas"]["BrandAdmin"];
                };
            };
        };
    };
    updateRegistryBrand: {
        parameters: {
            query?: never;
            header?: {
                "If-Match"?: string;
            };
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["UpdateBrandAdmin"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["BrandAdmin"];
                };
            };
        };
    };
    approveRegistryBrand: {
        parameters: {
            query?: never;
            header?: {
                "If-Match"?: string;
            };
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["TaxonomyReason"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["BrandAdmin"];
                };
            };
        };
    };
    mergeRegistryBrand: {
        parameters: {
            query?: never;
            header?: {
                "If-Match"?: string;
            };
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["MergeBrand"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["BrandAdmin"];
                };
            };
        };
    };
    rejectRegistryBrand: {
        parameters: {
            query?: never;
            header?: {
                "If-Match"?: string;
            };
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["TaxonomyReason"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["BrandAdmin"];
                };
            };
        };
    };
    retireRegistryBrand: {
        parameters: {
            query?: never;
            header?: {
                "If-Match"?: string;
            };
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["TaxonomyReason"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["BrandAdmin"];
                };
            };
        };
    };
    createNode: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["CreateTaxonomyNode"];
            };
        };
        responses: {
            /** @description Created */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["TaxonomyNode"];
                };
            };
        };
    };
    renameNode: {
        parameters: {
            query?: never;
            header?: {
                "If-Match"?: string;
            };
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["RenameTaxonomyNode"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["TaxonomyNode"];
                };
            };
        };
    };
    moveNode: {
        parameters: {
            query?: never;
            header?: {
                "If-Match"?: string;
            };
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["MoveTaxonomyNode"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["TaxonomyNode"];
                };
            };
        };
    };
    restoreNode: {
        parameters: {
            query?: never;
            header?: {
                "If-Match"?: string;
            };
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["TaxonomyReason"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["TaxonomyNode"];
                };
            };
        };
    };
    retireNode: {
        parameters: {
            query?: never;
            header?: {
                "If-Match"?: string;
            };
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["TaxonomyReason"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["TaxonomyNode"];
                };
            };
        };
    };
    listTaxonomyProductTypes: {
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
                    "*/*": components["schemas"]["TaxonomyProductType"][];
                };
            };
        };
    };
    createProductType: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["CreateTaxonomyProductType"];
            };
        };
        responses: {
            /** @description Created */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["TaxonomyProductType"];
                };
            };
        };
    };
    getTaxonomyProductType: {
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
                    "*/*": components["schemas"]["TaxonomyProductType"];
                };
            };
        };
    };
    updateProductType: {
        parameters: {
            query?: never;
            header?: {
                "If-Match"?: string;
            };
            path: {
                code: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["UpdateTaxonomyProductType"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["TaxonomyProductType"];
                };
            };
        };
    };
    reorderNodes: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ReorderTaxonomyNodes"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["TaxonomyNode"][];
                };
            };
        };
    };
    taxonomyTree: {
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
                    "*/*": components["schemas"]["TaxonomyTree"];
                };
            };
        };
    };
    variantAnyStatus: {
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
                    "*/*": components["schemas"]["VariantLookup"];
                };
            };
        };
    };
    match: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["MatchRequest"];
            };
        };
        responses: {
            /** @description The answer; INVALID and RESTRICTED are answers, not errors */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["MatchResult"];
                };
            };
            /** @description Missing catalog:read or catalog:write */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description No barcode was given */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    matchCandidates: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["CandidateSearchRequest"];
            };
        };
        responses: {
            /** @description The candidates (possibly none) */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["CandidateSearchResult"];
                };
            };
            /** @description Missing catalog:read or catalog:write */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description catalog.match-rate-limited */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    matchDecision: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["MatchDecisionRequest"];
            };
        };
        responses: {
            /** @description Recorded */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["MatchDecisionResult"];
                };
            };
            /** @description Missing catalog:read or catalog:write */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description catalog.match-size-unconfirmed, catalog.match-choice-not-shown, catalog.match-choice-missing or catalog.match-rate-limited */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    matchSizeRequest: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["SizeRequestInput"];
            };
        };
        responses: {
            /** @description The answer */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["SizeRequestResult"];
                };
            };
            /** @description Missing catalog:read or catalog:write */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description catalog.match-choice-not-shown, catalog.variant-size-invalid, catalog.variant-page-size-unknown, catalog.variant-theme-unsupported, catalog.variant-request-blocked or catalog.match-rate-limited */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    offerEligibility: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["OfferEligibilityRequest"];
            };
        };
        responses: {
            /** @description The answer; a refusal is `canOffer=false` with blockers, not an error */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["OfferEligibility"];
                };
            };
            /** @description Missing catalog:read or catalog:write */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description catalog.variant-not-found */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    listPageChangeRequests: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                /** @description Page ATIN or the ATIN of one of its variants */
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
                    "application/json": components["schemas"]["ChangeRequest"][];
                };
            };
            /** @description catalog.product-not-found */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    fileChangeRequest: {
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
                "application/json": components["schemas"]["ChangeRequestInput"];
            };
        };
        responses: {
            /** @description Filed; status PENDING ("Waiting") */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ChangeRequest"];
                };
            };
            /** @description catalog.not-your-offer */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description catalog.product-not-found */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description catalog.change-request-exists */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description catalog.change-request-invalid */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    listMyChangeRequests: {
        parameters: {
            query?: {
                status?: components["schemas"]["ChangeRequestStatus"];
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
                    "application/json": components["schemas"]["ChangeRequestPage"];
                };
            };
        };
    };
    getChangeRequest: {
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
                    "application/json": components["schemas"]["ChangeRequest"];
                };
            };
            /** @description catalog.change-request-not-found */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    withdrawChangeRequest: {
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
            /** @description Withdrawn */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ChangeRequest"];
                };
            };
            /** @description catalog.change-request-not-found */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description catalog.change-request-decided */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    listChangeRequests: {
        parameters: {
            query?: {
                status?: components["schemas"]["ChangeRequestStatus"];
                type?: components["schemas"]["ChangeRequestType"];
                /** @description Leave out the WRONG_MATCH and DUPLICATE_PAGE reports (they have tables of their own in the staff console) */
                contentOnly?: boolean;
                page?: number;
                size?: number;
                sort?: "OLDEST" | "NEWEST";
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
                    "application/json": components["schemas"]["ChangeRequestPage"];
                };
            };
            /** @description Missing catalog:moderate */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    decideChangeRequest: {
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
                "application/json": components["schemas"]["ChangeRequestDecisionInput"];
            };
        };
        responses: {
            /** @description Decided */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ChangeRequest"];
                };
            };
            /** @description Missing catalog:moderate */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description catalog.change-request-not-found */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description catalog.change-request-decided */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description A reason of 3 or more characters is required; or the change cannot be applied */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    listMyGtinExemptions: {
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
                    "application/json": components["schemas"]["GtinExemptionRequest"][];
                };
            };
        };
    };
    listGtinExemptions: {
        parameters: {
            query?: {
                status?: components["schemas"]["ExemptionStatus"];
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
                    "application/json": components["schemas"]["GtinExemptionPage"];
                };
            };
            /** @description Missing catalog:moderate */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    decideGtinExemption: {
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
                "application/json": components["schemas"]["ExemptionDecisionInput"];
            };
        };
        responses: {
            /** @description Decided */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["GtinExemptionRequest"];
                };
            };
            /** @description Missing catalog:moderate */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description catalog.exemption-not-found */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description catalog.exemption-decided */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description A reason of 3 or more characters is required */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    reviewQueue: {
        parameters: {
            query?: {
                kind?: "CHANGE_REQUEST" | "GTIN_EXEMPTION";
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
                    "application/json": components["schemas"]["ReviewQueuePage"];
                };
            };
            /** @description Missing catalog:moderate */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    atinRedirect: {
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
                    "application/json": components["schemas"]["AtinRedirect"];
                };
            };
            /** @description catalog.redirect-not-found */
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    getPublicPictureRules: {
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
                    "application/json": components["schemas"]["PictureRules"];
                };
            };
        };
    };
    getPictureRulesSetting: {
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
                    "application/json": components["schemas"]["PictureRulesView"];
                };
            };
            /** @description Missing catalog:moderate or catalog:picture-rules.manage */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    updatePictureRulesSetting: {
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
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PictureRulesView"];
                };
            };
            /** @description Missing catalog:picture-rules.manage */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description catalog.concurrent-update */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Invalid value or missing reason */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    getCatalogSettings: {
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
                    "application/json": components["schemas"]["CatalogPolicySettings"];
                };
            };
            /** @description Missing catalog:moderate */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
    updateCatalogSettings: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["CatalogPolicySettings"];
            };
        };
        responses: {
            /** @description Saved */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["CatalogPolicySettings"];
                };
            };
            /** @description Missing catalog:moderate */
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description catalog.concurrent-update */
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            /** @description Invalid value */
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
        };
    };
}
