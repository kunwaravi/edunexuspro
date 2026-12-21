# EduNexus Pro — Existing Platform Reverse-Engineering Report

> **Date:** 2026-12-21 · **Repo:** `/home/abhi/repo/edunexuspro` · **Git:** `master` @ `dcd39d5` (`origin/master` equal). Pre-existing dirty files `M nginx/edunexus.conf` and untracked `MASTER-TASK-REPORT.html` were not touched.
> **Safety:** Read-only on source, schema, migrations, git and config. No code/config/data changed; no `.env` values printed. This file is the only output created.
> **Evidence:** Paths relative to repo root; `file:line` from checked tree. ⚠️ marks runtime/production claims not probed.

## 0. Executive Summary

EduNexus Pro is a live, Dockerized ed-tech platform built on a coherent spine: `Course → Module (week) → Topic → QuizQuestion` + `Enrollment` + `Payment/Coupon` + `CertificateRecord/Internship`, served by a React 19 SPA and an Express 5 / Prisma 6 / PostgreSQL 15 / Redis 7 API.

Verified totals: **30 Prisma models**, **15 migrations**, **16 mounted routers** with **97 handlers**, **34 seeded courses** (9 deep legacy + 25 newer; 70 content files), **305 modules / 1,205 topics / 6,758 quiz questions**, **11 coding challenges**, **18 practice questions**, **8 internship programs**, and **156 archived final-exam questions**.

Against the new owner rules, four core incompatibilities exist:

1. **Learning is paid-gated, not free.** Lessons, quizzes, challenges, assignments and projects require ACTIVE `Enrollment` (`backend/src/services/enrollmentService.ts:41-61`), created only by admin-verified payment (`paymentService.ts:211-236`), with pay CTAs and price badges throughout the UI.
2. **Payment is course enrollment, not certificate-only after assessments.** Certificate eligibility is completion **and** a VERIFIED course payment (`certificateService.ts:89-111`); no final exam or eligibility gate exists, and payment can occur before learning.
3. **Old entitlements remain active.** No legacy/disabled/archived flag exists on `User`; old progress, VERIFIED payments, enrollments and certificates remain live, returned by `/auth/me`, and publicly verifiable.
4. **Single shared Admin is not enforced.** Multiple `ADMIN` users are possible; admins can promote users (`authService.ts:323-374`); no last-admin guard, password-change endpoint (reset mail not wired), or audit log exists.

Key defects: quiz XP/badges are never awarded (`quizService.ts:128-171`); challenge completion writes `quizPassed` and can finish a course without quizzes (`challengeService.ts:150-187`); forum leaks all threads when `courseId` is omitted (`forum.ts:23-28`); payment proof can regress VERIFIED/FAILED to PENDING (`paymentService.ts:182-201`); admin re-approval repeats XP (`assignment.ts:196-210`, `project.ts:182-196`); certificate issuance has a duplicate race (`certificateService.ts:123-142`); **8 of 30 tables have no migration CREATE TABLE**, breaking fresh bootstrap; and `node:24-alpine` lacks C/C++/Python toolchains.

## 1. Architecture Overview

| Layer | Verified implementation | Evidence |
|---|---|---|
| Frontend | React 19.2.6, TS 6, Vite 8, Router 7, Tailwind 4, Framer Motion 12, Axios, react-markdown/remark-gfm, qrcode.react | `frontend/package.json:12-29` |
| Backend | Express 5 (CommonJS/TS), Prisma 6, Zod 4, JWT HS256, bcryptjs, helmet, cookie-parser, nodemailer, ioredis | `backend/package.json:37-49` |
| Database | PostgreSQL 15 via Prisma; `schema.prisma:5-8` | `docker-compose.prod.yml:46-59` |
| Cache | Redis 7 only for 5-min leaderboard cache; in-memory mock in non-prod without `REDIS_URL` | `lib/redis.ts:4-56`, `leaderboardService.ts:5-62` |
| Topology | Host nginx TLS → frontend `:8090`, backend `:5000` (loopback); Compose db+redis; external volume `edunexuspro_postgres_data` | `docker-compose.prod.yml`, `nginx/edunexus.conf:1-55` |
| Deploy | `scripts/deploy.sh` (backup → rsync → build → up → health); `wrap_and_deploy.sh` (down/build/up, no backup); `deploy.sh` pulls `main` | those files |
| CI | `ci.yml` builds/lints (tests commented); `deploy.yml` only triggers on `main` | `.github/workflows/ci.yml:30-40`, `deploy.yml:3-9` |
| State | Context (`Auth`/`Theme`/`UI`) + 3 hooks; no React Query/Redux; many inline Axios calls | `frontend/src/context/`, `hooks/`, `api/index.ts` |

**Backend bootstrap (`backend/src/index.ts`):** `./lib/env` first (required `JWT_SECRET` fail-fast, `lib/env.ts:14-23`); `trust proxy=1` (`:47-51`); Helmet API CSP (`:53-71`); CORS allow-list with dev localhost fallback (`:75-95`); JSON 1 MB (`:97-100`); `/static` from `backend/public` (`:102-106`); 16 mounts (`:114-129`); `/health` DB probe + `/` (`:131-153`); error handler (`:155-156`); graceful shutdown (`:158-187`).

**Runtime assumptions:** container start runs `npx prisma migrate deploy && npm start` (`backend/Dockerfile:30`), failing on a fresh DB (migrations create only 22/30 tables, §4.3). Production is historically migration-managed; local DB is not (`CURRENT_STATE.md:63-64`). Frontend builds with `VITE_API_URL=/api` (`frontend/Dockerfile:9`); nginx proxies `/api/` plus an **uncommitted** `/static/` fix (`nginx/edunexus.conf:23-39`); `CURRENT_STATE.md` says prod `/static/` still returns SPA HTML. SMTP is optional (`emailService.ts:40-63`) and **not passed by `docker-compose.prod.yml:9-18`** → prod mail likely `NOT_CONFIGURED` ⚠️. Historical prod counts (`CURRENT_STATE.md:26-33`) were not re-verified ⚠️.

## 2. Frontend Inventory

### 2.1 Routes (`frontend/src/App.tsx:69-102`)

| Access | Routes |
|---|---|
| Eager public | `/`, `/login`, `/register`, `/forgot-password`, `/reset-password`, `/verify` |
| Lazy public | `/courses`, `/terms`, `/privacy`, `/refund`, `/about`, `/contact`, `/internship`, `/internship/:slug` |
| `ProtectedRoute` | `/dashboard`, `/course/:id`, `/quiz/:courseId/:week`, `/quiz/:courseId/:week/:topicId`, `/practice/arena`, `/course/:id/challenges`, `/challenges/:challengeId`, `/pay/:courseId`, `/certificate`, `/internship-certificate`, `/internship/:slug/apply` |
| `AdminRoute` | `/admin` (`role === 'ADMIN'`) |
| Catch-all | `*` → `NotFound` |

`/course/:id` is auth-gated despite public course APIs; anonymous users can browse `/courses` only.

### 2.2 Pages/components

- **Landing/auth:** `Home.tsx` (1,208 lines; live `/stats`, DB featured courses, categories, marketing-only `LEARNING_PATHS`, public leaderboard, embedded login/register `:959-1065`, expired `DiwaliOfferPopup` `:1202`); `LoginPage.tsx` (password checklist, show/hide, `?ref=` referral `:42-57,352-383`); forgot/reset/`Verify.tsx`.
- **Catalog/course:** `CoursesPage.tsx` (fetches full catalog once; client-side filters `:30-75`); `CourseCard.tsx`; `CourseDetail.tsx` (1,927 lines; 3 views, topic locks, ReactMarkdown lessons `:1290`, custom code-step parser `:156-185`, `<pre><code>`, `CodePlayground` tryout, “Ask a Doubt” drawer, assignments + final project tab, `EnrollmentPanel` only when completed or `pay_debug=true` `:1689-1697`).
- **Assessment:** `Quiz.tsx` + `QuizHeader/QuizQuestion/ExamResultsModal` (5-min timer, confirm dialogs, results); `PracticeArena.tsx` (MCQ timer + coding mode with 3 hardcoded C/C++/IoT templates `:31-60`); `ChallengeListPage.tsx`; `ChallengeRunnerPage.tsx` (textarea editor `:255`, Run Tests, per-test rows).
- **Pay/certificates:** `PayPage.tsx` (UPI QR/deep-link, coupon, referral; invents random UPI reference `:233-236`; **zero responsive breakpoints**); `Certificate.tsx` (QR `:433-434`, `window.print()` `:481`, hardcoded “all 4 weeks” `:34`, no responsive breakpoints); `InternshipCertificate.tsx`.
- **Internships:** `Internship.tsx` (public; still says “pay the one-time credential fee” `:60`), `InternshipProgramDetail.tsx`, `InternshipApply.tsx` (auth-gated; no payment `:346`), `InternshipPrograms`, `MyInternshipApplications`, `AdminInternshipsPanel.tsx`, `components/admin/InternshipAdmin.tsx` (1,121 lines; records CRUD, complete/issue/verify, filters/pagination).
- **Dashboard:** `Dashboard.tsx` (821 lines; Overview/Leaderboard/Referrals, daily challenge, SkillRadar, progress-inferred milestone cards `:510-530`, tracks, internships; no training-certificate section).
- **Admin:** `AdminDashboard.tsx` (1,945 lines; 10 tabs in `adminTabs.ts`): Review Queue, Internships, Internship Records, Course Syllabus CMS, Payment Audits, User Management, Referral Tracker, Contact Messages, Analytics, Contact Settings. Includes “Direct Certificate Access Console” generating/previewing any student+track “bypassing payment & completion rules” (`:983-1097`), credential verify/un-verify, payment table, course/module/topic/question CRUD. `CreateCourseModal` limited to id/title/description/price/banner/comingSoon (`:62-136`); `TopicEditorModal` preview is plain `<pre>` (`:112-201`). No UI for challenges, practice, categories, internship programs, coupons, or forum moderation.

### 2.3 State/API/auth

`api/index.ts` uses `VITE_API_URL` (default `http://localhost:5000/api`), attaches Bearer token from `localStorage` (`:3-16`). `AuthContext.tsx` caches user+token; logout calls nonexistent `POST /auth/logout` (`:69`) then clears storage; no 401 interceptor/refresh. `ThemeContext.tsx` defaults dark and applies class in effect (`:13-28`); no pre-paint script. `UIContext` provides toasts/confirm. Hooks: `useQuiz` (`loading=false` initially), `useCourseDetail` (canonical id, payment status, 403→`moduleAccessDenied`), `useCourses`. Metadata duplicated in `config/courses.ts`, `Home` `coursePresentation`, `Dashboard` `courseMetadata`.

### 2.4 Responsive/a11y

Positives: Tailwind breakpoints broadly; mobile Chapters/Content toggle; `:focus-visible` (`index.css:93-97`); reduced-motion CSS + `<MotionConfig>` (`App.tsx:143-148`); accessible `Dialog` (focus trap/restore/Escape/scroll lock, `Dialog.tsx:1-120`), `Tabs`, `Input`/`Select` with `useId`/aria.

Gaps: **177/220 `<button>`s lack `type`**; clickable `div`s (`CourseDetail.tsx:906,947,1049,1197,1231,1280,1312`); unbound labels (`Contact.tsx:203-241`, admin forms); no skip link; Navbar dropdowns no roving focus, mobile drawer no focus trap/scroll lock (`Navbar.tsx:36-100,410-445`); `DiwaliOfferPopup` no focus trap/initial focus (`:16-109`); `SkillRadar` SVG unnamed; quiz timer not `aria-live` (`QuizHeader.tsx:10-38`); `PayPage`/`Certificate` unresponsive; `Verify` token branch lacks `h1` and routes to `/` (`Verify.tsx:99-176`).

## 3. Backend Inventory

### 3.1 Mounted routers / gating

Legend: **Pub** public · **Auth** JWT · **Adm** Auth+ADMIN · **Enr** Auth+ACTIVE Enrollment (ADMIN exempt) · **RL** rate-limited.

| Mount (`routes/`) | Endpoints / gating |
|---|---|
| `/api/auth` (`auth.ts`) | `POST /register` Pub RL5/5m; `/login` Pub RL10/m; `/forgot-password` Pub RL5/m; `/reset-password` Pub RL10/m; `GET /me` Auth; admin users `GET/DELETE/PUT` Adm (self-delete blocked; no Zod/role allow-list) |
| `/api/courses` (`course.ts`) | `GET /` Pub; `GET /:courseId/public` Pub; `GET /:courseId/module/:week` Auth+Enr; `GET /:slug` Pub; course/module/topic CRUD Adm (create validated) |
| `/api/quiz` (`quiz.ts`) | `GET /questions/topic/:topicId`, `GET /questions/:courseId/:week`, `POST /submit` Auth+Enr; question CRUD Adm |
| `/api/certificate` (`certificate.ts`) | `GET /verify/:credentialId` Pub RL20/m; admin list/verify/unverify Adm; `GET /:courseId` Auth+service gate; `GET /internship/:internshipId` Auth Own/Adm; `GET /:userId/:courseId` Own/Adm |
| `/api/internships` (`internships.ts`) | Admin list/CRUD/complete/certificate; `GET /mine` own; `GET /:id` Own/Adm |
| `/api/payments` (`payment.ts`) | Admin list/verify/fail/delete; `GET /status/:courseId` Auth; `POST /coupon/validate` RL20/m; `/create-order` RL10/m; `/verify` RL10/m + ownership |
| `/api/practice` (`practice.ts`) | `GET /questions`, `POST /submit`, `GET /daily`, `POST /daily/submit`, `GET /leaderboard` Auth; `GET /leaderboard/public` Pub. No enrollment gate |
| `/api/forum` (`forum.ts`) | All Auth; course-scoped read/post/comment check enrollment; `GET /` checks only if `courseId` supplied; delete owner/Adm; no rate limit |
| `/api/assignments` (`assignment.ts`) | status/submit/solutions/privacy Auth+Enr; admin pending/all/evaluate Adm |
| `/api/projects` (`project.ts`) | same pattern as assignments |
| `/api/contact` (`contact.ts`) | `GET /settings` Pub (all Setting rows); `POST /` Pub RL5/5m; admin messages/settings |
| `/api/challenges` (`challenge.ts`) | `GET /course/:courseId` Auth+Enr; `/counts` Auth; `GET /:id` Auth+Enr; `POST /:id/run-test` RL15/m; `/complete` Auth+Enr (graded tests rejected) |
| `/api/sandbox` (`sandbox.ts`) | `POST /run` Auth RL10/m |
| `/api/stats` (`stats.ts`) | `GET /` Pub aggregate counts |
| `/api/internship` (`internship.ts`) | programs list/detail Pub; apply + my-applications Auth own |
| `/api/internship/admin` (`internshipAdmin.ts`) | Router-level Auth+Adm; applications list/stats/get/status/respond |

### 3.2 Services/middleware/validation/transactions/uploads/Redis/errors

- **Services:** auth, course, quiz, enrollment, payment, coupon, certificate, practice, challenge, challengeRunner, sandbox, internship, email, leaderboard.
- **Middleware/lib:** auth (HS256 pinned, DB user reload, `isAdmin`), errorHandler (`AppError`, `notFoundTo404`), rateLimiter (process-local `Map` keyed IP+route pattern), `validation.ts` (Zod for auth/contact/quiz/course/module/topic/question/payment/internship), `validate.ts` (`validateBody`, `sanitizeLinkUrl`, `sanitizeFileName`), logger, prisma, redis, env. `businessRules.ts`/`curriculumData.ts` are unused.
- **Transactions:** coupon claim + Payment create are transactional (`paymentService.ts:130-155`); practice submit transactional (`practice.ts:102-135`). **Non-transactional:** quiz result+progress+XP; payment VERIFY+coupon+Enrollment; assignment/project evaluate+XP; internship response+email status.
- **Uploads:** none. No multipart/storage dep or endpoint; assignments store URLs/names or `/uploads/mock_*` (`assignment.ts:54-63,104,113`); only `/static` is served (`index.ts:106`). Topic image field only pastes a URL.
- **Redis:** leaderboard only (`leaderboardService.ts:16-59`).
- **Errors:** global JSON `{status,statusCode,message}` with stack only in dev (`errorHandler.ts:32-52`); other routes use `{message}`; admin lists mostly unpaginated. Validation gaps on admin course/module/topic/question/user updates, contact settings, internship records.

## 4. Database Schema Summary

### 4.1 Models (`schema.prisma`, 30 models)

| Domain | Models and key fields/relations |
|---|---|
| Identity | `User` (Int id, unique email, password, profile, points, badges String[], role String default USER, unused isVerified/verificationToken, resetToken hash/expiry, streak, lastActiveAt, unique referralCode; relations to all activity) |
| Curriculum | `Category` (tree, unique slug); `Course` (String id, price, isPublished, unique slug, catalog arrays, comingSoon); `Module` unique `(courseId,week)`; `Topic` (text/code/note/order); `QuizQuestion` (options[], correctAnswer, optional topicId); `FinalExamQuestion` (**dead**) |
| Progress | `CourseProgress` unique `(userId,courseId)`; `ModuleProgress` unique `(userId,moduleId)`; `TopicProgress` unique `(userId,topicId)`; `QuizResult` (score/passed; accuracy/grade unused); `Challenge` + `ChallengeProgress` unique `(userId,challengeId)` |
| Commerce/access | `Enrollment` unique `(userId,courseId)`, status String ACTIVE/SUSPENDED/EXPIRED, source; `Payment` (uuid, userId, courseId, amount, status String, reference, couponCode, discountAmount); `Coupon` (unique code, discountType/value, active, maxRedemptions, redemptionCount, window); `CouponRedemption` unique paymentId, RESERVED/CONSUMED/RELEASED |
| Credentials | `CertificateRecord` (userId, nullable courseId, unique nullable internshipId, certificateType TRAINING/INTERNSHIP, unique verificationCode, PENDING/VERIFIED, verifiedAt); `Internship` placement record (APPLIED/SELECTED/ACTIVE/COMPLETED, certificateEligible); `InternshipProgram`; `InternshipApplication` (unique applicationCode, PENDING/UNDER_REVIEW/APPROVED/REJECTED/NEED_MORE_INFO, responseEmailStatus) |
| Other | `AssignmentSubmission` unique `(userId,courseId,weekNumber)`; `ProjectSubmission` unique `(userId,courseId)`; `PracticeQuestion`; `PracticeAttempt`; `Discussion` (optional courseId string, no FK/index); `ForumComment`; legacy unused `Project`; `ContactMessage`; `Setting` |

All status/type fields are `String`; no Prisma enums. Dead/vestigial: `FinalExamQuestion`, `Project`, `isVerified`, `verificationToken`, `Payment.transactionId`, `QuizResult.accuracy/grade`.

### 4.2 Seed content (read-only counts)

| Group | Modules | Topics | Topic-quiz Qs | Chapter-quiz Qs |
|---|---|---|---|---|
| Legacy 9 (`C`, `C++`, `IoT`, `Embedded`, `WebDesign`, `Python`, `SQL`, `CADDED_Mech`, `CADDED_Civil`) | 180 | 705 | 2,820 | 1,438 |
| New 25 (`MSWord`…`ITIFitter`) | 125 | 500 | 2,000 | 500 |
| **Total (70 content files)** | **305** | **1,205** | **4,820** | **1,938** |

All 25 new courses have 5 modules × 4 topics, 4 topic-quiz questions/topic, 4-question chapter quiz/module; no missing topic-quiz keys. Additional: 11 challenges (`challengeSeedData.ts`: WebDesign 6 HTML, Python 3, SQL 2); 5 practice questions in `seed.ts` (4 Programming, 1 Electronics) + 13 Design in `content/cadd_bim_practice.ts` via `reseed_cadd_civil_full.ts`; 8 internship programs; 156 archived final-exam items. `seed.ts` skips the 9 legacy courses; `reseed_new_courses.ts` publishes a course only with content sections.

### 4.3 Migration drift (verified)

15 migrations (`20260530000000_init`…`20261028120000_add_diwali_coupons`) contain **22 CREATE TABLE statements**; **8 models have none**: `CertificateRecord`, `Discussion`, `ForumComment`, `PracticeQuestion`, `PracticeAttempt`, `Project`, `ContactMessage`, `Setting`. `20260812000000_add_certificate_verification/migration.sql` runs `ALTER TABLE "CertificateRecord"` with no prior creation; `20260812120000_add_share_solution/migration.sql` comments on the same pattern. Init migration also creates unused PG enums `"Role"`/`"PaymentStatus"` (`:2-3`). Fresh `prisma migrate deploy` therefore fails; production depends on pre-existing tables outside migration history. Local DB is documented as not migration-managed (`CURRENT_STATE.md:63-64`).

## 5. Existing Features vs New Owner Requirements

### 5.1 Current free-vs-paid gates

| Surface | Current gate | Evidence |
|---|---|---|
| Public catalog + public outline (topic titles only) | Public | `courseService.ts:35-53,101-160`; `routes/course.ts:11-35,61-74` |
| `/course/:id` page | Auth (though public API exists) | `App.tsx:78` |
| Lessons, module/topic quiz fetch+submit | Auth + ACTIVE Enrollment | `routes/course.ts:39-45`; `routes/quiz.ts:17-78` |
| Challenges | Auth + ACTIVE Enrollment | `routes/challenge.ts:18-89` |
| Assignments/final project | Auth + ACTIVE Enrollment | `routes/assignment.ts:21-26,66,235,288`; `routes/project.ts:21-26,62,216,271` |
| Course-scoped forum | Auth + ACTIVE Enrollment | `routes/forum.ts:23,132,222` |
| Practice arena/daily/leaderboard | Auth only (free) | `routes/practice.ts:16-182,234-257` |
| Sandbox `/run` | Auth only (free) | `routes/sandbox.ts:10` |
| Pay page / training certificate | Auth; certificate service requires completion + VERIFIED payment (ADMIN exempt) | `PayPage.tsx:221-253`; `certificateService.ts:89-111` |
| Internship programs/applications | Public browse, Auth apply; no payment | `routes/internship.ts:10-75` |
| Internship placement certificate | Admin after COMPLETED + certificateEligible; admin verifies PENDING→VERIFIED | `certificateService.ts:441-467`; `routes/certificate.ts:24-63` |

### 5.2 Requirement-by-requirement

| Requirement | Status | Evidence / gap |
|---|---|---|
| **All learning free** (lessons/quizzes/exams/practice/paths) | **Not met for core learning.** Practice/daily/sandbox are already free; lessons/quizzes/challenges/assignments/projects are Enr-gated; no exams/paths. | Guards above; pay CTA/prices (`CourseDetail.tsx:805-835`, `CourseCard.tsx:136`), `Enrollment Required` with no pay CTA (`CourseDetail.tsx:1023-1039`), `EnrollmentPanel.tsx:56-105`, catalog pricing. Remove `requireEnrollment` from learning; stop payment→enrollment access; strip pay flows/popups/price messaging. |
| **Payment only for certificate after learning+exams** | **Not met.** Payment is course-enrollment payment; no final exam; eligibility = completion + VERIFIED payment; payment can precede learning. | `paymentService.ts:63-171,211-236`; `certificateService.ts:89-111`; zero `FinalExamQuestion` refs in `src/`. Need eligibility service, cert-order/purpose model, exam model/routes/UI, transactional verify→issue. |
| **Certificate flow: eligibility→pay→admin verify→issue→download→QR verify** | **Partial.** Reusable: order state machine INITIATED→PENDING→VERIFIED/FAILED, admin verify/fail, coupons, random credential IDs, PENDING/VERIFIED record, public verify, QR, print. Missing: eligibility gate; cert-order link; idempotent issue-on-verify; server PDF (only `window.print()`); names for 25/34 courses (switch covers 9 legacy; default “Advanced Computing Solutions”, `certificateService.ts:33-46`); unique issuance. Admin console can bypass rules (`AdminDashboard.tsx:983-1097`; `certificateService.ts:74,89`). | `paymentService.ts:124-236`; `certificateService.ts:12-16,74-182,417-433`; `routes/certificate.ts:11-123`; `Certificate.tsx:433-434,481`; `Verify.tsx:215-330`. |
| **Old accounts: identity/login only; reset/disable old learning/payment/cert entitlements** | **Not met; needs migration + access changes.** No legacy/disabled flag on `User`; login returns `progresses`/`results` (`authService.ts:178-184,215-246`); old VERIFIED payments satisfy certificate gate and were backfilled active (`backfill_enrollments.ts:32-54`); no API to suspend enrollment (statuses exist, `enrollmentService.ts:16-20`); old VERIFIED certs stay publicly verifiable (`certificateService.ts:189-233`); hard delete cascades records. | `schema.prisma:10-55,259-279,346-360`; `authService.ts:90-113,175-246`; `certificateService.ts:99-111,275-307`. |
| **Single shared Admin** | **Partial/not enforced.** Seed admin from `ADMIN_EMAIL`/`ADMIN_PASSWORD` fail-fast (`seed.ts:955-981`); routes check `role === 'ADMIN'` (`middleware/auth.ts:35-41`). Multiple admins allowed; admin can set arbitrary role (`authService.ts:323-374`); no last-admin guard, password change, audit log, MFA; registration always creates USER. | `routes/auth.ts:65-100`; `routes/internshipAdmin.ts:12`; `AdminCandidatesTable.tsx`. Enforceable via role guard/unique constraint + bootstrap + rotation, but absent. |
| **Preserve PostgreSQL/Prisma; additive migrations** | **Partial.** Stack matches; history incomplete/drifted (8 tables, obsolete enums); container auto-runs `migrate deploy`. | §4.3; `backend/Dockerfile:30`. |

## 6. Reusable Components, Services, Modules and Content Seeds

**Backend:** `authService` (bcrypt, JWT pinning, reset hashing, anti-enumeration; add mail/logout/validation), `paymentService` + `couponService` (server pricing, discount caps, atomic coupon claim, state machine; adapt to certificate purpose, status guard/transaction), `certificateService` (random IDs, record lookup, PII-gated verify, internship cert, admin verify; adapt eligibility/names/uniqueness/PDF), `enrollmentService` (retire or repurpose for legacy archive), `quizService` (ownership/sound grading; fix XP/sequence, explanations/shuffle), `challengeService`/`challengeRunnerService`/`sandboxService` (server-graded tests, limits; add toolchains/isolate SQL/real DOM), `practiceService`, `internshipService`, `emailService`, `leaderboardService`, `errorHandler`, `validate.ts` sanitizers, `validation.ts` Zod patterns, `redis`, `env`, `logger`, `auth` middleware, `rateLimiter` (move to Redis), health/shutdown.

**Frontend:** atoms/molecules (`Button`, `Card`, `Dialog`, `ConfirmDialog`, `Tabs`, `Input`, `Select`, `Table`, `StatusBadge`, loading/error/empty states, `ErrorBoundary`, `PageContainer`, `CourseBanner`, `CourseCard`, `CourseShareButton`, `SkillRadar`, `PeerSolutionsModal`, `ExamResultsModal`); layout (`Navbar`, `FloatingSupportWidget`, `BackToTop`, footer); hooks `useCourses`/`useQuiz`/`useCourseDetail`; contexts; API client; motion/reduced-motion; `index.css` tokens; print layouts. Replace textarea editor with Monaco/CodeMirror; remove monetized `PayPage`, `EnrollmentPanel`, `DiwaliOfferPopup`, paid copy.

**Content:** 34 original course seeds with structured lessons/notes/code and topic+chapter quizzes; 11 challenges; 18 practice questions; 8 internship programs; 156 final-exam items (unwired); categories seed; banner assets. No LICENSE/README (backend `ISC`, frontend private); licensing/notice hygiene unresolved. CMS covers only courses/modules/topics/questions.

## 7. Verified Broken / Incomplete / Security-Relevant Findings

| # | Finding | Severity | Evidence/effect |
|---|---|---|---|
| 1 | Quiz XP/badges never awarded | High (product) | `QuizResult` created `quizService.ts:128-136`, then `findFirst({passed:true})` `:142-145` always finds it; `!alreadyPassed` `:148` false → no XP/badges. Non-transactional points. |
| 2 | No server-side sequential gating | High (integrity) | Any module week accepted; `CourseProgress.completed = week >= requiredWeeks` (`quizService.ts:37-48,240-271,302-334`); topic path checks only last-topic, not earlier topics. UI locks only (`CourseDetail.tsx:1042-1066`). |
| 3 | Challenge completion can replace quizzes | High (integrity) | All module challenges done → `ModuleProgress {completed,quizPassed:true}` + `CourseProgress` advance (`challengeService.ts:150-187`), feeding assignment/project/certificate gates. |
| 4 | Forum cross-course leak | High (access) | `GET /api/forum` checks enrollment only when `courseId` supplied (`forum.ts:23-28`); omitting returns all threads. |
| 5 | Payment state regression / non-atomic verify | Medium | `submitPaymentForVerification` lacks status guard, sets `PENDING` and overwrites reference for any owned order (`paymentService.ts:182-201`). Admin verify rejects only `VERIFIED`, so `FAILED`/`INITIATED` can be verified (`:211-225`); verify+coupon+enrollment not one transaction (`:222-233`). |
| 6 | UPI reference invented client-side | Medium (ops/fraud) | `PayPage.tsx:233-236` generates random `UPI_REF_*`; no UTR collected; backend fabricates if absent (`paymentService.ts:199`); admin cannot reconcile bank transaction. |
| 7 | Payment deletion leaves Enrollment; cert ignores enrollment | Medium | `deletePayment` only releases coupon/deletes row (`paymentService.ts:264-280`); enrollment stays ACTIVE. Certificate checks payment, not enrollment (`certificateService.ts:99-111`), so suspension wouldn't revoke. |
| 8 | Re-approval repeats XP | Medium | Assignment +20 XP every APPROVED call (`assignment.ts:196-210`); project +100 (`project.ts:182-196`); no transition guard/transaction. |
| 9 | Certificate duplicate race | Medium | `findFirst` then `create`, no unique `(userId,courseId)` (`schema.prisma:346-360`, `certificateService.ts:123-142`); `GET /certificate/:courseId` creates as side effect. |
| 10 | Certificate tied to payment; no exam | Medium (requirement) | `certificateService.ts:89-111`; legacy verify rechecks payment (`:296-307`); `FinalExamQuestion` dead; admin bypass/direct console. |
| 11 | No server PDF; 9-course name switch; stale error copy | Medium | `Certificate.tsx:481` print only; `certificateService.ts:33-46` default “Advanced Computing Solutions” for 25 new courses; “all 4 weeks” `Certificate.tsx:34`. |
| 12 | Migration drift | High (ops) | 8 tables missing CREATE TABLE (§4.3); fresh `migrate deploy` fails. |
| 13 | Missing sandbox toolchains; SQL in API parent | Medium-High | `backend/Dockerfile:1` `node:24-alpine` has no gcc/g++/python3; SQL runs synchronously via `node:sqlite` in API process (`challengeRunnerService.ts:1-2,87-99,189-190`); no chroot/seccomp; `unshare -n` best-effort (`sandboxService.ts:89-123`). |
| 14 | Auth dead ends | Medium | Reset token never delivered (`authService.ts:121-140`); `Verify.tsx:49` calls nonexistent `/auth/verify`; `AuthContext.tsx:69` calls nonexistent `/auth/logout`; backend emails not normalized (`authService.ts:68,178`); 1d JWT in localStorage, no refresh/revocation; admin update unrestricted. |
| 15 | Public data/authz leaks | Medium | Unpublished course details readable (`courseService.ts:101-124`); `/contact/settings` returns all Setting rows (`contact.ts:19-32`); `/challenges/counts` auth-only across all courses (`challenge.ts:29-36`). |
| 16 | No assignment uploads | Medium | No multipart/storage; fake `/uploads/mock_*` (`assignment.ts:104,113`) unserved (`index.ts:106`). |
| 17 | Process-local rate limiting | Medium | In-memory `Map` resets/restarts (`rateLimiter.ts:4-45`); absent on quiz/practice/forum writes, assignments/projects, leaderboard search, admin. |
| 18 | Validation/role gaps | Medium | `updateUserByAdmin` arbitrary role/points/dates (`authService.ts:323-374`); contact settings arbitrary keys (`contact.ts:90-112`); internship create/update no Zod (`internships.ts:25,53`; `internshipService.ts:477-563`); no last-admin guard/audit. |
| 19 | Daily challenge streak on wrong answer; timezone mix | Low-Med | Streak/lastActiveAt updated regardless of correctness (`practiceService.ts:99-120`); UTC dayKey vs local startOfDay (`:14-37`); practice points read-modify-write (`practice.ts:126-132`). |
| 20 | Challenge runner limits | Low-Med | Regex DOM shim (`challengeRunnerService.ts:44-55`); JS `eval` child (`:116-158`); Python child per pyEval (`:189-200`); SQL parent; non-atomic XP (`challengeService.ts:132-138`). |
| 21 | Frontend a11y/responsive debt | Medium | PayPage/Certificate zero breakpoints; 177/220 buttons no `type`; clickable divs/unbound labels; no skip link; dropdown/drawer/popup focus gaps; timer unannounced; theme FOUC; expired Diwali popup every visit (`Home.tsx:1202`). |
| 22 | Stale monetized copy/duplicates | Low-Med | `EnrollmentPanel.tsx:61-62` claims final exams; PayPage “All Courses – One Price” while prices vary; `Refund.tsx:42,78`, `Privacy.tsx:46-62`, `Internship.tsx:60,127-128` paid messaging; Home embedded auth duplicates LoginPage without policy/referral (`Home.tsx:959-1065`). |
| 23 | No automated tests; CI/deploy gaps | Medium | Frontend no test script/files; backend `npm test` exits 1 (`package.json:8`), `jest.config.js` uses uninstalled `ts-jest`; only 3 manual tests; CI comments tests (`ci.yml:36-37`); `deploy.yml` targets `main`; `deploy.sh:20` pulls `main`; `wrap_and_deploy.sh` no backup/`down`; nginx `/static` uncommitted; SMTP env absent from compose. |
| 24 | Admin CMS gaps | Low-Med | No UI/API for challenges, practice, categories, internship programs, coupons, forum moderation, audit log; course fields limited (`CreateCourseModal.tsx:62-136`; `validation.ts:87-97`); topic preview plain `<pre>` (`TopicEditorModal.tsx:112-201`). |

## 8. Runtime Investigation Limits

Not run: app/API startup, builds/lint/tests, Docker, migrations, DB queries, production SSH, Playwright/external harnesses. Production runtime claims (container image, `_prisma_migrations`, row counts, SMTP, `unshare`, TLS/nginx) remain ⚠️ unverified.

One incidental probe: importing `seed_internships.ts` ran its `main()`, which failed connecting to `localhost:5432`; no data change occurred. Content counts used pure module imports. Existing dirty files untouched; only this report was added.

## 9. Reconciliation with `/home/abhi/edunexus-audit` Reports

All six prior reports were read; claims were re-checked against code.

| Prior report / claim | Verdict | Evidence / update |
|---|---|---|
| `edunexus-existing-platform-audit.md`: 30 models, 15 migrations, 16 mounted routers / 17 files / ~97 endpoints | **Confirmed** | Schema 30; 15 migration dirs; route grep 97; `index.ts:114-129` 16 mounts. |
| Same: 9 live prod courses, 34 in seeds | **Partly confirmed** | Repo has 34 full course seeds; prod live count not probed ⚠️. |
| Same: 8 tables missing migrations; init enums; fresh bootstrap fails | **Confirmed** | 22 CREATE TABLEs; missing 8; init enums `20260530000000_init/migration.sql:2-3`; `Dockerfile:30`. |
| Same: quiz XP bug; no sequential gating; challenge marks quizPassed | **Confirmed** | `quizService.ts:128-171,37-48,240-334`; `challengeService.ts:150-187`. |
| Same: forum leak when `courseId` omitted | **Confirmed** | `forum.ts:23-28`. |
| Same: payment `/verify` regression; non-transactional verify | **Confirmed + nuance** | `paymentService.ts:182-236`; admin verify also accepts `FAILED`. |
| Same: repeat review XP; cert duplicate race/payment gate/9 names/no PDF | **Confirmed** | `assignment.ts:196-210`; `project.ts:182-196`; `certificateService.ts:33-46,99-111,123-142`; `Certificate.tsx:481`. |
| Same: contact settings leak; unpublished course detail; no uploads; Dockerfile toolchains; SQL in parent | **Confirmed** | `contact.ts:19-32`; `courseService.ts:101-124`; `assignment.ts:54-63,104,113`; `Dockerfile:1`; `challengeRunnerService.ts:87-99,189-190`. |
| Same: 177/220 untyped buttons; PayPage no breakpoints; no FE tests; CI/deploy branch mismatch | **Confirmed** | Multiline scan 177/220; no `sm:/md:/lg:` in `PayPage.tsx`; no FE test script; `deploy.yml:3-9`; `ci.yml:36-37`. |
| Same: 11 challenges (6/3/2); 156 final-exam items; 70 content files | **Confirmed** | `challengeSeedData.ts`; `docs/final-exam-archive/`; 70 `content/*.ts`. |
| Same: dead Verify/logout/reset mail; no notifications/search/profile/final exam/path model | **Confirmed** | `Verify.tsx:49`; `AuthContext.tsx:69`; `authService.ts:135-136`; no routes; zero `FinalExamQuestion` refs. |
| `feature-gap-comparison.md`, `technical-architecture-recommendations.md`, `implementation-roadmap.md` | **Consistent with code**; roadmap's “preserve paid model” assumption is **superseded** | Feature/status claims re-checked above hold; some line refs are older. |
| `freeCodeCamp-feature-analysis.md`, `licensing-and-content-reuse-review.md` | fCC snapshot **not re-audited**; licensing **confirmed** | No LICENSE/README; backend ISC, frontend private. |
| Repo docs: `docs/architecture-baseline.md` | **Stale** | Says 23 models/9 migrations (`:66,340`), older router counts; now 30/15/16, Enrollment, helmet, reset fix. |
| Repo docs: `docs/backend-audit.md` | **Partly stale; mixed findings** | 76/12 counts stale → 97/16; quiz subset, reset-token leak, hardcoded 20-module gates, challenge UI, enrollment gating fixed; non-transactional writes, uploads, integrity issues remain. |
| Repo docs: `docs/assessment-systems-audit.md` | **Partly stale** | Challenge UI now wired (`App.tsx:82-83`); dynamic module gates fixed; FinalExam dead/no explanations/4-question topic banks/11 challenges remain; 25 new courses add 2,500 questions post-audit. |
| Repo docs: `docs/frontend-deep-dive.md`, `docs/ui-ux-audit.md` | **Partly stale** | Monoliths, clickable divs/labels, PayPage gaps, no tests remain; Dialog/Tabs/Input/Select ARIA, reduced motion, focus-visible, live analytics, DB Home stats implemented. `dompurify`/`hero.png` unused. |
| `CURRENT_STATE.md` | **Historical / partly confirmed** | Coupon models/migration/scripts exist; `/static` nginx fix uncommitted; local-DB note aligns; prod deploy claims unverified ⚠️. |

## 10. Limitations & Confidence

- **High confidence (direct source):** architecture, endpoints/gating, schema, migration drift, seed counts, service logic, verified defects, frontend patterns, doc-vs-code comparisons.
- **Medium confidence:** production impact of migration drift/startup, prod SMTP, `unshare`, exact prod counts — marked ⚠️ and not probed.
- **Low/out of scope:** live nginx/TLS, browser rendering, prod DB, third-party licensing, external Playwright harnesses.
- **Overall:** EduNexus Pro has a reusable spine and content base, but today it is a **monetized enrollment platform with significant integrity/security defects**, not a free-learning, certificate-payment-only platform. Change is architectural and data-model level.
