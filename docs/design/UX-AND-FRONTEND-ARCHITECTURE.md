# EduNexus Pro — UX & Frontend Architecture (New Platform)

> **Type:** Read-only architectural proposal · **Repo:** `/home/abhi/repo/edunexuspro` · **HEAD:** `dcd39d5` · **Date:** 2026-12-21
> **Author role:** Agent 5 — UI/UX & Frontend Architect
> **Scope:** Current `frontend/src` inventory, verified UX issues, original EduNexus design system, route/page architecture for the free-learning platform, reusable component contracts, Monaco architecture, responsive/accessibility requirements, migration UX, and P0–P4 priorities.
> **Constraints honored:** No code, git, config, or secrets modified; only this file was created. Logo, seal, and certificate branding stay unchanged. Paths are relative to repo root unless absolute.

---

## 0. Executive Summary

The frontend is a working React 19 + Vite 8 + Tailwind 4 + React Router 7 SPA with a strong primitive layer (atoms, accessible Dialog/Tabs/Select/Table, PageContainer), real catalog/course/quiz/challenge/admin flows, and meaningful accessibility work (`:focus-visible`, reduced-motion support, Dialog focus trap, ARIA tabs). It is still architecturally a **monetized bootcamp portal**, not the free, practice-first platform now required:

1. **Monetization leaks into learning.** Price filters and checkout CTAs sit in catalog/course/milestone flows (`CoursesPage.tsx:35-38,54-59,181-198`; `CourseDetail.tsx:805-837`), and content access is payment-gated (`CourseDetail.tsx:1023-1039`, `useCourseDetail.ts:14-19,110-116`). “All learning free” requires decoupling content access from certificate payment.
2. **No real learning workspace.** `CourseDetail.tsx` is a 1,927-line monolith (`:190`) with three internal view states persisted in `localStorage` (`:229-240`), plain `<textarea>` editors (`CodePlayground.tsx:124-129`; `ChallengeRunnerPage.tsx:255-262`), and no dedicated lesson/notes/final-exam/project routes.
3. **Brand still borrows from freeCodeCamp.** `index.html:16` says “freeCodeCamp-style typeface (Lato + JetBrains Mono)” and loads Lato; `ProgressMap.tsx:5` and `ExamResultsModal.tsx:7` cite freeCodeCamp; `index.css:15` declares `Inter` but HTML never loads it. An original identity is required.
4. **Dashboard/Admin do not model the new product.** Dashboard uses legacy hardcoded course metadata (`Dashboard.tsx:17-63`), inferred milestones (`Dashboard.tsx:501-537`), and lacks notifications, assignments/projects, results history, and new-certificate modules. Admin has 10 grouped tabs (`adminTabs.ts:54-89`) instead of 20 required modules.
5. **Accessibility/responsive debt is measurable.** 177/220 `<button>`s lack `type`; clickable `div`s remain (`Card.tsx:29-35`; `CourseDetail.tsx:904-939`); `SkillRadar` SVG has no accessible name (`:42-43`); quiz timer lacks live semantics (`QuizHeader.tsx:27-36`); no skip link (`App.tsx:56-58`); `PayPage` has zero breakpoint utilities; certificate print says mobile is unsupported (`Certificate.tsx:468-489`).

The proposal defines an original **“Nexus Learning OS”** language, full route map with legacy redirects, component contracts, lazy-loaded Monaco architecture, and a phased rollout.

---

## 1. Current UI/UX Inventory

### 1.1 Shell, state, styling

- **Shell:** sticky `Navbar`, support FAB, `BackToTop`, `ErrorBoundary`, lazy `Suspense` spinner, footer, dark default ground (`App.tsx:54-135`). Width controlled by `PageContainer` (`PageContainer.tsx:36-45`) though the outer shell also applies `container mx-auto py-8` (`App.tsx:62`).
- **Providers:** `AuthProvider` (JWT in `localStorage`, `/auth/me` refresh; `AuthContext.tsx:14-83`), `UIProvider` (toasts + promise confirm; `UIContext.tsx:34-124`), `ThemeProvider` (dark default, `.dark`/`.light`; `ThemeContext.tsx:12-38`), `MotionConfig reducedMotion="user"` (`App.tsx:143-152`).
- **Routes (`App.tsx:69-102`):** public `/`, `/courses`, auth pages, `/verify`, legal/About/Contact, `/internship*`; protected `/dashboard`, `/course/:id`, `/quiz/:courseId/:week[/:topicId]`, `/practice/arena`, `/course/:id/challenges`, `/challenges/:challengeId`, `/pay/:courseId`, `/certificate`, `/internship-certificate`, `/internship/:slug/apply`; admin `/admin`; `*` 404. Missing: `/learn`, `/catalog`, `/paths`, `/profile`, `/settings`, `/forum`, `/notifications`, `/assignments`, `/projects`, final exam, admin sub-routes.
- **Styling:** Tailwind v4 `@theme` tokens (`index.css:14-76`) co-exist with a 69-rule `!important` light-mode override chain (`index.css:135-387`). Motion uses Framer Motion in 19 files plus `animate-pulse/bounce/ping/spin-slow` (e.g. `Home.tsx:386,436,443`; `CourseDetail.tsx:1114,1182,1318`; `EnrollmentPanel.tsx:58,94`). Reduced-motion handling exists (`index.css:409-418`, `lib/motion.ts:15-39`) but policy is “honor it,” not “avoid arbitrary animation.”
- **Data:** single Axios client with Bearer header (`api/index.ts:3-16`), 94 inline API call sites, 27 `localStorage` uses, 140 `any` types, no global 401 handling, no server-state cache.

### 1.2 Page and component inventory

| Area | Current implementation | Evidence |
|---|---|---|
| Home `/` | Hero, stats, featured/categories, curated paths, how-it-works, leaderboard, **duplicate inline login/register**, syllabus modal | `Home.tsx:189-1104,965-1040` |
| Catalog `/courses` | Client-filtered search/category/difficulty/**price**/certificate; CourseCard grid | `CoursesPage.tsx:22-300` |
| Course `/course/:id` | Overview/module/topic views, project-assignment tab, doubt drawer, payment CTA | `CourseDetail.tsx:190-1927` |
| Quiz | 5-min single-question flow, 60% pass, results modal with breakdown | `Quiz.tsx:30,210-308`; `ExamResultsModal.tsx` |
| Practice `/practice/arena` | MCQ timer/navigator + 3 hardcoded coding templates | `PracticeArena.tsx:33-70` |
| Challenges | Chapter list; textarea runner with per-test results | `ChallengeListPage.tsx`; `ChallengeRunnerPage.tsx:223-366` |
| Dashboard | Overview/Leaderboard/Referrals, stats, daily challenge, radar, hardcoded milestones, legacy course grid | `Dashboard.tsx:17-63,74-820,501-537` |
| Admin `/admin` | 10 grouped tabs (Review, Internships, Records, CMS, Payments, Users, Referrals, Messages, Analytics, Contact Settings), 1,945-line page | `adminTabs.ts:54-89`; `AdminDashboard.tsx:52-1945` |
| Pay/Cert/Verify | Manual UPI fee checkout; print certificate; public verify | `PayPage.tsx:21-543`; `Certificate.tsx:98-491`; `Verify.tsx` |

**Reusable primitives:** `Button` (6 variants, loading; `Button.tsx:12-63`), `Card` (clickable div; `:29-35`), `Badge`, `Input` (useId/ARIA; `Input.tsx:94-153`), `Select`, `Tabs` (ARIA roving tabindex; `Tabs.tsx:338-452`), `Table` (semantic, scroll wrapper), `Dialog` (focus trap/scroll lock/restore; `Dialog.tsx:69-210`), `ConfirmDialog`, `EmptyState`, `ErrorState`, `Skeleton`, `Spinner`, `StatusBadge`, `ErrorBoundary`; molecules `CourseCard` (`:47-233`), `CourseBanner`, `CodePlayground`, `QuizQuestion`, `ExamResultsModal`, `SkillRadar`, `ProjectStatusCard`, `FormField`; organisms `Navbar` (`:103-555`), `CourseHero`, `EnrollmentPanel`, `ProgressMap`, `QuizHeader`, `SyllabusManager`, `LeaderboardTab`, admin tables/modals. Hooks: `useCourses`, `useCourseDetail` (re-fetches whole catalog; `:46-49`), `useQuiz` (initial `loading=false` flash; `:8`).

---

## 2. Verified UX Issues

1. **Brand mismatch:** `index.html:16` freeCodeCamp comment/Lato; `ProgressMap.tsx:5`; `ExamResultsModal.tsx:7`; CSS says Inter (`index.css:15,107`) but loads Lato. Violates original-identity requirement.
2. **Paywall contradicts free learning:** catalog price chips (`CoursesPage.tsx:37,54-59,181-198`), price badge (`CourseCard.tsx:136-140`), “Enroll Now · ₹price” → `/pay` (`CourseDetail.tsx:805-837`), module 403 “premium curriculum” (`:1023-1039`). `EnrollmentPanel.tsx:59-88` and `PayPage.tsx:373-380` frame certificate unlock/fee inconsistently (“All Courses – One Price” vs per-course pricing).
3. **Lesson UX friction:** no dedicated lesson route; quiz-before-next locks reading (`CourseDetail.tsx:1042-1057,1453-1484`); no notes surface (only `topic.note` callout `:1427-1435`); monolithic state makes deep links and progress persistence fragile.
4. **Weak coding UX:** plain textareas; `CodePlayground` success is a loose `trim().includes()` check (`:59-69`); no expected-vs-actual diff, hints, or per-test suite in lessons. Challenge per-test rows (`ChallengeRunnerPage.tsx:284-366`) should replace this pattern.
5. **Practice is a demo:** three hardcoded templates (`PracticeArena.tsx:33-49`), only C/C++/IoT, no coding pool/history/hints.
6. **Dashboard legacy-shaped:** hardcoded metadata (`Dashboard.tsx:17-63`), inferred milestones (`:501-537`), no active new courses/notifications/assignment-project/certificate modules. Old progress will reappear unless versioned.
7. **Admin coverage gap:** 10 tabs (`adminTabs.ts:54-89`) vs 20 required modules; Quiz and Certificates buried in CMS/Payments; tab state in memory (`AdminDashboard.tsx:54`); no deep links/audit log/forum/notification/coupon modules.
8. **A11y gaps:** untyped buttons (177/220); clickable divs (`Card.tsx:29-35`, `CourseDetail.tsx:904-939`); mobile drawer no focus trap (`Navbar.tsx:410-549`); dropdown menus lack roving focus (`Navbar.tsx:45-101`); SVG radar unlabeled (`SkillRadar.tsx:42-43`); timer not live (`QuizHeader.tsx:27-36`); no skip link; no `<h1>` on Admin/Certificate/InternshipCertificate/Forgot/Reset; Verify token branch uses `<h3>` (`Verify.tsx:113-152`).
9. **Responsive gaps:** `PayPage` has zero `sm:/md:/lg:` classes; Certificate is A4 landscape print with explicit “Mobile download is not supported” (`Certificate.tsx:468-489`); Home banners “Desktop Recommended” (`Home.tsx:369-378`). CourseDetail’s mobile chapters/content toggle (`:743-767`) is a good pattern to generalize.
10. **State/friction:** duplicate login forms; registration requires four extra personal fields (`LoginPage.tsx:21-29`); no global 401 handling; `useCourseDetail` inefficiency; `useQuiz` loading flash; toast-only validation in several forms.

---

## 3. Original Design System — “Nexus Learning OS”

**Direction:** calm, credible engineering education — “study desk + lab bench,” not a marketing arcade and not freeCodeCamp’s identity. Keep logo/seal/certificate artwork unchanged; redesign surrounding chrome. Remove Lato and FCC references.

### 3.1 Tokens

| Role | Light | Dark |
|---|---|---|
| `--nx-bg` / surface / raised | `#F5F7FB` / `#FFFFFF` / `#FFFFFF` | `#070B16` / `#0D1424` / `#121B2F` |
| `--nx-border` / strong | `#DFE6F0` / `#C7D2E2` | `#22304A` / `#334766` |
| `--nx-text` / muted / subtle | `#0F172A` / `#4B5B72` / `#64748B` | `#F3F6FC` / `#9AA8BD` / `#7C8CA4` |
| primary / strong | `#4748D6` / `#3738B8` | `#7C8CFF` / `#94A2FF` |
| signal | `#0E7490` | `#22D3EE` |
| success / warning / danger | `#047857` / `#B45309` / `#B91C1C` | `#34D399` / `#FBBF24` / `#F87171` |
| gold (certificates only) | `#8A6A1F` | `#D4AF37` |

All text pairs must clear WCAG AA (4.5:1 body, 3:1 UI/large). Migrate to semantic utilities (`bg-nx-surface`, `text-nx-muted`) and delete the `!important` light override chain. Code panes/editor/console stay dark in both themes.

### 3.2 Typography, spacing, shape, theme

- **Fonts:** Space Grotesk (display), Inter (UI/body), JetBrains Mono (code), self-hosted via `@fontsource` for performance/privacy. Scale (desktop/mobile): display 40/32, h1 32/26, h2 24/21, h3 20/18, body 16, small 14, caption 12; lesson measure 68ch; code 13–14px. Avoid heavy all-caps; reserve uppercase for short eyebrows/badges.
- **Grid/elevation:** 4px base; gutters 16/24/32; max width 1280 (lesson workspace 1440, reading column 760). Radii 8 controls, 12 cards/inputs, 16 panels, 24 dialogs. 1px borders; subtle shadows only on overlays. No neon glows or decorative gradients.
- **Theme:** default `system` with pre-paint inline script (no FOUC); light-first for public/catalog/reading, dark available globally, dark code workspace; set `color-scheme`; persist choice.
- **Motion policy:** functional only — 120–180ms ease-out menus/tabs, 200–240ms dialogs, 300ms progress; no page-entrance animation on lesson content; remove infinite pulse/spin-slow/bounce, hover scale, confetti by default; single optional celebration for completion (reduced-motion aware). Preserve `MotionConfig` and `lib/motion.ts`.
- **Component states:** every component defines default/hover/focus-visible/active/loading/disabled/error/empty. Buttons default `type="button"`; touch targets ≥44px (compact icons ≥24px spaced); destructive actions use `ConfirmDialog`.

### 3.3 Accessibility & responsive standards

WCAG 2.2 AA: landmarks, one `h1`/route, ordered headings, skip link first, visible focus, keyboard operability (no clickable divs), bound labels/errors, live announcements for timer/tests/completion, SVG names, target size, no color-only meaning, reflow at 320px/400% zoom, reduced motion; enforce with ESLint jsx-a11y + axe/Playwright checks. Breakpoints mobile-first: 360/480/768/1024/1280/1440. Lesson layout: single column <768, sidebar drawer + sticky “Chapters” and bottom Prev/Next, editor/results stacked on mobile, split panes ≥1024. Admin: sidebar collapses to drawer; tables become cards or labeled scroll regions.

---

## 4. Route Map & Page Architecture

### 4.1 Public

| Route | Architecture |
|---|---|
| `/` | Free-learning landing: promise (“Learn free. Build real projects. Earn optional verified certificates.”), search, featured paths/courses, outcomes, trust/verification, single CTA pair (Explore catalog / Start learning). No duplicate auth form. |
| `/catalog` (alias `/courses`) | URL-synced search + category/difficulty/duration/outcome/sort; result count; skeleton/error/empty; CourseCard grid. **No price filter/badge.** |
| `/courses/:slug` | Public overview: summary, outcomes, prerequisites, audience, difficulty, duration, module/lesson counts, syllabus accordion, path badge, “Start learning” (auth → auto free enrollment; signed-in → continue), subtle certificate note. |
| `/paths`, `/paths/:slug` | Ordered courses, duration, outcomes, progress, “Start path.” |
| `/verify`, `/certificate/:credentialId` | Clear verified/pending/not-found states, QR deep-link. |
| Auth (`/login`, `/register`, `/forgot-password`, `/reset-password`) | Minimal fields (name/email/password), referral `?ref=` preserved, password visibility and inline errors; extra profile fields deferred to `/profile`. |
| `/about`, `/contact`, legal, `/internships*` | Existing content restyled; certificate previews unchanged. |

### 4.2 Learning (auth; free enrollment automatic)

| Route | Architecture |
|---|---|
| `/learn/:courseSlug` | Progress summary, module list (lesson counts/duration), Continue CTA, notes/projects/exam entries, certificate status. |
| `/learn/:courseSlug/:moduleId` | Module description, lesson list, module quiz, practical exercise/project, progress. |
| `/learn/:courseSlug/:moduleId/:lessonSlug` | **Lesson workspace:** breadcrumbs, reading column (Markdown/rich content, code examples, notes, takeaway), optional inline editor/exercise, Prev/Next lesson/module, completion toggle, sticky outline desktop / drawer mobile, autosaved per-user notes. |
| `/learn/:courseSlug/quiz/:quizId` | Question navigator, progress, optional timer, submit/exit confirmation, results/explanations, retry, next CTA. |
| `/learn/:courseSlug/final-exam` | Eligibility, instructions, timed runner, submit, results, attempt history, certificate eligibility. |
| `/learn/:courseSlug/projects` | Brief/rubric, submission form/links, review status/feedback, peer solutions when approved. |
| `/learn/:courseSlug/challenges`, `/labs/:challengeSlug` | Module-grouped list; challenge workspace (instructions, Monaco, Run/hints, test results/output/errors, reset, save/resume). |

Legacy redirects: `/course/:id` → public `/courses/:slug` or `/learn/:slug`; `/quiz/:courseId/:week[/:topicId]` → `/learn/:slug/quiz/:quizId`; `/course/:id/challenges` → `/learn/:slug/challenges`; `/challenges/:id` → `/labs/:slug`; `/practice/arena` → `/practice`.

### 4.3 Practice and student

- **Practice:** `/practice` hub (MCQ arena by course/topic/difficulty, coding practice pool, daily challenge, leaderboard, history); `/practice/daily`; `/practice/history`; `/practice/leaderboard`. Coding reuses Monaco workspace; MCQ includes navigator, live timer, explanations, retry, history.
- **Dashboard `/dashboard`:** greeting/streak/XP; Continue learning (new active courses only); available courses; active paths; progress summary; recent quiz/exam results; assignments/projects; notifications; new certificates; internships. Sub-routes: `/dashboard/assignments`, `/projects`, `/certificates`, `/notifications`, `/results`.
- **Profile/settings:** `/profile` (public/private fields, achievements, activity, certificates), `/settings` (account/password, theme, notification preferences, privacy, legacy history, reset).
- **Forum:** `/forum` and `/forum/:threadId` — course categories, search, create/reply, staff-marked answers, report; lesson “Ask a doubt” deep-links here or opens a shared drawer.
- **Certificate claim:** `/certificates/claim/:courseSlug` (compat `/pay/:courseId`) — completion/eligibility, fee/coupon/referral, UPI QR/deep link/copy, pending/verified/failed states, download. Never blocks learning.

### 4.4 Single shared Admin Panel (`/admin/*`)

`AdminShell`: desktop sidebar / mobile drawer, top bar with search, role badge, breadcrumbs. Every module is a real sub-route: `/admin` Overview · `courses` · `learning-paths` · `curriculum` (Modules & Lessons) · `quizzes` · `final-exams` · `challenges` · `practice` · `students` · `payments` · `certificates` · `assignments` · `projects` · `internships` · `forum` · `notifications` · `coupons` · `analytics` · `settings` · `audit-logs`. Shared patterns: `DataTable` (search/filter/sort/pagination/bulk actions/mobile cards), `Dialog`/Drawer forms with validation, `ConfirmDialog`, server-confirmed updates, explicit loading/error/empty per source, audit entries for sensitive mutations, pending queues + KPIs on Overview.

---

## 5. Reusable Component Contracts

- **`AppShell` / `Navbar`** `{ user, navItems, onLogout, theme, onToggleTheme, notificationCount }`: skip link, roving-focus dropdowns, mobile drawer on `Dialog` (trap/scroll-lock/Escape/restore), `aria-current`, breadcrumbs slot.
- **`CourseCard`** `{ course: { slug, title, summary, category, difficulty, duration, moduleCount, tags, certificateAvailable, progress?, cover? }, variant: 'catalog'|'dashboard', onOpen, onContinue? }`: semantic article, real link/button title, progressbar ARIA, no price prop.
- **`LearningPathCard`** `{ path: { slug, title, summary, courseCount, duration, skills }, progress?, cta }`.
- **`ProgressBar`/`ProgressRing`** `{ value, max, label, tone? }`: ARIA progress semantics, no color-only state.
- **`LessonLayout`** `{ course, module, lesson, modules, notes, onSaveNotes, onComplete, prev, next, children, editorSlot? }`: sticky outline, reading column, mobile drawer, bottom nav.
- **`QuizRunner`** `{ questions, mode: 'practice'|'quiz'|'exam', timeLimit?, passingScore?, answers, onAnswer, onSubmit, onExit, submitState, result? }`: navigator, `role="timer"` announcements, confirm leave, explanations, retry.
- **`CodeEditor`** `{ value, language, onChange, onRun?, onSave?, readOnly?, height?, ariaLabel }`: Monaco wrapper (§6).
- **`ChallengeWorkspace`** `{ instructions, task, starterCode, language, hints, runState, result, onRun, onReset, onSave, onHint }`: split panes, expected/actual diff, pass/fail summary in live region.
- **`TestResultsPanel`** `{ passed, passedCount, totalCount, tests: { name, pass, message?, expected?, actual? }[], stdout?, stderr?, compileError?, timedOut? }`.
- **`DataTable<T>`** `{ columns, rows, rowKey, searchable?, filters?, pagination?, mobileCard?, loading, error, emptyState, onRetry, actions? }`: semantic table, sortable headers with `aria-sort`.
- **`FormField`/`Input`/`Select`/`Textarea`**: bound labels, `aria-invalid`/`aria-describedby`, helper/error text, consistent sizes.
- **`FilterBar`** `{ filters, value, onChange, resultCount, onClear }`: URL-synced by caller, `aria-pressed` chips.
- **`NotificationCenter`** `{ unreadCount, items, onMarkRead, onOpen }`; **`CertificateClaimCard`** `{ course, eligible, fee, couponState, paymentState, onClaim, onCoupon, onRetry }`; retain `Dialog`, `ConfirmDialog`, `EmptyState`, `ErrorState`, `StatusBadge`.

---

## 6. Monaco Integration Architecture

- **Loading:** add `monaco-editor` + `@monaco-editor/react` (or thin direct wrapper), lazy-loaded only on lesson code exercises/labs/practice; never in the main bundle. Configure Vite workers (`editor`, `json`, `css`, `html`, `ts`) or `vite-plugin-monaco-editor`; verify chunking against existing `vite.config.ts` vendor splits.
- **Wrapper:** controlled `value`/`onChange`; language map `c/cpp/python/javascript/html/css/sql/json/markdown` aligned with `/sandbox/run` (`CodePlayground.tsx:13-20`) and challenge types. Defaults: line numbers, no minimap, 14px, tab size 2/4, spaces, `automaticLayout`, `scrollBeyondLastLine: false`, word wrap on narrow screens. Register `nexus-dark`/`nexus-light` themes from tokens; code panes stay dark.
- **Keyboard/a11y:** `Ctrl/Cmd+Enter` Run, `Ctrl/Cmd+S` Save draft, explicit Reset with confirmation; labeled container, visible shortcut help, live announcements for running/results, text labels alongside color; fallback textarea if Monaco fails to load.
- **Persistence:** debounced (`500–800ms`) draft keyed by user/anon + scope + language in `localStorage`; optional server save when authenticated; resume prompt; Reset restores starter code only after confirm; progress stays server-authoritative.
- **Layout & execution:** desktop instructions/editor-output split (resizable if approved); output tabs Output/Tests/Errors; mobile vertical Learn/Code/Output tabs, sticky Run bar, editor min-height 320px. State `idle → running → success | failed | error | timeout`; disable Run in-flight; handle 429, 401, timeout and network errors; per-test expected vs actual; progressive hints; sanitize rendered Markdown (DOMPurify is already installed). Keep grading server-side.

---

## 7. Mobile, Accessibility & Migration UX

**Mobile/a11y requirements:** lesson outline drawer + sticky Prev/Next; editor/results stack; no fixed-width panels; tables become cards or labeled scroll regions; admin sidebar drawer; quiz uses grouped radio semantics, live timer thresholds (5/2/1 min) without per-second chatter, confirmations, results live region; certificate preview scales and offers server PDF download when available; payment page gains responsive classes and QR remains scannable; run Playwright at 360/768/1280 with axe checks and keyboard-only path catalog → lesson → quiz → challenge → claim.

**Old-data reset and history:** introduce a curriculum/version boundary. Active dashboard/learning queries read only new-version progress; legacy `CourseProgress`, `QuizResult`, payments, enrollments, certificates, internships remain intact for records/verification. On first post-cutover login show one-time dismissible notice: *“EduNexus has a fresh learning experience. Your account, payments, and certificates are safe. Previous progress is archived and won’t appear in your new dashboard.”* Provide `/settings` → Legacy history read-only + “Start fresh” confirmation. Do not infer new assignments/projects from old `weekCompleted`; old progress must never reappear in Continue learning/active lists/results. Preserve paid entitlements and surface a note that previous purchases/credentials are honored.

**Login compatibility:** keep email/password + existing JWT working; no forced resets. Normalize email client/server-side; preserve `?ref=`; keep auth URLs. Remove duplicate Home form, route all auth to `/login`/`/register`; defer father/college/branch to optional profile; add global 401 handling with `?next=`. Auth screens state: “Create a free account to start every course.”

**Free-learning messaging:** repeat *“Every lesson, quiz, project, and challenge is free. Certificates are optional after completion.”* Change CTAs to “Start learning”/“Continue learning”; remove prices, price filters, “premium curriculum,” and enrollment dead ends from learning surfaces; disclose certificate fee only at claim (subtle note on course overview). Keep admin pricing/coupons/referrals/manual UPI verification; align copy to per-course “Certificate fee” (remove “All Courses – One Price”).

**Certificate payment flow:** eligibility/completion screen → claim page (price, coupon/referral, UPI QR/deep link/copy, steps, “I’ve completed payment”) → pending (reference, expected time, support) → verified (download/print/share) or failed (retry explanation). Never show false success before backend `VERIFIED`; notify on status change; keep certificate template, seals, signatures, QR and credential IDs unchanged. Roll out behind feature flags with legacy redirects, additive backend APIs first, a “What’s new” notice, and monitoring of 401/404/500/support volume.

---

## 8. Priorities & Dependencies

| Priority | Scope | Dependencies |
|---|---|---|
| **P0 — Foundations** | Tokens/fonts cleanup (remove Lato/FCC comments, self-host fonts); pre-paint theme; skip link; button `type`; Card/clickable-div semantics; focus/a11y fixes; `AppShell`/Navbar; lazy route shell + legacy redirects; remove duplicate Home auth; free-learning copy/access decoupling UX; legacy-history gating/banner; global 401 handling | Backend free-access/enrollment decoupling, progress-version flag, stable auth contract |
| **P1 — Core learning** | `/catalog`, public `/courses/:slug`, `/paths`, `/learn` course/module/`LessonLayout`, notes/progress, dashboard v2, Monaco `CodeEditor` + `ChallengeWorkspace` + `TestResultsPanel`, lab pages, certificate claim UX | P0; public course/module/free-access APIs; existing sandbox/challenge APIs; Monaco approval |
| **P2 — Assessment & practice** | `QuizRunner` topic/module/final exam, explanations, attempt history, final-exam page, improved Practice Arena (MCQ + coding pool + history), assignments/projects UI, notifications center | Backend quiz/final-exam/assignment/project/practice/notification APIs; P1 components |
| **P3 — Admin & community** | Shared `AdminShell` with 20 URL modules, `DataTable`/form patterns, curriculum/quiz/exam/challenge/practice editors, students/payments/certificates/assignments/projects/internships/forum/notifications/coupons/analytics/settings/audit UI, forum pages + moderation, profile/settings | Backend admin CRUD/audit/notification/coupon/forum APIs; P0 primitives |
| **P4 — Polish** | Full axe/a11y audit, responsive hardening (PayPage/Certificate/admin), bundle/performance budgets, server PDF download, i18n readiness, analytics, visual regression, optional global search/PWA drafts | P1–P3; server PDF/search endpoints |

**Critical path:** P0 foundations → P1 catalog/course/lesson/Monaco/dashboard → P2 assessments/practice/assignments/notifications → P3 admin/forum → P4 hardening. Backend free-access and progress-version changes must land before P1 switches learners off the payment-gated experience; certificates and legacy routes stay valid throughout.

### Owner decisions needed

1. Certificate fee model (per-course vs one-time) and treatment of existing paid entitlements.
2. Old-progress reset policy (archive-only vs optional per-user reset).
3. Final exam required for certificate vs optional; module quizzes gating vs advisory.
4. Supported coding languages and sandbox limits for Monaco.
5. Forum scope, notification channels, audit-log retention.
6. Approval for `@monaco-editor/react`, `react-resizable-panels`, and `@fontsource` (or minimal direct Monaco integration). Logo/seal/certificate branding remains frozen this phase.
