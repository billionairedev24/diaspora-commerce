package com.afrotransact.catalog.domain;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;

/**
 * Catalog product aggregate. One product page per item; other sellers attach offers to it via GTIN match.
 *
 * @param categoryId        resolved category leaf, null while waiting on a category request
 * @param categoryRequestId the pending request the product was built against, if any
 * @param preorderEligible  may be sold in a community pre-order window (S272); defaults to true for food product
 *                          types ({@link #FOOD_PRODUCT_TYPES}), false otherwise
 * @param shipsNow          always ships by carrier, never as a pre-order, even inside a window's categories (shea,
 *                          fabric …)
 * @param details           description, condition, keywords, fulfilment, package, handling time and ship-from
 */
public record Product(UUID id, Atin atin, ListingOwner owner, UUID categoryId, UUID categoryRequestId,
                      String productTypeCode, String title, Map<String, String> attributes,
                      List<ProductImage> images, String variationTheme, List<Variant> variants,
                      ProductStatus status, String moderationNote, Instant createdAt, Instant updatedAt,
                      long version, boolean preorderEligible, boolean shipsNow, ListingDetails details) {

    /** Product types sold as food: pre-order eligible by default. */
    public static final Set<String> FOOD_PRODUCT_TYPES = Set.of("grocery", "perishable");

    /** A product with the default pre-order flags of its product type. */
    public Product(UUID id, Atin atin, ListingOwner owner, UUID categoryId, UUID categoryRequestId,
                   String productTypeCode, String title, Map<String, String> attributes, List<ProductImage> images,
                   String variationTheme, List<Variant> variants, ProductStatus status, String moderationNote,
                   Instant createdAt, Instant updatedAt, long version) {
        this(id, atin, owner, categoryId, categoryRequestId, productTypeCode, title, attributes, images,
                variationTheme, variants, status, moderationNote, createdAt, updatedAt, version,
                preorderDefault(productTypeCode), false, ListingDetails.DEFAULT);
    }

    /** A product with the default listing details. */
    public Product(UUID id, Atin atin, ListingOwner owner, UUID categoryId, UUID categoryRequestId,
                   String productTypeCode, String title, Map<String, String> attributes, List<ProductImage> images,
                   String variationTheme, List<Variant> variants, ProductStatus status, String moderationNote,
                   Instant createdAt, Instant updatedAt, long version, boolean preorderEligible, boolean shipsNow) {
        this(id, atin, owner, categoryId, categoryRequestId, productTypeCode, title, attributes, images,
                variationTheme, variants, status, moderationNote, createdAt, updatedAt, version, preorderEligible,
                shipsNow, ListingDetails.DEFAULT);
    }

    /** Default of {@code preorderEligible}: true for food product types. */
    public static boolean preorderDefault(String productTypeCode) {
        return productTypeCode != null && FOOD_PRODUCT_TYPES.contains(productTypeCode);
    }

    public Product {
        Objects.requireNonNull(id, "id");
        Objects.requireNonNull(atin, "atin");
        Objects.requireNonNull(owner, "owner");
        Objects.requireNonNull(title, "title");
        attributes = Map.copyOf(attributes);
        images = List.copyOf(images);
        variants = List.copyOf(variants);
        Objects.requireNonNull(status, "status");
        variationTheme = variationTheme == null ? "" : variationTheme;
        details = details == null ? ListingDetails.DEFAULT : details;
    }

    /** What the seller reads while a listing waits for a held photo to be cleared. */
    public static final String IMAGE_HOLD_NOTE = "We are checking your photo.";

    /** True when a picture of the listing (or of a variant) is held for review and has no public URL yet. */
    public boolean hasHeldImage() {
        return images.stream().anyMatch(ProductImage::isHeld)
                || variants.stream().anyMatch(v -> v.images().stream().anyMatch(ProductImage::isHeld));
    }

    /**
     * Takes a live listing off sale because one of its pictures is held for review. Back to review with the plain note
     * (the seller did nothing wrong); only the live gate may bring it back, once media cleared the picture.
     */
    public Product holdForImage(Instant now) {
        if (status != ProductStatus.LIVE) {
            throw new IllegalStateException("Only live listings can be held for a photo (was " + status + ")");
        }
        return withStatus(ProductStatus.IN_REVIEW, IMAGE_HOLD_NOTE, now);
    }

    /** The same listing with media's answer for its held pictures; the status is not touched. */
    public Product withImages(List<ProductImage> newImages, List<Variant> newVariants, Instant now) {
        return new Product(id, atin, owner, categoryId, categoryRequestId, productTypeCode, title, attributes,
                newImages, variationTheme, newVariants, status, moderationNote, createdAt, now, version,
                preorderEligible, shipsNow, details);
    }

    /** What the seller reads while a listing is closed because its tax details are not complete. */
    public static final String TAX_HOLD_NOTE = "We are checking the tax details for this item.";

    /**
     * Takes a live listing off sale because a variant has no stored, resolved tax decision. It goes back to review (never
     * rejected: the seller did nothing wrong) with a plain note. Only the tax gate component may bring it back.
     */
    public Product holdForTax(Instant now) {
        if (status != ProductStatus.LIVE) {
            throw new IllegalStateException("Only live listings can be held for tax (was " + status + ")");
        }
        return withStatus(ProductStatus.IN_REVIEW, TAX_HOLD_NOTE, now);
    }

    /** Puts a listing that was held for tax back on sale. Only the tax gate component may call it. */
    public Product restoreAfterTaxHold(Instant now) {
        if (status != ProductStatus.IN_REVIEW) {
            throw new IllegalStateException("Only a listing held for tax can be restored (was " + status + ")");
        }
        return withStatus(ProductStatus.LIVE, null, now);
    }

    /** True while the listing is closed because its tax details are not approved (in review with the tax-hold note). */
    public boolean heldForTax() {
        return status == ProductStatus.IN_REVIEW && TAX_HOLD_NOTE.equals(moderationNote);
    }

    /**
     * The actions the state machine allows on this page now, whatever the caller's permissions. Mirrors the guards of
     * approve, reject, pause, resume, takeDown and restoreFromTakedown; approving still goes through the tax gate and
     * the selling approval.
     */
    public List<ProductAction> allowedActions() {
        return switch (status) {
            case IN_REVIEW -> List.of(ProductAction.APPROVE, ProductAction.REJECT);
            case PENDING_CATEGORY_APPROVAL -> List.of(ProductAction.REJECT);
            case LIVE -> List.of(ProductAction.PAUSE, ProductAction.TAKEDOWN);
            case PAUSED -> List.of(ProductAction.RESUME, ProductAction.TAKEDOWN);
            case TAKEN_DOWN -> List.of(ProductAction.RESTORE);
            case REJECTED, PENDING_EXEMPTION, MERGED -> List.of();
        };
    }

    public Product approve(Instant now) {
        if (status != ProductStatus.IN_REVIEW) {
            throw new IllegalStateException("Only products in review can be approved (was " + status + ")");
        }
        return withStatus(ProductStatus.LIVE, null, now);
    }

    public Product reject(String note, Instant now) {
        if (status != ProductStatus.IN_REVIEW && status != ProductStatus.PENDING_CATEGORY_APPROVAL) {
            throw new IllegalStateException("Product is not awaiting a decision (was " + status + ")");
        }
        return withStatus(ProductStatus.REJECTED, note, now);
    }

    /** Called when the requested category is approved: the product moves into normal listing review. */
    public Product categoryApproved(UUID resolvedCategoryId, String resolvedProductType, Instant now) {
        if (status != ProductStatus.PENDING_CATEGORY_APPROVAL) {
            return this;
        }
        return new Product(id, atin, owner, resolvedCategoryId, categoryRequestId, resolvedProductType, title,
                attributes, images, variationTheme, variants, ProductStatus.IN_REVIEW, null, createdAt, now, version,
                preorderEligible || preorderDefault(resolvedProductType), shipsNow, details);
    }

    public Product pause(Instant now) {
        if (status != ProductStatus.LIVE) {
            throw new IllegalStateException("Only live products can be paused");
        }
        return withStatus(ProductStatus.PAUSED, null, now);
    }

    public Product resume(Instant now) {
        if (status != ProductStatus.PAUSED) {
            throw new IllegalStateException("Only paused products can be resumed");
        }
        return withStatus(ProductStatus.LIVE, null, now);
    }

    /** Trust and Safety removes a live or paused listing; the note carries the reason. */
    public Product takeDown(String note, Instant now) {
        if (status != ProductStatus.LIVE && status != ProductStatus.PAUSED) {
            throw new IllegalStateException("Only live or paused listings can be taken down (was " + status + ")");
        }
        return withStatus(ProductStatus.TAKEN_DOWN, note, now);
    }

    /** Reverses a takedown: the listing returns to the status it had before (LIVE or PAUSED). */
    public Product restoreFromTakedown(ProductStatus previous, Instant now) {
        if (status != ProductStatus.TAKEN_DOWN) {
            throw new IllegalStateException("Only taken-down listings can be restored (was " + status + ")");
        }
        if (previous != ProductStatus.LIVE && previous != ProductStatus.PAUSED) {
            throw new IllegalArgumentException("A takedown returns to LIVE or PAUSED, not " + previous);
        }
        return withStatus(previous, null, now);
    }

    /** What the seller reads while a no-barcode item waits for staff (S387). */
    public static final String EXEMPTION_NOTE = "We are checking that this item has no barcode.";

    /** Staff accepted that the item has no barcode: it moves into normal listing review (never straight to LIVE). */
    public Product exemptionApproved(Instant now) {
        if (status != ProductStatus.PENDING_EXEMPTION) {
            throw new IllegalStateException("Only a page waiting for its barcode exemption can be approved (was "
                    + status + ")");
        }
        return withStatus(ProductStatus.IN_REVIEW, null, now);
    }

    /** Staff did not accept the missing barcode; the note carries the reason. */
    public Product exemptionRejected(String note, Instant now) {
        if (status != ProductStatus.PENDING_EXEMPTION) {
            throw new IllegalStateException("Only a page waiting for its barcode exemption can be rejected (was "
                    + status + ")");
        }
        return withStatus(ProductStatus.REJECTED, note, now);
    }

    /** The page was merged into another one as a duplicate; its ATIN now redirects. It is never on sale again. */
    public Product mergedAway(Instant now) {
        if (status == ProductStatus.MERGED) {
            throw new IllegalStateException("The page was already merged");
        }
        return withStatus(ProductStatus.MERGED, null, now);
    }

    /**
     * A new page for one variant of this page (staff split it off after a wrong-match report): same owner, category and
     * content, the variant as its only one. It starts in review and is never live: it goes through listing review and
     * the tax gate like any new page.
     */
    public Product splitOff(UUID newId, Atin newAtin, Variant variant, Instant now) {
        return new Product(newId, newAtin, owner, categoryId, categoryRequestId, productTypeCode, title, attributes,
                images, variationTheme, List.of(variant), ProductStatus.IN_REVIEW, null, now, now, 0, preorderEligible,
                shipsNow, details);
    }

    /**
     * The same page with other content, applied by staff from a change request. The status is never touched here:
     * putting a page on sale or taking it off stays with the live gate and moderation.
     */
    public Product withContent(String newTitle, Map<String, String> newAttributes, List<ProductImage> newImages,
                               ListingDetails newDetails, Instant now) {
        return new Product(id, atin, owner, categoryId, categoryRequestId, productTypeCode, newTitle, newAttributes,
                newImages, variationTheme, variants, status, moderationNote, createdAt, now, version, preorderEligible,
                shipsNow, newDetails);
    }

    /** The same page in another category (staff, from a change request); the status is not touched. */
    public Product withCategory(UUID newCategoryId, String newProductType, Instant now) {
        return new Product(id, atin, owner, newCategoryId, categoryRequestId, newProductType, title, attributes,
                images, variationTheme, variants, status, moderationNote, createdAt, now, version, preorderEligible,
                shipsNow, details);
    }

    /** Sets the pre-order flags (S272). A product that always ships now is never offered as a pre-order. */
    public Product withPreorderFlags(boolean eligible, boolean ships, Instant now) {
        return new Product(id, atin, owner, categoryId, categoryRequestId, productTypeCode, title, attributes,
                images, variationTheme, variants, status, moderationNote, createdAt, now, version, eligible, ships,
                details);
    }

    /** True when a pre-order window may sell this product (eligible and not flagged ships-now). */
    public boolean preorderable() {
        return preorderEligible && !shipsNow;
    }

    /** The same product with other variants (persistence assembles them separately). */
    public Product withVariants(List<Variant> newVariants) {
        return new Product(id, atin, owner, categoryId, categoryRequestId, productTypeCode, title, attributes,
                images, variationTheme, newVariants, status, moderationNote, createdAt, updatedAt, version,
                preorderEligible, shipsNow, details);
    }

    /** The same product with updated variant prices (keeps status, attributes and details untouched). */
    public Product withVariantPrices(List<Variant> newVariants, Instant now) {
        if (status == ProductStatus.TAKEN_DOWN) {
            throw new IllegalStateException("A listing that was taken down cannot be edited");
        }
        if (status == ProductStatus.MERGED) {
            throw new IllegalStateException("A merged listing cannot be edited");
        }
        return new Product(id, atin, owner, categoryId, categoryRequestId, productTypeCode, title, attributes,
                images, variationTheme, newVariants, status, moderationNote, createdAt, now, version,
                preorderEligible, shipsNow, details);
    }

    /**
     * The same page varying by another theme, with its variants (a page without variations that is given a second size: staff
     * approval, SizeVariantRules). The status is not touched.
     */
    public Product withVariationTheme(String newTheme, List<Variant> newVariants) {
        return new Product(id, atin, owner, categoryId, categoryRequestId, productTypeCode, title, attributes,
                images, newTheme, newVariants, status, moderationNote, createdAt, updatedAt, version,
                preorderEligible, shipsNow, details);
    }

    private Product withStatus(ProductStatus next, String note, Instant now) {
        return new Product(id, atin, owner, categoryId, categoryRequestId, productTypeCode, title, attributes,
                images, variationTheme, variants, next, note, createdAt, now, version, preorderEligible, shipsNow,
                details);
    }

    /**
     * The seller edited the listing (one-step form or bulk update). A rejected listing goes back to review; other
     * statuses are kept (a live listing stays live while trust-ops may re-check it).
     */
    public Product edited(UUID newCategoryId, String newProductType, String newTitle, Map<String, String> newAttributes,
                          List<ProductImage> newImages, String newTheme, List<Variant> newVariants,
                          ListingDetails newDetails, boolean newPreorderEligible, boolean newShipsNow, Instant now) {
        if (status == ProductStatus.TAKEN_DOWN) {
            throw new IllegalStateException("A listing that was taken down cannot be edited");
        }
        ProductStatus next = status == ProductStatus.REJECTED ? ProductStatus.IN_REVIEW : status;
        return new Product(id, atin, owner, newCategoryId, categoryRequestId, newProductType, newTitle,
                newAttributes, newImages, newTheme, newVariants, next, next == status ? moderationNote : null,
                createdAt, now, version, newPreorderEligible, newShipsNow, newDetails);
    }

    /** True while the listing can be bought or was published before (variants cannot be removed). */
    public boolean published() {
        return status == ProductStatus.LIVE || status == ProductStatus.PAUSED || status == ProductStatus.TAKEN_DOWN;
    }
}
