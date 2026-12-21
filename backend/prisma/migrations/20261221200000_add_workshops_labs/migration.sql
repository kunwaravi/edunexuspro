-- Additive migration: workshops & labs (P3-006)
ALTER TABLE "Topic" ADD COLUMN IF NOT EXISTS "kind" TEXT NOT NULL DEFAULT 'lecture';

CREATE TABLE IF NOT EXISTS "WorkshopStep" (
  "id" SERIAL NOT NULL,
  "topicId" INTEGER NOT NULL,
  "order" INTEGER NOT NULL DEFAULT 0,
  "title" TEXT NOT NULL,
  "instructions" TEXT NOT NULL,
  "hint" TEXT,
  "language" TEXT NOT NULL DEFAULT 'Python',
  "seedCode" TEXT NOT NULL DEFAULT '',
  "solutionCode" TEXT,
  "testCode" TEXT NOT NULL DEFAULT '',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "WorkshopStep_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "WorkshopStep_topicId_order_key" ON "WorkshopStep"("topicId", "order");
CREATE INDEX IF NOT EXISTS "WorkshopStep_topicId_idx" ON "WorkshopStep"("topicId");

CREATE TABLE IF NOT EXISTS "WorkshopStepProgress" (
  "id" SERIAL NOT NULL,
  "userId" INTEGER NOT NULL,
  "topicId" INTEGER NOT NULL,
  "stepId" INTEGER NOT NULL,
  "completedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "WorkshopStepProgress_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "WorkshopStepProgress_userId_stepId_key" ON "WorkshopStepProgress"("userId", "stepId");
CREATE INDEX IF NOT EXISTS "WorkshopStepProgress_userId_topicId_idx" ON "WorkshopStepProgress"("userId", "topicId");

CREATE TABLE IF NOT EXISTS "Lab" (
  "id" SERIAL NOT NULL,
  "topicId" INTEGER NOT NULL,
  "title" TEXT NOT NULL,
  "objective" TEXT NOT NULL,
  "userStories" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  "language" TEXT NOT NULL DEFAULT 'Python',
  "seedCode" TEXT NOT NULL DEFAULT '',
  "solutionCode" TEXT,
  "testCode" TEXT NOT NULL DEFAULT '',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "Lab_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "Lab_topicId_key" ON "Lab"("topicId");

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'WorkshopStep_topicId_fkey') THEN
    ALTER TABLE "WorkshopStep" ADD CONSTRAINT "WorkshopStep_topicId_fkey"
      FOREIGN KEY ("topicId") REFERENCES "Topic"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'WorkshopStepProgress_userId_fkey') THEN
    ALTER TABLE "WorkshopStepProgress" ADD CONSTRAINT "WorkshopStepProgress_userId_fkey"
      FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'WorkshopStepProgress_stepId_fkey') THEN
    ALTER TABLE "WorkshopStepProgress" ADD CONSTRAINT "WorkshopStepProgress_stepId_fkey"
      FOREIGN KEY ("stepId") REFERENCES "WorkshopStep"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'Lab_topicId_fkey') THEN
    ALTER TABLE "Lab" ADD CONSTRAINT "Lab_topicId_fkey"
      FOREIGN KEY ("topicId") REFERENCES "Topic"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;
