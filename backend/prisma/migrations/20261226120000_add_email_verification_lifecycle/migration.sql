-- Email verification lifecycle fields (link-only verification; no OTP).
-- verificationToken stores only the SHA-256 digest of the raw emailed token.
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "verificationTokenExpires" TIMESTAMP(3);
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "verificationSentAt" TIMESTAMP(3);

-- One-time grandfathering: accounts that already existed before email
-- verification enforcement keep their current ability to log in.
-- The shared ADMIN account is EXPLICITLY EXCLUDED and is never touched here:
-- its isVerified / tokens / credentials / role remain exactly as they were
-- (admin access is role-based and does not require email verification).
UPDATE "User"
SET "isVerified" = true
WHERE "isVerified" = false
  AND "role" <> 'ADMIN';
