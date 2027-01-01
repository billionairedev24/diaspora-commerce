package com.afrotransact.trustops.port;

import com.afrotransact.platform.web.table.TableQuery;
import com.afrotransact.trustops.domain.ClaimStatus;

/** Claim filters; null fields match everything. {@code openOnly} restricts to AWAITING_SELLER/UNDER_REVIEW/ESCALATED. */
public record ClaimQuery(ClaimStatus status, String sellerOrgId, String customerId, String orderId,
                         boolean openOnly, TableQuery table) {

    public ClaimQuery(ClaimStatus status, String sellerOrgId, String customerId, String orderId, boolean openOnly) {
        this(status, sellerOrgId, customerId, orderId, openOnly, TableQuery.NONE);
    }
}
