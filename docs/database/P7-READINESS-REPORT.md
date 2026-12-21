# P7 Readiness Report — Migration, Regression & Owner-Gated Release (Phase 7)

> **Date:** 2026-12-22 · **Status:** Local preparation complete; production steps remain **OWNER-GATED** (nothing production was read, backed up, reset or deployed).
> **Repo state:** working tree (uncommitted) on `master`.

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
| G2 | **Read-only production audit** (schema/`_prisma_migrations`/table counts/user & admin counts/legacy totals; no writes, no secrets printed) | P7-001 |
| P7-002 prod | **Production DB backup + restore test** on throwaway instance (maintenance window recommended) | P7-003/P7-005 |
| G3 | **Execute reset/archive** on production (`reset_legacy_entitlements --apply …`) after review of prod dry-run counts + verified backup | P7-003 execution |
| G4 | **Production deploy** (push code to `master` first, then `scripts/deploy.sh` backup→rsync→build→up; container runs migrations) + admin credentials decision | P7-005 |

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
