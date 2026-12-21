-- Additive migration: profile avatar upload + email notification preference (P4-005)
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "avatarUploadId" TEXT;
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "emailNotificationsEnabled" BOOLEAN NOT NULL DEFAULT true;
