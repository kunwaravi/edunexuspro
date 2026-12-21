-- P7-004 fresh-DB schema reconciliation (idempotent).
-- Brings a database built from the full migration history up to the current
-- Prisma schema without touching existing data. All steps are guarded so the
-- migration is a no-op where the objects already match (e.g. production once
-- verified read-only). No tables/columns are dropped except the in-place
-- TEXT -> TEXT[] replacement for QuizQuestion/FinalExamQuestion.options, which
-- only runs when the legacy TEXT type is still present.

-- ── User profile/auth columns declared in schema but absent from migrations ──
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "avatarUrl" TEXT;
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "bio" TEXT;
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "isVerified" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "points" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "referralCode" TEXT;
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "referredBy" TEXT;
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "resetToken" TEXT;
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "resetTokenExpires" TIMESTAMP(3);
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "verificationToken" TEXT;
ALTER TABLE "User" ALTER COLUMN "lastActiveAt" DROP DEFAULT;
CREATE UNIQUE INDEX IF NOT EXISTS "User_referralCode_key" ON "User"("referralCode");

-- ── Role enum -> TEXT (schema declares String; code writes arbitrary roles) ──
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'User' AND column_name = 'role' AND data_type = 'USER-DEFINED'
  ) THEN
    ALTER TABLE "User" ALTER COLUMN "role" DROP DEFAULT;
    ALTER TABLE "User" ALTER COLUMN "role" TYPE TEXT USING "role"::text;
    ALTER TABLE "User" ALTER COLUMN "role" SET DEFAULT 'USER';
  END IF;
END $$;

-- ── Payment.status enum -> TEXT ──
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'Payment' AND column_name = 'status' AND data_type = 'USER-DEFINED'
  ) THEN
    ALTER TABLE "Payment" ALTER COLUMN "status" DROP DEFAULT;
    ALTER TABLE "Payment" ALTER COLUMN "status" TYPE TEXT USING "status"::text;
    ALTER TABLE "Payment" ALTER COLUMN "status" SET DEFAULT 'PENDING';
  END IF;
END $$;

-- ── CourseProgress.createdAt ──
ALTER TABLE "CourseProgress" ADD COLUMN IF NOT EXISTS "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- ── QuizResult accuracy/grade + week default ──
ALTER TABLE "QuizResult" ADD COLUMN IF NOT EXISTS "accuracy" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "QuizResult" ADD COLUMN IF NOT EXISTS "grade" TEXT;
ALTER TABLE "QuizResult" ALTER COLUMN "week" SET DEFAULT 1;
CREATE INDEX IF NOT EXISTS "QuizResult_userId_courseId_week_passed_idx"
  ON "QuizResult"("userId", "courseId", "week", "passed");

-- ── Legacy TEXT options columns -> TEXT[] (schema String[]) ──
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'QuizQuestion' AND column_name = 'options' AND data_type = 'text'
  ) THEN
    ALTER TABLE "QuizQuestion" ADD COLUMN IF NOT EXISTS "options__new" TEXT[];
    UPDATE "QuizQuestion"
      SET "options__new" = CASE
        WHEN "options" IS NULL OR btrim("options") = '' THEN ARRAY[]::TEXT[]
        ELSE ARRAY(SELECT jsonb_array_elements_text("options"::jsonb))
      END;
    ALTER TABLE "QuizQuestion" DROP COLUMN "options";
    ALTER TABLE "QuizQuestion" RENAME COLUMN "options__new" TO "options";
    ALTER TABLE "QuizQuestion" ALTER COLUMN "options" SET NOT NULL;
  END IF;

  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'FinalExamQuestion' AND column_name = 'options' AND data_type = 'text'
  ) THEN
    ALTER TABLE "FinalExamQuestion" ADD COLUMN IF NOT EXISTS "options__new" TEXT[];
    UPDATE "FinalExamQuestion"
      SET "options__new" = CASE
        WHEN "options" IS NULL OR btrim("options") = '' THEN ARRAY[]::TEXT[]
        ELSE ARRAY(SELECT jsonb_array_elements_text("options"::jsonb))
      END;
    ALTER TABLE "FinalExamQuestion" DROP COLUMN "options";
    ALTER TABLE "FinalExamQuestion" RENAME COLUMN "options__new" TO "options";
    ALTER TABLE "FinalExamQuestion" ALTER COLUMN "options" SET NOT NULL;
  END IF;
END $$;

-- ── Missing indexes declared in schema ──
CREATE INDEX IF NOT EXISTS "Payment_userId_courseId_purpose_status_idx"
  ON "Payment"("userId", "courseId", "purpose", "status");
CREATE INDEX IF NOT EXISTS "ProjectBrief_courseId_idx" ON "ProjectBrief"("courseId");
