package com.afrotransact.inventory.port;

import java.time.Instant;

import com.afrotransact.inventory.application.ReceiveCommand;

/** Where the units of a goods receipt came from (receipt_source): kind, supplier and country of origin. */
public interface ReceiptSourceRepository {

    /** Records the source of a receipt; a replay of the same receipt keeps the first record. */
    void save(String receiptRef, String ownerOrg, ReceiveCommand.Source source, String recordedBy, Instant at);
}
