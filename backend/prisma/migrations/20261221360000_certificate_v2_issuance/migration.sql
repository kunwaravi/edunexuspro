-- Additive migration: certificate v2 issuance + dynamic course title (P5-002)
ALTER TABLE "Course" ADD COLUMN IF NOT EXISTS "certificateTitle" TEXT;
ALTER TABLE "CertificateRecord" ADD COLUMN IF NOT EXISTS "version" TEXT NOT NULL DEFAULT 'v1';
ALTER TABLE "CertificateRecord" ADD COLUMN IF NOT EXISTS "issuedAt" TIMESTAMP(3);
