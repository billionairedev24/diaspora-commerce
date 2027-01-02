package com.afrotransact.catalog.application;

import com.afrotransact.platform.web.table.TableQuery;
import java.time.Clock;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import java.util.function.UnaryOperator;

import com.afrotransact.catalog.domain.Atin;
import com.afrotransact.catalog.domain.CatalogRuleViolation;
import com.afrotransact.catalog.domain.ListingOwner;
import com.afrotransact.catalog.domain.Product;
import com.afrotransact.catalog.domain.ProductAction;
import com.afrotransact.catalog.domain.ProductStatus;
import com.afrotransact.catalog.domain.Variant;
import com.afrotransact.catalog.port.ProductRepository;
import com.afrotransact.platform.security.Actor;
import com.afrotransact.platform.security.ActorResolver;
import com.afrotransact.platform.security.PermissionChecker;
import com.afrotransact.platform.security.PrincipalType;
import com.afrotransact.platform.security.relationship.FgaObject;
import com.afrotransact.platform.security.relationship.ResourceAccessChecker;
import com.afrotransact.platform.web.error.ConflictException;
import com.afrotransact.platform.web.error.ForbiddenActionException;
import com.afrotransact.platform.web.error.NotFoundException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
class ProductServiceImpl implements ProductService {

    private final ProductRepository products;
    private final ProductWriter writer;
    private final SellingPublishGate sellingGate;
    private final PermissionChecker permissions;
    private final ResourceAccessChecker access;
    private final ActorResolver actors;
    private final OwnerResolver owners;
    private final ProductEvents events;
    private final ProductLiveGate liveGate;
    private final Clock clock;

    ProductServiceImpl(ProductRepository products, ProductWriter writer, PermissionChecker permissions,
                       ResourceAccessChecker access, ActorResolver actors, OwnerResolver owners,
                       ProductEvents events, ProductLiveGate liveGate, Clock clock, SellingPublishGate sellingGate) {
        this.products = products;
        this.writer = writer;
        this.permissions = permissions;
        this.access = access;
        this.actors = actors;
        this.owners = owners;
        this.events = events;
        this.liveGate = liveGate;
        this.clock = clock;
        this.sellingGate = sellingGate;
    }

    @Override
    @Transactional
    public Product create(CreateProductCommand cmd) {
        Actor actor = permissions.require(CatalogPermissions.WRITE);
        ListingOwner owner = owners.ownerFor(actor);
        access.requireForOrg(CatalogPermissions.WRITE, CatalogRelations.ORG_MANAGE_PRODUCTS, owner.orgId());
        return writer.create(owner, cmd);
    }

    @Override
    @Transactional
    public Product update(UUID id, UpdateProductCommand cmd) {
        Product current = requireEditable(id);
        return writer.update(current, cmd);
    }

    @Override
    @Transactional
    public Product updatePrice(UUID id, UpdatePriceCommand cmd) {
        Product current = requireEditable(id);
        if (current.status() == ProductStatus.TAKEN_DOWN) {
            throw new ConflictException("catalog.listing-taken-down",
                    "This listing was taken down by Trust and Safety and cannot be edited");
        }
        if (current.status() == ProductStatus.MERGED) {
            throw new ConflictException("catalog.product-merged", "This listing was merged and cannot be edited");
        }
        if (cmd.version() != null && cmd.version() != current.version()) {
            throw new ConflictException("catalog.concurrent-update",
                    "This product was changed since you opened it; reload and try again");
        }
        if (cmd.priceMinor() <= 0) {
            throw new CatalogRuleViolation("Enter a price above zero", Map.of("price", "Enter a price above zero"));
        }
        Atin targetAtin = cmd.variantAtin() == null || cmd.variantAtin().isBlank()
                ? null : parseAtin(cmd.variantAtin());
        if (targetAtin == null && current.variants().size() != 1) {
            throw new CatalogRuleViolation("Choose the variant to reprice",
                    Map.of("variants", "Choose the variant to reprice"));
        }
        List<Variant> next = new ArrayList<>(current.variants().size());
        Variant matched = null;
        boolean priceChanged = false;
        for (Variant v : current.variants()) {
            boolean match = targetAtin == null || v.atin().equals(targetAtin);
            if (match) {
                matched = v;
                Long nextCompareAt = v.compareAtMinor() != null && v.compareAtMinor() <= cmd.priceMinor()
                        ? null : v.compareAtMinor();
                priceChanged = v.priceMinor() != cmd.priceMinor() || !Objects.equals(nextCompareAt, v.compareAtMinor());
                next.add(v.withPrice(cmd.priceMinor(), nextCompareAt));
            } else {
                next.add(v);
            }
        }
        if (matched == null) {
            throw variantNotFound(cmd.variantAtin());
        }
        Product saved = products.updateWithVariants(current.withVariantPrices(next, Instant.now(clock)));
        publish(CatalogEvents.PRODUCT_UPDATED, saved);
        if (priceChanged) {
            publish(CatalogEvents.PRODUCT_TERMS_CHANGED, saved);
        }
        return saved;
    }

    @Override
    @Transactional(readOnly = true)
    public Product get(UUID id) {
        Product p = products.findById(id).orElseThrow(() -> notFound(id.toString()));
        ensureVisible(p);
        return p;
    }

    @Override
    @Transactional(readOnly = true)
    public Product getByAtin(String atin) {
        Atin wanted = new Atin(atin.toUpperCase(Locale.ROOT));
        // A variant's ATIN names its product too (order lines only carry the variant).
        Product p = products.findByAtin(wanted).or(() -> products.findByVariantAtin(wanted))
                .orElseThrow(() -> notFound(atin));
        ensureVisible(p);
        return p;
    }

    @Override
    @Transactional(readOnly = true)
    public VariantLookup variant(String variantAtin) {
        Actor actor = actors.current();
        String permission = actor.can(CatalogPermissions.READ) ? CatalogPermissions.READ : CatalogPermissions.WRITE;
        permissions.require(permission);
        Atin wanted = parseAtin(variantAtin);
        Product p = products.findByVariantAtin(wanted).orElseThrow(() -> variantNotFound(variantAtin));
        if (CatalogPermissions.WRITE.equals(permission)) {
            ensureOwnerOrStaff(actor, p);
        }
        access.requireOwned(permission, CatalogRelations.CAN_VIEW, CatalogRelations.product(p.id()),
                p.owner().orgId());
        Variant variant = p.variants().stream().filter(v -> v.atin().equals(wanted)).findFirst()
                .orElseThrow(() -> variantNotFound(variantAtin));
        return new VariantLookup(p, variant);
    }

    @Override
    @Transactional(readOnly = true)
    public PageView<Product> list(String ownerOrgId, ProductStatus status, boolean heldForTax, String text, int page,
                                  int size) {
        return list(ownerOrgId, status, heldForTax, text, TableQuery.NONE, page, size);
    }

    @Override
    @Transactional(readOnly = true)
    public PageView<Product> list(String ownerOrgId, ProductStatus status, boolean heldForTax, String text,
                                  TableQuery table, int page, int size) {
        return search(ownerOrgId, status, heldForTax, text, table, page, size, false);
    }

    @Override
    @Transactional(readOnly = true)
    public PageView<Product> listDeleted(String ownerOrgId, String text, TableQuery table, int page, int size) {
        return search(ownerOrgId, null, false, text, table, page, size, true);
    }

    private PageView<Product> search(String ownerOrgId, ProductStatus status, boolean heldForTax, String text,
                                     TableQuery table, int page, int size, boolean deleted) {
        Actor actor = permissions.require(CatalogPermissions.WRITE);
        String org = isStaff(actor) ? blankToNull(ownerOrgId) : owners.ownerFor(actor).orgId();
        if (org == null) {
            access.require(CatalogPermissions.WRITE, CatalogRelations.PLATFORM_VIEW_ALL, FgaObject.PLATFORM);
        } else {
            access.requireForOrg(CatalogPermissions.WRITE, CatalogRelations.ORG_VIEW_PRODUCTS, org);
        }
        ProductRepository.ProductPage result = products.search(new ProductRepository.ProductQuery(org, status, text,
                Math.max(page, 0), Math.clamp(size, 1, 100), heldForTax, table, deleted));
        return new PageView<>(result.items(), result.total(), result.page(), result.size());
    }

    @Override
    @Transactional
    public Product approve(UUID id) {
        permissions.require(CatalogPermissions.MODERATE);
        return transition(id, p -> {
            // First, before any gate: a product that is not waiting for a decision is never re-approved (its approval
            // metadata, audit trail and events stay as they were).
            if (!p.allowedActions().contains(ProductAction.APPROVE)) {
                throw new IllegalStateException(approveRefusal(p));
            }
            sellingGate.requireApprovable(p);
            // The tax gate: refuses (TaxNotReady) unless every variant has a resolved tax decision.
            return liveGate.approve(p, Instant.now(clock));
        }, CatalogEvents.PRODUCT_APPROVED);
    }

    @Override
    @Transactional
    public Product reject(UUID id, String note) {
        permissions.require(CatalogPermissions.MODERATE);
        if (note == null || note.isBlank()) {
            throw new CatalogRuleViolation("A rejection note is required", Map.of("note", "Required"));
        }
        return transition(id, p -> {
            Instant now = Instant.now(clock);
            // A person decided: a listing that was held for tax never comes back on its own after this.
            liveGate.releaseHold(p.id(), now);
            return p.reject(note.trim(), now);
        }, CatalogEvents.PRODUCT_REJECTED);
    }

    @Override
    @Transactional
    public Product pause(UUID id) {
        requireEditable(id);
        return transition(id, p -> p.pause(Instant.now(clock)), CatalogEvents.PRODUCT_PAUSED);
    }

    @Override
    @Transactional
    public Product resume(UUID id) {
        requireEditable(id);
        return transition(id, p -> {
            sellingGate.requireResumable(p);
            return liveGate.resume(p, Instant.now(clock));
        }, CatalogEvents.PRODUCT_RESUMED);
    }

    @Override
    @Transactional
    public Product setPreorderFlags(UUID id, boolean preorderEligible, boolean shipsNow) {
        requireEditable(id);
        return transition(id, p -> p.withPreorderFlags(preorderEligible, shipsNow, Instant.now(clock)),
                CatalogEvents.PRODUCT_UPDATED);
    }

    private static String approveRefusal(Product p) {
        return switch (p.status()) {
            case LIVE -> "This product is already live.";
            case PAUSED -> "This product is already approved (the seller paused it).";
            case TAKEN_DOWN -> "This product was taken down; restore it instead of approving it.";
            case REJECTED -> "This product was rejected; the seller must resubmit it.";
            case PENDING_CATEGORY_APPROVAL -> "This product is waiting for its category to be approved.";
            case PENDING_EXEMPTION -> "This product is waiting for its barcode exemption to be decided.";
            case MERGED -> "This product was merged into another page.";
            case IN_REVIEW -> "This product cannot be approved now.";
        };
    }

    private Product transition(UUID id, UnaryOperator<Product> change, String eventType) {
        Product current = products.findById(id).orElseThrow(() -> notFound(id.toString()));
        Product updated = products.update(change.apply(current));
        publish(eventType, updated);
        return updated;
    }

    private void ensureVisible(Product p) {
        Actor actor = permissions.require(CatalogPermissions.WRITE);
        ensureOwnerOrStaff(actor, p);
        access.requireOwned(CatalogPermissions.WRITE, CatalogRelations.CAN_VIEW, CatalogRelations.product(p.id()),
                p.owner().orgId());
    }

    /** Owner or staff by the token (404 otherwise), then the relationship: catalog role of the owner, market staff. */
    private Product requireEditable(UUID id) {
        Actor actor = permissions.require(CatalogPermissions.WRITE);
        Product p = products.findById(id).orElseThrow(() -> notFound(id.toString()));
        ensureOwnerOrStaff(actor, p);
        access.requireOwned(CatalogPermissions.WRITE, CatalogRelations.CAN_EDIT, CatalogRelations.product(p.id()),
                p.owner().orgId());
        return p;
    }

    private static Atin parseAtin(String raw) {
        try {
            return new Atin(raw == null ? "" : raw.trim().toUpperCase(Locale.ROOT));
        } catch (IllegalArgumentException ex) {
            throw variantNotFound(raw);
        }
    }

    private static String blankToNull(String s) {
        return s == null || s.isBlank() ? null : s.trim();
    }

    private static NotFoundException variantNotFound(String atin) {
        return new NotFoundException("catalog.variant-not-found", "Variant " + atin + " not found");
    }

    /**
     * Owner or staff may edit a page. Another seller is told it is not theirs (403 {@code catalog.not-your-page}, with the
     * way forward: sell it, or suggest an edit) when the page is on sale and so already public; for any other page the
     * answer stays 404, so nobody learns that somebody else's draft exists.
     */
    private void ensureOwnerOrStaff(Actor actor, Product p) {
        if (!isStaff(actor) && !actor.orgId().map(p.owner().orgId()::equals).orElse(false)) {
            if (p.status() == ProductStatus.LIVE) {
                throw new ForbiddenActionException("catalog.not-your-page", "This product page belongs to another seller. "
                        + "Add your offer to it, or suggest an edit if something on the page is wrong.");
            }
            throw notFound(p.id().toString());
        }
    }

    private static boolean isStaff(Actor actor) {
        return actor.type() == PrincipalType.STAFF || actor.type() == PrincipalType.SERVICE;
    }

    private void publish(String type, Product p) {
        events.publish(type, p);
    }

    private static NotFoundException notFound(String id) {
        return new NotFoundException("catalog.product-not-found", "Product " + id + " not found");
    }
}
