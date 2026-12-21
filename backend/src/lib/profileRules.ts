/** Pure validation helpers for profile/settings endpoints (P4-005). */

export const PROFILE_LIMITS = {
  nameMax: 120,
  bioMax: 1000,
  fatherNameMax: 120,
  collegeNameMax: 200,
  branchNameMax: 120,
} as const;

export const cleanProfileString = (value: unknown, maxLength: number): string | null => {
  if (value === undefined || value === null) return null;
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  return trimmed.slice(0, maxLength);
};

export interface ProfileUpdateInput {
  name?: unknown;
  fatherName?: unknown;
  collegeName?: unknown;
  branchName?: unknown;
  bio?: unknown;
  avatarUploadId?: unknown;
  emailNotificationsEnabled?: unknown;
}

export const validateProfileUpdate = (input: ProfileUpdateInput): { valid: boolean; error?: string; data: Record<string, unknown> } => {
  const data: Record<string, unknown> = {};

  if (input.name !== undefined) {
    const name = cleanProfileString(input.name, PROFILE_LIMITS.nameMax);
    if (!name || name.length < 2) return { valid: false, error: 'name must be at least 2 characters.', data };
    data.name = name;
  }
  if (input.fatherName !== undefined) {
    if (input.fatherName === null || input.fatherName === '') data.fatherName = null;
    else {
      if (typeof input.fatherName !== 'string' || input.fatherName.length > PROFILE_LIMITS.fatherNameMax) {
        return { valid: false, error: 'fatherName is invalid.', data };
      }
      data.fatherName = input.fatherName.trim() || null;
    }
  }
  if (input.collegeName !== undefined) {
    if (input.collegeName === null || input.collegeName === '') data.collegeName = null;
    else {
      if (typeof input.collegeName !== 'string' || input.collegeName.length > PROFILE_LIMITS.collegeNameMax) {
        return { valid: false, error: 'collegeName is invalid.', data };
      }
      data.collegeName = input.collegeName.trim() || null;
    }
  }
  if (input.branchName !== undefined) {
    if (input.branchName === null || input.branchName === '') data.branchName = null;
    else {
      if (typeof input.branchName !== 'string' || input.branchName.length > PROFILE_LIMITS.branchNameMax) {
        return { valid: false, error: 'branchName is invalid.', data };
      }
      data.branchName = input.branchName.trim() || null;
    }
  }
  if (input.bio !== undefined) {
    if (input.bio === null || input.bio === '') data.bio = null;
    else {
      if (typeof input.bio !== 'string' || input.bio.length > PROFILE_LIMITS.bioMax) {
        return { valid: false, error: `bio must be at most ${PROFILE_LIMITS.bioMax} characters.`, data };
      }
      data.bio = input.bio.trim() || null;
    }
  }
  if (input.avatarUploadId !== undefined) {
    if (input.avatarUploadId === null || input.avatarUploadId === '') data.avatarUploadId = null;
    else if (typeof input.avatarUploadId !== 'string') return { valid: false, error: 'avatarUploadId is invalid.', data };
    else data.avatarUploadId = input.avatarUploadId.trim();
  }
  if (input.emailNotificationsEnabled !== undefined) {
    if (typeof input.emailNotificationsEnabled !== 'boolean') {
      return { valid: false, error: 'emailNotificationsEnabled must be a boolean.', data };
    }
    data.emailNotificationsEnabled = input.emailNotificationsEnabled;
  }

  return { valid: true, data };
};

export const PASSWORD_POLICY_REGEX = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]{8,}$/;

export const validatePasswordChange = (input: { currentPassword?: unknown; newPassword?: unknown }): string | null => {
  if (typeof input.currentPassword !== 'string' || !input.currentPassword) return 'currentPassword is required.';
  if (typeof input.newPassword !== 'string' || !input.newPassword) return 'newPassword is required.';
  if (input.newPassword === input.currentPassword) return 'newPassword must be different from currentPassword.';
  if (!PASSWORD_POLICY_REGEX.test(input.newPassword)) {
    return 'newPassword must be at least 8 characters with uppercase, lowercase, number and special character.';
  }
  return null;
};
