package com.afrotransact.trustops.domain;

/** Support case lifecycle. */
public enum SupportCaseStatus {
    OPEN,
    IN_PROGRESS,
    RESOLVED,
    /** Deleted: out of the queue and read-only, kept for the records, and restorable. */
    DELETED
}
