# EduNexus Pro — Phase 7 Release Report (P7-006)

> **Release date:** 2026-12-22
> **Live site:** https://edunexus.kibm.in
> **Platform:** free-to-learn (lessons, quizzes, final exams, coding practice) with certificate-only payment after eligibility
> **Status:** **RELEASED / VERIFIED** — production deployed, legacy data reset/archived with SD-015 legacy verification preserved, post-deploy + full journey smoke passed.

---

## 1. Release scope

- Free-learning platform rebuild (fCC-style UX with original EduNexus branding/content): public homepage, catalog, courses, learning paths, dashboard, free course learning, quizzes, final exams, coding challenges/practice, labs/workshops, notifications, profile/settings, admin console.
- Certificate-only payment flow: login → free course → lessons/quizzes/final exam → eligibility → certificate payment (manual UPI proof + admin verification) → issuance → download (PDF/print) → public QR verification.
- Legacy reset/archive (G3) with SD-015 preservation:
  - all student accounts preserved (id/email/password hash/name/role/createdAt);
  - legacy progress/activity/payments/certificates archived and removed from live tables;
  - already-issued legacy certificates remain publicly verifiable from a dedicated snapshot registry (`LegacyCertificateRecord`);
  - legacy payments/certificates grant no new-platform entitlements.
- Production hardening: single canonical admin, Gmail SMTP configured, uploads volume persistence, design-system/performance/accessibility passes and CI checks.

---

## 2. Production deployment state

| Item | Evidence / value |
|---|---|
| VPS | `srv1616850` (`root@187.127.156.138`), deploy dir `/docker/edunexuspro` |
| Containers | `edunexuspro-frontend-1` up; `edunexuspro-backend-1` up **healthy**; `edunexuspro-db-1` (postgres:15-alpine) healthy; `edunexuspro-redis-1` up; co-tenant containers untouched |
| Public endpoints | `https://edunexus.kibm.in/` → `200`; `https://edunexus.kibm.in/health` → `200` |
| Backend health | `/health` → `200 {status:'OK', database:'CONNECTED'}` |
| Migrations | **34 / 34 applied, 0 failed** (`_prisma_migrations`) |
| Schema | 46 public tables; `LegacyCertificateRecord` present; 17 new platform tables + all listed new columns present |
| Admin | single `ADMIN` (`admin@edunexuspro.com`); old admins demoted to `USER` with locked random password hashes (rows preserved) |
| SMTP | Gmail SMTP `smtp.gmail.com:465`, sender `edunexuspro@gmail.com`, App Password only in prod `.env` (`chmod 600`); test mail accepted `250 2.0.0 OK`; deployed `emailService.sendMail` check `sent:true` |
| Uploads | `UPLOAD_DIR=/app/uploads` + `uploads_data` Docker volume wired in prod compose |
| Frontend proxy | `http://127.0.0.1:8090/` → `200`; proxy `/health` → `200` |

### Key production commits (origin/master)

- `299d6ea` — free-learning platform rebuild, admin, certificates & UI refresh
- `5eee25a` / `b7f5ddb` — G2 production audit + P7-002 backup/restore evidence
- `c1117f0` — canonical admin rotation script + SMTP env mapping
- `1356c10` — G3 production dry-run evidence + pre-migration safety
- `d8f5ea4` — G4 deploy evidence + SD-015 pre-G3 blocker record
- `4408595` — SD-015 legacy certificate verification preservation fix + tests
- `f3dc456` — SD-015 fix deploy + fresh backup/restore + dry-run evidence
- `9296621` — G3 production reset/archive apply evidence

---

## 3. Backup / restore evidence

- **G2 read-only audit:** `docs/database/P7-PROD-READONLY-AUDIT.md` (migrations, counts, drift check, safety scan).
- **P7-002 backup + restore test (2026-12-22):**
  - `/root/edunexuspro-backups/nexus_pre_p7_20261222_031402.dump` (`pg_dump -Fc --no-owner`, 997,552 bytes, SHA-256 `8f3dd4a924813971…`) + schema-only file; off-server copies in `/home/abhi/edunexus-backups/`, checksums matched.
  - Restored into isolated throwaway `postgres:15-alpine` container (`--network none`, `--rm`); all 30 app tables matched G2 counts, identity digest `a0dcae962d455a2d32753620a2eceacd`, payments 14 / ₹7,988, migrations 15/0 failed. Throwaway removed.
- **Pre-reset backup (after SD-015 fix deployed, before G3 apply):**
  - `/root/edunexuspro-backups/nexus_pre_reset_20261222_035651.dump` (`chmod 600`, 1.1 MB, SHA-256 `4751d9c21138a8f0685c992b15e2b57e50a7b71016157e25b374a92d6c2ef93e`) + off-server copy `/home/abhi/edunexus-backups/` (checksum matched).
  - Restore-tested on isolated throwaway Postgres: `RESTORE_OK`; users 70, admins 1, digest `e8e8a027e24f769d89bd303d5b83d408`, certs 40, legacy_certs 0, payments 14:₹7,988, migrations 34:0 failed, CourseProgress 41, QuizResult 519. Throwaway removed.
- Deploy script also creates its own pre-deploy plain-SQL backups under `/root/edunexuspro-backups/` (e.g. `nexus_20261221_221603.sql`).

---

## 4. G3 legacy reset/archive execution (owner-approved)

- Backend quiesced during apply (`docker compose stop backend`), apply ran inside backend image, then backend restarted healthy.
- Command:
  `ts-node --transpile-only scripts/reset_legacy_entitlements.ts --apply --confirm=RESET_LEGACY_ENTITLEMENTS --backup-ref=/root/edunexuspro-backups/nexus_pre_reset_20261222_035651.dump --approved-by=Owner-Avinash-2026-12-22-chat`
- **SD-015 snapshot first:** 40 legacy certificates copied to `LegacyCertificateRecord` (39 TRAINING + 1 INTERNSHIP; 35 VERIFIED + 5 PENDING; all v1).
- **Archived:** 938 rows in `archive.legacy_rows`; 70 `archive.user_reset_snapshots`; ledger `reset_legacy_entitlements_v1` = `APPLIED` with backup ref, approver, digest `e8e8a027e24f769d89bd303d5b83d408`; payments archived 14 / ₹7,988.
- **Live after apply:** all 25 reset tables = 0 (`CertificateRecord`, `Internship`, `Payment`, `Enrollment`, `CourseProgress`, `ModuleProgress`, `TopicProgress`, `QuizResult`, `PracticeAttempt`, `Coupon`, etc.).
- **Identity preserved:** users 70, admins 1, bcrypt hashes 70, digest `e8e8a027e24f769d89bd303d5b83d408`; password hashes unchanged.

---

## 5. Post-deploy + post-G3 smoke evidence (production)

- `/health` → `200`, `database CONNECTED`; backend healthy; public site + public `/health` `200`.
- `/api/courses` → `200` (9 existing production courses); `/api/learning-paths` → `200` (0 rows — content seed not applied to prod).
- Canonical admin login → `200`, role `ADMIN`; `/api/admin/account` → `200`; `/api/admin/overview` → `200`.
- Admin certificate list `/api/certificate/admin/all` → `200`, 40 records (all `isLegacy:true`).
- Legacy public verification:
  - all **40/40** legacy credential IDs passed deployed `CertificateService.verifyCertificate` with status matching snapshots (35 verified=true, 5 pending=false; 0 failures; no missing courseName/candidateName);
  - public HTTP verify sample → `200`, `verified:true`.
- Deployed SMTP check (`emailService.sendMail`) → `sent:true`.
- G2/G4 migration/schema checks: `_prisma_migrations` 34 total / 0 failed; 17 new tables present; 7/7 new columns present.

---

## 6. Full new-platform journey smoke (P7-006, isolated throwaway)

Executed against an isolated throwaway database (fresh, all 34 migrations) with a temporary backend on `127.0.0.1:5055` and a synthetic 1-module course; production was not modified by smoke writes. All steps passed (`P7_SMOKE_E2E_PASS`):

1. Public catalog contains course → `200`.
2. Admin login → `200` role `ADMIN`.
3. New student registration → `201`; student login → `200`.
4. Free course detail + module/topic content access with no enrollment/payment → `200`.
5. Pre-eligibility certificate order blocked → `403`.
6. Module quiz fetch (no correct answers leaked) + submit correct answers → `200`, score 100, module passed.
7. Eligibility correctly requires final exam (`eligible:false`).
8. Final exam start + submit → `200`, score 100; eligibility becomes `true`.
9. Certificate blocked before payment (`402 paymentRequired:true`).
10. Certificate order created (purpose CERTIFICATE, fee ₹499) → `200`; proof submitted → payment `PENDING`.
11. Certificate still blocked while payment `PENDING` (`402`).
12. Admin verifies payment → `200`, payment `VERIFIED`, v2 certificate issued `VERIFIED`.
13. Student certificate data `200`; certificate PDF download `200` (`application/pdf`, 4,578 bytes, `%PDF` header).
14. Public QR verification `200`: `verified:true`, `certificateType:TRAINING`, matching credential ID/candidate/course name, minimal v2 fields only (no legacy PII).
15. DB invariants: payment purpose `CERTIFICATE`, status `VERIFIED`; no Enrollment created; certificate record `version:v2`, `verificationStatus:VERIFIED`.

Also verified on production data: old certificates remain verifiable (40/40), 5 legacy PENDING stay PENDING until admin action, old payments/learning rows are gone from live tables and archived.

---

## 7. Automated test / build evidence

- Backend: `npm test` → **107 pass / 0 fail** (including 5 new SD-015 legacy-certificate tests); `npm run build` clean.
- Migrations: fresh throwaway DB applied all **34 migrations** (`prisma migrate deploy`) + SD-015 throwaway E2E (6 legacy credentials byte-identical verify responses pre/post reset, identity unchanged, admin legacy toggles pass, 6/6).
- Content/challenge validations (P7-004): 34 course files 0 errors; 25 challenges + workshop/lab 0 failures.
- Frontend: lint 0 errors (pre-existing warnings), production Docker build succeeded during G4/SD-015 deploy; design-system and performance budget checks passed in P6.
- CI workflows updated: backend validate/test/validate:content/validate:challenges; frontend check:design/build/check:perf; deploy workflow branch fixed to `master`.

---

## 8. Known limitations / follow-ups (non-blocking)

1. **Production content seed — RESOLVED 2026-12-22:** see §11 addendum; 25 new courses + 14 learning paths + 8 internship programs + 25 challenges + sample workshop/lab seeded on production after fresh backup.
2. **Legacy PENDING certificates:** 5 old records remain PENDING (still publicly reported pending, not verified); admin can verify them from the admin console if appropriate.
3. **Legacy public verify scope:** SD-015 preservation covers CertificateRecord-backed credentials (v1/v2 training + internship). Ancient formula-only credential IDs (never stored in `CertificateRecord`) retain the pre-existing limitation once legacy progress/payments are absent.
4. **Archive schema isolation:** `archive` schema has no Prisma model/API route; app DB user owns it. For stricter break-glass separation, move app runtime to a restricted DB role later.
5. **Coding challenge sandbox runtime:** production backend image (node:24-alpine) does not include gcc/g++/python3; compiled-language challenge execution may require adding toolchains or an isolated runner image (P1-010 follow-up).
6. **Payment gateway:** manual UPI proof + admin verification flow is live; automated gateway remains G7 future scope.
7. **Branding/logo/seal/certificate design:** unchanged per owner instruction (G5 not requested).

---

## 9. Rollback references

- Pre-reset DB restore point: `/root/edunexuspro-backups/nexus_pre_reset_20261222_035651.dump` (off-server copy verified) — restore into a **new** DB/volume, never overwrite live in place.
- Earlier pre-deploy restore points: `/root/edunexuspro-backups/nexus_pre_p7_20261222_031402.dump`, `nexus_20261221_221603.sql`.
- Archive ledger: `archive.data_migration_runs` (`run_key=reset_legacy_entitlements_v1`, `status=APPLIED`) — re-running apply is an idempotent no-op.
- Code rollback: revert to pre-fix commit if needed; additive schema remains harmless.

---

## 10. Sign-off

| Gate | Status |
|---|---|
| G2 read-only production audit (P7-001) | DONE 2026-12-22 |
| P7-002 production backup + restore test | VERIFIED 2026-12-22 |
| G6 SMTP configuration | DONE 2026-12-22 |
| Admin credentials decision / canonical admin rotation | DONE 2026-12-22 |
| G4 production deploy + migrations | DONE 2026-12-22 |
| SD-015 legacy verification preservation fix | IMPLEMENTED, TESTED, DEPLOYED 2026-12-22 |
| G3 reset/archive apply | DONE 2026-12-22 (owner-approved; verified) |
| P7-005 production deploy + smoke | VERIFIED 2026-12-22 |
| P7-006 final smoke + release report | VERIFIED 2026-12-22 |

**Release status: VERIFIED — live at https://edunexus.kibm.in.**

---

## 11. Addendum — Production new-content seed (2026-12-22, owner-approved)

- Pre-seed backup: `/root/edunexuspro-backups/nexus_pre_content_seed_20261222_040550.dump` (`chmod 600`, SHA-256 `e546d0c337a67c7c9485aa7c098332d3442894c8f77bfc10cf224a3af1be34eb`) + off-server copy (checksum matched).
- Seeded on production: **25 new courses** (125 modules, 500 topics, 2,500 topic+chapter quiz questions), **14 learning paths** (27 course links), **8 internship programs**, Python **workshop** (3 steps) + **lab**, **25 interactive challenges**. Existing 9 legacy courses/practice/settings preserved; content scripts idempotent.
- Verified production totals: Course **34** (all published; 0 new courses missing content), Category 10, Module **305**, Topic **1207**, QuizQuestion **6758**, FinalExamQuestion 156, PracticeQuestion 5, Challenge **25**, LearningPath **14**, LearningPathCourse **27**, InternshipProgram **8**, WorkshopStep 3, Lab 1, Setting 5, LegacyCertificateRecord **40**.
- Identity unchanged (70 users / 1 ADMIN / digest `e8e8a027e24f769d89bd303d5b83d408`); `/health` 200 CONNECTED; `/api/courses` 200 (34 courses), `/api/learning-paths` 200 (14 paths), legacy verify sample 200 verified, admin login 200 ADMIN.
