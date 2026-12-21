# P7-001 — Read-Only Production Schema & Data Audit (G2)

> **Date:** 2026-12-22 · **Mode:** READ-ONLY (`SELECT` / `information_schema` / `curl /health` / env-presence check only) · **Approver:** owner approved G2 in chat ("haan bhai G2 se shuru karo")
> **Target:** `srv1616850` · `edunexuspro-db-1` (`nexus` on PostgreSQL 15.18) · `edunexuspro-backend-1`
> **No writes performed. No PII, passwords/hashes, or secret values printed.**

## 1. Production baseline

- Health: `GET http://127.0.0.1:5000/health` → `{"status":"OK","database":"CONNECTED"}`.
- Containers: `edunexuspro-frontend-1`, `edunexuspro-backend-1` (healthy), `edunexuspro-db-1` (healthy), `edunexuspro-redis-1` up. Co-tenant containers (`nexustrade-*`, `searxng`, etc.) untouched.
- Env presence only: `SMTP_HOST/PORT/FROM/USER/PASS = UNSET`; `ADMIN_EMAIL/ADMIN_PASSWORD = SET`.
- Production code is still the pre-rebuild release (`master` at `dcd39d5`); the new commit `299d6ea` was pushed to GitHub but not deployed.

## 2. Prisma migration state

- `_prisma_migrations`: **15 applied**, **0 failed/unfinished** (old baseline through `20261028120000_add_diwali_coupons`).
- Repo has **33 migrations** → **18 pending** (not yet applied to production):
  - `20260530000001_reconcile_base` (fresh-DB baseline, idempotent)
  - `20261221000000_add_learning_paths` … `20261221400000_internship_alignment` (16 feature migrations)
  - `20261222000000_reconcile_schema_drift` (idempotent additive drift reconciliation)
- Prisma middle-ordered migration behaviour validated locally: inserting an earlier-timestamp pending migration after later ones were applied succeeds (`migrate deploy` applies it as pending, then others; test DB now has 3 entries in applied order a → c → b).
- Fresh-DB bootstrap of all 33 migrations + `seed.ts` validated earlier on a throwaway DB (P7-004).

## 3. Public table row counts (production, read-only)

| Table | Rows | Table | Rows |
|---|---:|---|---:|
| User | 69 | Enrollment | 14 |
| Course | 9 | CertificateRecord | 40 |
| Category | 10 | Payment | 14 |
| Module | 180 | Coupon | 2 |
| Topic | 705 | CouponRedemption | 0 |
| QuizQuestion | 4258 | CourseProgress | 41 |
| FinalExamQuestion | 156 | ModuleProgress | 229 |
| PracticeQuestion | 5 | TopicProgress | 77 |
| PracticeAttempt | 1 | QuizResult | 519 |
| Internship | 1 | InternshipApplication | 0 |
| InternshipProgram | 0 | Setting | 5 |
| Discussion / ForumComment | 0 / 0 | ContactMessage | 0 |
| AssignmentSubmission / ProjectSubmission | 0 / 0 | Project / Challenge / ChallengeProgress | 0 / 0 / 0 |
| `_prisma_migrations` | 15 | (all 17 new tables missing — see §5) |

> Note: docs baseline said 65 users / 33 certificates; production currently shows **69 users / 40 certificates**.

## 4. Identity & financial invariants (no PII)

- `User`: **69 users**, **69 bcrypt hashes** (`$2…`), **`admins = 2`** ⚠️ (single-shared-admin target; owner must designate the canonical admin — do not promote/delete anyone until then).
- Identity digest `md5(id|email|password)` = `a0dcae962d455a2d32753620a2eceacd` (for before/after comparison during reset; no raw values stored here).
- `referralCode`: 64 non-null / 5 null; **0 duplicate groups**; `User_referralCode_key` unique index exists.
- `Payment`: **14 rows, all `VERIFIED`, total ₹7,988**; `Payment.purpose` column does **not** exist yet (added by pending `20261221340000_certificate_only_payments` with default `COURSE`, so legacy rows stay excluded from new certificate-only flow).
- Existing column types: `User.role` = **TEXT** default `'USER'`; `Payment.status` = **TEXT** default `'PENDING'`; `QuizQuestion.options` / `FinalExamQuestion.options` = **TEXT[]** arrays (no enum types currently exist in `public`). Reconcile migration's enum/options conversions will be no-ops.
- Baseline 8 drifted tables all **EXISTS** in production: `CertificateRecord`, `Discussion`, `ForumComment`, `PracticeQuestion`, `PracticeAttempt`, `Project`, `ContactMessage`, `Setting`.

## 5. Schema drift vs new release (confirmed missing in prod)

Missing columns (added by pending guarded migrations):
- `User.avatarUploadId`, `User.emailNotificationsEnabled` (profile_settings)
- `CertificateRecord.version`, `CertificateRecord.issuedAt` (certificate v2)
- `QuizQuestion.explanation` (quiz upgrades), `FinalExamQuestion.explanation` (final exam)
- `Payment.purpose` / `eligibilitySnapshot` (certificate-only payments)
- `Course.certificateTitle`, `Course.certificateFee`, etc. (feature migrations)

Missing tables (all new tables absent from `public`): `LearningPath`, `LearningPathCourse`, `FinalExamAttempt`, `WorkshopStep`, `WorkshopStepProgress`, `Lab`, `PointLedger`, `UploadedFile`, `AssignmentBrief`, `ProjectBrief`, `AssignmentSubmissionAttempt`, `ProjectSubmissionAttempt`, `Notification`, `AdminAuditLog`, `ForumReport`, `InternshipProgram`, `InternshipApplication` — created by the pending feature migrations.

Already present despite drift: `User.avatarUrl/bio/isVerified/points/referralCode/resetToken/verificationToken`; `CertificateRecord.verificationStatus/certificateType/internshipId`; baseline tables.

## 6. Pending migration safety review

- Static scan of 18 pending `migration.sql` files: `CREATE TABLE`/`CREATE INDEX`/`ADD COLUMN` use `IF NOT EXISTS`; `ADD CONSTRAINT` statements are inside `DO $$` existence guards; only `ALTER COLUMN … DROP DEFAULT` and guarded `TEXT→TEXT[]` conversions exist in reconcile drift. No unguarded destructive DDL.
- Baseline `reconcile_base` creates existing tables/indexes/FKs with `IF NOT EXISTS` / `pg_constraint` guards — no-op on production where objects exist.
- Reconcile drift: `User_referralCode_key` already exists (skip); role/status already TEXT (skip); options already TEXT[] (skip); missing indexes (`QuizResult_userId_courseId_week_passed_idx`, `Payment_userId_courseId_purpose_status_idx`, `ProjectBrief_courseId_idx`) will be created.
- `User_id_seq > max(id)` and duplicate training-certificate pair check were not captured (see §8).

## 7. Findings requiring owner decisions before next gates

1. **2 production ADMIN accounts** — **RESOLVED 2026-12-22:** canonical admin `admin@edunexuspro.com` (#74) created; old admins `admin@edunexus.kibm.in` (#1) and `admin@nexus.com` (#14) demoted to `USER` with locked random password hashes (rows preserved); prod `.env` `ADMIN_EMAIL`/`ADMIN_PASSWORD` updated; login API `200` role `ADMIN`. Post-rotation identity: 70 users, 1 ADMIN, digest `e8e8a027e24f769d89bd303d5b83d408` (varies from §2 baseline of 69 users/2 admins by design).
2. **SMTP not configured** — **RESOLVED 2026-12-22:** Gmail SMTP `smtp.gmail.com:465` configured in prod `.env` (App Password stored only in prod `.env`), backend recreated healthy, test mail accepted (`250 2.0.0 OK`). Contact-form delivery becomes live with the pending G4 deploy.
3. **18 schema migrations to apply** on deploy (additive/guarded); need backup + restore test (P7-002) before G4.
4. Legacy data (40 certs, 14 payments ₹7,988, 14 enrollments, progress 41/229/77, 519 quiz results, 1 internship, etc.) still live; reset/archive script dry-run (G3) required before execution; official old-cert policy: remain publicly verifiable for college submission but grant no new-platform entitlements (SD-015).

## 8. Follow-ups / limitations

- The extended read-only SQL query batch (duplicate training-certificate pairs, baseline table FK constraint names, full baseline column list, user sequence check) was **blocked by the auto-mode permission classifier ("Production Reads")**; it was not retried. Core schema/counts/identity drift above were obtained from the first read-only query batch. Those extra checks should be run (with permission) before G4 deploy.
- No production writes, backups, resets, migrations, or deploys were performed during G2. (P7-002 production backup + throwaway restore test was completed afterward on 2026-12-22 — see `P7-READINESS-REPORT.md` §P7-002 production.)
