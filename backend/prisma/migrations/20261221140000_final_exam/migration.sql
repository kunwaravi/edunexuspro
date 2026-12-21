-- Additive migration: final exam fields + attempts (P2-005)
ALTER TABLE "FinalExamQuestion" ADD COLUMN IF NOT EXISTS "explanation" TEXT;

ALTER TABLE "Course" ADD COLUMN IF NOT EXISTS "requireFinalExam" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Course" ADD COLUMN IF NOT EXISTS "finalExamPassPercent" INTEGER NOT NULL DEFAULT 60;
ALTER TABLE "Course" ADD COLUMN IF NOT EXISTS "finalExamTimeLimitSec" INTEGER NOT NULL DEFAULT 1800;

CREATE TABLE IF NOT EXISTS "FinalExamAttempt" (
    "id" SERIAL NOT NULL,
    "userId" INTEGER NOT NULL,
    "courseId" TEXT NOT NULL,
    "score" INTEGER NOT NULL DEFAULT 0,
    "correctCount" INTEGER NOT NULL DEFAULT 0,
    "totalQuestions" INTEGER NOT NULL DEFAULT 0,
    "passed" BOOLEAN NOT NULL DEFAULT false,
    "answers" JSONB,
    "questionIds" JSONB,
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "finishedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "FinalExamAttempt_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "FinalExamAttempt_userId_courseId_idx" ON "FinalExamAttempt"("userId", "courseId");
CREATE INDEX IF NOT EXISTS "FinalExamAttempt_courseId_idx" ON "FinalExamAttempt"("courseId");

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'FinalExamAttempt_userId_fkey') THEN
    ALTER TABLE "FinalExamAttempt"
      ADD CONSTRAINT "FinalExamAttempt_userId_fkey"
      FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'FinalExamAttempt_courseId_fkey') THEN
    ALTER TABLE "FinalExamAttempt"
      ADD CONSTRAINT "FinalExamAttempt_courseId_fkey"
      FOREIGN KEY ("courseId") REFERENCES "Course"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;
