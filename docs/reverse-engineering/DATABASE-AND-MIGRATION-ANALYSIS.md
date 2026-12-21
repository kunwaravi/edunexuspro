# EduNexus Pro — Database and Migration Analysis

> **Read-only analysis** · 2026-12-21 · Repo `/home/abhi/repo/edunexuspro` · HEAD `dcd39d5` (`master`)
> **Scope:** `backend/prisma/schema.prisma`, 15 migrations, seeds/backfill scripts, services, deploy/backup scripts, docs. Production runtime was not queried (runtime facts marked ⚠️); no code/DB/git/config changed and no `.env` values printed.
> **Verification:** Prior audit (`/home/abhi/edunexus-audit/edunexus-existing-platform-audit.md`) was re-checked against current code; drift below was independently confirmed by parsing the schema against every `migration.sql`. Paths are relative to repo root.

## 1. Model inventory (30 models)

All models are in `backend/prisma/schema.prisma`; database is PostgreSQL 15 (`schema.prisma:5-8`, `docker-compose.prod.yml:40-53`). Every status field is `String` text, not a DB enum (issue #77 convention).

**Identity/business (9):**
- `User` (`:10`) — PK `id Int autoincrement`; 16 child relations all `onDelete: Cascade` (`:39-54`); `email @unique`, bcrypt `password`, `role` default `USER`, `referralCode @unique` (`:12,13,25,37`).
- `Enrollment` (`:259`) — PK `id String cuid`; `User` Cascade, `Course` implicit Restrict (`:273-274`); `@@unique([userId,courseId])`; status `ACTIVE/SUSPENDED/EXPIRED`, source `PAYMENT`.
- `CertificateRecord` (`:346`) — PK `id String uuid`; `User` Cascade, `Internship` Restrict (`:356-357`); `verificationCode @unique`, `internshipId @unique`, `certificateType` default `TRAINING` (`:350-353`).
- `Internship` (`:362`) — PK `id String cuid`; `User` Cascade; 1:1 `CertificateRecord` (`:383-384`); status default `APPLIED`, `certificateEligible` bool.
- `InternshipProgram` (`:530`) — PK `id Int`; has applications; `slug @unique`; `categorySlug` plain text, no FK (`:535-538`).
- `InternshipApplication` (`:551`) — PK `id Int`; `User` Cascade, `Program` implicit Restrict (`:582-583`); `applicationCode @unique`; `respondedBy Int?` plain, no User FK (`:578`).
- `Payment` (`:200`) — PK `id String uuid`; `User` Cascade, `Course` implicit Restrict; 1:1 `CouponRedemption` (`:215-217`); `transactionId @unique` (never written), status default `PENDING`, `couponCode`, `discountAmount`.
- `Coupon` (`:227`) — PK `id String cuid`; has redemptions; `code @unique`, `discountType` default `FLAT`, `maxRedemptions`, `redemptionCount`.
- `CouponRedemption` (`:243`) — PK `id String cuid`; `Coupon` Restrict, `User` Cascade, `Payment` Cascade; `paymentId @unique` (`:247-253`); status default `RESERVED`.

**Content (9):**
- `Category` (`:89`) — PK `id Int`; self-tree `parent` SetNull; `Course.category/subcategory` SetNull (`:95,117-118`); `slug @unique`.
- `Course` (`:105`) — PK `id String` (legacy IDs `"C"`, `"C++"`); children `Module`, `Challenge`, `FinalExamQuestion` Cascade; `CourseProgress`, `QuizResult`, `Payment`, `Enrollment`, `ProjectSubmission` implicit Restrict (`:139-146`); `slug @unique`, `status` default `PUBLISHED`, `isPublished`, `certificateAvailable`, `comingSoon`.
- `Module` (`:149`) — PK `id Int`; `Course` Cascade; `@@unique([courseId,week])`; has topics/quizzes/challenges/progress.
- `Topic` (`:167`) — PK `id Int`; `Module` Cascade; has `QuizQuestion`, `TopicProgress`.
- `QuizQuestion` (`:184`) — PK `id Int`; `Module` Cascade, `Topic?` Cascade (`:193-194`); `options String[]`, `correctAnswer`.
- `FinalExamQuestion` (`:445`) — PK `id Int`; `Course` Cascade (`:453`); **dead** (zero `backend/src` refs; 156 items archived in `docs/final-exam-archive/final-exam-questions.json`).
- `Challenge` (`:489`) — PK `id Int`; `Course`/`Module` Cascade; `@@unique([courseId,dashedName])`, `@@unique([moduleId,order])`.
- `PracticeQuestion` (`:322`) — PK `id Int`; standalone bank, no relations.
- `Project` (`:281`) — PK `id Int`; no relations; **legacy unused showcase** (routes use `ProjectSubmission`).

**Progress/activity (10):**
- `CourseProgress` (`:57`) — PK `id Int`; `User` Cascade, `Course` Restrict (`:60,62`); `@@unique([userId,courseId])`; `weekCompleted`, `progress`, `completed`.
- `ModuleProgress` (`:429`) — PK `id Int`; `User` Cascade, `Module` Cascade (`:438-439`); `courseId` plain text, **no Course FK**.
- `TopicProgress` (`:473`) — PK `id Int`; `User` Cascade, `Topic` Cascade (`:482-483`); plain `courseId`, no FK; `@@unique([userId,topicId])`.
- `QuizResult` (`:73`) — PK `id Int`; `User` Cascade, `Course` Restrict (`:83-84`); `score`/`passed` written; `accuracy`/`grade` never populated (`quizService.ts:128-136`).
- `ChallengeProgress` (`:515`) — PK `id Int`; `User`/`Challenge` Cascade (`:522-523`); plain `courseId`/`moduleId`, no FKs; `@@unique([userId,challengeId])`.
- `PracticeAttempt` (`:334`) — PK `id Int`; `User` Cascade (`:341`); `score`, `totalQuestions`, `category`.
- `AssignmentSubmission` (`:390`) — PK `id Int`; `User` Cascade (`:402`); **no Course relation/FK**; `@@unique([userId,courseId,weekNumber])`; status default `PENDING`.
- `ProjectSubmission` (`:408`) — PK `id Int`; `User` Cascade, `Course` implicit Restrict (`:422-423`); `@@unique([userId,courseId])`; status default `PENDING`.
- `Discussion` (`:294`) — PK `id Int`; `User` Cascade (`:302`); `courseId` plain, no FK; has `ForumComment`.
- `ForumComment` (`:308`) — PK `id Int`; `Discussion` Cascade, `User` Cascade (`:315-316`).

**Ops (2):**
- `ContactMessage` (`:458`) — PK `id Int`; public submit, admin list/delete (`routes/contact.ts:37-82`).
- `Setting` (`:467`) — PK `key String`; public `GET /api/contact/settings` returns all rows (`routes/contact.ts:19-32`).

**Cascade risk:** Deleting a `User` cascades to all 16 child tables including `Payment` and `CertificateRecord`. Admin `DELETE /api/auth/admin/users/:userId` enables this (`routes/auth.ts:74-89`, `authService.ts:315-321`); it must be disabled/guarded under the new model.

## 2. Migration history and confirmed drift

15 migrations run `20260530000000_init` → `20261028120000_add_diwali_coupons`. `init` creates 8 tables, native enums `"Role"`/`"PaymentStatus"`, and FKs (`init/migration.sql:2-174`).

**Confirmed table drift — 8 models have no `CREATE TABLE` in any migration:** `CertificateRecord`, `Discussion`, `ForumComment`, `PracticeQuestion`, `PracticeAttempt`, `Project`, `ContactMessage`, `Setting`. Evidence: `20260812000000_add_certificate_verification/migration.sql:6-12` runs `ALTER TABLE "CertificateRecord"` with no prior `CREATE`; `20260904160000_add_internship_certificates/migration.sql:38-48` alters/adds FK to it; the other seven names appear in no DDL. `20260812120000_add_share_solution/migration.sql:1-5` documents the same schema/migration gap causing live 500s. Their base columns, unique indexes (`verificationCode`, `userId`) and FKs exist only if created by `db push`/manual SQL.

**Confirmed column drift (schema scalar fields missing from migrations):**

| Model | Missing from migrations |
|---|---|
| `User` | `bio`, `avatarUrl`, `points`, `isVerified`, `verificationToken`, `resetToken`, `resetTokenExpires`, `referralCode`, `referredBy` |
| `CourseProgress` | `createdAt` |
| `QuizResult` | `accuracy`, `grade` |
| `CertificateRecord` | entire base table (`id,userId,courseId,verificationCode,createdAt`) + unique/indexes |

Also: `User.weekCompleted` exists in `init/migration.sql:15` but not schema (ghost); `User.lastActiveAt` migration `DEFAULT CURRENT_TIMESTAMP` (`lms_upgrade:2-3`) vs schema nullable/no default (`schema.prisma:36`); `init` creates enums `"Role"`/`"PaymentStatus"` (`init:2-3`) while schema uses `String`, and `"PaymentStatus"` lacks code values `INITIATED`, `VERIFIED`, `PENDING_VERIFICATION` (`paymentService.ts:50,127,224`).

**Consequence:** `backend/Dockerfile:26-30` runs `prisma migrate deploy` at container start. A **fresh** DB replay fails at `20260812000000` (missing `CertificateRecord`), plus enum/string risk. Prod depends on objects created outside history (⚠️ prod `_prisma_migrations`/types not probed). Local DB is explicitly not migration-managed; `migrate deploy` forbidden (`CURRENT_STATE.md:63`, `PROJECT_CONTEXT.md:44-45`). `backup_db.sh:43-56` dumps to `./backups`; `scripts/deploy.sh:38-40` backs up before deploy and syncs `.sql`; `wrap_and_deploy.sh:36-51` has no backup and runs `docker compose down` before build — prefer `scripts/deploy.sh` for migration releases. No restore test exists.

## 3. Status-string conventions

| Field | Values (code/Zod only; no DB checks) | Evidence |
|---|---|---|
| `User.role` | `USER`, `ADMIN` | `schema.prisma:25`; `middleware/auth.ts:36`; `seed.ts:976` |
| `Payment.status` | `INITIATED → PENDING → VERIFIED / FAILED`; legacy `PENDING_VERIFICATION`, `SUCCESS` | `paymentService.ts:50,65,127,194,224,247` |
| `Enrollment.status` / `source` | `ACTIVE / SUSPENDED / EXPIRED`; source `PAYMENT` | `enrollmentService.ts:16-20,71-72` |
| `CertificateRecord.verificationStatus` / `certificateType` | `PENDING / VERIFIED`; `TRAINING / INTERNSHIP`; old rows backfilled `VERIFIED` | `schema.prisma:351-353`; `20260812:10-12` |
| `Internship.status` | `APPLIED / SELECTED / ACTIVE / COMPLETED`; `certificateEligible` bool | `schema.prisma:379-380` |
| `InternshipApplication.status` / `responseEmailStatus` | `PENDING / UNDER_REVIEW / APPROVED / REJECTED / NEED_MORE_INFO`; `NOT_SENT / SENT / FAILED` | `schema.prisma:565-573` |
| Assignment/Project submission status | `PENDING / APPROVED / REJECTED` | `routes/assignment.ts:105,184`; `routes/project.ts:90,170` |
| `CouponRedemption.status` / `Coupon.discountType` | `RESERVED / CONSUMED / RELEASED`; `FLAT` (code handles `PERCENT`) | `schema.prisma:248,231`; `couponService.ts:73-76` |
| `Course.status` / `Challenge.challengeType` | `PUBLISHED` default (`isPublished` is catalog filter); `HTML/CSS/JavaScript/Python/SQL` | `schema.prisma:109,126,495`; `courseService.ts:38` |

## 4. Data dependencies and integrity gaps

- **User** is root of 16 cascading relations (`schema.prisma:39-54`); `InternshipApplication.respondedBy` is unenforced plain id (`:578`).
- **Enrollment gates learning:** `requireEnrollment` protects modules, quizzes, assignments, projects, challenges, forum (`routes/course.ts:39-46`, `quiz.ts:29,51,76`, `assignment.ts:26,66`, `project.ts:26,62`, `challenge.ts:20,44,62,88`, `forum.ts:23,132,222`); admins bypass (`enrollmentService.ts:41-44`). Enrollment is created only on `Payment VERIFIED` (`paymentService.ts:232-234`, `enrollmentService.ts:68-73`).
- **Payment gates certificates:** `generateCertificate` requires completion + `Payment.status=VERIFIED` (`certificateService.ts:89-111`).
- **Old-certificate validity risk:** public verify looks up `CertificateRecord.verificationCode` (`:189-198`); a `VERIFIED` record calls `verifyUserAndCourse(..., requireActive=false)` (`:233,275-307`) and **skips** progress/payment re-checks. Resetting progress/payments alone will not invalidate stored old certs — old records must be archived/voided and verification cut to a new registry. Legacy formula IDs (`NEX-...-{1000+userId}-VERIFIED`) call `requireActive=true` (`:346-395`) and fail once progress/payments are gone. Old `Payment` is referenced only by `CouponRedemption.paymentId` (Cascade, unique, `schema.prisma:247-253`).
- **Index/constraint gaps:** `CertificateRecord` has no unique `(userId,courseId)` despite `findFirst`→`create` race (`certificateService.ts:123-142`), and no migration index for `verificationCode`/`userId`; `Payment` has no uniqueness preventing multiple `VERIFIED`/pending rows per `(userId,courseId)` (non-atomic guard `paymentService.ts:65-73`) and no status/createdAt/couponCode indexes; `User.role`/`referredBy` unindexed and `referralCode @unique` absent from migrations; plain unindexed/no-FK refs: `AssignmentSubmission.courseId`, `ModuleProgress.courseId`, `TopicProgress.courseId`, `ChallengeProgress.courseId/moduleId`, `Discussion.courseId`; `PracticeQuestion.category` unindexed; `QuizResult` lacks `(userId,courseId,week,passed)`; submission status indexes missing; no `CHECK` constraints; no last-admin guard.

## 5. Additive schema proposals for the new owner model

All additive; no drops, no rewrite of user rows/password hashes. New live tables are the only ones new code reads.

| Concern | Additive objects | Safety notes |
|---|---|---|
| Identity/auth | Keep `User.id,email,password,name,role,createdAt`; optional `authVersion`, `disabledAt`, `passwordChangedAt` | Never recreate users or change hashes; case-insensitive email index only after duplicate check |
| Single shared Admin | One `role='ADMIN'` row; partial unique index `ON "User"((1)) WHERE role='ADMIN'` after owner selects admin; `AdminAuditLog`; or dedicated `AdminAccount` | `seed.ts:960-982` skips if env email exists; guard second admin; no deletes |
| Free learning | `Course.accessMode String @default("FREE")` (or flag); remove `Enrollment` gate in code; old `Enrollment` empty | Additive column; old enrollments archived/cleared |
| Learning paths | `LearningPath`, `LearningPathCourse(pathId,courseId,order,@@unique)` | No FK to old progress |
| Certificate-only payments | `CertificateProduct(courseId @unique,price,currency,active)`, `CertificateOrder(id,userId,productId,amount,status,reference,idempotencyKey @unique,verifiedBy,verifiedAt)`, `CertificatePaymentEvent` | New tables only; never join legacy `Payment`/`CouponRedemption` |
| New certificate registry | `IssuedCertificate(id,userId,courseId?,certificateType,credentialCode @unique,status,version,issuedAt,revokedAt,verifiedAt,orderId? @unique,finalExamAttemptId? @unique)` | Verification reads only this table; partial unique `(userId,courseId,certificateType)` after dedupe |
| Final exams | Reuse `FinalExamQuestion` (+optional `explanation`,`order`); `FinalExam(courseId @unique,passPercent,maxAttempts,requireCourseCompletion,active)`, `FinalExamAttempt(userId,examId,attemptNo,status,startedAt,submittedAt,score,passed,@@unique)`, `FinalExamAnswer` | Server-graded; eligibility from new completion only |
| Quiz attempts | `QuizAttempt(userId,courseId,moduleId?,topicId?,status,score,passed,idempotencyKey @unique,startedAt,submittedAt)`, `QuizAttemptAnswer` | Full attempt history |
| Notifications | `Notification(userId,type,title,body,data Json,readAt,dedupeKey? @unique,createdAt)`, index `(userId,readAt)` | — |
| Admin audit | `AdminAuditLog(adminUserId plain Int,action,entityType,entityId,before Json?,after Json?,ip?,createdAt)` | Append-only; follows `respondedBy` plain-id precedent |
| Uploads | `UploadAsset(ownerUserId,purpose,storageKey @unique,mime,bytes,sha256,status,visibility,createdAt)` | Files on mounted volume/S3, signed downloads |
| Archive / ledger | `archive` schema snapshots (see migration plan); `DataMigrationRun(runKey @unique,status,dryRun,counts Json,backupRef,approvedBy)` | No FKs to public/new cert; restricted role |

## 6. Reconciling drift on fresh vs production databases

1. **Never edit applied migrations** (checksums in `_prisma_migrations`); never `migrate reset`, `db push --force-reset`, or drop/recreate tables/enums on prod.
2. **Owner-approved read-only prod introspection first:** capture `_prisma_migrations`, columns/types/constraints for the 8 drifted tables plus `User`/`Payment` and actual enum vs text types; do not assume prod matches schema.
3. **Fresh bootstrap needs an early baseline migration, not only a late one.** A migration dated after `20261028` cannot help fresh replay because `20260812000000` fails first. Add an idempotent baseline folder immediately after `init` (e.g. `20260530000001_reconcile_base`) with `CREATE TABLE IF NOT EXISTS` for the 8 tables using init-era base columns (not columns added by `20260812`/`20260904`) plus base indexes. Fresh DB applies it before `ALTER`s; on prod, after verifying objects exist, mark applied with `prisma migrate resolve --applied` (or run its `IF NOT EXISTS` SQL with owner approval).
4. **Later additive reconcile migration** (e.g. `2026xxxx_reconcile_drift`): `ALTER TABLE "User" ADD COLUMN IF NOT EXISTS ...` for the nine missing columns, `CourseProgress.createdAt`, `QuizResult.accuracy/grade`, missing indexes, and enum-to-text reconciliation if introspection confirms mismatch (only with approval + restore test). Leave `User.weekCompleted` inert; drop only in a separate future approved migration.
5. **Prove zero diff:** throwaway Postgres 15 container → `prisma migrate deploy` → `prisma migrate diff --from-migrations prisma/migrations --to-schema-datamodel prisma/schema.prisma` (or `information_schema`) must be empty. Keep local dev non-migration-managed unless deliberately converted.
6. **Production apply:** backup + restore test (`DATA-MIGRATION-PLAN.md`) → deploy via `scripts/deploy.sh` or maintenance-window migration → verify `_prisma_migrations`, drift, and health. Keep archive DDL in owner-controlled script/schema, not Prisma `public` migrations; never use `wrap_and_deploy.sh` for data-bearing migrations.
