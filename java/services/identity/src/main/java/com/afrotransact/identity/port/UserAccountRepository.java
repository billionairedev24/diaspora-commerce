package com.afrotransact.identity.port;

import com.afrotransact.platform.web.table.TableQuery;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import com.afrotransact.identity.domain.UserAccount;

/** Persistence of accounts. */
public interface UserAccountRepository {

    UserAccount insert(UserAccount account);

    /** Optimistic update; throws when the version changed concurrently. */
    UserAccount update(UserAccount account);

    Optional<UserAccount> findById(UUID id);

    Optional<UserAccount> findByEmail(String email);

    List<UserAccount> search(String query, int limit, int offset);

    long count(String query);

    /** Search narrowed to the people who hold {@code roleKey} (null or blank: no role filter). */
    List<UserAccount> search(String query, String roleKey, int limit, int offset);

    long count(String query, String roleKey);

    /**
     * Search narrowed by role and by audience: {@code staff} (holds a platform role other than driver), {@code customers}
     * (holds none), null or blank: everyone.
     */
    List<UserAccount> search(String query, String roleKey, String audience, int limit, int offset);

    long count(String query, String roleKey, String audience);

    /** The same people, ordered by the table's column sort. */
    List<UserAccount> sorted(String query, String roleKey, String audience, TableQuery table, int limit, int offset);
}
