/**
 * Email-verification gating rules.
 *
 * Only newly registered, non-admin accounts must verify their email.
 * Existing accounts are grandfathered by migration; the single shared ADMIN
 * account is explicitly exempt and must remain able to log in even though its
 * isVerified flag is intentionally left untouched.
 */

export const EMAIL_NOT_VERIFIED_CODE = 'EMAIL_NOT_VERIFIED';

export const isVerificationRequired = (user: { isVerified?: boolean | null; role?: string | null }): boolean => {
  if (!user) return true;
  if (String(user.role || '').toUpperCase() === 'ADMIN') return false;
  return user.isVerified !== true;
};
