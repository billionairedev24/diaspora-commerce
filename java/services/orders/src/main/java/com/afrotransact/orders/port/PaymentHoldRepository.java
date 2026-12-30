package com.afrotransact.orders.port;

import java.time.Instant;
import java.util.List;
import java.util.Optional;

/** Orders whose money is still only held on the shopper's card, and the deadline of that hold. */
public interface PaymentHoldRepository {

    record Hold(String orderId, Instant deadline, Integer warnedDays) {
    }

    /** Orders with something not yet captured whose next check is due (never checked first, then oldest). */
    List<String> due(Instant now, int limit);

    Optional<Hold> find(String orderId);

    /** Stores the deadline and when to look again; {@code closed} ends the watch. */
    void save(Hold hold, Instant nextCheckAt, boolean closed);
}
