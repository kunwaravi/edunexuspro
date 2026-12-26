# Changelog — EduNexus Pro

Format: newest first. Every implementation phase/commit should add an entry with evidence references.

## [2026-12-26] — GFG-inspired desktop/mobile navigation + structured footer

### Changed
- `frontend/src/components/Navbar.tsx`: desktop header now shows direct links (Home, Courses, Practice, Resources dropdown with Learning Paths / Internship Programs / Forum / Verify Certificate, About Us); hamburger is mobile/tablet only; desktop-right keeps search/notifications/theme/profile (logged-in) or theme/Sign In/Get Started (guest). Mobile drawer reorganized to Learn / Explore / Account / Company & Legal with no 10-category grid, career-track cards, duplicate Learning Paths or guest My Certificates; focus trap/body lock/Escape/outside-click/route-close preserved.
- `frontend/src/App.tsx`: footer redesigned into 4 GFG-inspired columns (EduNexus Pro, Learning, Student Resources, Support & Legal) + bottom copyright/social bar using only existing routes.

### Verification (2026-12-26)
- Frontend `npm run lint` 0 errors (7 pre-existing warnings); `npm run build` success; `check:design` pass; `check:perf` pass (initial 158.2 KB gz, total 182.1 KB gz, dist 4.90 MB).
- Playwright checks: desktop 1440 (dropdown, links, no hamburger), laptop 1024, tablet 768, mobile 390 (drawer open/close/scroll-lock/navigation), logged-in profile dropdown, footer 19 links verified; horizontal overflow 0 all viewports; console errors 0.
- **Deployed to production 2026-12-26** via `scripts/deploy.sh` (commit `c352c53`): backend/frontend rebuilt + healthy; live browser verification passed (desktop nav/footer, resources dropdown, mobile drawer bounds/close, admin login → dashboard → Admin Portal profile menu), live console errors `0`, public `/` and `/health` `200`.

## [2026-12-26] — Auth verification/recovery deployed to production + verified

### Deployed
- `scripts/deploy.sh` deployed commit `29c9d24` to production: fresh pre-deploy backup `nexus_20261226_100305.sql` + existing custom pre-deploy backup `nexus_pre_auth_deploy_20261226_152943.dump`; images rebuilt; backend/frontend healthy; **35 migrations / 0 failed** including `20261226120000_add_email_verification_lifecycle`.
- **Admin safety verified:** pre vs post admin row digest identical `70dbcdb08e112103429d422e21f2f44f`; admin id 74 `role=ADMIN`, `isVerified=false` remains untouched; token columns null; admin login `200` and `/api/auth/me`, `/api/admin/account`, `/api/admin/overview`, `/api/auth/admin/users`, `/api/notifications`, `/api/certificate/admin/all` (41 records) all `200`.
- **Existing accounts:** users 70, admins 1, `verified_true=69` (all 69 non-admin legacy accounts grandfathered), `verified_false=1` (Admin only), `non_admin_unverified=0`, identity digest `e8e8a027e24f769d89bd303d5b83d408` unchanged.
- **Certificates/content preserved:** live certificates 1 unchanged, legacy registry 40 (35 verified), courses 34, learning paths 14, challenges 25 unchanged; legacy cert public verify sample `200 verified:true`.
- **Live auth endpoints verified:** `GET /api/auth/verify?token=invalid` → `400 VERIFICATION_INVALID`; malformed register/login → `400` clear message; unknown forgot → generic `200`; `/health` 200 CONNECTED.
- **Live browser check:** home 200, courses 34/34, register/forgot inline email validation visible, `/verify?token=invalid` shows clean failure UI, admin UI login → `/dashboard` + `/admin` Staff Portal loads, console errors `0`.

## [2026-12-26] — Auth email verification links + password recovery email delivery (Gmail SMTP, zero cost)

### Added / Changed
- Migration `20261226120000_add_email_verification_lifecycle`: adds `User.verificationTokenExpires`, `User.verificationSentAt`; one-time grandfathering marks only existing **non-admin** accounts verified; **ADMIN row explicitly excluded and untouched** (admin retains `isVerified=false` and bypasses verification by role).
- Email validation/normalization (`emailRules.ts`, frontend `emailValidation.ts`): trim/lowercase + syntax checks on register/login/forgot/resend; clear inline error messages; case-insensitive account lookups.
- Email verification links (no OTP): registration creates pending account, stores SHA-256 token hash + 24h expiry, sends branded email via existing Gmail SMTP, issues no JWT; new `GET /api/auth/verify` (single-use/expiry) and `POST /api/auth/resend-verification` (60s cooldown, route rate limit, generic unknown/verified response); unverified login returns `403 EMAIL_NOT_VERIFIED`; `authenticateToken` blocks unverified non-admin JWTs; ADMIN exempt.
- Forgot password: actually emails branded reset link via Gmail SMTP (1h expiry, SHA-256 hash in `resetToken`, single-use); generic 200 for unknown emails; honest `502`/`503` errors on provider failure/quota/not-configured — no fake success; frontend shows success only on backend success; added tokenized missing-token alert on reset page.
- Branded auth email templates (`authEmailTemplates.ts`): verification, password reset, optional email-verified; responsive navy/gold design, action button, fallback link, expiry/security copy, HTML escaping.
- `emailService`: `QUOTA_EXCEEDED` classification + `isMailConfigured()`; no paid fallback; future Brevo/Resend adapter remains possible via existing `sendMail` abstraction.
- Frontend LoginPage pending-verification screens (registration + unverified login), resend button with cooldown; Verify page email-token flow navigates to `/login`; no SMTP secrets in frontend.

### Verification (2026-12-26)
- Backend `npm test` **120 pass / 0 fail** (13 new tests); backend build clean; frontend lint 0 errors/7 pre-existing warnings; frontend build success; `check:design` + `check:perf` pass.
- Throwaway DB + mock SMTP HTTP E2E: `AUTH_E2E_PASS` (invalid/duplicate email, pending registration, verification link single-use/expired/reuse, resend cooldown, unverified login + forged-JWT middleware block, forgot/reset/new-login/expired/reuse, rate limit, quota + provider-failure honest errors, `/auth/me` token column hiding).
- Playwright UI E2E: `AUTH_UI_E2E_PASS` (invalid email errors, pending screens/resend, captured verify link success, verified login, forgot/reset/new login, invalid token errors; 0 console errors).
- Actual Gmail SMTP delivery accepted: registration `emailSent:true` + forgot-password `200` to `edunexuspro@gmail.com` (2 real emails delivered for receipt check).
- Restored prod clone + migration: admin row byte-identical (`ADMIN_ROW_UNCHANGED=YES`, `isVerified` stays false), 70 non-admin accounts verified, identity digest unchanged, admin login + admin endpoints 200, legacy student login 200, legacy cert verify `200 verified:true`; 35 migrations / 0 failed.
- Pre-deploy backup: `/root/edunexuspro-backups/nexus_pre_auth_deploy_20261226_152943.dump` (SHA-256 `0f67753b…`, off-server copy matched).
- **Production deployed + verified 2026-12-26** (see entry above). Full report: `docs/engineering/AUTH-EMAIL-VERIFICATION-RECOVERY-REPORT.md`. No Brevo/Resend/paid service activated.

## [2026-12-22] — Production new-content seed (owner-approved)

### Executed
- Fresh pre-seed production backup: `/root/edunexuspro-backups/nexus_pre_content_seed_20261222_040550.dump` (`chmod 600`, SHA-256 `e546d0c337a67c7c9485aa7c098332d3442894c8f77bfc10cf224a3af1be34eb`) + off-server copy `/home/abhi/edunexus-backups/` (checksum matched).
- Ran idempotent seed scripts on production backend container:
  1. `prisma/reseed_new_courses.ts` — created/published **25 new courses** (5 modules, 20 topics, 100 quiz questions each = 125 modules, 500 topics, 2,500 quiz questions). Existing 9 courses untouched.
  2. `prisma/seed_learning_paths.ts` — **14 learning paths / 27 course links** (0 missing candidate courses).
  3. `prisma/seed_internships.ts` — **8 open internship programs**.
  4. `prisma/seed_workshops_labs.ts` — Python workshop (3 steps) + lab (1) seeded.
  5. `prisma/seed.ts` — old course templates skipped; challenge blocks seeded (**25**); practice questions preserved (5 existing); settings preserved (5).

### Verification (2026-12-22)
- Production counts: Course **34** (all published; 25 new courses complete 5/20/100 each; 0 missing), Category 10, Module **305**, Topic **1207**, QuizQuestion **6758**, FinalExamQuestion 156, PracticeQuestion 5, Challenge **25**, LearningPath **14**, LearningPathCourse **27**, InternshipProgram **8**, WorkshopStep 3, Lab 1, Setting 5, LegacyCertificateRecord **40**.
- Identity unchanged: 70 users / 1 ADMIN / digest `e8e8a027e24f769d89bd303d5b83d408`.
- `/health` 200 CONNECTED; `/api/courses` 200 with **34** courses including new `MSExcel`; `/api/learning-paths` 200 with **14** paths; legacy cert verify sample 200 verified; admin login 200 ADMIN.

## [2026-12-22] — P7-006 final smoke + Phase 7 release report

### Added / Verified
- Full new-platform journey smoke on isolated throwaway DB/app (`127.0.0.1:5055`, fresh DB all 34 migrations, synthetic 1-module course; production untouched by smoke writes): catalog → admin login → student register/login → free module access (no payment/enrollment) → pre-eligibility certificate order blocked 403 → module quiz pass 100 → eligibility requires final exam → final exam pass 100 → eligibility true → certificate blocked before payment 402 → certificate order ₹499 → proof submitted PENDING → certificate still blocked 402 → admin verifies payment → v2 certificate issued VERIFIED → certificate data 200 → PDF download 200 (`application/pdf`, 4,578 bytes, `%PDF`) → public QR verify 200 minimal v2 fields → DB invariants (CERTIFICATE purpose, no enrollment, v2 record). Result: `P7_SMOKE_E2E_PASS` (all 19 steps).
- Production read-only re-check: containers healthy; public site/public `/health` 200; backend `/health` 200 CONNECTED; 34 migrations/0 failed; admin endpoints 200; 40/40 legacy certificate verify status matches; archive/legacy integrity verified post-G3.
- Added **`docs/engineering/P7-RELEASE-REPORT.md`**: scope, production state, backups/restore evidence, G3 counts/archive, smoke evidence, automated tests/build, known limitations/follow-ups, rollback references, sign-off.
- Tracker P7-005/P7-006 marked **VERIFIED**; Phase 7 release status **VERIFIED**.

## [2026-12-22] — G3 production reset/archive APPLIED (owner-approved)

### Executed
- Backend quiesced (`docker compose stop backend`), then ran inside `edunexuspro-backend` image:
  `ts-node --transpile-only scripts/reset_legacy_entitlements.ts --apply --confirm=RESET_LEGACY_ENTITLEMENTS --backup-ref=/root/edunexuspro-backups/nexus_pre_reset_20261222_035651.dump --approved-by=Owner-Avinash-2026-12-22-chat`
  and restarted backend (healthy).
- **SD-015 snapshot first:** 40 legacy certificates copied into `LegacyCertificateRecord` (39 TRAINING + 1 INTERNSHIP; 35 VERIFIED + 5 PENDING; all v1) before archive/delete.
- **Archive/delete:** 938 rows archived to `archive.legacy_rows` across reset tables; 70 `archive.user_reset_snapshots`; ledger `reset_legacy_entitlements_v1` = `APPLIED` with backup ref/approver/identity digest `e8e8a027e24f769d89bd303d5b83d408`. Payments archived: 14 / ₹7,988.
- **Live reset tables after apply:** all 25 tables at 0 (`CertificateRecord`, `Internship`, `Payment`, `Enrollment`, `CourseProgress`, `ModuleProgress`, `TopicProgress`, `QuizResult`, `PracticeAttempt`, `Coupon`, etc.).
- **Identity preserved:** 70 users, 1 ADMIN, digest `e8e8a027e24f769d89bd303d5b83d408` unchanged; password hashes preserved.

### Post-G3 verification
- `/health` `200 CONNECTED`; backend healthy.
- All **40/40** legacy credential IDs verified via deployed `CertificateService.verifyCertificate` matching their snapshot status (35 verified=true, 5 pending=false; 0 failures); public HTTP verify sample `200 verified:true`; no legacy courseName/candidateName missing.
- Admin login `200 ADMIN`; `/api/admin/account` 200; `/api/admin/overview` 200; `/api/certificate/admin/all` 200 with 40 records (all `isLegacy:true`).
- Public API `/api/courses` 200, `/api/learning-paths` 200; frontend/public site unaffected.

## [2026-12-22] — SD-015 fix deployed to production + fresh pre-reset backup/restore + dry-run

### Performed
- `scripts/deploy.sh` deployed SD-015 fix: backend/frontend rebuilt, containers healthy, **34 migrations applied (0 failed)**; `LegacyCertificateRecord` table present (`legacy=0`, live `CertificateRecord=40`); legacy public verify `200 verified:true`; canonical admin login `200`; `/api/certificate/admin/all` `200` with 40 records; `/health` 200 CONNECTED.
- Fresh pre-reset production backup: `/root/edunexuspro-backups/nexus_pre_reset_20261222_035651.dump` (custom format, `chmod 600`, SHA-256 `4751d9c21138a8f0…`) + off-server copy `/home/abhi/edunexus-backups/nexus_pre_reset_20261222_035651.dump` (checksum matched).
- Restore-tested on isolated throwaway `postgres:15-alpine` (`--network none`, `--rm`): `RESTORE_OK`; users 70, admins 1, digest `e8e8a027e24f769d89bd303d5b83d408`, certificates 40, legacy_certs 0, payments 14:₹7,988, migrations 34:0 failed, CourseProgress 41, QuizResult 519. Throwaway removed.
- Fresh post-deploy production dry-run (`--dry-run`, read-only): `SD-015 legacy verification registry: ready`; counts unchanged (CertificateRecord 40, Internship 1, TopicProgress 77, ModuleProgress 229, CourseProgress 41, PracticeAttempt 1, QuizResult 519, Payment 14 / ₹7,988 VERIFIED, Coupon 2, Enrollment 14); identity 70 users / 1 ADMIN / digest `e8e8a027…`; no writes.
- G3 `--apply` NOT run — explicit owner approval still required.

## [2026-12-22] — SD-015 legacy certificate verification preservation fix (pre-G3)

### Added / Changed
- **Additive migration `20261222120000_legacy_certificate_registry`** + Prisma model `LegacyCertificateRecord`: public read-only snapshot of legacy credentials (credentialId, userId, type, version, verification status/timestamps, course/user display fields, training completion/grade, internship program/dates/grade). No relation to new entitlements/payments; not in archive schema.
- **`src/lib/legacyCertificateRules.ts`**: pure snapshot builder + response builder matching pre-reset verify shapes for legacy v1 training (VERIFIED full display / PENDING no-PII), v2 training (minimal fields), and internship credentials (VERIFIED/PENDING).
- **`certificateService.ts`**:
  - `verifyCertificate` now falls back to `LegacyCertificateRecord` by credential ID when live `CertificateRecord` is absent (existing live behavior unchanged).
  - `snapshotLegacyCertificates(tx)` captures all live records (using tx, pre-reset User/QuizResult/Internship/Course data) into `LegacyCertificateRecord` idempotently.
  - `getAllCertificateRecords` merges live + legacy rows (`isLegacy: true`) so admin console can review legacy PENDING records; `setCredentialVerification` can verify/unverify legacy registry rows too.
- **`reset_legacy_entitlements.ts`**: apply now requires `LegacyCertificateRecord` table; inside the apply transaction snapshots all live certificates BEFORE archiving/deleting and asserts snapshot count == live CertificateRecord count; dry-run reports registry readiness. Refuses apply if table missing (pre-migration).

### Verification (2026-12-22)
- Backend `npm test` **107 pass / 0 fail** (incl. 5 new `legacyCertificateRules` tests); `npm run build` clean.
- Throwaway Postgres DB (all 34 migrations including new registry): seeded 6 legacy credentials (v1 verified+pending, v2 verified+pending, internship verified+pending), captured pre-reset `verifyCertificate` responses, ran reset dry-run + apply. Result:
  - `verifyCertificate` responses after reset **byte-identical** to pre-reset for all 6 codes (`LEGACY_VERIFY_IDENTICAL=6/6`).
  - Live CertificateRecord 6→0, Internship 2→0; LegacyCertificateRecord 0→6; identity digest + password hashes unchanged; profile/points reset.
  - Admin legacy list includes all 6; legacy PENDING training + internship verify/unverify toggles work and return snapshot fields.
- **Not yet on production:** new migration/code must be deployed before G3 apply; prod apply still requires fresh backup + fresh dry-run + explicit owner approval.

## [2026-12-22] — G4 production deploy + post-deploy smoke (P7-005/P7-006)

### Deployed
- Synced validated `docker-compose.prod.yml` to `/docker/edunexuspro/` (backup `docker-compose.prod.pre_g4_20261222_034537.yml`): adds `uploads_data` volume, `UPLOAD_DIR=/app/uploads`, SMTP env mapping; `docker compose config` valid.
- Ran `bash scripts/deploy.sh`: pre-deploy DB backup → `/root/edunexuspro-backups/nexus_20261221_221603.sql`; backend/frontend synced; images `edunexuspro-backend` and `edunexuspro-frontend` rebuilt; stack started; both containers healthy; co-tenant containers untouched.
- **Migrations applied on start:** 33 total, 0 failed; 17 new tables present; 7/7 new columns present (`User.avatarUploadId/emailNotificationsEnabled`, `CertificateRecord.version/issuedAt`, `QuizQuestion/FinalExamQuestion.explanation`, `Payment.purpose`); 46 public tables.
- **Post-deploy smoke:**
  - Backend `/health`: `200`, `{status:'OK', database:'CONNECTED'}`.
  - Frontend internal `http://127.0.0.1:8090/` `200`; frontend proxy `/health` `200`; public `https://edunexus.kibm.in/` `200`; public `/health` `200`.
  - Courses API `200` (9 existing courses); learning paths API `200` (0 rows — content seed not run on prod).
  - Legacy certificate public verify (`/api/certificate/verify/:code`): `200`, `verified:true` (legacy records still live pre-G3).
  - Canonical admin login: `200`, role `ADMIN`, token issued; `/api/admin/account` `200`; `/api/admin/overview` `200`.
  - Deployed `emailService.sendMail` test: `sent:true` via production SMTP.
- **Critical pre-G3 finding (apply NOT run):** `reset_legacy_entitlements.ts --apply` archives/deletes `CertificateRecord` + `Internship` rows and resets User display fields (`fatherName`, `collegeName`, `branchName`, `grade`, `certificateEndDate`), which would break SD-015 public verification of already-issued legacy certificates. Must add a preserved legacy verification registry/fallback and tests before G3 apply.
- P7-005 core deploy/smoke done; full acceptance (post-reset old-cert policy + new certificate journey) and P7-006 final release entry remain pending G3.

## [2026-12-22] — G3 production dry-run (read-only)

### Performed
- Updated `backend/scripts/reset_legacy_entitlements.ts` so pre-migration production schemas are handled safely in dry-run: absent tables are reported and counted as `0`; `--apply` refuses if any expected table is missing until pending migrations are applied. Local demo dry-run regression passed.
- Ran compiled dry-run read-only via `edunexuspro-backend-1` against production DB (`--dry-run`); **no writes performed**.
- Production counts to archive/delete: CertificateRecord 40, Internship 1, TopicProgress 77, ModuleProgress 229, CourseProgress 41, PracticeAttempt 1, QuizResult 519, Payment 14, Coupon 2, Enrollment 14; all other reset tables 0.
- Payments before: 14 VERIFIED, total ₹7,988.
- Identity before: 70 users, 1 ADMIN, 70 bcrypt hashes, digest `e8e8a027e24f769d89bd303d5b83d408`.
- Tables absent pending migrations (counted 0): AssignmentSubmissionAttempt, ProjectSubmissionAttempt, ForumReport, FinalExamAttempt, WorkshopStepProgress, PointLedger, Notification, UploadedFile, LearningPath, LearningPathCourse, WorkshopStep, Lab, AssignmentBrief, ProjectBrief, AdminAuditLog.
- G3 `--apply` still awaits explicit owner approval after deploy/migrations (apply requires all new User columns/tables).

## [2026-12-22] — Production SMTP configured + canonical admin account rotated (G6 + admin decision)

### Added / Changed
- `backend/scripts/set_canonical_admin.ts` (`npm run admin:set-canonical`) — owner-gated admin replacement: dry-run default; `--apply --confirm=REPLACE_ADMIN_ACCOUNT` requires `NEW_ADMIN_PASSWORD`; preserves old ADMIN user rows, demotes them to `USER`, replaces their password hash with random lockout hash and clears token fields; creates/replaces one canonical `ADMIN`. Tested on throwaway DB (2 admins → 1, old passwords fail, new password matches, idempotent).
- `docker-compose.prod.yml` — backend now receives `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` from `.env`.
- **Production admin rotated (2026-12-22):** created canonical admin `admin@edunexuspro.com` (#74); old admins `admin@edunexus.kibm.in` (#1) and `admin@nexus.com` (#14) demoted to `USER` + locked (accounts preserved, no rows deleted). Production `/docker/edunexuspro/.env` `ADMIN_EMAIL`/`ADMIN_PASSWORD` updated; backend recreated healthy; login API returned `200` with role `ADMIN`. Post-rotation identity check: 70 users, 1 ADMIN, 70 bcrypt hashes, digest `e8e8a027e24f769d89bd303d5b83d408`. New admin password delivered to owner privately — not recorded in repo.
- **Production SMTP configured (2026-12-22):** Gmail SMTP `smtp.gmail.com:465`, sender `edunexuspro@gmail.com` via App Password stored only in production `.env` (`chmod 600`; backup made). Backend recreated healthy; test email through container nodemailer returned `250 2.0.0 OK` (Gmail accepted). Contact-form end-to-end delivery activates with the pending G4 deploy.
- No production data reset/migration/deploy performed yet.

## [2026-12-22] — P7-002 production DB backup + throwaway restore test

### Performed
- **Production backup (read-only on prod):** `pg_dump -U nexusadmin -d nexus --no-owner -Fc` → `/root/edunexuspro-backups/nexus_pre_p7_20261222_031402.dump` (997,552 bytes, SHA-256 `8f3dd4a924813971…`, `chmod 600`) + `--schema-only` → `nexus_pre_p7_20261222_031402.schema.sql` (56,208 bytes, SHA-256 `29647a057d42038d…`). Off-server copies stored at `/home/abhi/edunexus-backups/` with matching checksums. Prod uploads volume had no files.
- **Restore test:** isolated throwaway `postgres:15-alpine` container (`edu_p7_restore_test`, `--network none`, dump read-only) → `pg_restore --no-owner --no-privileges --single-transaction` exit 0.
- **Verification:** restored counts matched G2 baseline for all 30 app tables (User 69, Course 9, CertificateRecord 40, Payment 14, QuizResult 519, CourseProgress 41, etc.); admins 2, bcrypt 69, identity digest `a0dcae962d455a2d32753620a2eceacd`, VERIFIED payments 14:₹7,988, `_prisma_migrations` 15/0 failed, 31 public tables, 39 FKs, role/status TEXT. Throwaway container removed; prod containers untouched/healthy; no production data changed.
- Docs updated: tracker P7-002 VERIFIED, `P7-READINESS-REPORT.md`, `P7-PROD-READONLY-AUDIT.md`. Next owner gates: admin credentials, G6 SMTP, G3 dry-run/reset, G4 deploy.

## [2026-12-22] — G2 read-only production audit (P7-001)

### Findings recorded (`docs/database/P7-PROD-READONLY-AUDIT.md`)
- Production `_prisma_migrations`: 15 applied, 0 failed; repo has 33 migrations → 18 pending (incl. fresh-DB baseline + schema-drift reconcile). Prisma middle-inserted pending migration ordering validated on a throwaway DB.
- Data: 69 users (2 admins, 69 bcrypt hashes; digest recorded), 9 courses, 180 modules, 705 topics, 4258 quiz questions, 40 certificates, 14 VERIFIED payments totaling ₹7,988, 14 enrollments, 41/229/77 progress rows, 519 quiz results, 1 internship, 2 coupons. All 8 baseline tables exist; 17 new tables and listed columns (User.avatarUploadId/emailNotificationsEnabled, CertificateRecord.version/issuedAt, QuizQuestion/FinalExamQuestion.explanation, Payment.purpose, etc.) are absent and covered by pending guarded migrations.
- Safety checks: 0 duplicate referral codes (unique index exists), User.role/Payment.status already TEXT, options columns already TEXT[], SMTP_* env UNSET in backend container, `/health` OK.
- Owner action items: production has **2 ADMIN accounts** — owner must designate the single shared admin and final credentials; SMTP config (G6) required for contact email delivery; backup/restore + extended read-only checks before G4.
- No production writes/backups/resets/migrations/deploys performed. One extended read-only SQL batch was blocked by auto-mode ("Production Reads") and not retried.

## [2026-12-22] — Homepage CTA cards, floating help removal & history-aware back navigation

### Added / Changed
- **Floating help button removed:** `FloatingSupportWidget` removed from `App.tsx` and its component file deleted; no yellow `?` FAB, container or placeholder remains on any page (footer social links unaffected).
- **Homepage default landing verified:** `/` renders the full public homepage directly for guests and signed-in users; no sign-in redirect; browsing/courses/paths remain public.
- **Homepage navigation cards:** hero secondary actions “Browse courses” and “Learning paths” are now matching rectangular link cards (same height, padding, border, 8px radius, typography, icons, arrow; subtle hover border/bg/arrow shift; full-width stacked on mobile).
- **History-aware back navigation:** new `hooks/useGoBack.ts` + `components/atoms/BackButton.tsx` — navigates to previous in-app history entry (`history.state.idx > 0` → `navigate(-1)`), otherwise falls back to homepage; browser/mouse/trackpad/mobile native history untouched. Added/replaced clean single back buttons on: About, Contact, Internship, InternshipProgramDetail, Terms, Privacy, Refund, LearningPaths, LearningPathDetail, Login, Register (LoginPage), ForgotPassword, ResetPassword, CourseDetail/CourseHero (course-home view; inner module/topic back preserved), PayPage, PracticeArena, FinalExam, ChallengeListPage, ChallengeRunnerPage, LabPage, WorkshopPage, InternshipApply, ForumThread, Settings. Existing contextual breadcrumbs/actions kept where not duplicating a back button.
- Removed duplicate bottom “Back to Sign In”/“Cancel & Return” rows on Forgot/Reset auth cards in favour of the shared top back button.

### Verification (2026-12-22)
- Frontend `npm run lint` 0 errors (8 pre-existing warnings); `npm run build` success (4.70s); `check:design` pass; `check:perf` pass.
- Playwright probe: logged-out `/` stays `/`, full homepage sections render, no login redirect; floating help absent (0 selectors); Browse courses/Learning paths cards identical 54px height, 8px radius, 1px border, same padding/font/weight (desktop 224/221px, mobile 328px full width), both navigate correctly; BackButton tested for direct URL fallback → `/` (About, LearningPaths, Login, Register, course page), history back (About→Home, LearningPath detail→/paths, course→/courses), browser back/forward native (home→about→contact), single back button per page on About/Contact/Internship/Terms/Privacy/Refund; no console errors; mobile 360px overflow 0.

## [2026-12-22] — Dashboard redesign: fCC-style learning home

### Added / Changed
- **`pages/Dashboard.tsx` rewritten** to a clean fCC-style learning home: welcome header + compact streak/XP pills; single “Continue learning” card (course, chapter, progress bar, Resume CTA) or “Start learning” prompt with Browse courses / Learning paths; compact 4-stat strip; “Your courses” grid (active/completed, capped) with “Recommended next” 4-course grid; Daily Coding Challenge + “Keep going” quick links (Practice Arena, My Certificates, Learning Paths). Removed old visual clutter: Overview/Leaderboard/Referrals tabs, referral program panel, fake college/branch fallback chips, SkillRadar chart, QuizHistoryCard, DashboardSummaryWidgets, MyInternshipApplications / My Internship panel, and the full 25-course wall.
- **`CourseCard` dashboard variant** restyled as a flat token card (icon tile, status pill, title/desc, progress bar, action cue) instead of gradient banner; catalog variant unchanged.
- Backend/APIs/course content untouched.

### Verification (2026-12-22)
- Frontend `npm run lint` 0 errors (8 pre-existing warnings); `npm run build` success; `check:design` pass; `check:perf` pass.
- Playwright probe (dark/light, 1280px + 390/360px): welcome, Continue learning card (demo MSExcel 40%, Resume), stats, Your courses, Recommended next, Daily Coding Challenge and Keep going all render; old clutter strings absent; horizontal overflow 0; no page errors.

## [2026-12-22] — Branding polish: unboxed header logo, minimal footer, Diwali popup removal, direct WhatsApp support

### Added / Changed
- **Header logo:** removed the boxed/bordered/accent container around the navbar (and drawer) logo; original EduNexus icon now displays directly at 32px (drawer 28px) beside the brand text, aligned and responsive on 360–1440.
- **Footer:** text-only brand (`EduNexus Pro`, no logo icon), tagline updated to “Learn. Build. Grow.”, copyright “© 2026 EduNexus Pro. All rights reserved.” integrated into the brand section; separate bottom copyright row removed. Explore/Legal links, LinkedIn, Google Review and the existing Telegram footer link preserved.
- **Diwali popup removed:** `DiwaliOfferPopup` removed from `Home.tsx` and deleted (`components/molecules/DiwaliOfferPopup.tsx`); no automatic trigger, reload/navigation display or references remain. Unrelated popups/notifications untouched.
- **Contact WhatsApp support:** Contact page now shows a single direct option “Message EduNexus Pro on WhatsApp” with WhatsApp icon linking to `https://wa.me/919625584195` (new tab); official number `+91 96255 84195` displayed; Telegram button removed from Contact.
- **Extra support options removed:** removed WhatsApp/Telegram support links from About, Privacy, Refund and Terms; removed CourseDetail “Instant Staff Support” WhatsApp/Telegram Help box; removed Telegram item from floating social widget (now LinkedIn + Write a Google Review only). Footer Telegram community link kept working unchanged.
- `config/site.ts`: replaced WhatsApp group helper with `WHATSAPP_CONTACT_URL` / `WHATSAPP_CONTACT_DISPLAY`; added `components/atoms/WhatsAppIcon.tsx`.

### Verification (2026-12-22)
- Frontend `npm run lint` 0 errors (8 pre-existing warnings); `npm run build` success (4.97s); `check:design` pass; `check:perf` pass (initial JS 158.7 KB gz / CSS 24.7 KB gz).
- Playwright probe: Diwali popup absent on load/refresh/delay; header logo direct 32px with no parent border/background/padding; footer has 0 images, new tagline + integrated copyright, Telegram footer link preserved; Contact WhatsApp button exact label + `https://wa.me/919625584195` + `_blank` + icon, no Telegram/group link; About/Terms/Privacy/Refund have no WhatsApp/Telegram support links; floating widget only LinkedIn + Google Review; header/footer responsive checks 360/390/768/1024/1280/1440 → overflow 0, logo visible, no clipping; no console/page errors.

## [2026-12-22] — UI refinement: hamburger nav, compact footer, theme audit, scroll restoration, contact email/WhatsApp

### Added / Changed
- **Header/Navbar:** minimal header with brand logo left; theme toggle + profile menu + always-available hamburger (☰) right (guest: compact Sign In / Get Started; signed-in: search/notifications/avatar + account menu). Right-side slide-over drawer (portal) with grouped links — Learn, Career tracks, Account, Subjects (all 9 categories), Company — all existing destinations preserved (31 links guest / 33 signed-in). Outside-click, Escape, link-click close; focus trap + body scroll lock + focus restore; subtle slide animation; drawer sits above floating widget.
- **Footer:** compact single-row layout with logo/brand, "Learn to code. Build real skills.", Explore links (Courses, About Us, Contact, Verify Certificate), Legal links (Privacy Policy, Terms of Service, Refund Policy), official social icons (Telegram, LinkedIn, Google Review) and exact copyright line.
- **Floating arrow removed:** `BackToTop` no longer rendered; component file removed.
- **Floating social widget:** WhatsApp removed; now Telegram, LinkedIn and "Write a Google Review" (official URL from `config/site.ts`); token-styled compact pills.
- **Course share button:** tokenized (surface/border/text) so it renders correctly in light theme as well as dark, with hover/focus/active states.
- **Scroll restoration (`components/ScrollToTop.tsx`):** manual history scroll restoration; every route change starts at top; browser back/forward lands at top; intentional `#hash` anchors scroll to the section with layout-stability re-alignment.
- **Light/dark theme audit:** tokenized About, Internship, InternshipProgramDetail, Contact, Terms, Privacy, Refund, NotFound, Certificate/InternshipCertificate surrounding UI plus 74 remaining page/component files (dark-only `slate-*` surfaces/text/borders → `nx-*` tokens); verified 17 routes in light theme with zero low-contrast samples and checked dark screenshots; corrected remaining amber/emerald/indigo light-mode pairs; course hero + course CTA + admin panels now theme-safe. Certificate template artwork/print untouched.
- **Contact Us:** rebuilt with tokens; official support email, form validation, loading state, inline success/error status, honeypot + duplicate-submission guard (60s + existing 5/5min rate limit); WhatsApp button "Chat on WhatsApp" (uses official configured phone via wa.me else existing official WhatsApp group fallback); Telegram button; Contact number hides placeholder `+91 99999 99999` instead of presenting it as real.
- **Backend contact email delivery:** new `services/contactService.ts` reuses `emailService.sendMail` (`replyTo` added) to email submissions to `Setting.CONTACT_EMAIL` (default official `edunexuspro@gmail.com`); route returns 201 only when SMTP confirms delivery, 503 when SMTP not configured, 502 on delivery failure, 429 duplicate, 400 honeypot; message still saved to admin inbox as fallback; `middleware/validation.ts` accepts optional honeypot `website`.
- **Site config:** `config/site.ts` centralizes SUPPORT_EMAIL, TELEGRAM_URL, LINKEDIN_URL, WHATSAPP_GROUP_URL, official GOOGLE_REVIEW_URL and `whatsappContactUrl()` helper.

### Verification (2026-12-22)
- Backend `npm test` → **102 pass / 0 fail** (4 new contactService tests); `npm run build` clean.
- Frontend `npm run lint` 0 errors (8 pre-existing warnings); `npm run build` success (4.70s); `check:design` pass; `check:perf` pass (initial JS 159.6 KB gz / CSS 24.8 KB gz).
- Playwright probes (local dev + demo backend): header minimal guest/signed-in; drawer links (31 guest / 33 signed-in, all required destinations), focus trap/Escape/outside-click/link-close/scroll-lock; 360–1440 header/footer overflow 0 and no nav clipping; Sign In → /login, Get Started → /register; footer links + socials; BackToTop absent; floating widget Telegram/LinkedIn/Google Review with no WhatsApp; share button light computed colors (`bg rgb(255,255,255)`, `text/border rgb(59,59,79)`) and dark unchanged; scroll top on push/drawer nav, back/forward, direct URL/refresh, `#learning-paths` anchor lands at section top 96px.
- Light theme audit over 17 routes: zero low-contrast samples; light/dark screenshots inspected for About, Internship, Contact, Courses, Course, Dashboard, Admin, Certificate; dark theme appearance preserved.
- Contact email: mock SMTP delivery captured `To: edunexuspro@gmail.com`, `Reply-To: student@example.com`; backend 201 success only on delivered; duplicate 429; honeypot 400; SMTP-down 502 error path verified. Contact UI submit showed success + form reset only after backend confirmation; WhatsApp/Telegram links and valid-email validation checked.
- Note: local SMTP is a mock capture server (no real mailbox configured locally); production requires SMTP env configuration (G6). Official WhatsApp mobile number is not present in project config — group fallback used and reported.

## [2026-12-22] — Phase 7 readiness: fresh-DB migrations, reset script, CI wiring (owner gates pending)

### Added / Changed
- **Fresh-DB migrations (local only, NOT applied to production/local `nexus`):**
  - `20260530000001_reconcile_base`: idempotent baseline for 8 tables created outside migration history (`CertificateRecord`, `Discussion`, `ForumComment`, `PracticeQuestion`, `PracticeAttempt`, `Project`, `ContactMessage`, `Setting`).
  - `20261222000000_reconcile_schema_drift`: guarded additive reconcile (missing `User` profile/auth columns + unique `referralCode`, `Role`/`PaymentStatus` enum→TEXT, `CourseProgress.createdAt`, `QuizResult.accuracy/grade/week default`, `TEXT`→`TEXT[]` options conversion, missing indexes).
  - Schema alignment: `QuizResult` adds `@@index([userId, courseId, week, passed])`.
- **Legacy reset/archive script:** `backend/scripts/reset_legacy_entitlements.ts` + `npm run reset:legacy:dry` — dry-run default; apply requires `--confirm=RESET_LEGACY_ENTITLEMENTS --backup-ref --approved-by`; archives to `archive` schema, reconciles counts/payment sums/identity digest, resets User fields, idempotent ledger; `authService.ts` stops mutating `referralCode` on login/`/auth/me`.
- **CI/deploy workflows:** `ci.yml` runs backend tests/content/challenge validations and frontend design/perf checks; `deploy.yml` branch fixed `main` → `master`.
- **Docs:** `docs/database/P7-READINESS-REPORT.md`, tracker Phase 7 updates and owner approval register (G2/G3/G4 requested, not approved).

### Verification (2026-12-22)
- Fresh throwaway Postgres: all **33 migrations** applied, `seed.ts` succeeded, fresh backend `/health` 200 + seeded admin login 200; `migrate diff` only intentional ghost `User.weekCompleted` + unused enum types.
- Local backup/restore test: `pg_dump` → `psql` into throwaway DB, identical counts/digest, restore DB dropped.
- Reset script throwaway test: dry-run OK (no writes), missing-gate apply refused, apply archived 9 rows + 2 user snapshots (Payment 699 reconciled), reset fields cleared, identity digest unchanged, second apply idempotent no-op.
- Regression: backend `npm test` 98/98; `validate:content` 34 files 0 errors; `validate:challenges` 25 + workshop/lab 0 failures; frontend lint 0 errors, build 5.12s, `check:perf` pass, `check:design` pass.
- **No production access, backup, reset, migration or deploy performed.** Owner approval required for G2/G3/G4.

## [2026-12-22] — Performance budgets & asset optimization (P6-005)

### Added / Changed
- **Monaco editor slimmed + lazy-loaded:** implementation moved to `MonacoEditor.tsx` importing only `monaco-editor/editor/editor.api`, the 9 language definitions the app actually uses (C/C++, Python, JS, TS, HTML, CSS, SQL, Java, Markdown), a small set of editing contributions, and a single `editor.worker`. Removed the TS/CSS/HTML/JSON language-service workers (~9 MB raw), `toggleHighContrast` chunk (~1.2 MB) and unused language definitions → build assets 175 → 107, `dist/` **4.97 MB** total. `CodeEditor.tsx` is now a `React.lazy` boundary so Monaco loads only when an editor mounts.
- **Route splitting:** `LoginPage`, `ForgotPasswordPage`, `ResetPassword`, `Verify` lazy-loaded (consistent with the rest of the routes); initial entry chunk 146 KB → 113 KB raw.
- **Images:** new `public/logo-nav.webp` (96px, **7.0 KB** vs 210 KB `logo.png`) used by Navbar/NotFound with explicit width/height + async decode; certificate logo keeps original `logo.png` (width/height/async); signature images lazy-load.
- **Fetch-loop fix:** `useCodeDraft` returned a fresh object per render while ChallengeRunnerPage's effect depended on it, causing repeated `GET /challenges/:id`. Hook now memoized; ChallengeRunner/Lab/Workshop/CodePlayground depend on stable `load`/`save` callbacks.
- **Budget guard:** `frontend/scripts/check-performance-budget.mjs` (`npm run check:perf`) enforces gzip budgets and blocks Monaco from the initial critical path; documented in `docs/quality/PERFORMANCE-BUDGETS.md`. Vite `chunkSizeWarningLimit` set to 3000 with explanation.

### Verification (2026-12-22)
- `npm run build` → success (4.99s); `npm run check:perf` → **pass**: initial JS **160.3 KB gz**, CSS **26.6 KB gz**, total **186.8 KB gz**; largest non-Monaco route chunk AdminDashboard 46.8 KB gz; lazy Monaco **854.6 KB gz** (editor.api 692.6); `logo-nav.webp` 7.0 KB; dist **4.97 MB / 107 files**.
- Production preview network check on `/`: 12 JS/CSS requests, **0 Monaco requests** on initial Home; lazy Monaco probe on `/challenges/1` (stubbed API): editor mounted (~2.0 s incl. lazy load), seed code rendered, no errors, single API fetch (loop gone).
- `npm run lint` → 0 errors (8 pre-existing warnings); `npm run check:design` → pass.
- Lighthouse CLI not installed locally — build-output budget script + Playwright network probes used; run Lighthouse mobile on production at release gate.

## [2026-12-22] — Theme system polish: pre-paint + system preference (P6-004)

### Added / Changed
- **Pre-paint theme script (`frontend/index.html`):** synchronous inline script in `<head>` runs before the stylesheet loads — explicit `localStorage.theme` wins, otherwise OS `prefers-color-scheme` decides (dark fallback). Applies `.light`/`.dark` on `<html>`, `color-scheme`, and `meta[name="theme-color"]` (`#0A0A23` dark / `#F5F6F7` light) before first paint → no flash of the wrong theme.
- **ThemeContext (`frontend/src/context/ThemeContext.tsx`):** initializes from the pre-paint class (no mismatch), defaults to system preference, listens to live `prefers-color-scheme` changes while no explicit preference is saved, syncs across tabs via `storage` events, persists `localStorage.theme` only on explicit user toggle (toggle overrides OS until changed back), and updates `color-scheme` + theme-color meta on every change.
- **Docs:** `DESIGN-SYSTEM.md` theme-resolution contract updated.

### Verification (2026-12-22)
- Playwright pre-paint test against production `dist` preview with the JS bundle blocked (CSS only): system=light → `.light`, `color-scheme: light`, body bg `rgb(245,246,247)`, meta `#F5F6F7`; system=dark → `.dark`, `rgb(10,10,35)`, meta `#0A0A23`; saved `theme=light` overrides system=dark **before app JS runs**.
- Full app probe (dev): system=light default with no saved key; live `emulateMedia` light→dark→light follows when unsaved; toggle → dark persists + meta updates; system change ignored after explicit choice; reload keeps saved dark under system=light; toggle back → light persists.
- **11/11 PASS**; `npm run lint` 0 errors (8 pre-existing warnings); `npm run build` success (19.63s); `npm run check:design` pass.
- No backend/DB/API/migration changes.

## [2026-12-22] — Accessibility remediation (P6-003)

### Added / Changed
- **Skip link + landmarks (`App.tsx`):** "Skip to main content" is the first focusable element, visible on focus (gold pill, z above toasts), jumps to `<main id="main-content" tabIndex={-1}>`; navbar and footer remain `nav`/`footer` landmarks.
- **Buttons:** explicit `type="button"` added to 264 previously untyped buttons across 48 page/component files (plus `FloatingSupportWidget`'s `motion.button`); existing `type="submit"` forms untouched.
- **Form labels:** bound Contact form labels (`htmlFor`/`id`) and PayPage coupon input label; `Input`/`Select` atoms now emit an `aria-label` fallback when rendered without a `label`; raw inputs/selects/textareas across admin panels and forms received `aria-label` derived from their adjacent label text or placeholder (34 files).
- **Headings:** added missing page `<h1>`s — Forgot/Reset Password (h2→h1), Verify email-verification branch (sr-only), Certificate + Internship Certificate (sr-only in loading/error/main branches), CourseDetail loading branch, PracticeArena loading/empty states.
- **Focus traps:** Navbar mobile drawer is now a modal dialog (`role="dialog"`, `aria-modal`, `aria-label`, `aria-controls`), moves focus into the panel on open, traps Tab/Shift+Tab, and restores focus to the hamburger on close; Diwali offer popup traps focus inside, keeps body scroll locked, closes on Escape and restores previous focus; `Card` is keyboard operable (`role=button`, `tabIndex=0`, Enter/Space) when given `onClick`.
- **Timer:** `QuizHeader` timer now exposes `role="timer"` with an accessible label (FinalExam timer already had timer semantics).

### Verification (2026-12-22)
- Custom Playwright DOM/keyboard audit across **29 routes** (17 public + 12 auth with stubbed API) checking main landmark, skip link, single `h1`, accessible names for buttons/links, labels for inputs/selects/textareas, img alt, duplicate ids, untyped buttons, positive tabindex → **`SUMMARY routes-with-issues public=0 auth=0`**.
- Keyboard probe: first Tab lands on `Skip to main content` → Enter moves focus to `main#main-content`; mobile drawer opens with focus inside, 25 Tab presses never escape, Escape closes and restores focus to `Open menu`; Diwali popup focus trap + Escape verified.
- `npm run lint` → 0 errors (8 pre-existing warnings); `npm run build` → success (12.98s); `npm run check:design` → pass.
- Note: `axe-core` CLI is not installed in this workspace — equivalent DOM/keyboard checks were run via Playwright; a full axe CLI sweep + manual screen-reader pass is recommended before release.
- No backend/DB/API/migration changes; no visual/template regressions.

## [2026-12-22] — fCC-style visual redesign, slice 2 (P6-006)

### Added / Changed
- **Remaining screens tokenized (theme-safe light/dark pairs):** batch-migrated legacy `bg-white dark:bg-slate-900*`, `border-slate-200 dark:border-slate-800`, `text-slate-900 dark:text-white`, muted text and divide classes to `bg-nx-surface` / `border-nx-border` / `text-nx-text*` across 60+ page and component files (Dashboard, CourseDetail, Quiz, FinalExam, PracticeArena, challenges, workshops/labs, learning paths, forum, profile, settings, notifications, verify, pay/certificate pages, admin panels).
- **Sentence-case UI:** removed legacy ALL-CAPS/italic heading and button styling across headings and inline controls; headings now bold/extrabold sentence case, micro eyebrows stay small uppercase labels.
- **Gold primary actions:** inline cyan/indigo/blue/emerald CTA gradients and buttons across the app converted to the shared gold accent (`bg-nx-accent` / `hover:bg-nx-accent-strong` / `text-nx-on-accent`), matching Home/Courses/Login; dashboard Resume CTA, final-exam start/submit, course-detail CTAs, forum/notifications/profile actions, internship CTA.
- **Learning flow polish:** Dashboard "continue learning" banner uses navy surface + gold border/progress/button; Quiz answer selection uses gold highlight and gold progress bar; Final Exam start/submit and result actions use gold primary; Learning Paths and Path Detail use token cards/chips/links; Forgot/Reset password pages use the same centered navy card style as Login; Verify uses token surfaces + gold verify button; Internship hero uses gold highlight.
- **Navbar logged-in fit:** profile name label now shows only at 2xl (avatar-only at 1280–1535) so workspace shortcuts never clip at 1440.
- **No functional/API/DB changes**; certificate template/print untouched.

### Verification (2026-12-22)
- `cd frontend && npm run check:design` → pass (24 tokens × 2 themes, 36 AA pairings).
- `npm run lint` → 0 errors (8 pre-existing warnings); `npm run build` → success (12.20s).
- Playwright auth-route responsive audit (12 protected routes × 7 widths 360–1440, stubbed API): **84/84 PASS**, `public failures=0 auth failures=0`.
- Playwright key-page probe for `/`, `/courses`, `/login`, `/register` × 360–1440 → `fails=0`; dark/light screenshots inspected (Dashboard, Learning Paths, Verify, Final Exam, Internship, Settings, Home, Courses, Login/Register).
- No backend/DB/API/migration changes; EduNexus logo/name and certificate template untouched; no fCC assets/copy.

## [2026-12-22] — fCC-style visual redesign, slice 1 (P6-006)

Owner instruction: website should look like freeCodeCamp's design language (dark navy + gold, learning-first layout) while keeping EduNexus branding, logo, original content and code (no fCC assets/copy).

### Added / Changed
- **Design tokens (`frontend/src/index.css`):** palette switched to fCC-inspired navy/gold — dark `bg #0A0A23`, `surface #1B1B32`, `raised #2A2A40`, `border #3B3B4F`, gold `#F1BE32`, blue signal `#99C9FF`, green `#ACD157`, red `#FF7B72`; light palette white/grey with dark-gold text accent. Added `--nx-accent` (fill gold), `--nx-accent-strong`, `--nx-on-accent` tokens. Tightened radius scale (`rounded-nx-control` 6px, `card` 8px, `panel` 12px, `dialog` 16px; legacy `rounded-lg/xl/2xl/3xl` reduced).
- **Legacy palette remap:** Tailwind `slate` scale remapped to fCC navy tones; `amber/yellow` → gold; `blue/indigo/cyan/sky` → fCC blue; `emerald/green` → fCC green; `red/rose` → fCC red/coral; purple/violet/teal/orange tuned. Existing screens automatically pick up the new design language; new UI uses `nx-*` tokens.
- **Shared primitives:** `Button` primary/accent now gold CTAs with dark text, sentence-case sizing; CourseCard catalog variant redesigned (flat navy card, category → title → description → meta chips → "Free to learn" + gold View Course CTA, dark-pill Featured/Coming Soon overlays).
- **Navbar:** navy bar with gold-accented logo lockup, sentence-case links, gold active state, token-driven dropdowns/profile menu/mobile drawer.
- **Footer/App shell:** token-driven navy shell and a simpler learning-focused footer.
- **Home (`pages/Home.tsx`) rewritten:** fCC-style hero ("Learn to code. Build real projects. Get certified.") with gold CTA, original code panel, real-DB stats strip, why-EduNexus grid, featured courses from catalog, category browser, learning paths, how-it-works steps, public verification band and final CTA. Removed the duplicate inline login form, mock leaderboard/achievers and "Desktop Recommended" banner.
- **Login/Register (`pages/LoginPage.tsx`) rewritten:** clean centered auth card on navy, gold primary button, token inputs/password checklist, no particle canvas; same auth payload/flow/referral handling preserved.
- **Courses (`pages/CoursesPage.tsx`) restyled:** "Browse our free courses" fCC-style catalog with gold active chips, token search bar, skeletons, empty/error states and redesigned cards.
- **Design docs/guard:** `docs/design/DESIGN-SYSTEM.md` updated to the navy/gold tokens, accent token rules, radii; `check-design-system.mjs` now validates 24 tokens × 2 themes and 36 AA contrast pairings.

### Verification (2026-12-22)
- `cd frontend && npm run check:design` → pass (24 tokens × 2 themes, 4 radii, 11 primitives, 36 AA pairings).
- `npm run lint` → 0 errors (8 pre-existing warnings); `npm run build` → success (12.60s).
- Playwright key-page probe: `/`, `/courses`, `/login`, `/register` × widths 360/390/480/768/1024/1280/1440 → `fails=0` (page overflow 0, no unclipped off-viewport elements, single `<h1>`); visual screenshots inspected in dark and light themes; Home background `rgb(10,10,35)`.
- No backend/DB/API/migration changes; EduNexus logo/name/certificate template untouched; no fCC assets or copy added.

## [2026-12-22] — Responsive sweep 360–1440 (P6-002)

### Added / Changed
- **Navbar (`Navbar.tsx`):** desktop navigation, profile name, auth actions and mobile-drawer breakpoint moved from `lg` to `xl` (1280px). At 1024px the desktop bar previously extended past the viewport and was clipped by the overflow guard; below 1280 the hamburger drawer now carries every link (verified 11/11 links in viewport).
- **PayPage (`PayPage.tsx`):** QR box padding scales down on phones and the QR SVG is width-capped (`max-w-full`, auto height), so the payment QR stays inside the card at 360px and narrower; payment summary line wraps (`break-words`).
- **Admin tables:** `AdminPaymentTable` gets `min-w-[900px]` + action cell changed from `flex` on `<td>` to an inner wrapping flex container; `AdminCandidatesTable` `min-w-[980px]`; `AdminMessagesTable` `min-w-[720px]`; AdminDashboard referral tables `min-w-[840px]` / `min-w-[600px]` — they now scroll inside their existing `overflow-x-auto` wrappers instead of squeezing columns unreadable.
- **Admin CMS (`AdminDashboard.tsx`):** course-console header and module accordion headers wrap (`flex-wrap` / stacked on mobile, `min-w-0`, wrapping action clusters) so the Add Topic / Add Quiz / Delete controls are no longer clipped at ≤480px.
- **Auth forms:** register/reset password complexity checklists stack to one column below 380px.
- **CourseDetail:** sidebar width changed to `md:w-1/3 lg:w-1/4 xl:w-1/3` so module sidebar titles are not truncated at 768–1023px.
- **SkillRadar:** SVG gains `viewBox`, fluid width (`w-full max-w-[220px] h-auto`) and `role="img"` + aria-label.
- **Certificates (course + internship):** action row wraps; on narrow screens the fixed-proportion A4 preview stays at its design width inside a **screen-only** local horizontal scroll wrapper (`overflow-x-auto`), left-aligned so the full certificate is reachable. Print CSS, template markup/artwork and PDF output are unchanged.

### Verification (2026-12-22)
- Playwright local audit (dev server + local Postgres/backend, stubbed API for auth-only routes): **31 routes × 7 widths (360/390/480/768/1024/1280/1440) → public 133/133 + auth 84/84 PASS**, `SUMMARY public failures=0 auth failures=0` (page horizontal overflow = 0, no unclipped visible element outside viewport, navbar mode correct).
- Certificate probe at 360/768/1440: page overflow 0; at 360 wrapper `clientWidth 328 / scrollWidth 860` (fully pannable); download/print buttons remain inside viewport at all widths.
- Navbar probe: hamburger visible and all 11 drawer links in viewport at 360/768/1024; desktop nav visible at 1280/1440 with overflow 0.
- `cd frontend && npm run lint` → 0 errors (8 pre-existing warnings); `npm run build` → success (41.57s).
- No backend/DB/API/migration changes; no production/git changes. Local dev servers were used for testing only.

## [2026-12-21] — Nexus Learning OS design tokens + original design system (P6-001)

### Added / Changed
- **Design tokens (`frontend/src/index.css`):** original EduNexus "Nexus Learning OS" palette as runtime `--nx-*` custom properties — dark default on `:root`, light override on `:root.light` (driven by ThemeContext) — with `color-scheme` per theme. 21 semantic tokens (bg/surface/raised, border/border-strong, text/text-muted/text-subtle, primary/primary-strong/on-primary, signal, success/warning/danger/gold + on-* pairs, focus) plus 4 radius tokens exposed through `@theme inline` (`bg-nx-surface`, `text-nx-text-muted`, `border-nx-border`, `ring-nx-focus`, `rounded-nx-card`, `rounded-nx-dialog`, …). Light `text-subtle` set to `#5F6F86` (architecture doc's `#64748B` missed 4.5:1 on the light bg). Retired the dead #77 semantic tokens; global `:focus-visible` ring and `body` now use tokens.
- **Original identity cleanup:** removed the Google Fonts request and Lato/"freeCodeCamp-style typeface" comment from `frontend/index.html` (Inter/system-ui + JetBrains Mono/ui-monospace stack declared in CSS, no third-party font request); replaced fCC-style comments in `ProgressMap.tsx`, `ExamResultsModal.tsx`, `PeerSolutionsModal.tsx`. No logo/seal/certificate changes.
- **Primitives migrated to tokens:** `Button` (all 6 variants), `Card` (flat surface + border, 12px radius), `Badge`, `Input`, `Select`, `ConfirmDialog` (plus `type="button"`), `EmptyState`, `ErrorState`, `Skeleton`, `Spinner`, `RetryButton` — consistent dark/light without relying on `!important` overrides.
- **Documentation:** `docs/design/DESIGN-SYSTEM.md` — token tables, typography scale, spacing/radii/elevation, motion policy, component contracts, a11y/responsive baseline, guardrails and legacy-debt list.
- **Guard script:** `frontend/scripts/check-design-system.mjs` (`npm run check:design`) verifies required tokens in both themes, Tailwind bridge, primitive token usage, WCAG AA contrast (34 pairings) and absence of fCC/Lato/Google-Fonts/dead-token artifacts.

### Verification (2026-12-21)
- `cd frontend && npm run check:design` → pass (21 tokens × 2 themes, 4 radii, 11 primitives, 34 AA pairings, no fCC/Lato artifacts).
- `cd frontend && npm run lint` → 0 errors (8 pre-existing warnings); `npm run build` → success (31.45s); generated CSS verified to include `bg-nx-surface`, `text-nx-text-muted`, `rounded-nx-card`, `ring-nx-focus/60` and `.light` token overrides.
- No backend/DB/API changes; no migration; no production/git changes. Browser visual QA + full legacy-screen migration remain for later Phase 6 tasks.

## [2026-12-21] — Internship alignment + admin program CRUD (P5-005)

### Added / Changed
- **Schema (additive):** `Internship.applicationId` (UNIQUE, FK → `InternshipApplication`, ON DELETE SET NULL) + `Internship.programId` (FK → `InternshipProgram`, ON DELETE SET NULL); migration `backend/prisma/migrations/20261221400000_internship_alignment/migration.sql` (not applied).
- **Pure rules (`backend/src/lib/internshipRules.ts`):** program payload validation/normalization (slug derived from title, mode canonicalization, lengths), record validation (owner required, required fields, date validity + end ≥ start, status enum, optional text limits, `certificateEligible` only when COMPLETED), certificate readiness gate, application→record mapping (`SELECTED`, domain humanized from category slug with acronyms), program delete guard.
- **Admin program CRUD:** `GET/POST/PUT/DELETE /api/internship/admin/programs[/:id]` (auth+admin, audit-logged) — list includes open+closed with application/internship counts; delete blocked (409) when history exists (close instead); slug conflicts → 409.
- **Record validation:** `POST /api/internships` and `PUT /api/internships/:id` now Zod-validated; service validates against merged state (date range, eligibility requires COMPLETED) and returns 404 for unknown owner instead of raw FK error.
- **Application alignment:** `PATCH /api/internship/admin/applications/:id/status` → `APPROVED` idempotently creates one linked `Internship` record (`programTitle`, `domain`, `role: Intern`, `duration` from program) via `applicationId` unique key.
- **Certificate flow alignment:** readiness gate shared by service; issuing an internship certificate notifies the student (in-app + fail-safe email, dedupeKey); public verify adds `credentialId` + `issuedAt` (additive); new server-rendered internship PDF `GET /api/certificate/internship/:internshipId/pdf` (owner-or-admin, QR verification URL).
- **Frontend:** Admin → Internships gains **Applications / Programs** sub-tabs (`AdminInternshipProgramsPanel`: list/create/edit/close-reopen/delete-unused with counts); Internship Certificate page adds **Download PDF Certificate** button.

### Verification (2026-12-21)
- `cd backend && npm test` → 98 pass / 0 fail (6 new internship rule tests + internship PDF test).
- `cd backend && npm run build` → clean; `prisma validate` → valid; client regenerated.
- `cd frontend && npm run lint` → 0 errors (8 pre-existing warnings); `npm run build` → success.
- Migration not applied to any DB; no production/git changes. Browser QA of Programs UI + internship PDF pending.

## [2026-12-21] — Single shared Admin account enforcement (P5-004)

### Added / Changed
- **Role policy guards (`adminAccountRules.ts`):**
  - No account can be promoted to ADMIN (`PUT /api/auth/admin/users/:userId` rejects promotion); admin role no-op allowed; ADMIN cannot be demoted (self or by others); only USER is assignable.
  - Shared admin cannot be deleted (`deleteUser` guard + existing self-deletion block).
  - Registration remains USER-only (no public admin registration); seed requires ADMIN_EMAIL/ADMIN_PASSWORD env (no hardcoded defaults).
- **Admin account endpoints:** `GET /api/admin/account` (admin id/email/name, adminCount, isSingleAdmin, warning if >1 admins), `POST /api/admin/account/password` (current-password verify + password policy, rate-limited 5/5min).
- **Consolidation script:** `backend/scripts/enforce_single_admin.ts` (`npm run admin:enforce-single`) — dry-run default; lists ADMIN rows and proposes demoting extras (keeps ADMIN_EMAIL or earliest id); `--apply` requires owner approval; never deletes accounts.
- **Frontend:** `AdminAccountPanel` in Admin Overview — single-admin status badge, admin details, change-password form, multi-admin warning.

### Verification (2026-12-21)
- `cd backend && npm test` → 91 pass / 0 fail (3 new admin account rule tests).
- `cd backend && npm run build` → clean; `cd frontend && npm run lint` → 0 errors; `npm run build` → success.
- No migration needed for this task. Consolidation script not run (owner-gated). Shared-session limitation documented in audit logs (IP/device/timestamp recorded, individual colleague attribution not provable).

## [2026-12-21] — Unified Admin Panel modules, audit logs & broadcast (P5-003)

### Added
- **Schema (additive):** `AdminAuditLog` (adminId, action, targetType/targetId, metadata, ip, userAgent, createdAt) + indexes; migration `backend/prisma/migrations/20261221380000_admin_audit_log/migration.sql`.
- **Audit logging:** `auditLogService` + global `adminAuditMiddleware` records every mutating request by an authenticated ADMIN (action, route, status code, admin id, IP, device) without capturing request bodies; `GET /api/admin/audit-logs?page&limit&action`.
- **Overview API/UI:** `GET /api/admin/overview` (platform totals across users/courses/lessons/quizzes/challenges/exams/practice/payments/certs/assignments/projects/internships/reports/coupons/notifications/audit) + `AdminOverviewPanel`.
- **Practice Arena admin CRUD:** `GET/POST/PUT/DELETE /api/practice/admin/questions[/:id]` (validation: 4 options + answer match) + `AdminPracticePanel` (search/pagination/create/edit/delete).
- **Coupons admin CRUD:** `GET/POST/PUT/DELETE /api/payments/admin/coupons[/:id]` (FLAT/PERCENT capped 50%, max redemptions, validity window; delete blocked with redemptions → deactivate) + `AdminCouponsPanel`.
- **Notifications broadcast:** `POST /api/notifications/admin/broadcast` (in-app all students, optional email respecting preferences) + `AdminNotificationsPanel`.
- **Admin tabs expanded:** Overview; Operations (Review Queue, Assignments, Projects, Internships, Internship Records); Catalog (Courses · Lessons · Quizzes CMS, Learning Paths, Final Exams, Coding Challenges, Practice Arena, Payments & Certificates, Coupons); Community (Students, Referrals, Contact Messages, Forum, Notifications); Insights (Analytics, Audit Logs, Contact Settings).

### Verification (2026-12-21)
- `cd backend && npm test` → 88 pass / 0 fail; `npm run build` → clean.
- `cd frontend && npm run lint` → 0 errors; `npm run build` → success.
- Migration not applied. Single shared admin enforcement (P5-004) and internship program CRUD (P5-005) remain.

## [2026-12-21] — New certificate issuance, PDF download & QR verification (P5-002)

### Added / Changed
- **Schema (additive):** `CertificateRecord.version` (`v1` legacy default | `v2` new) + `issuedAt DateTime?`; `Course.certificateTitle String?` (dynamic certificate display name). Migration `backend/prisma/migrations/20261221360000_certificate_v2_issuance/migration.sql`.
- **Issuance:** `CertificateService.issueForVerifiedPayment(paymentId)` — only for VERIFIED CERTIFICATE-purpose payments; re-checks eligibility; idempotent (returns existing training record); creates `v2` record with random unique credential ID, `verificationStatus: VERIFIED`, `verifiedAt`, `issuedAt`, dynamic course title; notifies student (in-app + email, deduped).
- **Admin payment verify → issuance:** `adminVerifyPayment` triggers issuance after verification and returns the certificate in the admin response; failure is logged without breaking payment verification.
- **Student certificate page:** `generateCertificate` ensures a v2 VERIFIED record for verified certificate payments; legacy records keep their original status/name behavior; includes `version`/`issuedAt`/`verificationCode`.
- **PDF download:** `certificatePdfService.ts` (pdfkit + qrcode) generates landscape A4 certificate PDF with border, name, course, grade, date, credential ID, QR code and verification URL; new `GET /api/certificate/:courseId/pdf` (auth) streams PDF attachment. Certificate page adds “Download PDF Certificate” button (reuses Print button).
- **Public QR verify:** v2 credentials return minimal data only — `credentialId, candidateName, courseId, courseName, issuedAt/completionDate, verified, auditStatus, accreditationRegistry` (no fatherName/collegeName/branchName/grade). Legacy v1 verification path unchanged (old credentials remain verifiable per SD-015). Verify page hides optional legacy fields when absent.
- **Tests:** `certificatePdf.test.ts` (valid PDF buffer, %PDF header).

### Verification (2026-12-21)
- `cd backend && npm test` → 88 pass / 0 fail.
- `cd backend && npm run build` → clean; `cd frontend && npm run lint` → 0 errors; `npm run build` → success.
- Migration not applied; PDF visual QA and end-to-end browser journey pending.

## [2026-12-21] — Certificate-only payment orders + admin verification (P5-001)

### Added / Changed
- **Schema (additive):** `Payment.purpose` (`COURSE` legacy default | `CERTIFICATE`) + `Payment.eligibilitySnapshot Json?` + index `(userId, courseId, purpose, status)`; `Course.certificateFee Int?` (fallback to legacy `price`). Migration `backend/prisma/migrations/20261221340000_certificate_only_payments/migration.sql`.
- **Rules:** `certificatePaymentRules.ts` — `CERTIFICATE_PAYMENT_PURPOSE`, `getCertificateFee`, `isCertificatePayment`, `legacyPaymentRejection`.
- **Payment service:**
  - `createOrder` now requires **certificate eligibility** (learning + quizzes + final exam; no payment input), derives fee from `Course.certificateFee ?? price`, creates `purpose: CERTIFICATE` order with eligibility snapshot; blocks existing VERIFIED/PENDING certificate orders; coupon quote uses certificate fee.
  - `submitPaymentForVerification` rejects legacy COURSE orders.
  - `adminVerifyPayment` rejects legacy COURSE orders, re-checks eligibility at verification time (409 if lost), keeps monotonic state transitions + transactional coupon consume, and **no longer creates Enrollment** (payments never unlock learning).
  - `getPaymentStatus`/`getPendingPaymentStatus` filter to CERTIFICATE purpose — old VERIFIED course payments no longer count.
- **Certificate service:** non-admin certificate generation now requires a VERIFIED **CERTIFICATE-purpose** payment in addition to eligibility (legacy payments ignored); stored VERIFIED legacy certificates remain publicly verifiable as before.
- **API:** `GET /api/payments/status/:courseId` now returns `purpose`, `certificateFee`, `eligible`, and `eligibility` details.
- **Frontend PayPage:** certificate-only UX — eligibility gate screen listing missing requirements, certificate fee display, updated copy (“Learning is free · Payment only for certificate issuance”).
- **Tests:** `certificatePaymentRules.test.ts` (2 tests).

### Verification (2026-12-21)
- `cd backend && npm test` → 87 pass / 0 fail.
- `cd backend && npm run build` → clean; `cd frontend && npm run lint` → 0 errors; `npm run build` → success.
- Migration not applied. Explicit new certificate issuance/download/QR flow is P5-002; old certificates remain verifiable per SD-015.

## [2026-12-21] — Achievements, heatmap, timeline & analytics (P4-007)

### Added
- **Analytics rules/service/routes (`/api/analytics`):**
  - `GET /me/summary` — total XP, streak, quiz attempts/passed/average, challenges, practice attempts, final exams passed, certificates, active days.
  - `GET /me/heatmap?days=180` — continuous UTC daily heatmap from all active student activity tables (quiz/challenge/practice/topic/workshop/final exam/assignments/projects/certificates) + daily XP from `PointLedger`.
  - `GET /me/timeline?limit=20` — unified recent events with links.
  - `GET /me/achievements` — 12 rule-based achievements with earned state/progress caps + existing badges + points.
  - `GET /admin/timeseries?days=30` (admin) — daily users/payments/certificates/quizzes/finalExams/assignments/projects + totals (7/30/90 day selectable).
  - Pure `analyticsRules.ts` (`buildHeatmap`, `computeAchievements`, `buildTimeseries`).
- **Frontend:**
  - `ProfileActivity.tsx` on `/profile`: summary tiles, 180-day activity heatmap with tooltips/legend, achievements grid with progress bars + badges, recent timeline list.
  - `AdminActivityTable.tsx` on Admin Analytics tab: range selector, totals tiles, daily activity table.
- **Tests:** `analyticsRules.test.ts` (3 tests: heatmap fill/xp, achievement thresholds/progress cap, timeseries aggregation).

### Verification (2026-12-21)
- `cd backend && npm test` → 85 pass / 0 fail.
- `cd backend && npm run build` → clean; `cd frontend && npm run lint` → 0 errors; `npm run build` → success.
- No schema change needed — activity is derived from existing records (post-reset old history absent automatically).

## [2026-12-21] — Global search API + search palette (P4-006)

### Added
- **Backend:** `searchRules.ts` (trim/collapse/max 100, min 2 chars); `searchService.ts` `searchAll(query, db)` searching in parallel:
  - Courses (published only; title/shortTitle/description/shortDescription/tags; category name)
  - Learning paths (published)
  - Topics/lessons (published course only; title; returns module week + course id/slug/title)
  - Challenges (published; title/description; returns type/course title)
  - Forum discussions (non-hidden; title/content)
  - `GET /api/search?q=` (auth, rate-limited 30/min).
- **Frontend:** `SearchPalette.tsx` in Navbar — search button + global Ctrl/Cmd+K shortcut, debounced query, grouped results (Courses / Learning Paths / Lessons / Challenges / Forum), keyboard ↑/↓/Enter/Escape, click-outside close, body scroll lock, accessible dialog/listbox roles.
- **Tests:** `searchService.test.ts` (3 tests: query normalization, short-query no DB call, visibility filters + grouped shaping).

### Verification (2026-12-21)
- `cd backend && npm test` → 82 pass / 0 fail.
- `cd backend && npm run build` → clean; `cd frontend && npm run lint` → 0 errors; `npm run build` → success.
- Note: search uses case-insensitive substring queries; Postgres trigram/FTS indexes for scale are a P4-006 optimization follow-up.

## [2026-12-21] — Profile, settings, avatar & password change (P4-005)

### Added
- **Schema (additive):** `User.avatarUploadId String?`, `User.emailNotificationsEnabled Boolean @default(true)`; migration `backend/prisma/migrations/20261221320000_profile_settings/migration.sql`.
- **Backend (`/api/profile`):**
  - `GET /api/profile/me` — safe profile fields (no password/tokens).
  - `PATCH /api/profile/me` — updates name/father/college/branch/bio, avatarUploadId (owner + image MIME checked; sets `avatarUrl=/api/profile/avatar/:userId?v=...`), emailNotificationsEnabled; pure validation in `profileRules.ts`.
  - `POST /api/profile/change-password` — verifies current bcrypt hash, enforces 8+ chars with upper/lower/digit/special, stores new bcrypt hash; rate-limited 5/5min.
  - `GET /api/profile/avatar/:userId` — public inline avatar image only when the user owns that image upload (nosniff, cache 60s); other files stay private.
  - Notification service now respects `emailNotificationsEnabled=false` (in-app still created, emailStatus NOT_SENT).
- **Frontend:** `/profile` page (avatar upload/remove with preview, profile form, XP/badges summary), `/settings` page (email notification toggle, change password form with validation). Navbar shows uploaded avatar image (desktop + mobile drawer) and adds My Profile / Settings links.

### Verification (2026-12-21)
- `cd backend && npm test` → 79 pass / 0 fail (3 profile rule tests + notification pref test added).
- `cd backend && npm run build` → clean; `cd frontend && npm run lint` → 0 errors; `npm run build` → success.
- Migration not applied; existing sessions remain valid after password change until token revocation work (P1-008).

## [2026-12-21] — Notifications system + email triggers (P4-004)

### Added
- **Schema (additive):** `Notification` model (`userId, type, title, message, link, payload, dedupeKey unique per user, emailStatus, readAt, createdAt`); migration `backend/prisma/migrations/20261221300000_add_notifications/migration.sql`.
- **Service (`notificationService.ts`):** `createNotification` (in-app row + optional SMTP email, email never throws, records SENT/FAILED/NOT_CONFIGURED/NOT_SENT), `notify` fire-and-forget, `listNotifications` (pagination/unread filter/count), `getUnreadCount`, `markNotificationRead`, `markAllNotificationsRead`, `deleteNotification`; per-user `dedupeKey` idempotency (duplicate returns existing, no duplicate email).
- **API:** `GET /api/notifications`, `GET /unread-count`, `POST /read-all`, `POST /:id/read`, `DELETE /:id` (all auth, user-scoped).
- **Event triggers:**
  - Payment verified / failed → in-app + email (`paymentService`).
  - Assignment / project reviewed (status, marks, feedback) → in-app + email.
  - Certificate verified / unverified → in-app + email (deduped).
  - Final exam result → in-app.
  - Forum reply to own thread → in-app (no email).
  - Internship application response → in-app (existing dedicated email unchanged).
- **Dashboard:** `GET /api/dashboard/summary` now returns real recent notifications instead of placeholder empty list.
- **Frontend:** `NotificationBell` in Navbar (unread badge polling, dropdown recent list, mark item/all read, View all); `/notifications` page (`Notifications.tsx`) with unread filter, pagination, mark read, delete; Dashboard notifications widget shows title/message/Open link.

### Verification (2026-12-21)
- `cd backend && npm test` → 75 pass / 0 fail (3 notification service tests: email success, failure-safe, dedupe).
- `cd backend && npm run build` → clean; `cd frontend && npm run lint` → 0 errors; `npm run build` → success.
- Migration not applied; production SMTP config remains owner-gated (fail-safe status recorded when unconfigured).

## [2026-12-21] — Forum pages, moderation & reports (P4-003)

### Added
- **Schema (additive):** `Discussion.isPinned/isLocked/isHidden` + courseId index; `ForumComment.isStaffAnswer/isHidden`; `ForumReport` model (postId/commentId/reporterId/reason/status OPEN|RESOLVED|DISMISSED/resolvedAt/resolvedBy, cascade relations). Migration `backend/prisma/migrations/20261221280000_forum_moderation/migration.sql`.
- **Backend routes (`/api/forum`):**
  - List excludes hidden posts/comments for non-admins, pinned-first ordering, pagination/search retained; admin `includeHidden=true`.
  - Thread GET hides hidden posts/comments from non-admins.
  - Rate-limited create post / comment; length validation via `forumRules.ts` (title 200, content 10000, comment 5000, reason 500).
  - `PATCH /:postId` edit own post; `PATCH /:postId/moderate` admin pin/lock/hide.
  - `PATCH /comment/:commentId` edit own comment; `PATCH /comment/:commentId/moderate` admin staff-answer/hide.
  - Locked threads reject non-admin replies.
  - `POST /report` (postId XOR commentId, reason) with duplicate OPEN-report guard.
  - Admin: `GET /admin/reports?status=`, `PATCH /admin/reports/:id` (resolve/dismiss/reopen).
- **Frontend:**
  - `/forum` (`Forum.tsx`): search, pagination, create discussion with optional course, pinned/locked badges, comment counts.
  - `/forum/:postId` (`ForumThread.tsx`): post + replies, staff-answer badges, reply box, report reason form, delete own post/comment, admin pin/lock/hide/staff-answer controls.
  - Admin tab **Forum** (`AdminForumPanel.tsx`): posts moderation list + report queue with Resolve/Dismiss and Hide Post/Comment.
  - Navbar Forum links (desktop/mobile).

### Verification (2026-12-21)
- `cd backend && npm test` → 72 pass / 0 fail (3 new forum rule tests).
- `cd backend && npm run build` → clean; `cd frontend && npm run lint` → 0 errors; `npm run build` → success.
- Migration not applied; notification emit on replies deferred to P4-004.

## [2026-12-21] — Assignments & projects workflow (P4-002)

### Added
- **Schema (additive):** `AssignmentBrief`, `ProjectBrief` (title, instructions, rubric, maxMarks, isPublished; unique per course/week and per course); `AssignmentSubmissionAttempt`, `ProjectSubmissionAttempt` history tables; `marks`, `evaluatedAt`, `evaluatedBy` on both submission models. Migration `backend/prisma/migrations/20261221260000_assignment_project_workflow/migration.sql`.
- **APIs:**
  - Student: `GET /api/assignments/briefs/:courseId`, `GET /api/projects/brief/:courseId`; submit accepts optional `note` and appends an attempt snapshot inside a transaction; resubmission resets status/feedback/marks; history included in status and via `GET /api/assignments/:id/history` + `GET /api/projects/:id/history` (owner/admin).
  - Admin: `PUT/DELETE /api/assignments/admin/briefs/:courseId/:weekNumber`, `PUT/DELETE /api/projects/admin/brief/:courseId`; evaluate accepts optional `marks` validated against brief `maxMarks` (default 100), persists `marks`, `feedback`, `evaluatedAt`, `evaluatedBy`; XP award stays first-approval-only via pointsService.
  - Pure validation `workflowRules.ts` (marks integer/range, note sanitize/cap 2000, brief normalization).
- **Frontend:**
  - CourseDetail: assignment briefs per week + project brief card; marks, attempt counts, reviewer feedback shown; “Resubmit” button; assignment upload includes optional reviewer note.
  - Admin Review Queue: per-row Marks + Feedback inputs passed to evaluate; evaluated rows show marks/feedback.

### Verification (2026-12-21)
- `cd backend && npm test` → 69 pass / 0 fail (3 new workflow rule tests).
- `cd backend && npm run build` → clean; `cd frontend && npm run lint` → 0 errors; `npm run build` → success.
- Migration not applied; admin UI for authoring briefs (APIs ready) and admin brief UI pending.

## [2026-12-21] — Secure upload storage (P4-001)

### Added
- **Schema (additive):** `UploadedFile` model (`id uuid, ownerId, originalName, storedName unique, mimeType, size, createdAt`, owner relation); migration `backend/prisma/migrations/20261221240000_uploaded_files/migration.sql`.
- **Upload rules/service/routes:** `uploadRules.ts` (10MB default via `UPLOAD_MAX_BYTES`, extension + MIME allow-list, non-ASCII/path sanitization, path containment); `uploadService.ts` (local disk under `UPLOAD_DIR` or `<cwd>/uploads`, random UUID stored names, mode 0600, rollback on DB failure); `routes/upload.ts`:
  - `POST /api/uploads` (auth, rate-limited 10/min, multer memory storage, field `file`, 1 file, size limit) → metadata + `/api/uploads/:id` URL.
  - `GET /api/uploads/:id` (auth, owner-or-admin only) → attachment download with `application/octet-stream`, `X-Content-Type-Options: nosniff`, `Cache-Control: private, no-store`.
- **Assignments/projects:** assignment submit accepts `uploadId` (owner-checked) instead of URL/mock; project submit accepts optional `reportUploadId`; `/uploads/mock_*` fallback removed; validation requires a real upload or safe URL.
- **Frontend:** CourseDetail assignment “Upload” now uses a real file input → `POST /api/uploads` → submit with `uploadId`.
- **Config:** `backend/.env.example` documents `UPLOAD_DIR`/`UPLOAD_MAX_BYTES`; `docker-compose.prod.yml` adds `UPLOAD_DIR=/app/uploads` + `uploads_data` volume.
- **Tests:** `uploadRules.test.ts` (4 tests: allow-list, sanitization, traversal, size env).

### Verification (2026-12-21)
- `cd backend && npm test` → 66 pass / 0 fail.
- `cd backend && npm run build` → clean; `cd frontend && npm run lint` → 0 errors; `npm run build` → success.
- Migration not applied; prod volume/nginx deploy pending. Known limitation: `/api/uploads/:id` requires Authorization header, so peer-solution file links opened in a new tab need a signed-token flow (P4-002).

## [2026-12-21] — Points/badges centralization (P3-007)

### Added
- **Schema (additive):** `PointLedger` model (`userId, sourceType, sourceId, points, badge, createdAt`, unique `(userId, sourceType, sourceId)`, index `(userId, createdAt)`); migration `backend/prisma/migrations/20261221220000_points_ledger/migration.sql`.
- **`pointsService.ts`:** `awardPointsWithClient(client, input)` — transactional, idempotent (P2002 duplicate → no-op), atomic `{ increment }` points, badge union without duplicates; `awardPoints` wrapper; `getLedgerTotal` audit helper.

### Changed (all award paths centralized)
- **Quiz pass** (`quizService`) → ledger source `quiz_pass` = `${courseId}:${week}`.
- **Challenge completion** (`challengeService`) → transaction wraps progress create + award; source `challenge` = challengeId.
- **Practice submit** (`routes/practice`) → award inside existing transaction; source `practice` = attemptId; `bug_hunter` badge via service.
- **Daily challenge** (`practiceService`) → claim + award in one transaction; source `daily_challenge` = UTC date.
- **Assignment/project approval** → source `assignment_approval`/`project_approval` = submission id (idempotent; re-approval can never double-award).
- **Final exam pass** → transaction update attempt + 50 XP (source `final_exam` = attempt id).
- **Workshop step pass** → 5 XP (source `workshop_step` = stepId); **Lab pass** → 25 XP (source `lab` = topicId).

### Verification (2026-12-21)
- `cd backend && npm test` → 62 pass / 0 fail (3 new pointsService tests + updated quiz fake).
- `cd backend && npm run build` → clean; Prisma generate succeeded.
- Migration not applied to any DB yet. `computeQuizAward`/`shouldAwardApprovalXp` pure helpers remain for decision logic; persistence now exclusively through pointsService.

## [2026-12-21] — Workshops & Labs (P3-006)

### Added
- **Schema (additive):** `Topic.kind` (lecture/workshop/lab/review, default lecture); new `WorkshopStep`, `WorkshopStepProgress`, `Lab` models + relations; migration `backend/prisma/migrations/20261221200000_add_workshops_labs/migration.sql`.
- **Seed content:** `backend/prisma/workshopLabSeedData.ts` + `seed_workshops_labs.ts` (idempotent) — Python workshop “Build a Tip Calculator” (3 verified steps) and lab “Grade Calculator” (5 user stories/tests).
- **Backend API:** `/api/workshops/:topicId` (steps + progress + hints, solution/testCode hidden), `POST /api/workshops/:topicId/steps/:stepId/run` (sandboxed grading, step progress, marks topic completed when all steps pass), `/api/labs/:topicId`, `POST /api/labs/:topicId/run` (graded lab, marks completed on pass); admin upsert/delete endpoints for steps and labs. Rate-limited run endpoints.
- **Frontend:** new protected pages `/workshops/:topicId` (`WorkshopPage.tsx`: step list/progress, hints, Monaco, per-test output, next-step flow, draft autosave) and `/labs/:topicId` (`LabPage.tsx`: objective, user stories, Monaco, automated test results, draft autosave). CourseDetail topic reader shows “Open Workshop” / “Open Lab” CTAs based on `topic.kind`.
- **Runner improvement:** Python `pyEval` now JSON-serializes values, so string/list/bool expressions evaluate correctly (needed for labs).
- **Validation:** `npm run validate:challenges` extended to workshop steps + lab; unit tests `workshopLab.test.ts`.

### Verification (2026-12-21)
- `cd backend && npm test` → 59 pass / 0 fail.
- `cd backend && npm run validate:challenges` → 25 challenges + 3 workshop steps + 1 lab, 0 failures.
- `cd backend && npm run build` → clean; `cd frontend && npm run lint` → 0 errors; `npm run build` → success.
- Migration + workshop/lab seed not applied to any DB yet; admin panel UI for authoring workshops/labs deferred.

## [2026-12-21] — Practice Arena expansion (P3-005)

### Added
- **Schema (additive):** `PracticeAttempt.topic`, `difficulty`, `details Json?`; index `(userId, category)`; migration `backend/prisma/migrations/20261221180000_practice_upgrades/migration.sql`.
- **API:**
  - `GET /api/practice/meta` — dynamic categories (with counts), topics, difficulties (no hardcoded category list).
  - `GET /api/practice/questions` — category validation from DB + `topic`, `difficulty`, `limit` filters.
  - `POST /api/practice/submit` — accepts `questionIds` + topic/difficulty; grades the served subset (not always whole category); stores topic/difficulty/details; previous-best points scoped consistently; atomic points increment.
  - `GET /api/practice/history` — recent attempts with accuracy.
  - `GET /api/practice/challenges` — published coding challenges with completion flags for inline coding practice.
- **Daily challenge fix:** consistent UTC day keys/streak (`practiceRules.ts`), wrong answers no longer increment streak/award points, points use atomic increment, correct answers retain once-per-day guard + 7-day bonus.
- **Frontend PracticeArena:** category/topic/difficulty filter UI, sends selected question IDs on submit, “Recent Practice Attempts” history panel, and “Practice from Challenge Library” list in coding mode linking to `/challenges/:id`.
- **Tests:** `practiceRules.test.ts` (UTC streak boundaries, UTC day key, subset grading/explanation) — 3 tests.

### Verification (2026-12-21)
- `cd backend && npm test` → 57 pass / 0 fail.
- `cd backend && npm run build` → clean; Prisma generate succeeded.
- `cd frontend && npm run lint` → 0 errors; `npm run build` → success.
- Migration not applied; practice question seeding unchanged.

## [2026-12-21] — Challenge content coverage (P3-004)

### Added
- **14 new original challenges** in `backend/prisma/challengeExtraSeedData.ts` (wired into `allChallengeSeedBlocks`):
  - C (3): print greeting, add two numbers, loop 1–5
  - C++ (2): hello from C++, square function
  - JavaScript (3): declare variable, double function, sum array
  - CSS/WebDesign (2): style paragraph red, use a CSS class
  - Python (2): square function, sum a list
  - SQL (2): COUNT rows, most expensive product
  - All include original description, instructions, starter code, solution, tests and progressive hints.
- **Runner test compatibility fixes found by content validation:** `assert.notMatch` alias for `assert.doesNotMatch`; top-level `const`/`let` in user code and assertion lines normalized to `var` so multi-line assertions share global variables (`main`, `answer`).
- **Challenge validation CLI:** `backend/scripts/validate-challenges.ts` (`npm run validate:challenges`) runs every seed through the real runner and asserts starter code fails while solution passes.
- Coverage test `backend/tests/unit/challengeContent.test.ts` (all 7 types present, >=25 challenges, unique keys/orders, non-empty fields).
- Updated `ChallengeSeed.challengeType` union to include `C` and `C++`.

### Verification (2026-12-21)
- `cd backend && npm run validate:challenges` → **25 challenges, 0 failures** (all seed codes fail; all solution codes pass with HTML/CSS jsdom, JS, Python, C, C++, SQL runners).
- `cd backend && npm test` → 54 pass / 0 fail.
- `cd backend && npm run build` → clean.
- DB challenge seed not re-run; prod image toolchains still pending P1-010.

## [2026-12-21] — Runner upgrades, hints, challenge admin CRUD (P3-003)

### Added / Changed
- **Real DOM evaluator:** installed `jsdom@26.1.0`; HTML/CSS challenge assertions now run against a real JSDOM `document`/`window`/`getComputedStyle` inside the sandboxed child process (replaces regex DOM shim).
- **All 7 challenge types supported:** HTML, CSS, JavaScript, Python, C, C++ (`C++`/`CPP` normalized), SQL. C/C++ compile+run in sandbox and expose `stdout`/`stderr`/`exitCode`; Python exposes `stdout`/`stderr`/`exitCode`/`pyEval`; JS runs user code + assertions; SQL now executes **inside the sandboxed child** via `node:sqlite` (no longer in the API parent process — closes security review F-02).
- **Schema (additive):** `Challenge.hints String[] @default([])`; migration `backend/prisma/migrations/20261221160000_challenge_upgrades/migration.sql`; seed data/seed.ts wired with sample hints.
- **Hints UI:** ChallengeRunner left pane shows progressive “Show Hint (n/total)” hints.
- **Admin challenge CRUD:** service + admin routes `GET /api/challenges/admin/all?courseId=`, `GET /api/challenges/admin/modules/:courseId`, `POST/PUT/DELETE /api/challenges/admin[/:id]` (validates type/dashedName/order conflicts/hints; all fields incl solutionCode/testCode). New admin tab **Coding Challenges** (`AdminChallengesPanel.tsx`) with course/module picker + full create/edit/delete form.
- **Tests:** `challengeRunner.test.ts` — real jsdom HTML pass/fail, JS assertion run, SQL child execution, unsupported type handling (4 tests).

### Verification (2026-12-21)
- `cd backend && npm test` → 51 pass / 0 fail (includes child-process runner tests).
- `cd backend && npm run build` → clean.
- `cd frontend && npm run lint` → 0 errors; `npm run build` → success.
- Pending: hints migration not applied; production Docker image still needs gcc/g++/python3 toolchains (P1-010) for C/C++/Python in prod; challenge seed not re-run.

## [2026-12-21] — Split-pane workspace, test results UI, autosave (P3-002)

### Added
- `frontend/src/components/layout/WorkspaceLayout.tsx`: reusable split-pane workspace (instructions | editor + output/tests; stacked on mobile, scroll-contained panes).
- `frontend/src/lib/codeDraft.ts`: localStorage draft helpers (`draftKey`, `hashDraftSeed`, `loadDraft`, `saveDraft`, `clearDraft`) safe when storage is blocked.
- `frontend/src/hooks/useCodeDraft.ts`: load/save/clear hook with saved timestamp.
- Tests: `backend/tests/unit/codeDraft.test.ts` (3 tests: save/load/clear, storage-throw safety, deterministic hash).

### Changed
- **ChallengeRunnerPage:** refactored onto `WorkspaceLayout` (max-w-7xl) — left pane description + task markdown, right pane editor header + Monaco + output/test-results panel; idle/error/result states; per-test pass/fail rows with messages, counts, stdout, Next Challenge CTA. Autosaves draft per challenge (`challenge` scope), restores on load, Reset clears draft; shows “Draft saved”.
- **CodePlayground:** autosaves draft per language + starter-code hash, restores on reopen, Reset clears draft; shows “Draft saved”.

### Verification (2026-12-21)
- `cd backend && npm test` → 47 pass / 0 fail.
- `cd frontend && npm run lint` → 0 errors (8 pre-existing warnings); `npm run build` → success.
- Server-side SavedCode model not added (optional); drafts are per-browser localStorage only.

## [2026-12-21] — Monaco shared editor (P3-001)

### Added
- Installed `@monaco-editor/react@4.7.0` and `monaco-editor@0.58.0` in `frontend/`; workers bundled locally via Vite `?worker` imports (no runtime CDN dependency).
- New shared `frontend/src/components/molecules/CodeEditor.tsx`: syntax highlighting, line numbers, auto-indent, bracket matching, app theme sync (`vs`/`vs-dark`), Ctrl/Cmd+Enter run shortcut, `ariaLabel`, responsive `automaticLayout`, loading fallback.
- New `frontend/src/lib/editorLanguage.ts`: `toMonacoLanguage` + `toSandboxLanguage` mappings.

### Changed
- `CodePlayground.tsx`: textarea replaced with `CodeEditor`; Ctrl/Cmd+Enter runs code; footer copy updated.
- `ChallengeRunnerPage.tsx`: textarea replaced with `CodeEditor` using `challenge.challengeType`; previous textarea ref removed; Ctrl/Cmd+Enter runs tests.
- Backend test `editorLanguage.test.ts` added (imports frontend helper via native dynamic import) → 2 tests.

### Verification (2026-12-21)
- `cd backend && npm test` → 44 pass / 0 fail.
- `cd frontend && npm run lint` → 0 errors (8 pre-existing warnings).
- `cd frontend && npm run build` → success. Monaco adds large lazy chunks (`editor.api` ~2.8 MB, workers up to ~7 MB) — flagged for P3-006 performance optimization (restrict workers / preload strategy).

## [2026-12-21] — Content validation (P2-007) + Certificate eligibility engine (P2-008)

### Added
- **P2-007 content validation:** pure validators (`backend/src/lib/contentValidation.ts`) + CLI `backend/scripts/validate-content.ts` (`npm run validate:content` from backend). Checks every content file: non-empty sections/topics, unique weeks & topic titles, 4 unique options, correctAnswer ∈ options, section quizzes present, exact topic-quiz map coverage. Ran on all 34 course content files → **PASS, 0 errors**. Unit tests added (4).
- **P2-008 eligibility engine:** pure `evaluateCertificateEligibility` (`backend/src/lib/certificateEligibility.ts`) + `getCertificateEligibility` service + `GET /api/certificate/eligibility/:courseId`. Rules: all module quizzes passed (or CourseProgress.completed when course has 0 modules) + final exam passed when `Course.requireFinalExam` — **payment is never an input**. `certificateService.generateCertificate` now uses this eligibility for non-admins (concrete missing-reasons message); legacy VERIFIED-payment check retained temporarily until Phase 5 certificate-only payment flow replaces it.

### Verification (2026-12-21)
- `cd backend && npm test` → 42 pass / 0 fail (4 content validation + 4 eligibility tests added).
- `cd backend && npm run validate:content` → 34 course files PASS, 0 error(s).
- `cd backend && npm run build` → clean.
- Pending: adding `validate:content` + tests as CI workflow steps; frontend eligibility display comes with Phase 5 certificate flow.

## [2026-12-21] — Dashboard v1 (P2-006)

### Added
- **Backend:** `GET /api/dashboard/summary` (auth) in `services/dashboardService.ts` + `routes/dashboard.ts`: continue-learning course, active/completed course counts, recent quiz attempts (with grade), final exam attempts, assignments, projects, certificates (course title + credential + verification status), notifications (`[]` until P4-004). Reads only active student records so post-reset legacy history cannot reappear.
- **Frontend:** new `DashboardSummaryWidgets.tsx` on Dashboard Overview — Final Exam Results, Assignments & Projects (real submission statuses/feedback), My Certificates (credential + Verify link), Notifications placeholder. **Removed the hardcoded inferred “Milestone Submissions” cards** from `Dashboard.tsx` (unused `ProjectStatusCard`/`Target` imports cleaned). Existing Recent Quiz Attempts card and Continue Learning section remain.

### Verification (2026-12-21)
- `cd backend && npm test` → 34 pass / 0 fail (2 new dashboard summary tests).
- `cd backend && npm run build` → clean.
- `cd frontend && npm run lint` → 0 errors (8 pre-existing warnings); `npm run build` → success.
- Notifications list intentionally empty until notification system (P4-004); no DB schema change in this task.

## [2026-12-21] — Final Exam (P2-005)

### Added
- **Schema (additive):** `Course.requireFinalExam` (default false), `finalExamPassPercent` (60), `finalExamTimeLimitSec` (1800); `FinalExamAttempt` model (`userId, courseId, score, correctCount, totalQuestions, passed, answers, questionIds, startedAt, finishedAt`); `FinalExamQuestion.explanation` ensured. Migration `backend/prisma/migrations/20261221140000_final_exam/migration.sql`.
- **Backend service/routes (`/api/final-exam`):**
  - `GET /:courseId/meta` — config, eligibility (all module quizzes passed), attempts, active attempt timer.
  - `POST /:courseId/start` — free start/resume; enforces module-completion eligibility; shuffles question order + options; server-side timer (30 min default); expires overdue attempts.
  - `POST /:courseId/submit` — server grading against full question set (unanswered = wrong); timeout forces fail; persists attempt with answers/score/grade; returns explanation breakdown.
  - `GET /:courseId/history` — completed attempts.
  - Admin CRUD: `GET/POST /admin/:courseId/questions`, `PUT/DELETE /admin/questions/:questionId` (validates answer is in options, supports explanation).
- **Frontend:** new protected page `/course/:courseId/final-exam` (`FinalExam.tsx`): intro/eligibility, resume banner, countdown timer with auto-submit, question review with explanations, retake, attempt history. “Final Exam” button added on CourseDetail CTA. New admin tab “Final Exams” (`AdminFinalExamsPanel.tsx`) with course picker + question create/edit/delete.

### Verification (2026-12-21)
- `cd backend && npm test` → 32 pass / 0 fail (final exam grading/timeout tests added).
- `cd backend && npm run build` → clean; Prisma generate succeeded.
- `cd frontend && npm run lint` → 0 errors; `npm run build` → success.
- **Pending:** migration + seed exam questions not applied; certificate eligibility still uses old payment-based flow until P2-008/Phase 5.

## [2026-12-21] — Quiz upgrades (P2-004)

### Added
- **Schema (additive):** `QuizQuestion.explanation String?`; `QuizResult.answers Json?`, `totalQuestions Int?`, `timeSpent Int?`; index `(userId, courseId, week, passed)`. Migration `backend/prisma/migrations/20261221120000_quiz_upgrades/migration.sql`.
- **Quiz fetch:** options are now shuffled per fetch (Fisher-Yates, `backend/src/lib/quizRules.ts`); question responses include `explanation` (still never `correctAnswer`).
- **Attempt persistence:** every submission (pass or fail) stores `accuracy` (=score), `grade` (A/B/C/D/F via `scoreToGrade`), `totalQuestions`, and `answers` JSON; breakdown includes `explanation`.
- **History API:** `GET /api/quiz/history?courseId=&week=&limit=` (auth) returns current user's attempts with course info.
- **Admin:** quiz question create/update accepts optional `explanation`.
- **Frontend:** results modal shows explanation per question; Dashboard Overview shows a new “Recent Quiz Attempts” card (`QuizHistoryCard.tsx`).

### Verification (2026-12-21)
- `cd backend && npm test` → 28 pass / 0 fail (shuffle/grade + attempt persistence tests).
- `cd backend && npm run build` → clean; Prisma generate succeeded.
- `cd frontend && npm run lint` → 0 errors; `npm run build` → success.
- Migration not applied to any DB yet. Note: Admin QuizQuestionModal UI input for explanation not yet added (API supports it).

## [2026-12-21] — Learning Paths (P2-003)

### Added
- **DB (additive):** `LearningPath` + `LearningPathCourse` models on `Course` relation; migration `backend/prisma/migrations/20261221000000_add_learning_paths/migration.sql` (`CREATE TABLE IF NOT EXISTS`, unique `(pathId, courseId)` and `(pathId, order)`). Prisma client regenerated.
- **Backend API:** public `GET /api/learning-paths` + `GET /api/learning-paths/:slug`; admin `GET /admin/all`, `POST /`, `PUT /:id`, `DELETE /:id`, `POST /:id/courses`, `DELETE /:id/courses/:courseId`, `PUT /:id/courses/reorder` (all auth+admin guarded). Service + pure validation rules.
- **Seed:** `backend/prisma/seed_learning_paths.ts` (`npm run seed:paths`) defines 14 free learning paths (Web Development, HTML, CSS, JavaScript, React, Node.js, C, C++, Python, SQL, Computer Fundamentals, Embedded Systems, Electronics, IoT), links existing courses in order, skips missing ones, idempotent by slug.
- **Frontend:** `/paths` list page + `/paths/:slug` detail page (public, ordered courses, Start learning links), Navbar links updated to `/paths`, admin panel tab “Learning Paths” with create/edit/delete/publish, add/remove courses, and reorder (up/down).

### Verification (2026-12-21)
- `cd backend && npm test` → 24 pass / 0 fail (4 new learning-path rule tests).
- `cd backend && npm run build` → clean; Prisma generate succeeded.
- `cd frontend && npm run lint` → 0 errors (8 pre-existing warnings); `npm run build` → success.
- **Not applied:** migration + seed were NOT run against local or production DB; apply via approved migration workflow.

## [2026-12-21] — Public catalog API + public course overview (P2-002 partial)

- Backend: added pure `buildCatalogWhere`/`normalizeCatalogPaging` (`backend/src/lib/catalogSearch.ts`); `GET /api/courses` now accepts `q`/`search` + `difficulty`; new `GET /api/courses/catalog` returns paginated `{ courses, meta }` (search, category, difficulty, page, limit capped 50).
- Frontend: `/course/:id` route is now public (no login) showing public course overview + syllabus; anonymous Start Learning/module/topic actions route to `/login`; auth-dependent CourseDetail calls guarded for anonymous users; payment status no longer stuck loading for anon.
- Tests: 4 new catalog filter/paging unit tests (backend 20/20 pass).
- Owner clarification recorded: legacy issued certificates remain publicly verifiable while granting no new-platform entitlements (see DATA-MIGRATION-PLAN / SECURITY-DECISIONS SD-015).

## [2026-12-21] — Free-learning foundation + sequential progression (unit-tested)

### Changed
- **All learning is now payment-free in the API:** removed `requireEnrollment` gates from course module reading, topic/module quiz fetch+submit, challenges, assignments, projects and forum routes. Authenticated students (free account) can access all learning material; certificate payment flow remains untouched for Phase 5.
- **Forum:** authenticated learners can read/post course discussions without enrollment; search + explicit courseId filtering retained via `buildForumListWhere`.
- **Frontend free-learning UI:** CourseDetail CTA changed from price/"Enroll Now" → "Free to Learn / Start Learning"; CourseCard shows "Free to learn"; obsolete price filter hidden on CoursesPage; module-denied wording neutralized.

### Fixed
- **Sequential module gating (`P1-002`):** `quizService.submitQuiz` now rejects later-module submissions until every earlier module's quiz is passed (`findBlockingModules` in `backend/src/lib/moduleProgression.ts`); target module retake allowed.
- **Challenge progress bypass removed:** challenge completion no longer sets `ModuleProgress.quizPassed` or advances `CourseProgress`/completion without quiz passes (`challengeService.ts`).

### Verification (2026-12-21)
- `cd backend && npm test` → 16 pass / 0 fail (including new progression/blocking tests).
- `cd backend && npm run build` → clean.
- `cd frontend && npm run lint` → 0 errors (8 pre-existing warnings); `npm run build` → success.
- No DB/prod/deploy changes; old dirty `nginx/edunexus.conf` untouched; notes: certificate eligibility/payment still old flow (Phase 5), enrollment table retained but unused for learning access.

## [2026-12-21] — Phase 1 safe slice: integrity & security fixes (unit-tested)

### Fixed
- **Quiz XP/badge ordering bug** (`backend/src/services/quizService.ts`): `alreadyPassed` is now checked BEFORE inserting the new `QuizResult`; XP applied with atomic `increment`; rules extracted to `backend/src/lib/rewardRules.ts`.
- **Forum cross-course leak** (`backend/src/routes/forum.ts` + `backend/src/lib/forumScope.ts`): `GET /api/forum` without `courseId` scoped to general threads + caller's ACTIVE enrolled courses (admins see all); search combines via `AND`.
- **Payment state machine** (`backend/src/lib/paymentState.ts`, `paymentService.ts`, `couponService.ts`, `enrollmentService.ts`): proof submit only from `INITIATED`; admin verify rejects `VERIFIED`/`FAILED`; VERIFIED + coupon consume + enrollment sync in one Prisma transaction.
- **Repeat XP on re-approval** (`backend/src/routes/assignment.ts`, `project.ts`): award only on first transition into `APPROVED`, status + points transactional.
- **Public data exposure** (`backend/src/routes/contact.ts`, `backend/src/services/courseService.ts`): public settings allow-listed; public course detail filtered to `isPublished`.
- **Test foundation** (`backend/package.json`, `backend/tests/unit/*.test.ts`): `npm test` now runs 12 Node test-runner unit tests via ts-node (previously exited 1).

### Verification (2026-12-21)
- `cd backend && npm test` → 12 pass / 0 fail.
- `cd backend && npm run build` → TypeScript build clean (0 errors).
- No DB/migration/API-breaking/deploy changes; no production access. Remaining P0/P1 tasks tracked in `docs/engineering/MASTER-IMPLEMENTATION-TRACKER.md`.

## [2026-12-21] — Phase 0: Discovery & Reverse-Engineering Documentation (docs only)

- Created Phase 0 documentation package:
  - `docs/engineering/SKILL-AND-AGENT-INVENTORY.md`
  - `docs/reverse-engineering/EXISTING-PLATFORM-REPORT.md`
  - `docs/reverse-engineering/FREECODECAMP-REFERENCE-REPORT.md`
  - `docs/reverse-engineering/DATABASE-AND-MIGRATION-ANALYSIS.md`
  - `docs/database/DATA-MIGRATION-PLAN.md`
  - `docs/MASTER-FEATURE-COMPARISON.md`
  - `docs/engineering/FINAL-ARCHITECTURE.md`
  - `docs/engineering/IMPLEMENTATION-ROADMAP.md`
  - `docs/engineering/MASTER-IMPLEMENTATION-TRACKER.md` (+ root pointer)
  - `docs/security/SECURITY-REVIEW.md`
  - `docs/design/UX-AND-FRONTEND-ARCHITECTURE.md`
  - `docs/quality/QA-AND-TEST-STRATEGY.md`
  - Supporting: `docs/ARCHITECTURE.md`, `docs/DATABASE-MIGRATION-LOG.md`, `docs/SECURITY-DECISIONS.md`, `docs/KNOWN-LIMITATIONS.md`
- Reconciled prior audit reports (`/home/abhi/edunexus-audit/`) with verified repo state at `dcd39d5`.
- Captured owner-approved product rules (free learning, certificate-only payment, old student identity preservation + learning/entitlement reset, single shared admin).
- **No application code, schema, database, auth, config, packages, git state, or production state were modified by this documentation phase.** Existing dirty files (`nginx/edunexus.conf`, `MASTER-TASK-REPORT.html`) preserved untouched.

## Prior history (pre-Phase 0, summary; see `git log`)

- `dcd39d5` docs: record Diwali popup rework and live verification
- `896b150` feat(diwali): center popup, show on every visit, update poster
- `0923d16` fix(catalog): data-driven filters + Diwali poster popup
- `11e34e6` feat(offer): add Diwali 2026 coupon offer
- `bab68b6` Merge PR #103: internship certificates
- `99c05ef` feat: finalize production stabilization and catalog UX
- `08aa995` feat(admin): stabilize dashboard data loading and analytics
