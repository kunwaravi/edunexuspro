-- Additive migration: practice arena filters/history (P3-005)
ALTER TABLE "PracticeAttempt" ADD COLUMN IF NOT EXISTS "topic" TEXT;
ALTER TABLE "PracticeAttempt" ADD COLUMN IF NOT EXISTS "difficulty" TEXT;
ALTER TABLE "PracticeAttempt" ADD COLUMN IF NOT EXISTS "details" JSONB;
CREATE INDEX IF NOT EXISTS "PracticeAttempt_userId_category_idx" ON "PracticeAttempt"("userId", "category");
