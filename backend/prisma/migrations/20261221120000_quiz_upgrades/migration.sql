-- Additive migration: quiz explanations + full attempt persistence (P2-004)
ALTER TABLE "QuizQuestion" ADD COLUMN IF NOT EXISTS "explanation" TEXT;

ALTER TABLE "QuizResult" ADD COLUMN IF NOT EXISTS "answers" JSONB;
ALTER TABLE "QuizResult" ADD COLUMN IF NOT EXISTS "totalQuestions" INTEGER;
ALTER TABLE "QuizResult" ADD COLUMN IF NOT EXISTS "timeSpent" INTEGER;

CREATE INDEX IF NOT EXISTS "QuizResult_userId_courseId_week_passed_idx"
  ON "QuizResult"("userId", "courseId", "week", "passed");
