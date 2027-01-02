package com.afrotransact.offers.domain;

/** Coupon lifecycle controlled by its owner (staff for platform coupons, the seller for seller coupons). */
public enum CouponStatus {
    ACTIVE,
    PAUSED,
    EXPIRED,
    /** Deleted: hidden from lists and unusable, kept for the records, and restorable. Set only by delete and restore. */
    DELETED
}
