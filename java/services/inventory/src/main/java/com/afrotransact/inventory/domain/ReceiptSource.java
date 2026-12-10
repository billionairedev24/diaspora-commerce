package com.afrotransact.inventory.domain;

/**
 * Where the units of a goods receipt came from.
 *
 * @param supplierName   who supplied them, as free text until suppliers are set up (may be null)
 * @param originCountry  ISO 3166-1 alpha-2 country the goods came from (may be null)
 */
public record ReceiptSource(Kind kind, String supplierName, String originCountry) {

    /** How the stock reached AfroTransact. */
    public enum Kind {
        /** Bought from a supplier in the market where it is sold. */
        LOCAL_PURCHASE,
        /** Stock AfroTransact already held (opening stock). */
        ON_HAND,
        /** Shipped in from another country. */
        IMPORT,
        OTHER
    }
}
