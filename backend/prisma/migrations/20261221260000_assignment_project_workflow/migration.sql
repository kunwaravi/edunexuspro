-- Additive migration: assignment/project briefs, marks, submission history (P4-002)
ALTER TABLE "AssignmentSubmission" ADD COLUMN IF NOT EXISTS "marks" INTEGER;
ALTER TABLE "AssignmentSubmission" ADD COLUMN IF NOT EXISTS "evaluatedAt" TIMESTAMP(3);
ALTER TABLE "AssignmentSubmission" ADD COLUMN IF NOT EXISTS "evaluatedBy" INTEGER;
ALTER TABLE "ProjectSubmission" ADD COLUMN IF NOT EXISTS "marks" INTEGER;
ALTER TABLE "ProjectSubmission" ADD COLUMN IF NOT EXISTS "evaluatedAt" TIMESTAMP(3);
ALTER TABLE "ProjectSubmission" ADD COLUMN IF NOT EXISTS "evaluatedBy" INTEGER;

CREATE TABLE IF NOT EXISTS "AssignmentBrief" (
  "id" SERIAL NOT NULL,
  "courseId" TEXT NOT NULL,
  "weekNumber" INTEGER NOT NULL,
  "title" TEXT NOT NULL,
  "instructions" TEXT NOT NULL,
  "rubric" TEXT,
  "maxMarks" INTEGER NOT NULL DEFAULT 100,
  "isPublished" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "AssignmentBrief_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "AssignmentBrief_courseId_weekNumber_key" ON "AssignmentBrief"("courseId", "weekNumber");
CREATE INDEX IF NOT EXISTS "AssignmentBrief_courseId_idx" ON "AssignmentBrief"("courseId");

CREATE TABLE IF NOT EXISTS "ProjectBrief" (
  "id" SERIAL NOT NULL,
  "courseId" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "instructions" TEXT NOT NULL,
  "rubric" TEXT,
  "maxMarks" INTEGER NOT NULL DEFAULT 100,
  "isPublished" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "ProjectBrief_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "ProjectBrief_courseId_key" ON "ProjectBrief"("courseId");

CREATE TABLE IF NOT EXISTS "AssignmentSubmissionAttempt" (
  "id" SERIAL NOT NULL,
  "submissionId" INTEGER NOT NULL,
  "fileUrl" TEXT NOT NULL,
  "fileName" TEXT NOT NULL,
  "note" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "AssignmentSubmissionAttempt_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "AssignmentSubmissionAttempt_submissionId_idx" ON "AssignmentSubmissionAttempt"("submissionId");

CREATE TABLE IF NOT EXISTS "ProjectSubmissionAttempt" (
  "id" SERIAL NOT NULL,
  "submissionId" INTEGER NOT NULL,
  "title" TEXT NOT NULL,
  "description" TEXT NOT NULL,
  "sourceCodeUrl" TEXT NOT NULL,
  "reportUrl" TEXT NOT NULL,
  "githubUrl" TEXT,
  "note" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ProjectSubmissionAttempt_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "ProjectSubmissionAttempt_submissionId_idx" ON "ProjectSubmissionAttempt"("submissionId");

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'AssignmentBrief_courseId_fkey') THEN
    ALTER TABLE "AssignmentBrief" ADD CONSTRAINT "AssignmentBrief_courseId_fkey"
      FOREIGN KEY ("courseId") REFERENCES "Course"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ProjectBrief_courseId_fkey') THEN
    ALTER TABLE "ProjectBrief" ADD CONSTRAINT "ProjectBrief_courseId_fkey"
      FOREIGN KEY ("courseId") REFERENCES "Course"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'AssignmentSubmissionAttempt_submissionId_fkey') THEN
    ALTER TABLE "AssignmentSubmissionAttempt" ADD CONSTRAINT "AssignmentSubmissionAttempt_submissionId_fkey"
      FOREIGN KEY ("submissionId") REFERENCES "AssignmentSubmission"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ProjectSubmissionAttempt_submissionId_fkey') THEN
    ALTER TABLE "ProjectSubmissionAttempt" ADD CONSTRAINT "ProjectSubmissionAttempt_submissionId_fkey"
      FOREIGN KEY ("submissionId") REFERENCES "ProjectSubmission"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;
