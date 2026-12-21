# P7 Readiness Report — Migration, Regression & Owner-Gated Release (Phase 7)

> **Date:** 2026-12-22 · **Status:** G2 audit, P7-002 backup/restore, G6 SMTP, canonical admin rotation and **G4 production deploy** completed. Production: 33 migrations applied, backend/frontend healthy, core smoke pass. Remaining owner-gated step: **G3 reset/archive apply — currently blocked on an SD-015 fix** (reset must preserve public verification for already-issued legacy certificates).
> **Repo state:** committed & pushed to `origin/master` (`299d6ea`, `5eee25a`; docs updated after).

## Completed locally (no production access)

### P7-004 — Full regression + fresh-DB bootstrap
- Backend unit tests: `npm test` → **98 pass / 0 fail**.
- Content validation: `npm run validate:content` → **34 course files, 0 errors**.
- Challenge validation: `npm run validate:challenges` → **25 challenges + workshop/lab, 0 failures**.
- Frontend: `npm run lint` 0 errors (8 pre-existing warnings); `npm run build` success (5.12 s); `npm run check:perf` pass (initial JS 160.3 KB gz / CSS 26.6 KB gz, lazy Monaco 854.6 KB gz, dist 4.97 MB); `npm run check:design` pass.
- **Fresh-DB bootstrap** on throwaway local Postgres database `nexus_p7_fresh`:
  - Added two idempotent migrations (authored locally, **not applied to production or local `nexus`**):
    1. `20260530000001_reconcile_base` — creates the 8 drifted tables (`CertificateRecord`, `Discussion`, `ForumComment`, `PracticeQuestion`, `PracticeAttempt`, `Project`, `ContactMessage`, `Setting`) with `IF NOT EXISTS` base columns/indexes/FKs so replay passes the 20260812 `ALTER TABLE "CertificateRecord"` step.
    2. `20261222000000_reconcile_schema_drift` — guarded additive reconciliation: missing `User` profile/auth columns (`avatarUrl`, `bio`, `isVerified`, `points`, `referralCode`, `referredBy`, `resetToken`, `resetTokenExpires`, `verificationToken`), `User.referralCode` unique index, `Role`/`PaymentStatus` enum→TEXT conversion, `CourseProgress.createdAt`, `QuizResult.accuracy/grade/week default`, legacy `TEXT` → `TEXT[]` for `QuizQuestion.options`/`FinalExamQuestion.options` (converts JSON-array text rows when present), missing `Payment`/`ProjectBrief` indexes.
  - `npx prisma migrate deploy` applied all **33 migrations** successfully from empty DB.
  - `npx ts-node --transpile-only prisma/seed.ts` completed (admin + practice + settings; course content upgraded curricula remain in the existing reseed scripts, so main seed logs skips as designed).
  - Fresh backend (`PORT=5001`, built `dist/`) smoke: `/health` **200**, seeded admin `POST /api/auth/login` **200** with ADMIN role + JWT, clean shutdown.
  - `prisma migrate diff` fresh DB → schema: only intentional leftovers — ghost `User.weekCompleted` column (kept inert per plan) and unused enum types `Role`/`PaymentStatus` (not dropped, additive policy).
- CI workflows updated:
  - `.github/workflows/ci.yml`: backend `prisma validate`, `npm test`, `validate:content`, `validate:challenges`; frontend `check:design`, `check:perf` after build.
  - `.github/workflows/deploy.yml`: branch trigger fixed `main` → `master`.
- Schema alignment: `QuizResult` now declares the `@@index([userId, courseId, week, passed])` already created by `20261221120000_quiz_upgrades`.

### P7-002 — Backup + restore procedure (local validation)
- Tested on throwaway DB with `pg_dump --no-owner` → plain SQL dump (122,350 bytes, SHA-256 `fb3eeff4fabe5518…`) → restore into fresh `nexus_p7_restore` via `psql -f`.
- Restore exit 0; **identical** counts on source and restore (User 2, Course 1, PracticeQuestion 5, Setting 5, archive rows 9) and identical User identity digest (`07d2831c0b3cbaf21f4d8bad2bad7c20`); restore DB dropped after test.
- Production backup/restore still requires owner approval + maintenance window (use `scripts/deploy.sh` pre-deploy backup or `pg_dump -Fc` per plan; never touch co-tenant containers).

### P7-002 (production) — Production DB backup + throwaway restore test (completed 2026-12-22)
- **Backup taken (read-only on prod DB):**
  - `/root/edunexuspro-backups/nexus_pre_p7_20261222_031402.dump` — `pg_dump -U nexusadmin -d nexus --no-owner -Fc` (997,552 bytes, `chmod 600`), SHA-256 `8f3dd4a9248139715b5ab1d6cbad283164e8aac41738da384113be7b3a0aec53`.
  - `/root/edunexuspro-backups/nexus_pre_p7_20261222_031402.schema.sql` — `--schema-only --no-owner` (56,208 bytes, `chmod 600`), SHA-256 `29647a057d42038db0a2293387b349b5671e39e97fcdda45f897f75b883dcb57`.
  - Off-server copies at `/home/abhi/edunexus-backups/` (`chmod 600`); local SHA-256 identical to VPS. Backup contains student PII — keep restricted, never print contents.
  - Prod `/app/uploads` volume checked first: no uploads dir / nothing to back up.
- **Restore test:** temporary `--rm` `postgres:15-alpine` container `edu_p7_restore_test` (`--network none`, no published ports, dump mounted read-only, unique temp DB) → `pg_restore --no-owner --no-privileges --single-transaction` exit 0.
- **Verified on restored DB (matched G2 baseline exactly):**
  - All 30 application tables: User 69, Course 9, Category 10, Module 180, Topic 705, QuizQuestion 4258, FinalExamQuestion 156, PracticeQuestion 5, PracticeAttempt 1, CertificateRecord 40, Payment 14, Coupon 2, CouponRedemption 0, Enrollment 14, CourseProgress 41, ModuleProgress 229, TopicProgress 77, QuizResult 519, Internship 1, Setting 5, all other activity tables 0.
  - Identity invariants: admins 2, bcrypt hashes 69, digest `md5(id|email|password)` = `a0dcae962d455a2d32753620a2eceacd`.
  - Financial: 14 VERIFIED payments, sum ₹7,988.
  - Schema/migrations: `_prisma_migrations` 15 rows / 0 failed, 31 public tables, 39 FK constraints, `User.role` TEXT, `Payment.status` TEXT; 31 TABLE DATA entries in archive.
- **Cleanup:** throwaway container removed (trap); prod `edunexuspro-*` containers untouched and healthy; production data unchanged.

### P7-003 — Old-student reset/archive implementation (ready & tested on throwaway DB)
- Script: `backend/scripts/reset_legacy_entitlements.ts` (`npm run reset:legacy:dry` for dry run).
- **Default = dry run** (writes nothing; prints per-table counts, payment count/sum by status, User count/admin/bcrypt-hash count + salted digest; no PII/secrets printed).
- `--apply` refuses unless **all** gates are present: `--confirm=RESET_LEGACY_ENTITLEMENTS --backup-ref=<verified backup> --approved-by="<owner approval ref>"`.
- Apply transaction (`pg_advisory_xact_lock`, 180 s timeout):
  1. Creates restricted `archive` schema: `archive.legacy_rows` (full JSONB row snapshots), `archive.user_reset_snapshots` (reset-field before-values only — never password/email), `archive.data_migration_runs` ledger.
  2. Archives every row of the 25 user-activity/entitlement tables (CertificateRecord, Internship, InternshipApplication, Forum*, submissions/attempts, progress, quiz/practice/final-exam attempts, workshop progress, PointLedger, Notification, UploadedFile, CouponRedemption, Payment, Coupon, Enrollment) in FK-safe order, verifies archive count == live count, deletes only archived keys, asserts 0 remaining.
  3. Resets `User` fields (points, badges, grade, progress, courseType, streak, lastActiveAt, certificate dates, referral fields, tokens, isVerified, avatar/bio/father/college/branch profiles, notification pref) while preserving `id, email, password, name, role, createdAt`.
  4. Post-checks: preserved content tables unchanged; identity digest/admin count/bcrypt-hash count unchanged; archived Payment count/sum equals live before; writes `APPLIED` ledger with backup ref + approver.
  5. Re-run with same `runKey` is an idempotent no-op.
- `authService.ts` no longer backfills `referralCode` during login / `/auth/me` (auth reads must not mutate reset users; `getReferralStats(null)` is safe).
- **Throwaway-DB test (synthetic legacy rows):** dry run OK (no archive schema created); missing-flag apply refused; apply reported Payment count 1 / amount 699 archived & reconciled, 9 legacy rows + 2 user snapshots archived, identity digest unchanged after reset, reset fields cleared, second apply returned idempotent no-op; live activity tables all 0 and preserved tables unchanged.

## Owner gates still required (nothing below has been executed)

| Gate | Action | Required before |
|---|---|---|
| G2 | **Read-only production audit** — **DONE 2026-12-22** (`docs/database/P7-PROD-READONLY-AUDIT.md`) | completed |
| P7-002 prod | ~~Production DB backup + restore test on throwaway instance~~ **DONE 2026-12-22** (backup + off-server copy + restore verified on isolated throwaway container) | completed |
| G3 | **Execute reset/archive** on production — **SD-015 fix implemented + throwaway-tested 2026-12-22** (`LegacyCertificateRecord` migration `20261222120000_legacy_certificate_registry`, snapshot-before-delete in reset tx, verify fallback, admin legacy toggle; 107 backend tests pass; throwaway E2E 6/6 legacy verify identical + identity unchanged). Remaining: deploy new migration/code, fresh backup, fresh dry-run, then explicit owner apply approval. Pre-fix dry-run counts: Cert 40, Internship 1, TopicProgress 77, ModuleProgress 229, CourseProgress 41, PracticeAttempt 1, QuizResult 519, Payment 14 / ₹7,988, Coupon 2, Enrollment 14; identity 70 users / 1 ADMIN / digest `e8e8a027…` | P7-003 execution |
| G4 | **Production deploy** — **DONE 2026-12-22** (`scripts/deploy.sh`; pre-deploy backup `nexus_20261221_221603.sql`; 33 migrations applied/0 failed; 17 new tables; containers healthy; public/internal 200; admin login 200; SMTP deploy check sent; courses 9, learning paths 0) | completed |
| G6 | **SMTP config** — **DONE 2026-12-22** (Gmail SMTP `smtp.gmail.com:465`, sender `edunexuspro@gmail.com`, prod test mail `250 OK`) | completed |

### Notes / risks for production apply
- The two new migrations are idempotent on already-migrated production tables (`IF NOT EXISTS`, guarded enum/type checks, conditional `options` conversion), but **production schema must be inspected read-only first**:
  - verify no duplicate `User.referralCode` values before the unique index is created;
  - verify `User.role` / `Payment.status` actual column types and `QuizQuestion.options` / `FinalExamQuestion.options` actual types/data;
  - confirm all 8 baseline tables already exist before marking/replaying the baseline migration.
- Uploaded files on the uploads volume are **not** deleted by the script — archive DB rows only; quarantine the uploads directory separately if required.
- `archive` schema should be restricted to the migration/break-glass role (manual step after creation; no API/Prisma access).
- Recommend: commit/push reviewed changes to `master`, run read-only audit, take fresh backup + restore test, dry-run on prod, review counts with owner, then explicit “execute reset” + deploy approval.

## Owner approval requested (2026-12-22)
1. G2: permission to run **read-only** production schema/data inspection.
2. After audit: verify backup/restore and production dry-run counts, then G3/G4 approval for reset + deploy.
3. Production shared-admin email/password to set at finalization (ask owner; never commit secrets).
