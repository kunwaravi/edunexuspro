# Implementation Roadmap — EduNexus Pro (Free Learning + Paid Certificates)

> **Generated:** 2026-12-21 · **Status:** Approved direction; phases execute after Phase 0 package reconciliation and owner gates.
> **Baseline:** `/home/abhi/repo/edunexuspro` @ `dcd39d5` (preserve existing dirty work: `nginx/edunexus.conf`, `MASTER-TASK-REPORT.html`).
> **Hard rules:** all learning free; payment only for certificate issuance; old identity/login preserved while old learning/payment/certificate entitlements reset; single shared Admin; additive migrations; no production destructive ops or deploy without explicit owner approval; no fCC content/brand copying; no logo/seal/cert branding changes until instructed.

---

## Dependency Graph

```
Phase 0 (discovery, baselines, docs, backlog)
   │
   ├─► Phase 1 — Security & Core Integrity (P0)
   │       │
   │       ├─► Phase 2 — Free Learning Foundation
   │       │       │
   │       │       ├─► Phase 3 — Coding & Practice (Monaco, runner, challenges, practice)
   │       │       │       └─► Phase 4 — Assignments, Forum, Notifications, Search, Profile, Analytics
   │       │       │
   │       │       └─► Phase 5 — Certificates & Admin Completion (eligibility, cert-only payment, single admin, panel)
   │       │
   │       ├─► Phase 6 — UI/UX, Accessibility, Performance (runs alongside 2-5)
   │       │
   │       └─► Phase 7 — Migration, Release, Production Readiness (owner-gated)
```

---

## Phase 0 — Deep Discovery & Baseline (IN PROGRESS)

**Purpose:** Verify current platform, reconcile all reports, design safe migration/security/test strategy, produce authoritative backlog. No application code changes.

Deliverables (see `docs/`):
- `engineering/SKILL-AND-AGENT-INVENTORY.md`
- `reverse-engineering/EXISTING-PLATFORM-REPORT.md`
- `reverse-engineering/FREECODECAMP-REFERENCE-REPORT.md`
- `MASTER-FEATURE-COMPARISON.md`
- `engineering/FINAL-ARCHITECTURE.md`
- `engineering/IMPLEMENTATION-ROADMAP.md`
- `engineering/MASTER-IMPLEMENTATION-TRACKER.md` (+ root pointer)
- `reverse-engineering/DATABASE-AND-MIGRATION-ANALYSIS.md`
- `database/DATA-MIGRATION-PLAN.md`
- `security/SECURITY-REVIEW.md`
- `design/UX-AND-FRONTEND-ARCHITECTURE.md`
- `quality/QA-AND-TEST-STRATEGY.md`
- Supporting: `ARCHITECTURE.md`, `CHANGELOG.md`, `DATABASE-MIGRATION-LOG.md`, `SECURITY-DECISIONS.md`, `KNOWN-LIMITATIONS.md`.

**Exit criteria:** all reports cross-checked by orchestrator; verified facts vs unresolved runtime items recorded; P0 safe tasks identified; owner-approval tasks flagged; implementation starts only after package reviewed.

---

## Phase 1 — Security & Core Integrity (P0)

**Goal:** make existing behavior trustworthy before adding features.

| Task | Frontend | Backend | DB | Testing |
|---|---|---|---|---|
| 1.1 Test/CI foundation | — | Fix jest/test script/config; add unit+integration harness; enable CI tests; fix deploy.yml branch | — | Smoke tests green in CI |
| 1.2 Auth hardening | Complete reset/verify UX; global 401; real logout | Email normalization; verify/reset email via SMTP (fail-safe); token revocation/logout; admin Zod; rate limits Redis-backed fallback; preserve existing bcrypt login | Additive fields (e.g., tokenVersion/prefs) | Existing hash login; case-insensitive login; reset flow; logout revokes; rate-limit tests |
| 1.3 Integrity fixes | Minor error handling | Quiz XP ordering fix (`quizService.ts:128-171`); sequential module gating; forum leak fix; payment status monotonic + transactional verify; assignment/project repeat XP fix; certificate duplicate race; contact settings allow-list; unpublished course filter | Indexes; unique constraint after duplicate audit | Regression tests for each |
| 1.4 Sandbox baseline | — | Install gcc/g++/python3 in runner image; move SQL out of API parent; unprivileged child; network-off fail-closed; limits/concurrency; rate limits | — | c/cpp/python/js/sql runner tests; isolation tests |
| 1.5 A11y/responsive quick wins | Skip link, button types, labels, focus traps (Dialog), PayPage/Quiz breakpoints, theme pre-paint | — | — | Axe/keyboard/viewport smoke |
| 1.6 Migration baseline | — | Add fresh-DB baseline for 8 missing tables; CI fresh-container migrate test | Additive baseline only | Fresh Postgres migrate+seed succeeds |
| 1.7 Single admin foundation | — | Single-ADMIN enforcement guard; audit middleware/table; admin password change endpoint; bootstrap env secure | Additive AdminAuditLog/constraints | Cannot create/promote second admin; audit rows written |

**Exit:** regression suite green; DB row counts unchanged pre/post deploy; no existing cert revoked at this phase (revocation is Phase 7 migration).

---

## Phase 2 — Free Learning Foundation (P1)

**Goal:** all learning free, public discovery, final exam, new progress/dashboard.

| Task | Frontend | Backend | DB | Testing |
|---|---|---|---|---|
| 2.1 Free access decoupling | Remove pay CTA from learning; enrollment-unlock dead-ends removed; Start Learning for logged-in users | Replace `requireEnrollment` on course module/quiz/challenge/assignment/project with authenticated access; ensure no payment check in learning paths; preserve paid certificate gate only | No destructive change; optional legacy Enrollment ignored | Non-paying student accesses all lessons/quizzes/challenges/exams; old payments don't gate |
| 2.2 Public catalog + course overview | Public `/course/:id` overview + syllabus; login only to start; server search/filters/pagination UI; difficulty/categories display | Public endpoints enriched safely (no premium text); course search/filter pagination; metadata backfill | Optional indexes/fields | Anonymous browse/search/filter/open course; no premium leak; 401 only on learning actions |
| 2.3 Learning paths | `/paths`, `/paths/:slug`, path cards, start learning, progress | LearningPath entity/API + admin CRUD; ordering; seed initial paths (Web Dev, HTML, CSS, JS, React, Node.js, C, C++, Python, SQL, Computer Fundamentals, Embedded Systems, Electronics, IoT) | Additive tables | Paths render, ordered courses, free start |
| 2.4 Quizzes upgrade | Explanations in results; attempt history; loading fix; timer a11y | Shuffle options; add explanation; persist all attempts + accuracy/grade; fix XP; transactional | Additive QuizQuestion.explanation, QuizResult fields/indexes | Tests: pass/fail attempts saved, explanations shown, XP once |
| 2.5 Final exam | Final exam page per course; results; admin question UI; eligibility CTA | Routes/services for fetch/submit/admin CRUD; attempts table; server grading/timer/randomization; per-course `requireFinalExam` flag | Additive FinalExamAttempt + fields | Free exam attempt, pass recorded, eligible after pass; no answers leaked |
| 2.6 Progress & dashboard v1 | Dashboard: continue learning, free courses, quiz/exam results, cert status; remove hardcoded inference; old history absent post-reset | Progress APIs derived from DB; summary endpoints; fix daily streak wrong-answer bug | Minor/indexes | After reset old data absent; new progress shows correctly |
| 2.7 Content validation | — | Validation script for quizzes/modules/content; CI job | — | Broken fixture fails; current content passes |
| 2.8 Certificate eligibility engine (prep) | Eligibility display (no payment yet) | New eligibility service: course completion + required quizzes + final exam; **no payment input** | None/additive | Eligibility true only after learning+exam; payment never affects it |

**Exit:** complete free journey login → catalog → course → lessons → quizzes → final exam → eligible; zero payment gates in learning.

---

## Phase 3 — Coding & Practice (P2)

| Task | Frontend | Backend | DB | Testing |
|---|---|---|---|---|
| 3.1 Monaco shared editor | Monaco component; line numbers/highlight/indent/shortcuts/themes; lazy chunk; CodePlayground + ChallengeRunner refactor; mobile + a11y | — | None | Component/keyboard/lazy-bundle tests |
| 3.2 Split-pane workspace & test results UI | Resizable/tabbed workspace; per-test checklist; outputs/errors; reset/retry; autosave drafts | Structured runner result contract | Optional SavedCode | Browser tests for run/fail/pass/reset/autosave |
| 3.3 Runner upgrades | Preview iframe; hints UI | Real DOM evaluator for HTML/CSS; JS/Python/C/C++/SQL in isolated runner; hooks/timeouts; hints field; challenge admin CRUD | Additive Challenge runnerType/files/hints | Seed-fails/solution-passes content tests; all 7 categories |
| 3.4 Challenge content & admin | Challenge list/runner polish; admin challenge tab with preview | Admin CRUD; seed original challenges across priority courses | Additive fields/seed | Seeded challenges run; admin edits work |
| 3.5 Practice Arena expansion | Topic/difficulty filters; coding practice from challenges; history view; explanations | Dynamic categories; history endpoint; fix daily streak/scoring; transactional points | Additive indexes/fields | Practice/tests: histories, direct challenge, daily once, streak correct |
| 3.6 Workshops & labs | Workshop step UI; lab editor/tests UI | Additive lesson kinds + workshop steps/lab support; progress recording | Additive tables/columns | Workshop/lab journeys pass |
| 3.7 Points/badges centralization | Badge/XP displays | `pointsService` transactional idempotent; fix all award paths; badge rules | Additive idempotency | Idempotency/concurrency tests |

**Exit:** Monaco-based coding practice works end-to-end for HTML/CSS/JS/Python/C/C++/SQL in isolated runner with per-test feedback; challenge seeds validated; practice arena functional.

---

## Phase 4 — Assignments, Projects & Engagement (P3)

| Task | Frontend | Backend | DB | Testing |
|---|---|---|---|---|
| 4.1 Secure storage/uploads | Upload UI, progress, assignment/project brief pages | Storage adapter (volume/S3), validation, access control, cleanup; remove mock URLs; history/marks/feedback/resubmission | Additive file/asset fields | Upload/IDOR/path traversal/size tests |
| 4.2 Assignments & projects workflow | Brief, submit, history, feedback/marks, resubmit; admin review queues | Briefs/rubrics, submission history, evaluation with marks, notifications | Additive fields/tables | Full journey + admin review + resubmission |
| 4.3 Forum completion | `/forum`, thread page, search, reporting, staff answers; admin moderation | Fix leak; pagination/search/edit/report/moderation/rate limits; notifications | Additive fields/indexes/report table | Access isolation, moderation, posting |
| 4.4 Notifications | Navbar bell, list, read/unread, settings toggles | Notification model + event emits (payment, review, cert, forum, exam); SMTP fail-safe | Additive Notification + prefs | Event→notification tests, read isolation, email failure safe |
| 4.5 Profile/settings/avatar | `/profile`, `/settings`, avatar upload, password change UI | Scoped profile/password endpoints; avatar storage | Minor/additive | Edit/profile/password/IDOR tests |
| 4.6 Search | Navbar search/command palette; catalog server search UI | Postgres search for courses/modules/topics/challenges/forum with visibility filters | Indexes | Visibility + keyboard a11y tests |
| 4.7 Achievements/heatmap/timeline/analytics | Heatmap, timeline, achievements, student analytics | ActivityLog/achievement rules; admin analytics time-series | Additive tables | Aggregation correctness; post-reset only new data |

**Exit:** assignments/projects secure full lifecycle; forum safe; notifications live; profile/search/analytics operational.

---

## Phase 5 — Certificates, Certificate-Only Payments & Admin Completion (P4)

| Task | Frontend | Backend | DB | Testing |
|---|---|---|---|---|
| 5.1 Certificate-only payment orders | Pay page scoped to certificate; eligible-only CTA; order status UX; no learning access implied | New/extended payment purpose=CERTIFICATE; monotonic state machine; eligible gate; transaction; coupon scope; admin verify→issuance | Additive purpose/order fields; indexes | Ineligible cannot pay; verified payment issues once; status regression blocked; old payments ignored |
| 5.2 New certificate issuance/download/QR verify | Certificate page with new template placeholders (no irreversible branding), PDF download, print, share; Verify shows minimal public data | Idempotent issuance unique credential; dynamic course template; PDF service; public verify minimal; old credentials invalid/archived (Phase 7 migration marks legacy; runtime rejects legacy) | Additive template/unique fields | Duplicate prevention; public verify no private PII; old codes invalid |
| 5.3 Single shared Admin Panel completion | 20 modules; lazy feature modules; overview; audit logs; settings; password change; coupon mgmt | Admin APIs/CMS for paths, final exams, challenges, practice, forum, notifications, coupons, audit logs; server pagination/search; validation | Additive as needed | Every module works; non-admin denied; actions audited; only one admin |
| 5.4 Internships alignment | Admin program CRUD; record validation | Program CRUD, record Zod, cert flow consistent with certificate rules | Additive | Admin internship journeys |

**Exit:** full required certificate journey passes end-to-end; admin panel complete; single shared admin enforced; all admin actions audited.

---

## Phase 6 — UI/UX, Accessibility & Performance (parallel P2–P6)

- Design tokens + original EduNexus design system; component contracts; migrate monoliths incrementally.
- Mobile-first responsive sweep across all journeys (incl. pay, quiz, certificate, admin).
- Accessibility: skip link, semantic controls, labels, focus management, aria-live, keyboard nav, axe checks, lint rules.
- Theme pre-paint + system preference; reduced motion preserved.
- Performance: bundle analysis, code splitting/lazy routes, image optimization, skeleton/loading/error states, Lighthouse budget.
- Branding: **no logo/seal/certificate redesign** until owner instructions.

**Exit:** a11y/responsive/performance checks pass defined budgets and viewport matrix.

---

## Phase 7 — Migration, Release & Production Readiness (owner-gated)

1. Final regression of all phases; fresh DB bootstrap test.
2. Backup production DB (`backup_db.sh`/`scripts/deploy.sh` mechanism) + verify restore on throwaway instance.
3. Dry-run old-student reset migration; produce before/after counts; review with owner.
4. **Explicit owner approval** for production reset + deploy.
5. Execute migration: preserve User pk/email/hash; reset old learning; archive legacy payments restricted; disable old certs/access; enforce single shared admin.
6. Deploy via `scripts/deploy.sh` (backup→rsync→build→up) — never uncommitted tree; don't touch co-tenants.
7. Post-deploy verification: existing user login; user IDs preserved; old learning absent; fresh free learning works; new progress creates; old cert verify/download disabled; old payment grants nothing; new cert payment→admin verify→issue→download→public QR verify; admin panel accessible; smoke tests + DB snapshot.
8. Update docs/tracker/changelog; record release evidence.

**Never execute without explicit owner approval.**

---

## Cross-Phase Requirements

- **Testing:** every fix/feature gets automated regression tests (unit/integration/browser/security) per `docs/quality/QA-AND-TEST-STRATEGY.md`.
- **Data safety:** backup + restore test + dry run + counts for migrations; no destructive prod without approval.
- **Docs:** update `docs/MASTER-IMPLEMENTATION-TRACKER.md`, `docs/CHANGELOG.md`, `docs/DATABASE-MIGRATION-LOG.md`, `docs/SECURITY-DECISIONS.md`, `docs/KNOWN-LIMITATIONS.md` continuously.
- **Feature complete definition:** full user journey works with security, error handling, mobile, a11y, and tests — not just UI presence.
