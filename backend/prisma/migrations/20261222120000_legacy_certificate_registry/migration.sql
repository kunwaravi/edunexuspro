-- SD-015: preserved public-verification registry for legacy credentials.
-- Additive table only; populated by reset_legacy_entitlements before old
-- CertificateRecord/Internship rows are archived and removed.
CREATE TABLE IF NOT EXISTS "LegacyCertificateRecord" (
  "id" TEXT NOT NULL,
  "credentialId" TEXT NOT NULL,
  "userId" INTEGER NOT NULL,
  "certificateType" TEXT NOT NULL DEFAULT 'TRAINING',
  "version" TEXT NOT NULL DEFAULT 'v1',
  "verificationStatus" TEXT NOT NULL DEFAULT 'PENDING',
  "verifiedAt" TIMESTAMP(3),
  "issuedAt" TIMESTAMP(3),
  "originalCreatedAt" TIMESTAMP(3) NOT NULL,
  "courseId" TEXT,
  "courseName" TEXT,
  "candidateName" TEXT,
  "fatherName" TEXT,
  "collegeName" TEXT,
  "branchName" TEXT,
  "grade" TEXT,
  "completionDate" TIMESTAMP(3),
  "programTitle" TEXT,
  "domain" TEXT,
  "role" TEXT,
  "duration" TEXT,
  "startDate" TIMESTAMP(3),
  "endDate" TIMESTAMP(3),
  "performanceGrade" TEXT,
  "archivedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "LegacyCertificateRecord_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "LegacyCertificateRecord_credentialId_key"
  ON "LegacyCertificateRecord"("credentialId");
CREATE INDEX IF NOT EXISTS "LegacyCertificateRecord_userId_idx"
  ON "LegacyCertificateRecord"("userId");
CREATE INDEX IF NOT EXISTS "LegacyCertificateRecord_certificateType_idx"
  ON "LegacyCertificateRecord"("certificateType");
