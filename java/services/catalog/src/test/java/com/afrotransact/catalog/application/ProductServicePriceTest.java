package com.afrotransact.catalog.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

import com.afrotransact.catalog.domain.Atin;
import com.afrotransact.catalog.domain.CatalogRuleViolation;
import com.afrotransact.catalog.domain.ListingOwner;
import com.afrotransact.catalog.domain.ListingOwnerKind;
import com.afrotransact.catalog.domain.Product;
import com.afrotransact.catalog.domain.ProductStatus;
import com.afrotransact.catalog.domain.Variant;
import com.afrotransact.catalog.domain.tax.TaxStatus;
import com.afrotransact.catalog.domain.tax.VariantTax;
import com.afrotransact.catalog.port.ProductRepository;
import com.afrotransact.platform.security.Actor;
import com.afrotransact.platform.security.ActorResolver;
import com.afrotransact.platform.security.PermissionChecker;
import com.afrotransact.platform.security.PrincipalType;
import com.afrotransact.platform.security.relationship.ResourceAccessChecker;
import com.afrotransact.platform.web.error.ConflictException;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/** Inline price edits update only priceMinor without re-validating unrelated attributes (e.g. size / net_weight). */
class ProductServicePriceTest {

    private static final Instant CREATED = Instant.parse("2026-12-16T10:00:00Z");
    private static final Instant NOW = Instant.parse("2026-12-16T15:30:00Z");

    private final ProductRepository products = mock(ProductRepository.class);
    private final ProductWriter writer = mock(ProductWriter.class);
    private final PermissionChecker permissions = mock(PermissionChecker.class);
    private final ResourceAccessChecker access = mock(ResourceAccessChecker.class);
    private final ProductEvents events = mock(ProductEvents.class);
    private ProductServiceImpl service;

    @BeforeEach
    void setUp() {
        service = new ProductServiceImpl(products, writer, permissions, access, mock(ActorResolver.class),
                mock(OwnerResolver.class), events, mock(ProductLiveGate.class), Clock.fixed(NOW, ZoneOffset.UTC),
                mock(SellingPublishGate.class));
        Actor owner = new Actor("user_1", PrincipalType.SELLER_MEMBER, Optional.of("org_owner"), Set.of(),
                Set.of("catalog:write"));
        when(permissions.require(anyString())).thenReturn(owner);
        when(products.updateWithVariants(any())).thenAnswer(i -> i.getArgument(0));
    }

    private static Product product(ProductStatus status, Map<String, String> attributes, List<Variant> variants) {
        return new Product(UUID.randomUUID(), new Atin("ATGKGKI7A4"),
                new ListingOwner(ListingOwnerKind.SELLER, "org_owner"), UUID.randomUUID(), null, "rice-grains",
                "premium Basmati Rice", attributes, List.of(), "", variants, status, null, CREATED, CREATED, 4);
    }

    private static Variant variant(String atin, long priceMinor, Long compareAtMinor) {
        return new Variant(UUID.randomUUID(), new Atin(atin), "Y473-ATGK014QC5", "012345678905", false, Map.of(),
                priceMinor, "USD", 20, compareAtMinor, List.of(), false,
                new VariantTax(Map.of(), TaxStatus.READY, List.of(), null), null);
    }

    @Test
    void updatesPriceWithoutValidatingAttributesAndClearsStaleCompareAt() {
        Product existing = product(ProductStatus.LIVE, Map.of("net_weight", "legacy-unparsed-size", "size", "Large"),
                List.of(variant("AT00000002", 2500, 2800L)));
        when(products.findById(existing.id())).thenReturn(Optional.of(existing));

        Product updated = service.updatePrice(existing.id(), new UpdatePriceCommand(2900, null, 4L));

        assertThat(updated.status()).isEqualTo(ProductStatus.LIVE);
        assertThat(updated.variants().getFirst().priceMinor()).isEqualTo(2900);
        assertThat(updated.variants().getFirst().compareAtMinor()).isNull();
        assertThat(updated.attributes()).containsEntry("net_weight", "legacy-unparsed-size");
        verify(writer, never()).update(any(), any());
        verify(events).publish(CatalogEvents.PRODUCT_UPDATED, updated);
        verify(events).publish(CatalogEvents.PRODUCT_TERMS_CHANGED, updated);
    }

    @Test
    void rejectsStaleVersionTakenDownAndNonPositivePrice() {
        Product existing = product(ProductStatus.LIVE, Map.of(), List.of(variant("AT00000002", 2500, null)));
        when(products.findById(existing.id())).thenReturn(Optional.of(existing));

        assertThatThrownBy(() -> service.updatePrice(existing.id(), new UpdatePriceCommand(2900, null, 3L)))
                .isInstanceOfSatisfying(ConflictException.class,
                        e -> assertThat(e.code()).isEqualTo("catalog.concurrent-update"));
        assertThatThrownBy(() -> service.updatePrice(existing.id(), new UpdatePriceCommand(0, null, 4L)))
                .isInstanceOf(CatalogRuleViolation.class);

        Product takenDown = product(ProductStatus.TAKEN_DOWN, Map.of(), List.of(variant("AT00000002", 2500, null)));
        when(products.findById(takenDown.id())).thenReturn(Optional.of(takenDown));
        assertThatThrownBy(() -> service.updatePrice(takenDown.id(), new UpdatePriceCommand(2900, null, 4L)))
                .isInstanceOfSatisfying(ConflictException.class,
                        e -> assertThat(e.code()).isEqualTo("catalog.listing-taken-down"));
    }

    @Test
    void updatesSpecificVariantOnMultiVariantProduct() {
        Variant first = variant("AT00000002", 2500, null);
        Variant second = variant("AT00000003", 3500, 4000L);
        Product existing = product(ProductStatus.LIVE, Map.of(), List.of(first, second));
        when(products.findById(existing.id())).thenReturn(Optional.of(existing));

        assertThatThrownBy(() -> service.updatePrice(existing.id(), new UpdatePriceCommand(2900, null, 4L)))
                .isInstanceOf(CatalogRuleViolation.class);

        Product updated = service.updatePrice(existing.id(), new UpdatePriceCommand(3200, "AT00000003", 4L));
        assertThat(updated.variants().get(0).priceMinor()).isEqualTo(2500);
        assertThat(updated.variants().get(1).priceMinor()).isEqualTo(3200);
        assertThat(updated.variants().get(1).compareAtMinor()).isEqualTo(4000L);
    }
}
