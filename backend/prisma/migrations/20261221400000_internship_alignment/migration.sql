-- Additive migration: internship alignment (P5-005)
-- Links an admin-created Internship record to the InternshipApplication and
-- InternshipProgram it originated from. Nullable + ON DELETE SET NULL so
-- existing rows are untouched and records survive program/application changes.

ALTER TABLE "Internship" ADD COLUMN IF NOT EXISTS "applicationId" INTEGER;
ALTER TABLE "Internship" ADD COLUMN IF NOT EXISTS "programId" INTEGER;

CREATE UNIQUE INDEX IF NOT EXISTS "Internship_applicationId_key" ON "Internship"("applicationId");
CREATE INDEX IF NOT EXISTS "Internship_programId_idx" ON "Internship"("programId");

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'Internship_applicationId_fkey'
  ) THEN
    ALTER TABLE "Internship"
      ADD CONSTRAINT "Internship_applicationId_fkey"
      FOREIGN KEY ("applicationId") REFERENCES "InternshipApplication"("id")
      ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'Internship_programId_fkey'
  ) THEN
    ALTER TABLE "Internship"
      ADD CONSTRAINT "Internship_programId_fkey"
      FOREIGN KEY ("programId") REFERENCES "InternshipProgram"("id")
      ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;
