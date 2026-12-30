package com.afrotransact.offers.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyBoolean;
import static org.mockito.Mockito.RETURNS_DEEP_STUBS;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.time.Clock;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import com.afrotransact.offers.domain.Fulfilment;
import com.afrotransact.offers.domain.Offer;
import com.afrotransact.offers.port.OfferRepository;
import com.afrotransact.offers.port.PickupLocationClient;
import com.afrotransact.platform.events.DomainEventPublisher;
import com.afrotransact.platform.events.InboxDeduplicator;

import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;

/** A listing saved from the product form is delivered by AfroTransact when its location says AfroTransact collects there. */
class ListingCollectionPointTest {

    private final OfferRepository offers = mock(OfferRepository.class);
    private final InboxDeduplicator inbox = mock(InboxDeduplicator.class);

    private Offer created(boolean collects, ProductSnapshot.ShipFromSnapshot named) {
        PickupLocationClient.PickupLocation here = new PickupLocationClient.PickupLocation("loc-1", "org_ope", collects,
                "Georgetown", "TX", "US", "78626");
        PickupLocationClient locations = new PickupLocationClient() {
            @Override
            public Optional<PickupLocation> find(String id) {
                return Optional.of(here);
            }

            @Override
            public Optional<PickupLocation> findDefault(String orgId) {
                return Optional.of(here);
            }
        };
        when(inbox.firstDelivery(any(), any())).thenReturn(true);
        when(offers.findOpen(any(), any(), any(), anyBoolean())).thenReturn(Optional.empty());
        ArgumentCaptor<Offer> saved = ArgumentCaptor.forClass(Offer.class);
        when(offers.insert(any())).thenAnswer(call -> call.getArgument(0));
        CatalogSyncServiceImpl sync = new CatalogSyncServiceImpl(offers, mock(BuyBoxService.class), inbox,
                mock(DomainEventPublisher.class), mock(OffersSettings.class, RETURNS_DEEP_STUBS),
                Clock.systemUTC(), locations);
        sync.productCreated(UUID.randomUUID(), new ProductSnapshot(UUID.randomUUID(), "ATP0000001", "SELLER", "org_ope", "LIVE",
                UUID.randomUUID(), List.of(new ProductSnapshot.VariantSnapshot("ATV0000001", "SKU1", null, 2300, "USD", 5, null)),
                "NEW", "SELLER", 2, named));
        verify(offers).insert(saved.capture());
        return saved.getValue();
    }

    @Test
    void theDefaultLocationWithPickupOnMeansAfroTransactDelivery() {
        Offer offer = created(true, null);
        assertThat(offer.fulfilment()).isEqualTo(Fulfilment.AFROTRANSACT_DELIVERY);
        assertThat(offer.terms().shipFrom().locationId()).isEqualTo("loc-1");
    }

    @Test
    void theNamedLocationDecidesWhereverItIs() {
        Offer offer = created(true, new ProductSnapshot.ShipFromSnapshot("loc-1", "Brooklyn", "NY", "US", "11201"));
        assertThat(offer.fulfilment()).isEqualTo(Fulfilment.AFROTRANSACT_DELIVERY);
    }

    @Test
    void aLocationWithoutItStaysSellerShips() {
        assertThat(created(false, null).fulfilment()).isEqualTo(Fulfilment.SELLER);
    }
}
