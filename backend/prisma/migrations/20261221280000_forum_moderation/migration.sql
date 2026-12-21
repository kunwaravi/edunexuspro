-- Additive migration: forum moderation + reports (P4-003)
ALTER TABLE "Discussion" ADD COLUMN IF NOT EXISTS "isPinned" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Discussion" ADD COLUMN IF NOT EXISTS "isLocked" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Discussion" ADD COLUMN IF NOT EXISTS "isHidden" BOOLEAN NOT NULL DEFAULT false;
CREATE INDEX IF NOT EXISTS "Discussion_courseId_idx" ON "Discussion"("courseId");

ALTER TABLE "ForumComment" ADD COLUMN IF NOT EXISTS "isStaffAnswer" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "ForumComment" ADD COLUMN IF NOT EXISTS "isHidden" BOOLEAN NOT NULL DEFAULT false;

CREATE TABLE IF NOT EXISTS "ForumReport" (
  "id" SERIAL NOT NULL,
  "postId" INTEGER,
  "commentId" INTEGER,
  "reporterId" INTEGER NOT NULL,
  "reason" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'OPEN',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "resolvedAt" TIMESTAMP(3),
  "resolvedBy" INTEGER,
  CONSTRAINT "ForumReport_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "ForumReport_status_idx" ON "ForumReport"("status");
CREATE INDEX IF NOT EXISTS "ForumReport_postId_idx" ON "ForumReport"("postId");
CREATE INDEX IF NOT EXISTS "ForumReport_commentId_idx" ON "ForumReport"("commentId");

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ForumReport_postId_fkey') THEN
    ALTER TABLE "ForumReport" ADD CONSTRAINT "ForumReport_postId_fkey"
      FOREIGN KEY ("postId") REFERENCES "Discussion"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ForumReport_commentId_fkey') THEN
    ALTER TABLE "ForumReport" ADD CONSTRAINT "ForumReport_commentId_fkey"
      FOREIGN KEY ("commentId") REFERENCES "ForumComment"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ForumReport_reporterId_fkey') THEN
    ALTER TABLE "ForumReport" ADD CONSTRAINT "ForumReport_reporterId_fkey"
      FOREIGN KEY ("reporterId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;
