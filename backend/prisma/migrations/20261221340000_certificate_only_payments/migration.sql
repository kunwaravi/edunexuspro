-- Additive migration: certificate-only payment purpose + fee + eligibility snapshot (P5-001)
ALTER TABLE "Course" ADD COLUMN IF NOT EXISTS "certificateFee" INTEGER;
ALTER TABLE "Payment" ADD COLUMN IF NOT EXISTS "purpose" TEXT NOT NULL DEFAULT 'COURSE';
ALTER TABLE "Payment" ADD COLUMN IF NOT EXISTS "eligibilitySnapshot" JSONB;
CREATE INDEX IF NOT EXISTS "Payment_userId_courseId_purpose_status_idx"
  ON "Payment"("userId", "courseId", "purpose", "status");
