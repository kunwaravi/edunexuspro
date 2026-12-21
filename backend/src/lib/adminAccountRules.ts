/** Pure rules for the single shared Admin account (P5-004). */

export const ADMIN_ROLE = 'ADMIN';
export const USER_ROLE = 'USER';

export interface RoleChangeTarget {
  id: number;
  role: string;
}

/**
 * Validate an admin-initiated role change under the single-shared-admin policy:
 *  - No account may be promoted to ADMIN.
 *  - The existing ADMIN cannot be demoted.
 *  - Only USER is assignable to non-admin accounts.
 * Returns an error message, or null when the change is allowed.
 */
export const validateAdminRoleChange = (
  target: RoleChangeTarget,
  nextRole: unknown,
  actorId?: number
): string | null => {
  if (nextRole === undefined || nextRole === null) return null;
  if (typeof nextRole !== 'string') return 'Invalid role.';
  const normalized = nextRole.trim().toUpperCase();
  if (!normalized) return 'Role cannot be empty.';

  if (normalized === ADMIN_ROLE) {
    if (target.role === ADMIN_ROLE) return null; // no-op
    return 'Single shared admin: promoting another account to ADMIN is disabled.';
  }

  if (target.role === ADMIN_ROLE) {
    if (actorId !== undefined && actorId === target.id) {
      return 'The shared admin account cannot demote itself.';
    }
    return 'The shared admin account cannot be demoted.';
  }

  if (normalized !== USER_ROLE) {
    return 'Invalid role. Only USER can be assigned.';
  }
  return null;
};

/** Returns an error when attempting to delete the shared admin account. */
export const validateAdminDeletion = (target: RoleChangeTarget, actorId?: number): string | null => {
  if (actorId !== undefined && actorId === target.id) {
    return 'Self-deletion is blocked. You cannot delete your own admin account.';
  }
  if (target.role === ADMIN_ROLE) {
    return 'The shared admin account cannot be deleted.';
  }
  return null;
};
