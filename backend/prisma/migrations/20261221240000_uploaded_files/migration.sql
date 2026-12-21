-- Additive migration: secure uploaded file metadata (P4-001)
CREATE TABLE IF NOT EXISTS "UploadedFile" (
  "id" TEXT NOT NULL,
  "ownerId" INTEGER NOT NULL,
  "originalName" TEXT NOT NULL,
  "storedName" TEXT NOT NULL,
  "mimeType" TEXT NOT NULL,
  "size" INTEGER NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "UploadedFile_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "UploadedFile_storedName_key" ON "UploadedFile"("storedName");
CREATE INDEX IF NOT EXISTS "UploadedFile_ownerId_idx" ON "UploadedFile"("ownerId");
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'UploadedFile_ownerId_fkey') THEN
    ALTER TABLE "UploadedFile" ADD CONSTRAINT "UploadedFile_ownerId_fkey"
      FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;
