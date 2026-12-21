# EduNexus Pro — QA & Test Strategy

**Type:** Strategy & acceptance criteria · **Author:** Agent 6 (QA & Testing Engineer) · **Date:** 2026-12-21  
**Repo:** `/home/abhi/repo/edunexuspro` · **HEAD:** `dcd39d5` (`master`) · **Status:** Proposal (read-only; no source/config/git/deploy changes)  
**Evidence convention:** paths relative to repo root unless absolute; line refs verified against current tree. Current-state observations are distinguished from proposed requirements.

---

## 1. Purpose and Non-Negotiables

This strategy defines how EduNexus Pro proves the next phases work without regressing the live platform: **P0** security/integrity; **P1** free learning (lessons, quizzes, finals, practice, paths without payment gate); **P2** Monaco/editor/challenge runner/sandbox; **P3** assignments/projects/dashboard/notifications/forum/search; **P4** certificate-only payment, single shared admin, issue/download/public QR verify; **migration/release** (old-student reset, dry-run, backup/restore, prod smoke).

Non-negotiables:
1. **No feature is `VERIFIED` without reproducible evidence** (command + result + artifact + commit SHA).
2. **No production data in tests**; fixtures are synthetic.
3. **No destructive DB operations** against shared/local/prod databases; migration tests use ephemeral Postgres.
4. **Security and money paths are P0 release gates.**
5. **Free learning and certificate payment are independent invariants:** learning never requires payment; certificates never bypass eligibility/payment/admin verification.

---

## 2. Current Test Infrastructure and Gaps (Verified)

### 2.1 Backend
- `npm test` exits 1: `backend/package.json:10` prints “no test specified” and exits 1 (ran and confirmed).
- `backend/jest.config.js:1-10` expects `ts-jest` and `testMatch: ['**/*.test.ts']`, but neither `jest` nor `ts-jest` is in `backend/package.json:45-56` or installed (`node_modules/.bin` has no `jest`).
- Existing tests are **manual scripts**, not Jest: `backend/tests/task{4_security,5_catalog,6_banner}_tests.ts`; filenames do not match `*.test.ts`, and they use custom `check()` arrays.
- They couple to a **live local server + shared real DB**: `backend/tests/task4_security_tests.ts:9-14` creates `PrismaClient`, calls `http://localhost:5000/api`, mints JWTs from `JWT_SECRET`, and mutates/cleans rows; `task5_catalog_tests.ts:10-14` and `task6_banner_tests.ts:10-14` need a running server/local assets. Task4 tail hard-codes baseline counts (`prog===1`, `cert===3`, `pay>=3`) valid only on one dataset. No per-test isolation/factories/transaction reset.
- `backend/tsconfig.json` includes only `src/**/*`, so test compile errors escape `npm run build`.
- Runtime vs CI Node mismatch: `backend/src/services/challengeRunnerService.ts:2` imports `DatabaseSync` from `node:sqlite` (Node 22+); `backend/Dockerfile:1` uses `node:24-alpine`; `.github/workflows/ci.yml:20,50` pins Node 20.

### 2.2 Frontend
- No test script/framework: `frontend/package.json:6-11` has only `dev/build/lint/preview`; `:31-44` has no Vitest/Jest/Testing Library/Playwright. No test config or files.

### 2.3 CI/CD and Deploy
- `.github/workflows/ci.yml:36-38` comments out backend tests; no Postgres/Redis service (`:9-38`); frontend runs lint/build only (`:58-64`).
- `.github/workflows/deploy.yml:3-9` triggers on `main`, but repo default/current branch is `master`; `:45-58` only builds Compose (e2e commented), no deployment/smoke.
- Deploy-script safety diverges: root `deploy.sh:23` does `git pull origin main`, no backup; `scripts/deploy.sh:38-50` backs up via `pg_dump` first; `wrap_and_deploy.sh:45` runs `docker compose down` with no backup; `backend/Dockerfile:25-30` runs `prisma migrate deploy` on container start.

### 2.4 Database and Migrations
- `backend/prisma/schema.prisma` has **30 models**; `grep '^model'` vs `grep "CREATE TABLE" backend/prisma/migrations` shows only **22 tables**. Missing: `Project`, `Discussion`, `ForumComment`, `PracticeQuestion`, `PracticeAttempt`, `CertificateRecord`, `ContactMessage`, `Setting` (`schema.prisma:281-473`). A fresh DB cannot bootstrap via `migrate deploy`, though `backend/Dockerfile:30` relies on it.
- Local DB is explicitly not migration-managed: `CURRENT_STATE.md:63` and `PROJECT_CONTEXT.md:45`.
- `backend/prisma/verify_data_safety.ts:8-57` only prints counts/orphan checks; no baseline file, assertions or failing exit status.
- `backend/scripts/cleanup_test_accounts.ts:1-42`: dry-run default, test-domain allowlist, protects Payment/CertificateRecord owners, JSON backup before `--apply` — good pattern, not automated.

### 2.5 Existing Playwright Harnesses (outside repo)
- `~/playwright/run.sh:1-34`: `playwright-core` launcher, headed default/`--headless` for CI/prod.
- `~/playwright/task7-viewport-sweep.js:19-31`: widths 320/375/390/414/768/1024/1280/1440/1920, checks `scrollWidth<=innerWidth`, nav breakpoints at `<1024` vs `>=1024`; imports local Prisma/JWT.
- `~/playwright/critical-journeys.js:1-38`: drives real register/login and public verify with synthetic `@nexus.test` user; notes JWT injection bypasses real auth.
- `~/m049-prod-smoke.js:1-77,160-257`: admin env login, API recorder flags non-GET as `WRITE`, fails on ≥400/pageerror/console error, compares displayed analytics to API ground truth, checks responsive admin tabs.
- `~/playwright/a11y-audit.js:1-70`: DOM audit of accessible names, labels, headings, focus, alt, contrast.
- **Gaps:** hardcoded `/usr/bin/google-chrome` and repo paths, local `.env`/DB dependency, no committed config/specs/traces/artifacts/fixtures.

### 2.6 Known Defects/Behaviors Tests Must Expose or Lock
1. **Quiz XP ordering bug:** `backend/src/services/quizService.ts:128-136` creates passing `QuizResult`, then `:142-148` queries `findFirst({passed:true})`; the new row matches, so XP/badges at `:147-171` never award. Test first pass awards 100/150 XP+badges; repeat awards nothing.
2. **Forum unscoped read:** `backend/src/routes/forum.ts:23` gates only if `courseId` present; `:25-28` leaves `whereClause` empty otherwise → authenticated user can list all courses’ discussions. Test rejects/limits unscoped reads.
3. **PayPage comment/behavior mismatch:** `frontend/src/pages/PayPage.tsx:219` says VERIFIED only for free/coupon, while `backend/src/services/paymentService.ts:192-201` always sets PENDING; UI has a VERIFIED branch (`PayPage.tsx:238-246`). Test asserts manual admin verification for all orders including ₹0.
4. **Learning/payment coupling (current):** `paymentService.ts:206-235` activates Enrollment on VERIFIED; learning routes use `requireEnrollment` (`routes/course.ts:39-45`, `quiz.ts:17-76`, `challenge.ts:18-88`, `assignment.ts:26,66,235`, `project.ts:26,62,216`). P1 changes this; migration tests must prove old payment benefits disabled for learning while financial/audit history stays.
5. **No final exam** despite `FinalExamQuestion` model/table (`schema.prisma:445-456`); **editor is textarea** (`CodePlayground.tsx:124`, `ChallengeRunnerPage.tsx:255`); **certificate download print-only/desktop** (`Certificate.tsx:468-485`); **no notifications/search API** (only toast `UIContext.tsx:97-114` and internship email); **migration drift**.

### 2.7 Security Invariants to Regression-Lock
JWT HS256 pin + DB user reload (`middleware/auth.ts:19-24`); server admin check (`auth.ts:35-41`, UI `App.tsx:47-52` only defense-in-depth); rate limiter IP+route pattern (`middleware/rateLimiter.ts:16-27`); enrollment helpers (`services/enrollmentService.ts:41-61`); payment state machine/ownership/manual verify (`paymentService.ts:124-127,177-203,211-260`); quiz ownership + served denominator (`quizService.ts:62-104`); random cert IDs/admin PENDING-verified/legacy no-PII (`certificateService.ts:12-31,184-205,215-251,344-363`); sandbox temp-file/env-PATH-only/limits/kill (`sandboxService.ts:9-24,37-47,98-123,129-151,171-197`); URL/filename sanitizers (`middleware/validate.ts:15-29`); Helmet/CSP/CORS/1 MB limit (`index.ts:57-95,100`).

---

## 3. Recommended Test Stack (Compatible)

**Backend: Jest + ts-jest + Supertest + real Postgres 15.** Keep existing Jest intent; add exact-pinned `jest`, `ts-jest`, `@types/jest`, `supertest`, `@types/supertest`; run on **Node 24** to match Docker/node:sqlite. Refactor `backend/src/index.ts:158-160` (listens on import despite `export { app }` at `:188`) into `app.ts` (no listen) + `server.ts`, or guard listen, so Supertest imports without binding. Use an ephemeral Postgres 15 (CI service/Testcontainers), test DB name guard (`_test`), transaction rollback/truncate per test. Use real DB for ownership/unique/transaction tests (payments/coupons/certs), mock Prisma only for pure unit logic; mock SMTP, fake timers for rate windows. Coverage: ≥80% changed services/security middleware; 100% branches for payment state machine, enrollment, certificate verification, role checks.

**Frontend: Vitest + Testing Library + MSW + axe.** Add `vitest`, `@vitest/coverage-v8`, `jsdom`/`happy-dom`, `@testing-library/react`, `user-event`, `jest-dom`, `msw`, `axe-core`/`vitest-axe` compatible with React 19/Vite 8. Test hooks (`useQuiz`, `useCourseDetail`, `useCourses`), contexts, `CourseCard`, `EnrollmentPanel`, `Quiz`, `CodePlayground`, `Certificate`, admin tables/forms; MSW at HTTP boundary; `userEvent` interactions.

**E2E: committed Playwright (`@playwright/test`).** Port proven harness patterns (write-free recorder, ground-truth comparison, viewport sweep, real login for auth, synthetic fixtures/cleanup). Headless CI, headed local; trace/screenshot/video on failure. Inject auth storage only for read-only admin views; never use prod credentials.

**Content validation:** committed script validating `backend/prisma/new_courses_catalog.ts`, `backend/prisma/content/`, `cadd_curriculum.json`, seeds: unique IDs/slugs, prices≥0, published courses have modules/topics, non-empty lesson content, quiz options include `correctAnswer`, assertion count boundaries, banner asset existence (`backend/public/course-banners`), no answer keys in public payloads.

**Migration tests:** `prisma migrate diff --from-migrations ... --to-schema-datamodel ... --exit-code` (currently fails due to drift); empty Postgres → `migrate deploy` → diff zero → seed; legacy snapshot restore → reset migration assertions/idempotency/rollback; `pg_dump -Fc` → restore round-trip/checksum.

---

## 4. Test Pyramid and Structure

Target: ~55–65% backend unit/service, 20–25% API integration (Supertest+Postgres), 10% frontend component/hook, 5–10% E2E/smoke; security/migration gates mandatory.

```text
backend/tests/{unit,integration,fixtures,helpers,manual}/
frontend/src/**/__tests__/ + frontend/src/test/setup.ts
e2e/{specs,fixtures,helpers,playwright.config.ts}
scripts/validate-content.ts
tests/migration/
docs/quality/evidence/          # generated evidence artifacts
```

Port `task4/5/6` expectations into unit/integration tests; archive originals under `manual/`.

---

## 5. Phase Acceptance Criteria and Scenarios

Every scenario needs an ID, executable test and evidence link. Acceptance requires all scenarios passing on the target commit/environment.

### 5.1 P0 — Security and Integrity Baseline (release blocker)
Acceptance: P0 security matrix (§6) passes with zero critical/high; §2.7 invariants regression-tested; DB bootstraps from zero with drift green; CI blocks merges on P0.

- **P0-AUTH-01:** missing/malformed/expired token → 401; `alg:none`/RS256 confusion → 401/403; deleted-user token → 404; non-admin on every `/admin` route → 403.
- **P0-IDOR-01:** user B cannot read/modify A’s progress/payments/certificates/assignments/projects/internships/notifications; forged body `userId` ignored.
- **P0-ENROLL-01:** SUSPENDED/EXPIRED/none enrollment blocked on currently premium routes (baseline; policy explicitly updated in P1).
- **P0-PAY-01:** client amount ignored; order `INITIATED`; verify `PENDING` even ₹0/coupon; only admin verify → `VERIFIED`; fail cannot follow verify; duplicate verify rejected/idempotent per contract; coupon single-use/release atomic; delete admin-only.
- **P0-QUIZ-01:** foreign course/week/topic questions 403; subset denominator cannot inflate score; threshold 60%; no `correctAnswer` in GET; XP/badges once (currently fails — §2.6.1).
- **P0-CERT-01:** random 64-bit credential IDs; legacy IDs no PII; PENDING no PII; public verify rate-limited (20/min per route bucket), non-enumerable.
- **P0-RATE-01:** login/register/forgot-reset/verify/coupon/payments/sandbox/challenge-run hit 429; spoofed `X-Forwarded-For` does not bypass.
- **P0-INPUT-01:** URLs reject `javascript:`/`data:`/`vbscript:`/`//host`; filename traversal stripped; >1 MB JSON 413; Zod rejects malformed/unknown bodies.
- **P0-HEADER-01:** Helmet/CSP present; CORS rejects unlisted origins; no secrets in responses/logs.

### 5.2 P1 — Free Learning Foundation
Acceptance: authenticated user with **no payment/enrollment** accesses lessons/modules, quizzes, final exams, practice, paths; anonymous catalog/detail public with bodies/answers redacted; payment/eligibility gates apply only to certificates; free progress (module/topic/course/quiz) works; server-enforced, not UI-hidden.

- **P1-FREE-01:** free user reads every course/module/topic, submits/passes quiz, sees progress increment; no 402/403 on learning endpoints/finals/paths.
- **P1-FREE-02:** no lesson paywall UI/CTA; enrollment/pay UI is certificate-only and does not block content.
- **P1-FREE-03:** anonymous public catalog/detail exposes metadata only (no `text`, `code`, `correctAnswer`, `solutionCode`, PII); authenticated free user gets full lessons.
- **P1-FREE-04:** certificate eligibility still requires completion + any final-exam/pass rules; eligibility does not grant learning access or auto-issue certificate.
- **P1-FREE-05:** direct API/UI bypass attempts and cross-user token tests return correct auth/ownership results without payment dependency.
- **P1-FREE-06:** XP/badges/leaderboard rules match spec after XP-order fix; no duplicate XP.
- **P1-FREE-07:** paths and final exams render from server data; empty/error/broken path states handled.

### 5.3 P2 — Coding, Practice and Sandbox
Acceptance: Monaco/editor loads/persists/submits on desktop/tablet/mobile; no XSS from markdown/code/output; server-side grading for HTML/CSS/JS/Python/SQL; `solutionCode` never exposed; completion only on all assertions; sandbox enforces limits/no host secret access; practice/daily work for free learners; leaderboard privacy holds.

- **P2-EDITOR-01:** component tests for mount/language switch/reset/save/preview/errors; E2E type+run+output.
- **P2-CHAL-01:** pass/fail per type; partial assertions fail; `POST /:id/complete` rejected when `testCode` non-empty; `solutionCode` absent; sequential unlock per spec.
- **P2-SANDBOX-01:** shell metacharacters run only as file content; no `JWT_SECRET`/`DATABASE_URL` via env/proc; network isolated best-effort; loop/CPU kill ~3s (compile ~8s); memory cap; output ≤4096; file writes bounded; process-group kill; unsupported language/ >20k chars rejected; SQL runner cannot escape/attach/write files; quota 10/min sandbox, 15/min challenge.
- **P2-PRAC-01:** free-user practice/daily scoring, streak/lastActiveAt, public leaderboard redaction, auth-only leaderboard.
- **P2-ERR-01:** 429, timeout, compile error, sandbox unavailable, unsupported language render safe UI states.

### 5.4 P3 — Assignments, Projects, Dashboard, Notifications, Forum, Search
Acceptance: assignments/projects work for free learners with ownership/privacy; dashboard uses real server metrics; notifications authenticated/owned/read-idempotent; forum course-scoped; search access-controlled/no answer/PII leak.

- **P3-ASG-01:** assignment/project submit/status/admin pending-all-evaluate; link sanitizer on create and read; `javascript:`/traversal rejected; cross-user patch/read 403; `shareSolution=false` hides from peers; feedback owner/admin only.
- **P3-DASH-01:** counts/progress match DB ground truth for fresh/partial/completed/admin/empty; loading/error/empty states; no hardcoded metrics.
- **P3-NOTIF-01:** event creates notification; list only own; unread count; mark-read; B cannot read/update A; XSS payload rendered safely.
- **P3-FORUM-01:** unauth 401; course-scoped read/post requires access; omitted `courseId` cannot list all (current defect §2.6.2); limit clamp 1..100; delete owner/admin only.
- **P3-SEARCH-01:** results only published/accessible; anonymous no premium bodies; query safe; empty/error states.
- **P3-PROFILE-01:** profile/settings whitelist fields; cannot set `role`/`points`/`badges`; password change verifies current password.

### 5.5 P4 — Certificate-Only Payment, Certificates, Single Shared Admin
Acceptance: full **eligibility → payment → admin verification → issuance → download/print → public QR verify**; payment only gates certificate; issuance requires eligibility + VERIFIED payment (unless documented/tested admin grant); new cert PENDING; public verify no PII until admin VERIFIED; unverify returns PENDING; single shared admin enforced server-side; admin cannot self-delete.

- **P4-FLOW-01 (E2E+API):** free learner completes course/final → eligibility OK → checkout server price → submit UPI proof → PENDING → cannot obtain certificate data → admin verifies payment → generate returns PENDING credential → admin verifies credential → `/verify?id=...` shows VERIFIED expected fields → certificate renders/print works.
- **P4-ELIG-01:** incomplete progress 403/blocked; no VERIFIED payment 402/blocked; unpaid/failed don’t unlock; documented admin override tested.
- **P4-CERT-02:** certificate endpoints enforce self/admin, PENDING and payment rules; re-generation preserves existing credential ID; internship certificate path separate.
- **P4-CERT-03:** verify unknown/malformed/PENDING/VERIFIED/legacy IDs: exact status/messages, no PII, rate limit; QR URL resolves/renders.
- **P4-DOWNLOAD-01:** responsive/print layout, print CSS hides nav/buttons; PDF sanity; public verify mobile; document current mobile limitation (`Certificate.tsx:474-477`).
- **P4-ADMIN-01:** all admin endpoints 401/403 appropriately; admin tabs load real data; verify/unverify idempotent + `verificationStatus`/`verifiedAt`; single-admin invariant; self-delete blocked.
- **P4-PAY-02:** coupon/zero still manual verify; coupon race rollback; other user’s order 403; duplicate/fail-after-verify transitions rejected; audit retention.
- **P4-MIGRATION-LEARNING:** free learning works with legacy VERIFIED payments present and with zero payments.

### 5.6 Migration/Release — Old-Student Reset Migration
Prove on representative synthetic snapshots before any production run.

- **MIG-01 Counts/IDs preserved:** `User` count, min/max/sum IDs and all sampled IDs survive; emails/names/roles unchanged; policy-defined audit/financial tables (`Payment`, `CertificateRecord`, `Internship`) retain counts/IDs; baseline JSON manifest diffed.
- **MIG-02 Password compatibility:** old bcrypt hash preserved/compatible; pre-migration password logs in; wrong password fails; reset flow works; hash never logged.
- **MIG-03 Old learning reset:** old `CourseProgress`/`ModuleProgress`/`TopicProgress`/`QuizResult` match reset policy exactly; unrelated data untouched; second run idempotent.
- **MIG-04 Old certificate access disabled:** old certs no longer publicly verify/access per policy; public verify returns defined disabled/non-verified response with no PII; admin can still audit history; legacy enumeration blocked.
- **MIG-05 Old payment benefits disabled:** old VERIFIED payments no longer gate/free learning; payment rows remain as audit with amounts/statuses; no auto-unlock of new certificates unless policy re-entitles; new payment grants certificate benefits only.
- **MIG-06 New progress works:** migrated and new users can complete lessons/quizzes/finals/practice, persist progress; new cert flow works after verified payment.
- **MIG-07 Dry-run/backup/restore:** run migration on restored snapshot/scratch DB; `pg_dump -Fc` backup restores cleanly with matching manifest/checksums; transaction rollback or documented restore rehearsal timed.
- **MIG-08 Backup safety:** deploy-backed migration (`scripts/deploy.sh:38-40` pattern) asserts non-empty restorable backup; no `migrate reset`/`--accept-data-loss` in scripts.

---

## 6. Security Test Matrix

| Area/Threat | Vectors | Layer | Expected |
|---|---|---|---|
| AuthN/JWT | missing/malformed/expired, `alg:none`, HS/RS confusion, deleted-user token, body userId spoof | Integration/unit | 401/403/404; identity only from token |
| AuthZ/RBAC | non-admin on every admin route, protected route unauth, client role tamper | Integration/E2E | 403/401; server authority |
| IDOR | cross-user payment/progress/cert/assignment/project/internship/notification/profile IDs | Integration | 403/404, no leak |
| Rate limits | login/register/reset/verify/coupon/payments/sandbox/challenge, rotating XFF | Integration/load | 429 per budget; per-route buckets; no XFF bypass |
| Payment/coupon | amount tamper, negative/zero, resubmit, student verify, fail-after-verify, coupon race/reuse, ownership swap | Integration (real PG tx) | Server price; state machine; rollback; admin-only verify |
| Quiz/exam | answer key leak, foreign IDs, subset denominator, score inflation, repeat XP | Integration/unit | 403/400; denominator=served set; XP idempotent |
| Certificate | predictable IDs, legacy PII, PENDING leak, forged ID, unverify, transition abuse | Integration/E2E | Random IDs; PII only VERIFIED; rate-limited; admin-only |
| Sandbox | shell injection, env/proc reads, filesystem/network/reverse shell, imports/vm escape, timeout/CPU/memory/output bombs, concurrent spam, SQLite ATTACH/PRAGMA | Execution/integration | Isolated process; PATH-only env; caps; network blocked best-effort; no secrets |
| Injection/XSS | stored URL schemes, markdown/HTML forum/notification/lesson content, filenames, search input, Prisma/raw SQL | Unit/integration/E2E | Sanitized/escaped; DOMPurify; no stored XSS |
| Headers/transport | Helmet/CSP, CORS allowlist, 1 MB limit, TLS/redirect | Integration/smoke | Headers correct; unlisted origin rejected; 413 |
| Privacy/leaks | forum unscoped list, leaderboard PII, public lesson/answers, internal errors | Integration/E2E | Scoped/redacted; generic errors |
| Secrets/config | repo scan, logs, sandbox env, built bundle (`VITE_*` only), dependency audit, drift, mass assignment | CI/static + runtime | No leaks; no critical/high CVEs; zero drift; protected fields |

---

## 7. Responsive Viewport Matrix

Use existing sweep precedent (`~/playwright/task7-viewport-sweep.js:19-25`):

| Class | Viewports | Assertions |
|---|---|---|
| Mobile | 320×700, 375×812, 390×844, 414×896 | No horizontal overflow; hamburger nav; tap targets ≥44px; modals/editor/quiz/cert/verify readable; no clipped controls |
| Tablet portrait | 768×1024 | Grid collapse; nav behavior; tables scroll inside containers |
| Tablet landscape | 1024×768 | Desktop nav at `lg`; admin tabs/tables no overflow; editor splits usable |
| Desktop | 1280×800, 1440×900, 1920×1080 | No overflow; centered layouts; certificate print Landscape A4 sanity |

Pages: Home, `/courses`, course detail (lesson/editor/quiz/enrollment), Practice, Challenge list/runner, Dashboard, Certificate (screen+print), Verify, Login/Register/Reset, Admin all tabs, Assignments/Projects, Forum/Search/Notifications, Internship, legal pages. Also test 200% zoom, reduced-motion, touch/keyboard paths.

---

## 8. Accessibility Approach

Target **WCAG 2.1 AA**; mandatory on P0 pages (Login, Catalog, Lesson, Quiz, Certificate/Verify, Checkout, Dashboard).

1. **Automated:** `vitest-axe` on components; Playwright `@axe-core/playwright` at 375 and 1440; port `~/playwright/a11y-audit.js:1-70` checks (acc names, labels, heading order, focus, alt, contrast). Gate zero critical/serious.
2. **Keyboard:** tab order through nav/dialogs (focus trap/restore)/quiz/editor/verify/forms; no traps; visible focus; Escape closes; Enter/Space activate; semantic buttons/links replacing clickable `div`s; labels on inputs.
3. **Semantics:** landmarks, heading hierarchy, error association (`aria-describedby`, `role=alert`), result announcements, table headers, icon-button `aria-label`, live regions for toasts/results.
4. **Contrast/motion:** ≥4.5:1 normal / ≥3:1 large in dark+light; `prefers-reduced-motion`.
5. **Manual:** certificate print readability/QR text alternatives, verify errors, mobile nav names. Evidence: axe JSON, screenshots, page checklist/date/tester/commit.

---

## 9. Data-Safety and DB Snapshot Approach

- **Synthetic only:** reserved test domains (`test.dev`, `test.local`, `nexus.test`), `user+<runid>@nexus.test`, generated fixtures; never copy real student data.
- **Hard guard:** tests refuse `NODE_ENV=production` or any non-test DB name/host (use `edunexus_test_<runid>`); CI never reads prod `DATABASE_URL`.
- **Deterministic fixtures:** factories for courses/modules/topics/questions/challenges; fixed IDs/timestamps where needed, unique per-run emails; precomputed bcrypt fixture hashes; never rely on local seed counts.
- **Snapshot manifest:** extend `verify_data_safety.ts` (`:8-57` prints only) into helper capturing per-table counts, min/max/ID-hash, User email set, payment status/amount aggregates, certificate codes, orphan/FK checks; compare before/after migration, fail on unexplained deltas.
- **Backup/restore rehearsal:** `pg_dump -Fc` + SHA-256; restore to scratch DB; manifest equality; time restore; app health check. Backups outside repo, never committed.
- **Isolation/cleanup:** transaction rollback per integration test; uniquely tagged E2E data with explicit teardown; follow `cleanup_test_accounts.ts:1-42` cascade protection (never blind-delete payment/cert owners); ephemeral DB destruction preferred.
- **Banned:** `prisma migrate reset`, `db push --force-reset`, volume deletion, `--accept-data-loss` on shared/local/prod; only ephemeral test DBs may reset.

---

## 10. CI/CD Pipeline Design

Fix branch mismatch first: repo default is `master`; `.github/workflows/deploy.yml:3-9` watches `main`. Use `master` consistently, PR CI separate from protected-branch deploy with environment approval.

PR/push jobs (Node 24):
1. **Static:** npm ci both apps; `prisma validate`/generate; backend `tsc --noEmit`; frontend lint/build; secret scan; high-severity audit.
2. **Backend unit/integration:** Postgres 15 (+Redis or mock) services; tested DB bootstrap; Jest coverage/JUnit; thresholds.
3. **Frontend unit:** Vitest coverage, MSW, Testing Library, axe.
4. **Content validation:** `scripts/validate-content.ts`.
5. **Migration:** fresh `migrate deploy` + zero drift; legacy snapshot reset MIG-01..06 + idempotency; backup/restore MIG-07.
6. **E2E:** stack + seeded test DB, Playwright headless, key specs (auth, free learning, coding/sandbox, cert flow with mocked SMTP, admin, responsive, a11y); upload traces/reports.
7. **Release gate:** require all; attach evidence bundle to commit.

Deploy: CI gates → pre-deploy backup + verify restorability → safe deploy (`scripts/deploy.sh` pattern) → `/health` → write-free prod smoke → rollback/restore on failure; no untested destructive migrations.

Local commands to wire: `test:unit`, `test:integration`, `test:e2e`, `validate:content`, `db:migrate:test` with PASS/FAIL evidence.

---

## 11. Production Smoke Checklist

Post-deploy, read-only/write-free by default, dedicated smoke/admin credential from secrets; reuse `m049-prod-smoke.js` recorder (flag non-GET `WRITE`, fail HTTP≥400/pageerror/console error, compare UI numbers to API ground truth).

1. **Liveness:** `/health` 200 `database: CONNECTED`; `/` API banner; HTTPS root loads.
2. **Public:** Home, `/courses` filters/search, course detail redacted, `/verify`, `/about`, `/contact`, `/internship`, legal pages; no console/page errors; no overflow at 375/768/1440.
3. **Auth:** smoke login or `/api/auth/me` with token; guard redirect; logout; no rate-limit lockout.
4. **Certificate verify:** known approved sample verifies; unknown returns defined message; QR URL resolves; no PII on PENDING/legacy; rate limit sane.
5. **Admin read-only:** `/admin` loads; Payment Audits, User Management, Syllabus CMS, Contact Messages/Settings, Referral Tracker, Analytics; backing GETs resolve; numbers match API ground truth; tabs clickable; zero writes. Any write smoke needs pre-approved throwaway fixture + backup/cleanup, never real rows.
6. **Learner read paths:** lesson/quiz/dashboard/practice/challenge listing; P1+ free-learning path has no payment gate.
7. **Infra/assets:** banners 200 with image type; caching/TLS/redirects; containers healthy; no migration errors in logs.
8. **Sign-off:** report with timestamp, deploy SHA, URLs, pass/fail, artifacts; any FAIL blocks release/triggers runbook.

---

## 12. Test Data and Fixtures Strategy

- **Synthetic only:** no prod exports/emails/screenshots of real users.
- **Canonical sets:** `freeLearner`, `paidLearner`, `pendingPayment`, `certifiedUser`, `pendingCert`, `admin`, `otherUser`, plus legacy cert/payment fixtures for reset tests.
- **Isolation:** ephemeral DB per CI run with test-name guard; transaction rollback/truncate; unique run tag for E2E; explicit teardown.
- **Secrets:** CI secrets/env only; never committed or logged; fail if `.env` values leak into reports; fake test-only JWT secret.
- **Cleanup:** follow dry-run/allowlist/protect-financial-and-certificate rules (`cleanup_test_accounts.ts`); prefer destroying ephemeral DB over deleting shared rows.
- **Time control:** fake timers/clock for rate windows, reset expiry, cert dates/streaks; avoid real sleeps outside state-based E2E waits.

---

## 13. Evidence Report Format and Definition of Done

| Status | Meaning |
|---|---|
| `VERIFIED` | Required tests executed on target commit/env and passed; artifacts linked; reviewer confirmed |
| `PARTIAL` | Some pass, others fail/not run; not releasable |
| `NOT VERIFIED` | No execution evidence or code inspection only |
| `BLOCKED` | Cannot run due to env/infra/approval |

**Rule:** no feature/phase/release may be labelled `VERIFIED` without linked evidence; build-pass or manual spot-check is insufficient where acceptance requires test execution.

Evidence under `docs/quality/evidence/<phase>/<YYYY-MM-DD>-<commit7>-<runid>/` (or CI artifacts):
- **Metadata:** SHA, branch, environment, Node/Postgres versions, timestamp, operator, commands.
- **Result table:** test ID, requirement, layer, command, `PASS/FAIL/BLOCKED/NOT RUN`, duration, artifact path.
- **Artifacts:** JUnit/JSON, coverage summary, Playwright traces/screenshots, migration before/after manifests, backup-restore checksums, smoke logs; redact secrets/PII.
- **Risks/waivers:** known failures, severity, owner, fix/waiver approver.
- **Summary:** pass/fail/skip counts, blockers, release recommendation.

Example row: `P4-FLOW-01 | eligibility→pay→admin verify→issue→download→public verify | E2E+API | npx playwright test e2e/specs/certificate-flow.spec.ts | PASS | 42s | trace.zip, api-responses.json, manifest.json | dcd39d5`.

---

## 14. Risk-Based Prioritization and Definition of Done

Order by data loss/security/money, then learner access, then polish:
1. **P0 blockers:** auth/RBAC/IDOR, payment/coupon/cert forgery, quiz answer/XP exploits, sandbox escape/secret leak, old-student data reset, backup/restore, prod smoke gate.
2. **Pre-cert fixes:** migration drift (8 tables), CI branch/Node mismatch, quiz XP ordering, forum unscoped read.
3. **High:** free-learning boundaries/redaction, progress integrity, migration compatibility, content validation, editor/runner/sandbox limits, practice/leaderboard privacy.
4. **Medium:** assignments/projects privacy/review, dashboard truth, notifications/search/forum scoping, cert admin UX/print/responsive/a11y, single-admin hardening.
5. **Continuous low:** non-critical visual/a11y debt. P0 failure always blocks; P1 failure blocks its phase; P0-page a11y/responsive blocks phase completion.

**Feature DoD:** acceptance scenarios automated where feasible; P0/P1 security implications mapped to matrix; unit+integration/component tests green (plus E2E for critical journeys); content/validation/lint/type/build clean; axe critical/serious=0 and responsive matrix checked on touched pages; evidence bundle attached; docs updated; no secrets/PII.

**Phase DoD:** all phase criteria pass; migration dry-run/backup evidence if schema changed; prod-smoke readiness; no open P0/P1 bugs; residual risks documented/approved.

**Release DoD:** CI green; drift test green; migration dry-run + backup/restore verified; staging E2E green; backup-first deploy; write-free prod smoke passes; release report linked with statuses. Any `FAIL`/`PARTIAL`/missing evidence = not verified → hold or roll back.

---

## 15. Immediate Recommendations (Separate Approval Required)

1. Fix CI truthfulness: branch `master`, Node 24, Postgres/Redis services, enable tests, add drift check.
2. Add Jest/ts-jest/Supertest deps; split app/server; build test DB helper and first P0 suites (auth, payment, enrollment, quiz/XP, cert verify, forum scoping).
3. Add Vitest/RTL/MSW; port `/home/abhi/playwright` helpers into committed `e2e/` with fixtures/artifacts.
4. Fix 8-model migration drift; build legacy-snapshot migration/backup harness before reset work.
5. TDD first failing tests: quiz XP ordering, forum scoping, PayPage contract, content validation.

*End of strategy.*
