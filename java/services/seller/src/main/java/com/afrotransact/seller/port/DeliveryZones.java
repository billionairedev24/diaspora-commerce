package com.afrotransact.seller.port;

import java.util.Optional;

/** geo-service AfroTransact Delivery zones ({@code GET /v1/zones/covering?type=DELIVERY&withinMiles=}). */
public interface DeliveryZones {

    /**
     * The active DELIVERY zone containing the point, else the nearest one whose edge is at most {@code withinMiles}
     * away.
     *
     * @throws GeoUnavailableException when geo-service cannot be reached
     */
    Optional<ZoneMatch> nearest(double lat, double lng, double withinMiles);

    /**
     * Whether staff set a state-wide delivery distance for the state ({@code GET /v1/reach/state}): AfroTransact then
     * collects from any address in it, the distance being measured from that address. Defaults to false.
     *
     * @throws GeoUnavailableException when geo-service cannot be reached
     */
    default boolean stateReached(String country, String state) {
        return false;
    }

    /** A delivery zone near a point. */
    record ZoneMatch(String name, boolean inside, double distanceMiles) {
    }
}
