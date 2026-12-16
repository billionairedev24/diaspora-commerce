package com.afrotransact.catalog.application;

/**
 * Command to change a single variant's price without re-validating the rest of the product (inline table edit).
 *
 * @param priceMinor  new price in minor currency units (must be positive)
 * @param variantAtin target variant ATIN; optional when the product has exactly one variant
 * @param version     expected product version for optimistic locking; nullable
 */
public record UpdatePriceCommand(long priceMinor, String variantAtin, Long version) {
}
