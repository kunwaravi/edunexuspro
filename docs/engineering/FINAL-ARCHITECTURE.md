# Final Architecture — EduNexus Pro (Free Learning + Paid Certificates)

> **Generated:** 2026-12-21 · **Status:** Designed (Phase 0 output; not yet implemented) · **Repo baseline:** `/home/abhi/repo/edunexuspro` @ `dcd39d5`
> **Owner constraints:** preserve PostgreSQL + Prisma; all learning free; payment only for certificate issuance; old student identity/login preserved with old learning/payment/cert entitlements reset; single shared Admin account; original EduNexus design; no fCC code/content/brand copying; additive migrations; production changes owner-gated.

---

## 1. Target Architecture Overview

```
Browser (React 19 + Vite + TypeScript + Tailwind, original EduNexus design system)
 ├─ Public: Home, Catalog, Course overview, Learning paths, Verify, Auth, Legal
 ├─ Student: Dashboard, Learn (course → module → lesson → quiz → final exam),
 │           Challenges/Labs (Monaco + tests), Practice Arena, Assignments/Projects,
 │           Profile/Settings, Notifications, Forum, Certificate payment/download
 └─ Admin Panel (single shared Admin): 20 operational modules (see §7)
        │ HTTPS · httpOnly session cookie (+CSRF) or hardened token flow
        ▼
nginx (TLS, SPA + /api + /static)  ──►  Express 5 API (TypeScript)
   ├─ Auth & Accounts (bcrypt preserved; email verification/reset; single-admin guard)
   ├─ Catalog & Content (courses, modules, topics, learning paths, admin CMS)
   ├─ Assessments (topic/module quizzes, final exams, attempts, grading)
   ├─ Challenges/Labs gateway ──► Isolated Runner Service (no DB/network; limits; non-root)
   ├─ Practice Arena (MCQ + coding, daily challenge, streaks, leaderboard)
   ├─ Assignments/Projects (briefs, secure uploads/storage, review, feedback, marks)
   ├─ Certificates (eligibility → certificate payment order → admin verify → issuance → QR verify)
   ├─ Payments/Coupons (PURPOSE=CERTIFICATE only; monotonic state machine; admin verification)
   ├─ Forum, Notifications, Search
   ├─ Admin Panel APIs + Audit Log
   └─ Prisma 6 ──► PostgreSQL 15 (volume; additive migrations)
        └─ Redis 7 (rate limiting, leaderboard cache, optional queue)
```

**Core principle:** every business rule is enforced in the API. Frontend lock icons are UX only.

---

## 2. Domain Model (Logical Separation)

1. **Student identity** — `User` (preserve `id`, `email`, `password` hash, minimal identity/auth fields during reset; no password rewriting). Auth/session fields only extended additively.
2. **Catalog & content** — `Category`, `Course`, `Module`, `Topic`, `LearningPath`, `Challenge`, `PracticeQuestion`, `LessonBlock`/workshop/lab additions.
3. **Learning progress** — `CourseProgress`, `ModuleProgress`, `TopicProgress`, `ChallengeProgress`; new/reset rows created per student. **Never derived from payments.**
4. **Assessment records** — `QuizQuestion`, `QuizResult` (+ attempt/answers), `FinalExamQuestion`, `FinalExamAttempt`; server-graded, immutable attempts.
5. **Certificate entitlements & payments** — eligibility derived from (learning completion + required quizzes + final exam); payment order with `purpose=CERTIFICATE`; admin verification; `CertificateRecord` issuance idempotent/unique. Payments never grant learning access.
6. **Restricted historical archive** — archive tables for legacy payments/certificates/learning records retained only for accounting/legal/dispute; **no foreign-key path to new certificate eligibility or student-facing access**.
7. **Engagement** — `Notification`, `ActivityLog`, achievements/badges, `Forum` threads/comments/reports.
8. **Admin & operations** — single shared Admin account; `AdminAuditLog`; settings; contact messages; internships; coupons.

### 2.1 Access rules (new model)

| Resource | Anonymous | Authenticated (any) | Paid? | Admin |
|---|---|---|---|---|
| Public catalog/course overview/paths/verify | ✅ | ✅ | No | ✅ |
| Lessons/topics/module content | ❌ | ✅ **free** | No | ✅ |
| Topic/module quizzes, final exam | ❌ | ✅ **free** | No | ✅ |
| Challenges/labs, practice, daily challenge | ❌ | ✅ **free** | No | ✅ |
| Assignments/projects submission/review | ❌ | ✅ **free** | No | ✅ |
| Certificate eligibility check | ❌ | ✅ | No | ✅ |
| Certificate payment order | ❌ | ✅ (only if eligible) | **Yes — certificate fee only** | ✅ |
| Certificate download | ❌ | ✅ only if new cert issued (not archived legacy) | Flow above | ✅ |
| Public credential verification | ✅ minimal data | ✅ | No | ✅ |
| Admin panel | ❌ | ❌ | — | Single ADMIN only |

**Legacy rule:** old Enrollment/Payment/Certificate rows must not produce access or eligibility. Old Enrollment may be archived/removed from active access logic; new schema should not depend on it for learning.

---

## 3. Backend Architecture

- **Stack preserved:** Express 5 (TypeScript, CommonJS) + Prisma 6 + PostgreSQL 15 + Redis 7; helmet/CSP, zod validation, central `AppError` handler.
- **Layering:** routes (thin) → services (business rules, transactions) → Prisma. Move remaining inline Prisma from `routes/assignment.ts`, `routes/project.ts`, `routes/forum.ts` into services; introduce:
  - `eligibilityService` — course completion + quiz pass + final exam pass; never payment.
  - `certificatePaymentService` / extend `paymentService` with purpose-scoped orders & strict state machine.
  - `certificateIssuanceService` — idempotent issuance after admin verification; unique credential; dynamic course template.
  - `pointsService` — transactional, idempotent awards (fix quiz/review bugs).
  - `notificationService` — DB notification + fail-safe email dispatch.
  - `storageService` — upload validation/storage/access.
  - `searchService` — Postgres-based visibility-aware search.
  - `runnerGateway` — calls isolated runner; API never executes untrusted code.
  - `adminAuditService` — logs admin actor (shared admin id), timestamp, action, target, session/device context (attribution limited by shared-account design, documented).
  - `pdfService` / worker — server-side certificate PDF; offload from API event loop.
- **Transactions:** quiz pass+progress+XP; payment verify+issuance; assignment/project approval+XP+notification; final exam submit+progress.
- **Migrations:** additive-only; reconcile 8-table drift with a verified baseline for fresh environments (never drop/recreate production objects). See `docs/database/DATA-MIGRATION-PLAN.md` and `DATABASE-AND-MIGRATION-ANALYSIS.md`.
- **Validation:** zod on all mutating endpoints; rate limits (Redis-backed with dev fallback) on auth, quiz/exam submit, challenge/sandbox, payments, forum, uploads.
- **Email:** SMTP config optional; fail-safe status recording. Password reset + verification should work when SMTP configured; dev mode only for non-prod.

---

## 4. Runner / Sandbox Architecture

- **Isolation:** dedicated runner service/container (same compose stack or internal worker) with:
  - Non-root user; read-only rootfs where feasible; temp workdir only; no DB/Redis credentials/network access; network namespace disabled (fail closed); seccomp/AppArmor profile; memory/CPU/pids/wall-clock/file-size limits; output/code caps; per-user concurrency quotas.
  - Toolchains verified in image: Node (JS), Python 3, gcc/g++ (C/C++), SQLite (SQL). Current `node:24-alpine` backend image lacking gcc/g++/python3 must be fixed before exposing coding features broadly.
  - SQL runs in runner process, never in API parent (`challengeRunnerService.ts` currently executes `node:sqlite` in-process — must move).
  - Structured test contract: `{ tests: [{ name, passed, message, stdout }], stdout, stderr, exitCode, timedOut }`. Web challenges get real DOM evaluation (jsdom/linkedom server-side or sandboxed client iframe) instead of regex shim.
- **Security tests:** forbidden network/file access attempts, fork bomb, infinite loop timeout, large output, cross-user data isolation, timeout/kill cleanup, rate limits.

---

## 5. Frontend Architecture

- **Keep:** React 19, Vite 8, React Router 7, Tailwind 4, Framer Motion (dignified use only), Axios, react-markdown, qrcode.react.
- **Add:** shared `CodeEditor` (Monaco, lazy-loaded, themes synced, keyboard shortcuts, accessible), `WorkspaceLayout` (instructions/editor/output/tests/preview, responsive), test-results UI, design tokens/component library (original EduNexus identity), typed API modules per domain, optional TanStack Query for server state, global 401/error handling, notification bell, search palette.
- **New/updated routes (planned):**
  - Public: `/`, `/courses`, `/course/:slug` (public overview), `/paths`, `/paths/:slug`, `/verify`, `/login`, `/register`, `/forgot-password`, `/reset-password`, legal pages, `/internship*`.
  - Student: `/dashboard`, `/learn/:courseId` (module/lesson views), `/learn/:courseId/quiz/:...`, `/learn/:courseId/final-exam`, `/learn/:courseId/challenges`, `/challenges/:id`, `/labs/:id`, `/practice/arena`, `/assignments`, `/projects`, `/profile`, `/settings`, `/notifications`, `/forum`, `/forum/:postId`, `/certificate`, `/internship-certificate`, `/pay/certificate/:courseId`.
  - Admin (single shared account): `/admin` with modules (see §7).
- **Old history display:** Dashboard/profile queries read new progress tables only; after migration old rows are reset/archived so old history cannot reappear.
- **A11y/responsive:** skip link, semantic controls, labeled forms, focus traps in dialogs/drawers, aria-live timers/toasts, keyboard nav, reduced motion respected, pre-paint theme script + system preference, mobile-first breakpoints for all flows (including payment, quiz, certificate). Original branding only; logo/seal/certificate redesign deferred per owner.
- **Orientation:** do not adopt fCC visual identity/assets/copy.

---

## 6. Certificate-Only Payment Workflow (State Model)

```
[Free learning] complete lessons + required topic/module quizzes + final exam
        │ (server computes eligibility; no payment involved)
        ▼
Certificate eligible (per course)
        │ student clicks "Get Certificate" → create CERTIFICATE payment order
        ▼
Payment: INITIATED → (student submits UTR/reference) PENDING → admin VERIFIED | FAILED
                                              (monotonic; no regression)
        │ admin verifies in Admin Panel (transaction)
        ▼
Certificate issued (idempotent, unique credential, PENDING/VERIFIED visibility per policy)
        │
        ├─► student downloads certificate (PDF/print) — new cert only
        └─► public QR/credential verification (minimal public data; no private PII)
```

Rules: one active payment per (user, course, purpose); old payments/orders are archived with no linkage; coupons only apply to certificate orders if retained; admin actions audited; failure/refund policy owner-decision documented; duplicate issuance prevented by unique constraint + transaction; certificate status cannot regress unexpectedly.

---

## 7. Admin Panel Architecture (Single Shared Admin)

- **Account:** exactly one `ADMIN` user; env-provided bootstrap credentials (never hardcoded/committed/logged); bcrypt hash; owner receives credentials securely; password change endpoint + UI; admin login rate-limited; no public admin registration; promotion/demotion to ADMIN blocked by API/DB policy; shared-account audit logs capture timestamp/session/device (attribution limitation documented).
- **Modules (20):** Overview · Courses · Learning Paths · Modules & Lessons · Quiz Management · Final Exams · Coding Challenges · Practice Arena · Students · Payments · Certificates · Assignments · Projects · Internships · Forum · Notifications · Coupons · Analytics · Settings · Audit Logs.
- **Pattern:** lazy-loaded feature modules under `frontend/src/components/admin/`; backend admin routes under `/api/admin/*` (or existing admin-prefixed routers) guarded by `isAdmin` + audit middleware; tables with server pagination/search; validation; markdown-aware preview; no fake metrics (show explicit unavailable states).

---

## 8. Data, Migration & Archive Architecture

- **Drift reconciliation:** add baseline migration `CREATE TABLE IF NOT EXISTS` for the 8 missing tables matching live schema (verified against read-only prod schema before authoring), test in fresh Postgres container. Never drop existing enums/tables destructively in prod.
- **Old-account reset (Phase 7, owner-approved):** preserve User PK/email/password hash/minimal auth; archive/move restricted legacy financial records to archive tables without new-cert linkage; mark old certificates archived/invalid; delete/reset active learning/progress/assessment/XP/streak/badge/assignment/project rows; idempotent dry-run + backup + restore test + before/after counts. Details in `docs/database/DATA-MIGRATION-PLAN.md`.
- **New feature schema (all additive):** LearningPath/LearningPathItem, FinalExam additions + FinalExamAttempt, QuizResult answers/explanation additions, Notification, ActivityLog, Achievement/UserAchievement, SavedCode, Forum additions/Report, AdminAuditLog, CertificateTemplate/fields, CertificatePayment purpose/order fields, unique constraints/indexes, storage metadata, archive tables.

---

## 9. Infrastructure & Operations

- **Compose:** existing frontend/backend/db/redis + optional runner worker + optional pdf/worker; preserve co-tenant containers on VPS (never touch nexustrade/searxng/throw_intel/bgutil).
- **Deploy:** owner-gated; use `scripts/deploy.sh` (backup→rsync→build→up) for migration releases; never deploy uncommitted dirty tree; preserve `.env`; add `/api/health` or proxy health; deploy pending `/static/` nginx fix after review.
- **CI:** fix branch mismatch (`deploy.yml` targets `main`, repo `master`) and enable real tests; migration fresh-DB test; lint/build; security tests.
- **Observability:** structured request logs, error tracking, admin audit log, runner metrics, DB backup discipline.
- **No production probing/reset/deploy in Phase 0**; all runtime actions need explicit owner approval.

---

## 10. Architecture Decisions (ADR Snapshot)

| ID | Decision | Rationale |
|---|---|---|
| ADR-001 | Keep PostgreSQL + Prisma; no Supabase | Existing production stack/data; owner constraint |
| ADR-002 | Learning free; payment only for certificate issuance | Owner business model |
| ADR-003 | Preserve User identity/auth; reset old learning/entitlements via archive + new schema | Owner reset requirement + safety |
| ADR-004 | Dedicated runner service for untrusted code; API never executes user code | Security/isolation |
| ADR-005 | Monaco shared editor component; original UI/design system | Product parity without copying fCC |
| ADR-006 | Single shared ADMIN enforced; audit logging with shared-session limitation | Owner admin requirement + security |
| ADR-007 | Additive-only migrations + baseline reconciliation + fresh-DB CI test | Data safety + drift fix |
| ADR-008 | Original content/code only; no fCC curriculum/brand reuse | Licensing/brand safety |


---

## 11. Owner Clarification (2026-12-21) — fCC-like Experience, EduNexus Branding

The owner clarified the intended balance between freeCodeCamp parity and originality:

- **Branding stays EduNexus** — name, logo, seal, certificate identity and owner-provided brand assets are kept; no fCC logo/name/marks or endorsement implication.
- **Learning experience should closely match fCC** — course structure, lessons, quizzes, coding challenges, test runner UX, learning paths, dashboard and design language/colors/layout should feel the same class and style as fCC (e.g. fCC-style dark-navy/gold learning UI), implemented with EduNexus's own React/Tailwind design system and original code.
- **Courses and content are required** — EduNexus needs its own full course catalog, lessons, quizzes, challenges and tests covering the planned tracks (Web Development, HTML, CSS, JavaScript, React, Node.js, C, C++, Python, SQL, Computer Fundamentals, Embedded Systems, Electronics, IoT, etc.). These will be **original EduNexus content authored for this project** in an fCC-like structure/pedagogy — not copied from fCC's curriculum files/text/questions/tests.
- **Copy only what is safe** — generic patterns, feature concepts, layout ideas and color/design inspiration may be mirrored; fCC code files, curriculum text, quiz/test banks, images and brand assets must not be copied verbatim (see `licensing-and-content-reuse-review.md`). Where content must be written, generate original material (or use clearly licensed sources) and validate via content checks.


---

## Owner Clarification (2026-12-21) — Legacy Certificate Public Verification Must Keep Working

The owner clarified that **students who have already received certificates must remain publicly verifiable** (they submit/verify these credentials at college). This overrides any plan wording that would make old credentials unverifiable.

**Final policy:**
- **Existing issued certificates** (especially `verificationStatus = 'VERIFIED'` records in `CertificateRecord`) remain **publicly verifiable** via `GET /api/certificate/verify/:credentialId` and the `/verify` page — read-only legacy verification with candidate/course details as today.
- **Legacy certificates do NOT grant new-platform entitlements** — they cannot be used to claim a new certificate, unlock learning, or bypass the new certificate-only payment flow, and old payments still grant nothing on the new platform.
- **Migration must preserve** legacy verification data (`CertificateRecord` rows or a dedicated legacy-verification table plus preserved User identity and Course/display-name mapping) and must NOT delete/void/invalidate legacy verification. Old learning rows/payments can still be reset/archived separately; public verify for a VERIFIED legacy record does not depend on progress/payment rows (verified record path skips those re-checks).
- **Legacy PENDING records** (`verificationStatus = 'PENDING'`) are not reported verified; admin can verify them via the existing admin console if appropriate.
- **Student-facing old certificate download access** may remain disabled/archived per earlier requirement, while public verification remains available for colleges/employers.
