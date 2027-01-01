package com.afrotransact.identity.application;

import com.afrotransact.platform.web.table.TableQuery;
import java.util.List;
import java.util.UUID;

import com.afrotransact.identity.domain.AccessChange;
import com.afrotransact.identity.domain.AccessLevel;
import com.afrotransact.identity.domain.AccessLogFilter;
import com.afrotransact.identity.domain.ModuleAccess;
import com.afrotransact.identity.domain.Permission;
import com.afrotransact.identity.domain.Portal;
import com.afrotransact.identity.domain.Role;

/**
 * Access control administration (staff console › Access control). Viewing needs {@code access:read}
 * (or {@code access:admin}); changes need {@code access:admin}. Every change is written to the append-only
 * change log and published as an event; effective permissions are recomputed at the next token issuance.
 */
public interface AccessAdminService {

    List<Permission> permissions();

    List<Role> roles(Portal portal);

    /** Capabilities tab: add or remove a permission from a role. */
    Role setRolePermission(String roleKey, String permissionKey, boolean granted, String reason);

    /** People search; also open to {@code users:read} (customer support's customer look-up). */
    PageView<UserAccessView> users(String query, int page, int size);

    /** People search narrowed to the holders of {@code roleKey} (null or blank: everyone). */
    PageView<UserAccessView> users(String query, String roleKey, int page, int size);

    /** People search narrowed by role and audience ({@code staff}, {@code customers}; null or blank: everyone). */
    PageView<UserAccessView> users(String query, String roleKey, String audience, int page, int size);

    /** {@link #users(String, String, String, int, int)} in the order a table asks for. */
    PageView<UserAccessView> users(String query, String roleKey, String audience, TableQuery table, int page,
                                   int size);

    UserAccessView user(UUID userId);

    /**
     * Provisions an account with a temporary password. Off by default (at.identity.staff-invitations.
     * temp-password-enabled): StaffInvitationService replaces it, and this answers 409 identity.temp-password-disabled.
     */
    UserAccessView createStaffUser(CreateStaffUserCommand command);

    /** People tab: toggle an account or platform role (platform-wide). */
    UserAccessView setRole(UUID userId, String roleKey, boolean granted, String reason);

    /**
     * People tab (S248): grant or revoke a platform role for one market ({@code market} ISO 3166-1 alpha-2, UK → GB),
     * or platform-wide when {@code market} is null. A role is either platform-wide or scoped to markets: adding a
     * market to a platform-wide role (or the other way round) is refused with 409; revoking a role's last market
     * removes the role. Events carry the market so authz-sync writes market-scoped staff grants.
     */
    UserAccessView setRole(UUID userId, String roleKey, boolean granted, String reason, String market);

    /** People tab: toggle a direct permission grant (for example {@code delivery:operate}). */
    UserAccessView setPermission(UUID userId, String permissionKey, boolean granted, String reason);

    /** Disabling also revokes every session and trusted browser so access ends immediately. */
    UserAccessView setEnabled(UUID userId, boolean enabled, String reason);

    ModuleMatrix moduleMatrix(Portal portal);

    ModuleAccess setModuleAccess(Portal portal, String moduleKey, String roleKey, AccessLevel level);

    /**
     * Module access matrix cell with the reason kept in the change log. Super Admin cannot drop below Edit on
     * {@code rbac} (Users & roles) or {@code access} (Access control): 409 {@code identity.access-lockout}.
     */
    ModuleAccess setModuleAccess(Portal portal, String moduleKey, String roleKey, AccessLevel level, String reason);

    PageView<AccessChange> changeLog(UUID userId, int page, int size);

    /** Change log narrowed by person, role and/or permission; the page carries the exact total. */
    PageView<AccessChange> changeLog(AccessLogFilter filter, int page, int size);
}
