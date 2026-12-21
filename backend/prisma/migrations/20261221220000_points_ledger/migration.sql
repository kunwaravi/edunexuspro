-- Additive migration: idempotent points/badges ledger (P3-007)
CREATE TABLE IF NOT EXISTS "PointLedger" (
  "id" SERIAL NOT NULL,
  "userId" INTEGER NOT NULL,
  "sourceType" TEXT NOT NULL,
  "sourceId" TEXT NOT NULL,
  "points" INTEGER NOT NULL DEFAULT 0,
  "badge" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "PointLedger_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "PointLedger_userId_sourceType_sourceId_key"
  ON "PointLedger"("userId", "sourceType", "sourceId");
CREATE INDEX IF NOT EXISTS "PointLedger_userId_createdAt_idx" ON "PointLedger"("userId", "createdAt");

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'PointLedger_userId_fkey') THEN
    ALTER TABLE "PointLedger" ADD CONSTRAINT "PointLedger_userId_fkey"
      FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;
