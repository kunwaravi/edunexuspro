-- Additive migration: challenge hints (P3-003)
ALTER TABLE "Challenge" ADD COLUMN IF NOT EXISTS "hints" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];
