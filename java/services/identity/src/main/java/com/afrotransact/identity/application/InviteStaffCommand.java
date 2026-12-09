package com.afrotransact.identity.application;

import java.util.List;

/**
 * Invite a person to be staff with one or more platform roles; {@code reason} is kept in the access change log.
 *
 * @param roleKey      the main role (shown on the invitation)
 * @param extraRoleKeys more roles granted with it when the invitation is accepted (may be empty)
 */
public record InviteStaffCommand(String firstName, String lastName, String email, String roleKey, String reason,
                                 List<String> extraRoleKeys) {

    public InviteStaffCommand {
        extraRoleKeys = extraRoleKeys == null ? List.of() : List.copyOf(extraRoleKeys);
    }

    /** An invitation with one role. */
    public InviteStaffCommand(String firstName, String lastName, String email, String roleKey, String reason) {
        this(firstName, lastName, email, roleKey, reason, List.of());
    }
}
