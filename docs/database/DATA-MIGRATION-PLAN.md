# EduNexus Pro — Data Migration Plan: Legacy Student Reset and New Model Cutover

> **Design/runbook — NOT executed** · 2026-12-21 · Repo `/home/abhi/repo/edunexuspro` · HEAD `dcd39d5`
> **Status:** Proposal for explicit owner approval; no production operation performed. No secrets, `.env` values, or password hashes printed.
> **Owner requirements:** preserve only existing student identity/login (`User.id`, email, compatible bcrypt hash, minimal auth fields); reset/disable all old learning and business entitlements; old certificates never valid new credentials; old payments never grant new certificate access; historical financial records in a restricted archive with **no** connection to new certificate eligibility; never delete/recreate user accounts or replace password hashes; production reset requires backup + restore test + idempotent migration + dry run + before/after summary + explicit owner approval; single shared Admin; certificate-only payment; additive schema.
> **Repo-documented prod baseline (re-verify read-only at execution):** 65 users, 9 courses, 14 payments, 14 enrollments, 33 certificates (`CURRENT_STATE.md:26-28`). ⚠️ Not queried in this phase.

## 1. Non-negotiables

1. **Accounts immortal:** never `DELETE`/`TRUNCATE`/recreate/renumber `User`; preserve `id`, exact-case `email`, bcrypt `password`, `name`, `role`, `createdAt`. Login uses exact email and `bcrypt.compare` (`authService.ts:68,178,191`).
2. **Single shared Admin:** owner designates one existing `ADMIN` row; other ADMIN rows (if any) demoted/disabled, never deleted. `seed.ts:960-982` must not create a second admin.
3. **Coordinated release:** additive schema + new code + data reset run in one maintenance window. New code must stop reading legacy `Payment`/`CertificateRecord`/`Enrollment` for access/verification; old `CertificateRecord` rows marked `VERIFIED` currently verify without progress/payment re-check (`certificateService.ts:189-233,275-307`), and legacy formula IDs parse userId (`:346-395`) — both paths must be closed.
4. **No prod action without gate:** stage on restored prod clone; written owner approval (Section 9) required.

## 2. Relationship map and cutover boundary

```
User (KEEP: id,email,password,name,role,createdAt)
 ├─ ARCHIVE -> REMOVE from public: Enrollment; CourseProgress/ModuleProgress/
 │   TopicProgress; QuizResult; ChallengeProgress; PracticeAttempt;
 │   AssignmentSubmission; ProjectSubmission; Discussion->ForumComment;
 │   InternshipApplication; Internship; CertificateRecord; Payment->
 │   CouponRedemption; Coupon
 ├─ RESET-ONLY User fields: points,badges,progress,grade,courseType,streak,
 │   lastActiveAt,certificateStartDate/EndDate,referralCode,referredBy,
 │   resetToken,resetTokenExpires,verificationToken,isVerified
 └─ KEEP content/config: Course,Module,Topic,QuizQuestion,Category,Challenge,
     PracticeQuestion,FinalExamQuestion,Project,InternshipProgram,
     ContactMessage,Setting

NEW live tables (public, empty at reset): IssuedCertificate, CertificateOrder,
CertificateProduct, CertificatePaymentEvent, FinalExam/Attempt/Answer,
QuizAttempt/Answer, LearningPath/*, Notification, AdminAuditLog, UploadAsset,
DataMigrationRun. NO FK to archive and NO FK to old Payment/CertificateRecord/
Enrollment. New certificate eligibility = new completion/final-exam + verified
CertificateOrder only.
```

Archive is a separate PostgreSQL schema with no FKs to `public`; nothing new references it.

## 3. Table-by-table policy (30 models)

| Model | Policy | Detail |
|---|---|---|
| `User` | **KEEP row, reset fields** | Keep `id,email,password,name,role,createdAt` verbatim. Reset `points=0, badges='{}', progress=0, grade='N/A', courseType='Electronics', streak=0, lastActiveAt=NULL, certificateStartDate=NULL, certificateEndDate=NULL, referralCode=NULL, referredBy=NULL, resetToken=NULL, resetTokenExpires=NULL, verificationToken=NULL, isVerified=false`. `bio/avatarUrl/fatherName/collegeName/branchName`: owner decision; default clear (not entitlements). Do not touch ghost `weekCompleted`. **Code dependency:** `loginUser`/`getUserById` backfill `referralCode` when null (`authService.ts:196-204,228-236`) — disable in release or login rewrites referral data. Never touch `password`/`email`. |
| `Course`,`Module`,`Topic`,`QuizQuestion`,`FinalExamQuestion` | KEEP | Content/config. |
| `Category`,`Project`,`PracticeQuestion`,`Challenge`,`InternshipProgram`,`Setting`,`ContactMessage` | KEEP | Content/ops; review business-promo settings (public settings endpoint `routes/contact.ts:19-32`), do not rotate secrets here. |
| `Enrollment` | ARCHIVE→DELETE live | Old access grants; FK-free leaf. |
| `CourseProgress`,`ModuleProgress`,`TopicProgress`,`QuizResult`,`ChallengeProgress`,`PracticeAttempt` | ARCHIVE→DELETE live | Old learning/XP basis; delete topic→module→course order for progress. |
| `AssignmentSubmission`,`ProjectSubmission` | ARCHIVE→DELETE live | Old submissions; quarantine old upload files separately. |
| `Discussion`,`ForumComment` | ARCHIVE→DELETE live | Delete `ForumComment` before `Discussion` (Cascade). |
| `InternshipApplication` | ARCHIVE→DELETE live | Old business applications. |
| `Internship` | ARCHIVE→DELETE live | Delete dependent `CertificateRecord` first (`onDelete: Restrict`, `schema.prisma:357`). |
| `CertificateRecord` | ARCHIVE→DELETE live; void | Archive all columns incl. `verificationCode`, status, dates; remove from live registry so old QR cannot return `verified:true`; public verify must not expose archive PII. |
| `Payment` | ARCHIVE restricted→DELETE live | Preserve exact `id,userId,courseId,transactionId,amount,status,reference,couponCode,discountAmount,createdAt,updatedAt`; reconcile count + `sum(amount)` before/after; no new-cert linkage. Delete `CouponRedemption` before `Payment` (Cascade). |
| `Coupon`,`CouponRedemption` | ARCHIVE→DELETE live | Old payment benefits must not apply to new certificate orders; any new coupons use new tables. |
| New tables | CREATE empty | Populated only by post-cutover flows. |

"DELETE live" happens only inside the same transaction after archive counts/sums are verified. Never `TRUNCATE ... CASCADE` (would reach `User`/`Course`).

## 4. Archive schema design

- Separate schema `archive`, owned by break-glass/migration role; `REVOKE ALL ON SCHEMA archive FROM PUBLIC` and backend app role. No Prisma model/API route maps to it.
- Tables mirror source columns + `archive_run_id text`, `archived_at timestamptz`, optional `row_snapshot jsonb`; composite PK `(archive_run_id, source_pk)` enables idempotent copy. Tables: `user_reset_snapshot` (before-values for reset fields), `payments`, `coupon_redemptions`, `coupons`, `enrollments`, `course_progress`, `module_progress`, `topic_progress`, `quiz_results`, `challenge_progress`, `practice_attempts`, `assignment_submissions`, `project_submissions`, `discussions`, `forum_comments`, `certificate_records`, `internships`, `internship_applications`.
- **No FK from archive to public; no FK/column from new `CertificateOrder`/`IssuedCertificate` to archive or old `Payment`/`CertificateRecord`.** `archive_run_id` is the only correlation token; original `userId` is plain integer for historical reconciliation, never eligibility input.
- Old financial integrity: archived `Payment` count/sum/status breakdown equals pre-migration live exactly; store result in ledger. Archive included in backups; access logged.

## 5. Idempotency design

- Schema: additive Prisma migration (checksummed). Archive DDL: `CREATE SCHEMA/TABLE IF NOT EXISTS`.
- Ledger `DataMigrationRun(runKey text PK, status, dry_run bool, checksum, backup_ref, approved_by, started_at, finished_at, counts jsonb)` with `runKey='reset_legacy_entitlements_v1'`.
- Runner: `pg_advisory_xact_lock(hashtext(...))`; transaction: if ledger `APPLIED`, no-op; copy each table with `INSERT ... SELECT ... ON CONFLICT (archive_run_id, source_pk) DO NOTHING`; assert archived count = live count and financial sums equal; delete only archived IDs; update `User` reset fields with fixed defaults; verify zero live legacy rows + identity digest unchanged; upsert ledger `APPLIED`. Any mismatch rolls back.
- Re-run: ledger no-op; failed run leaves no `APPLIED` row and `ON CONFLICT` makes retry safe. Large tables: PK-batched under write freeze with per-batch ledger; never reset sequences. `--dry-run` writes nothing, prints counts only (no PII/hashes).

## 6. Read-only dry-run/verification SQL

```sql
-- 6.1 Exact counts for every public table
SELECT table_name,
 (xpath('/row/cnt/text()', query_to_xml(format(
   'SELECT count(*) AS cnt FROM %I.%I', table_schema, table_name), false, true, '')))[1]::text::bigint AS rows
FROM information_schema.tables
WHERE table_schema='public' AND table_type='BASE TABLE' ORDER BY table_name;

-- 6.2 Identity invariant digest (must match before/after; no secrets printed)
SELECT count(*) AS users,
       count(*) FILTER (WHERE role='ADMIN') AS admins,
       count(*) FILTER (WHERE password LIKE '$2%') AS bcrypt_hashes,
       md5(string_agg(id::text||'|'||email||'|'||password, ',' ORDER BY id)) AS identity_digest
FROM "User";

-- 6.3 Legacy exposure checks
SELECT certificateType, verificationStatus, count(*) FROM "CertificateRecord" GROUP BY 1,2;
SELECT status, count(*), coalesce(sum(amount),0) AS total_amount FROM "Payment" GROUP BY status;
SELECT status, source, count(*) FROM "Enrollment" GROUP BY 1,2;
SELECT "userId","courseId",count(*) FROM "CertificateRecord"
  WHERE "certificateType"='TRAINING' GROUP BY 1,2 HAVING count(*)>1;

-- 6.4 Plain-reference orphan checks (no FKs on these columns)
SELECT 'AssignmentSubmission' AS tbl, count(*) FROM "AssignmentSubmission" a
  LEFT JOIN "Course" c ON c.id=a."courseId" WHERE c.id IS NULL
UNION ALL SELECT 'ModuleProgress', count(*) FROM "ModuleProgress" m
  LEFT JOIN "Course" c ON c.id=m."courseId" WHERE c.id IS NULL
UNION ALL SELECT 'TopicProgress', count(*) FROM "TopicProgress" t
  LEFT JOIN "Course" c ON c.id=t."courseId" WHERE c.id IS NULL
UNION ALL SELECT 'ChallengeProgress', count(*) FROM "ChallengeProgress" cp
  LEFT JOIN "Course" c ON c.id=cp."courseId" WHERE c.id IS NULL
UNION ALL SELECT 'Discussion', count(*) FROM "Discussion" d
  LEFT JOIN "Course" c ON c.id=d."courseId" WHERE d."courseId" IS NOT NULL AND c.id IS NULL;

-- 6.5 Migration/schema drift context
SELECT migration_name, finished_at, rolled_back_at FROM "_prisma_migrations" ORDER BY started_at;
SELECT table_name, column_name, data_type FROM information_schema.columns
WHERE table_schema='public' AND table_name IN ('User','CertificateRecord','Payment')
ORDER BY table_name, ordinal_position;
SELECT t.typname FROM pg_type t JOIN pg_namespace n ON n.oid=t.typnamespace
WHERE n.nspname='public' AND t.typtype='e';

-- 6.6 In-transaction archive anti-join (must be 0 before deleting live rows)
-- SELECT count(*) FROM "Payment" p WHERE NOT EXISTS (SELECT 1 FROM archive.payments a
--   WHERE a.archive_run_id='reset_v1' AND a.source_pk=p.id::text);
```

Also verify `User_id_seq > max(id)`, emitted new IDs, unchanged id/email sets, and no duplicate emails.

## 7. Backup and restore-test procedure

1. Quiesce writes (maintenance mode or stop only EduNexus backend; never co-tenant containers).
2. `docker exec edunexuspro-db-1 pg_dump -U nexusadmin -d nexus -Fc --no-owner > /root/edunexuspro-backups/pre_reset_<ts>.dump`; also schema-only dump and uploads-volume copy; record SHA-256 and copy off-server restricted.
3. **Restore test before migration:** restore dump into isolated throwaway Postgres 15 container; run 6.1/6.2 and compare counts/digest; boot throwaway backend → `/health`; verify login compatibility with owner-provided test credential (never print passwords/hashes) or verify hash prefix counts/test user.
4. After successful migration take/store a second dump (archive + reset state). Retain backups until owner sign-off.

## 8. Before/after summary (deviation = stop)

| Metric | Before | After |
|---|---|---|
| `User` count/id set/email set/password digest | baseline | **identical** |
| `ADMIN` count | 1 (or owner-approved N) | **1** |
| Course/Module/Topic/Quiz/Category/Challenge/Practice content | baseline | unchanged |
| Live Enrollment, progress, quiz, submissions, forum, practice, challenge, internships/applications | baseline | **0** |
| Live `CertificateRecord` | 33 (doc baseline) | **0**; archived count = 33 |
| Live `Payment`/`CouponRedemption`/`Coupon` | 14/X/X | **0**; archived count/sum identical |
| `User` reset fields | old | defaults; old values in `archive.user_reset_snapshot` |
| New tables | empty/absent | created, empty |
| Second run | — | 0 rows changed |

## 9. Owner approval gate

Written approval must record: approver name/date; maintenance window; backup path/SHA-256; restore-test result; dry-run counts; canonical shared Admin id/email + profile-field decision; archive retention/access role; rollback owner and restore-based recovery acceptance; explicit “execute reset” authorization. Two-person sign-off recommended. Any failed pre-check aborts before writes. No agent executes autonomously.

## 10. Rollback and recovery

- Transaction failure → automatic rollback; retry only after fixing cause and new dry run.
- Post-commit issue → restore pre-reset backup into a **new** DB/volume (never overwrite live in place), point backend to it, redeploy prior code image, verify `/health`, identity digest, login. User rows/hashes were never deleted, so account recovery is guaranteed by backup.
- Do not roll back code alone against reset data (old pages expect legacy tables); new tables are additive and harmless. Never auto-link archive to new certs; any re-import is separately approved.

## 11. Login-compatibility verification

1. SQL before/after: `identity_digest` equal, id/email sets equal, bcrypt-prefix count equal; migration contains no `UPDATE` of `User.email`/`User.password`.
2. New code on restored clone: existing student `POST /api/auth/login` → 200, JWT `{userId}` unchanged, `/api/auth/me` same `id/email/name`, empty `progresses/results`, reset points/badges; wrong password → 400. Same for shared admin (`role:'ADMIN'`).
3. Pre-migration JWT still authenticates (depends on userId + `JWT_SECRET`; `middleware/auth.ts:21-24`).
4. New registration/login gets `id > max(old id)` (sequence intact). Test forgot/reset password on throwaway account only; old reset tokens cleared.
5. Confirm referral backfill behavior is disabled or accepted (Section 3).

## 12. Post-migration acceptance tests

- **Existing login:** student + shared admin succeed; hashes unchanged.
- **Fresh/free access:** authenticated user opens module/topic/quiz/assignment/project/challenge with no `Enrollment`; admin CMS works; unauth blocked.
- **New progress:** quiz/final-exam attempts and progress persist in new tables; XP/badges/notifications follow new rules.
- **Old cert disabled:** every old credential ID returns not-verified/revoked (never `verified:true`); legacy formula ID fails; `/api/certificate/:courseId` and internship cert endpoints cannot mint from old data; admin list shows none. Previously downloaded PDFs cannot be revoked physically, but online registry rejects them.
- **No payment bypass:** old payment IDs/`/api/payments/status` and old coupons cannot unlock new certs; issuance requires verified `CertificateOrder` + new completion/final exam; DB asserts no FK/join from new cert tables to legacy `Payment`.
- **Archive isolation/idempotency:** app role cannot read `archive`; totals reconcile; second migration run is no-op.
- **Smoke:** catalog, course detail, health, admin console, new payment/certificate flow.

## 13. Production execution checklist (future, gated)

1. Commit new code + additive schema migration; test fresh DB + restored prod clone.
2. Written owner approval; maintenance window; notify support.
3. Quiesce writes; full backup + SHA-256; restore test; record results.
4. Read-only prod introspection; apply drift reconciliation/additive schema migration under freeze; verify `_prisma_migrations` + `/health`.
5. Run `--dry-run` on prod; compare to clone; capture before summary.
6. Run `--apply` transaction (advisory lock, archive, verify counts/sums, delete legacy live rows, reset User fields, ledger `APPLIED`); abort on mismatch.
7. Post-checks: identity digest identical; admin=1; legacy live tables empty; archive totals equal; no old cert/payment linkage.
8. Functional tests (Section 12): login, free access, new progress, old cert fails, payment bypass fails, archive inaccessible.
9. Re-run to prove no-op; take post-migration backup; restrict archive; publish before/after report; monitor; unfreeze. Any failure → rollback (Section 10), not ad-hoc SQL.


---

## Owner Clarification (2026-12-21) — Legacy Certificate Public Verification Must Keep Working

The owner clarified that **students who have already received certificates must remain publicly verifiable** (they submit/verify these credentials at college). This overrides any plan wording that would make old credentials unverifiable.

**Final policy:**
- **Existing issued certificates** (especially `verificationStatus = 'VERIFIED'` records in `CertificateRecord`) remain **publicly verifiable** via `GET /api/certificate/verify/:credentialId` and the `/verify` page — read-only legacy verification with candidate/course details as today.
- **Legacy certificates do NOT grant new-platform entitlements** — they cannot be used to claim a new certificate, unlock learning, or bypass the new certificate-only payment flow, and old payments still grant nothing on the new platform.
- **Migration must preserve** legacy verification data (`CertificateRecord` rows or a dedicated legacy-verification table plus preserved User identity and Course/display-name mapping) and must NOT delete/void/invalidate legacy verification. Old learning rows/payments can still be reset/archived separately; public verify for a VERIFIED legacy record does not depend on progress/payment rows (verified record path skips those re-checks).
- **Legacy PENDING records** (`verificationStatus = 'PENDING'`) are not reported verified; admin can verify them via the existing admin console if appropriate.
- **Student-facing old certificate download access** may remain disabled/archived per earlier requirement, while public verification remains available for colleges/employers.
