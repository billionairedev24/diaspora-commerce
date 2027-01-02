package com.afrotransact.trustops.port;

import com.afrotransact.platform.web.table.TableQuery;
import java.time.Instant;
import java.util.Optional;
import java.util.UUID;

import com.afrotransact.trustops.domain.SupportCase;
import com.afrotransact.trustops.domain.SupportCaseStatus;

/** Support cases opened from Lola hand-offs. */
public interface SupportCaseRepository {

    /** Next human reference, {@code SC-1001} … */
    String nextReference();

    SupportCase insert(SupportCase supportCase);

    SupportCase update(SupportCase supportCase);

    Optional<SupportCase> findById(UUID id);

    boolean existsByHandoff(UUID handoffId);

    /** Marks the case DELETED, remembering the status it had; nothing when already deleted. */
    SupportCase delete(UUID id, String by, String reason, Instant now);

    /** Gives a deleted case its earlier status back. */
    SupportCase restore(UUID id);

    /** Soonest due first unless the table asks for another order; null status = not resolved and not deleted. */
    Page<SupportCase> search(SupportCaseStatus status, TableQuery table, int page, int size);
}
