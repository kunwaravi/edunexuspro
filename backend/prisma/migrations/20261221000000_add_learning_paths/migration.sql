-- Additive migration: structured learning paths (free learning, Phase 2 / P2-003)
CREATE TABLE IF NOT EXISTS "LearningPath" (
    "id" SERIAL NOT NULL,
    "slug" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',
    "level" TEXT,
    "duration" TEXT,
    "isPublished" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "LearningPath_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "LearningPath_slug_key" ON "LearningPath"("slug");
CREATE INDEX IF NOT EXISTS "LearningPath_isPublished_sortOrder_idx" ON "LearningPath"("isPublished", "sortOrder");

CREATE TABLE IF NOT EXISTS "LearningPathCourse" (
    "id" SERIAL NOT NULL,
    "pathId" INTEGER NOT NULL,
    "courseId" TEXT NOT NULL,
    "order" INTEGER NOT NULL DEFAULT 0,
    CONSTRAINT "LearningPathCourse_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "LearningPathCourse_pathId_courseId_key" ON "LearningPathCourse"("pathId", "courseId");
CREATE UNIQUE INDEX IF NOT EXISTS "LearningPathCourse_pathId_order_key" ON "LearningPathCourse"("pathId", "order");
CREATE INDEX IF NOT EXISTS "LearningPathCourse_courseId_idx" ON "LearningPathCourse"("courseId");

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'LearningPathCourse_pathId_fkey'
  ) THEN
    ALTER TABLE "LearningPathCourse"
      ADD CONSTRAINT "LearningPathCourse_pathId_fkey"
      FOREIGN KEY ("pathId") REFERENCES "LearningPath"("id")
      ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'LearningPathCourse_courseId_fkey'
  ) THEN
    ALTER TABLE "LearningPathCourse"
      ADD CONSTRAINT "LearningPathCourse_courseId_fkey"
      FOREIGN KEY ("courseId") REFERENCES "Course"("id")
      ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;
