package com.afrotransact.catalog.it;

import java.util.UUID;

import com.afrotransact.catalog.application.ProductService;
import com.afrotransact.catalog.application.ProductTaxService;
import com.afrotransact.catalog.domain.Product;

/**
 * A listing's way to live, as in production: tax review approves every variant's classification (tax-returns'
 * classification event, here called directly), then staff approve the listing. Without the first step the live gate
 * refuses ("its tax details are not complete").
 */
final class TaxReview {

    private TaxReview() {
    }

    /** Approves the product's tax review, then the listing; returns the live product. */
    static Product approveLive(ProductTaxService tax, ProductService products, UUID productId) {
        products.get(productId).variants().forEach(v -> tax.classificationChanged(v.atin().value(), "APPROVED"));
        return products.approve(productId);
    }

    /** Approves only the product's tax review (for a test that approves the listing over HTTP). */
    static void approveTax(ProductTaxService tax, ProductService products, UUID productId) {
        products.get(productId).variants().forEach(v -> tax.classificationChanged(v.atin().value(), "APPROVED"));
    }
}
