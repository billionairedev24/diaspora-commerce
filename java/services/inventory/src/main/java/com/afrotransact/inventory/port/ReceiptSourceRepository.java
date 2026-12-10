package com.afrotransact.inventory.port;

import java.time.Instant;

import com.afrotransact.inventory.domain.ReceiptSource;


/** Where the units of a goods receipt came from (receipt_source): kind, supplier and country of origin. */
public interface ReceiptSourceRepository {

    /** Records the source of a receipt; a replay of the same receipt keeps the first record. */
    void save(String receiptRef, String ownerOrg, ReceiptSource source, String recordedBy, Instant at);
}
