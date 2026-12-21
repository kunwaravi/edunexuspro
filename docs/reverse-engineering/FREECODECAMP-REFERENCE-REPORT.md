# freeCodeCamp Product & Experience Reference Report

> **Purpose:** Product/UX reference for EduNexus Pro. Read-only research; no source repo modified.
> **Reference:** `freeCodeCamp/freeCodeCamp` @ `0d5bbe3ff6f74e457eaab7a2ec8a589d5e799661` (shallow clone `/tmp/fcc-audit/freeCodeCamp`), cross-checked with `/home/abhi/edunexus-audit/freeCodeCamp-feature-analysis.md`.
> **URLs:** https://www.freecodecamp.org/ · `/learn`, `/learn/:superBlock`, `/catalog`, `/certification/:username/:certSlug`.
> **Scope:** fCC is a product/UX reference only. Copy patterns, never content, branding, curriculum text, quizzes, tests, assets, or visual identity. See “Licensing & Brand Caution”.

## 0. How to Read This Report

Each of the 25 areas covers the student journey, then an original EduNexus equivalent on the owner's constraints: all learning free; paid certificate issuance after learning + exam; one shared admin; Postgres/Prisma/Express/React; EduNexus branding. fCC uses Gatsby/MongoDB with Git-authored curriculum and mostly client-side grading — copy experience lessons, not architecture.

EduNexus already owns primitives in `backend/prisma/schema.prisma` (`Course`, `Module`, `Topic`, `QuizQuestion`, `FinalExamQuestion`, `Challenge`, `ChallengeProgress`, `TopicProgress`, `ModuleProgress`, `QuizResult`, `Enrollment`, `Payment`, `CertificateRecord`, `User.role`) plus `frontend/src/pages/ChallengeListPage.tsx`, `ChallengeRunnerPage.tsx`, `Quiz.tsx`, `Dashboard.tsx`, `Verify.tsx`, `AdminDashboard.tsx`, and services `challengeRunnerService.ts`, `certificateService.ts`, `sandboxService.ts`.

---

## 1. Homepage & Catalog

**What/why:** Landing page (`client/src/pages/index.tsx`, `client/src/components/landing/components/`) is acquisition + orientation: headline, benefits, testimonials, certifications, catalog, FAQ, daily challenge. `/catalog` (`client/src/pages/catalog.tsx`, `packages/shared/src/config/catalog.ts`) is a filterable index of 63 entries by level (`beginner/intermediate/advanced`), topic, and hours.

**Journey/UI:** Visitor scans proof → filters catalog by multi-select level/topic (with “All”) → opens a course card showing title, level, topic, hours.

**Tech/data:** Compile-time config; client-side `useMemo` filtering; no server search. Empty filters fall back to “all”; no special empty state.

**Mobile:** Responsive grid; filters become full-width dropdowns.

**EduNexus:** Keep `Home.tsx`/`CoursesPage.tsx` and `Category` tree; derive facets from DB, URL-sync filters, add empty state, and say “Free learning · Certificate optional”. Write original EduNexus copy; no fCC testimonials/FAQs.

## 2. Learning Paths

**What/why:** `SuperBlockStage` groups paths into Core certifications, languages, Professional, Extra, Legacy, Upcoming, Catalog (`packages/shared/src/config/curriculum.ts`). Each `/learn/:superBlock/` shows intro, completion, chapter/module accordions, and continue CTA (`client/src/templates/Introduction/super-block-intro.tsx`, `client/src/components/Map/index.tsx`).

**Journey/UI:** `/learn` shows intro + path map → choose path → expand modules → resume last challenge. `/learn/archive` lists legacy paths; per-path search filters by title with debounce and aria-live count (`super-block-search.tsx`).

**Tech/data:** Structure JSON + Redux completion; loading gate until user fetch completes. Progress computed client-side from completed IDs.

**Mobile:** Path buttons stack full-width.

**EduNexus:** Model paths explicitly (`LearningPath` ordered `Course` refs or category-driven path page). Keep path landing with duration/outcomes, “Continue where you left off”, and path completion meter from `TopicProgress`/`ModuleProgress`. Label archived content rather than hiding silently.

## 3. Curriculum Structure

**What/why:** Content (17,254 Markdown files in 1,147 block dirs, `curriculum/challenges/english/`) is separated from structure (`curriculum/structure/curriculum.json`, `superblocks/*.json`, `blocks/*.json`) and settings (`certification-settings.ts`). V9 uses `chapters → modules → blocks`, with `moduleType: review|exam` and an `exam` chapter; legacy paths use flat blocks.

**Journey/UI:** Student experiences a consistent hierarchy: certification → chapter → module → block → challenge/lesson.

**Tech:** Build via `curriculum/src/generate/build-curriculum.ts`; Gatsby nodes in `tools/client-plugins/gatsby-source-challenges/`; Joi schemas `curriculum/schema/challenge-schema.js`, `superblock-structure-schema.js`; layouts/labels in `packages/shared/src/config/blocks.ts`.

**Validation/errors:** Schema enforces type 0–33, slug `^[a-z0-9-]+$`, quiz length 10/20, unique answers/distractors, required fields per type, enum labels/layouts. CI content tests require seed to fail and solution to pass (Puppeteer). Invalid content fails build, never reaches students.

**Mobile:** Structure is layout-agnostic; block list adapts by layout enum.

**EduNexus:** Keep relational `Course → Module(week) → Topic` + `Challenge`. Adopt schema-first validation at admin write time (Zod in Express) and seed-time checks (unique order, options/answer, seed/test/solution). Avoid fCC's Git-file workflow; EduNexus is DB + single shared admin.

## 4. Course Stages

**What/why:** Blocks carry `BlockLabel` (`lecture`, `workshop`, `lab`, `review`, `quiz`, `exam`, `cert-project`) and `BlockLayouts` (`challenge-list`, `challenge-grid`, `link`, `project-list`, legacy). The rhythm is learn → guided build → practice → review → quiz → exam/project.

**Journey/UI:** Blocks appear in authored order with type cues; students always know the next action.

**Tech/data:** Enums in `blocks.ts`; block JSON `challengeOrder`, `helpCategory`, `usesMultifileEditor`, `isUpcomingChange`; V9 structure files. Certification YAMLs (`curriculum/challenges/english/certifications/*.yml`) list required test IDs; V9 requires module quizzes before exam.

**Validation/errors:** Broken block refs fail build; upcoming blocks hide behind `SHOW_UPCOMING_CHANGES`.

**Mobile:** Block grids collapse; panes toggle.

**EduNexus:** Add `stage`/`kind` to modules/topics (lesson, practice, quiz, exam, project) and a syllabus page showing the rhythm. Learning stages stay free; the exam is the paid-certificate gate. Don't copy fCC's certification-project format.

## 5. Lesson Interface

**What/why:** Lessons are reading-first: title, markdown, optional video/scene, instructions, assignments, inline MCQs, completion modal (`client/src/templates/Challenges/generic/show.tsx`, `challenge-title.tsx`, `challenge-description.tsx`, `completion-modal.tsx`). Classic coding views split instructions and editor.

**Journey/UI:** Open lesson → scroll (review lessons expose content outline) → answer inline checks or code → complete → modal/confetti → next. Ctrl/Cmd+Enter submits where supported.

**Tech/data:** `PrismFormatted` markdown; Sandpack interactive editor (`components/interactive-editor.tsx`); container focused on mount; translation-pending badge. Completion needs all MCQs/assignments correct; unsupported views show mobile app modal.

**Mobile:** Single-column reading; interactive editor toggles.

**EduNexus:** `Topic` already has markdown `text`, `code`, `note`. Add reading progress/“mark complete”, inline checks (reuse `QuizQuestion` with `topicId`), next-topic nav, and focus-managed headings. Keep lessons free regardless of enrollment/payment. Don't port fCC media engines.

## 6. Challenge Types

**What/why:** 34 types (`packages/shared/src/config/challenge-types.ts`) unify HTML/CSS/JS/Python, MCQ, fill-in-blank, quiz, review, lab, project, exam. Each maps to a view (`viewTypes`) and submit strategy (`submitTypes`).

**Journey/UI:** The UI adapts automatically: editor, blanks, MCQ cards, quiz progress, review outline, lab user stories.

**Tech/data:** Type enum 0–33; Markdown section plugins in `tools/challenge-parser/parser/index.js` (`--description--`, `--hints--`, `--seed--`, `--solutions--`, `--questions--`, `--quizzes--`, `--fill-in-the-blank--`). `challenge-schema.js` imposes per-type requirements; CI checks tests/solutions.

**Validation/errors:** Invalid type/content fails schema/lint; unsupported UI gets an error view.

**Mobile:** Every view has mobile adaptation; editor types use tabs.

**EduNexus:** `Challenge.challengeType` currently `HTML|CSS|JavaScript|Python|SQL`. Treat as extensible enum + renderer registry; add MCQ/fill-blank only when needed via existing `QuizQuestion`. Prefer explicit DB strings over fCC numeric IDs, validated on admin write.

## 7. Interactive Coding

**What/why:** Monaco editor with custom themes, TS/React types, shortcuts, reset/format, and xterm for Python (`client/src/templates/Challenges/classic/editor.tsx`, `xterm.tsx`).

**Journey/UI:** Edit starter code → run (Ctrl/Cmd+Enter) → see console/test results → fix → pass → autosave/advance. Failures show named assertions, not generic errors.

**Tech/data:** `monaco-editor` + `react-monaco-editor`; `packages/challenge-builder/src/build.ts`/`transformers.js` transpile JS/JSX/TS/TSX, loop protection; Pyodide worker + service worker for `input()` (`tools/client-plugins/browser-scripts/python-worker.ts`). Per-test timeout default 5000 ms (Python 10 s in CI); preview timeout 2500 ms; worker recreated after timeout.

**Mobile:** `mobile-layout.tsx` tabs instructions/editor/console/preview.

**EduNexus:** Currently `<textarea>` + server `/challenges/:id/run-test` (`ChallengeRunnerPage.tsx`, `challengeRunnerService.ts`, `sandboxService.ts`). Keep server grading as trust boundary; upgrade with Monaco/CodeMirror highlighting, per-test results, reset-to-seed, and localStorage autosave per user+challenge. Never run untrusted code without sandbox limits.

## 8. Test Runner

**What/why:** Explanatory grading drives the loop. Tests run isolated (`tools/client-plugins/browser-scripts/test-runner.ts`, `@freecodecamp/curriculum-helpers`): DOM in hidden sandboxed iframe (`allow-scripts allow-forms`), JS in Web Worker, Python in Pyodide. Chai `assert` + `__helpers`; sequential tests with hooks and timeouts (`client/src/templates/Challenges/redux/execute-challenge-saga.js`).

**Journey/UI:** Run → spinner → named pass/fail tests + messages + stdout → all pass records completion and offers next step; failure preserves code.

**Tech/data:** Tests stored per challenge; seed fails, solution passes. Server API does not execute tests (`api/src/routes/protected/challenge.ts`): `modern-challenge-completed` trusts client assertions — a weakness EduNexus should not copy.

**Mobile:** Results in console tab; screen-reader log region.

**EduNexus:** Keep server-side sandbox grading: structured `{name, pass, message, stdout}`, time/memory/output limits, rate limiting, completion only after verified pass (already done). Add CI checks that seed fails/solution passes and always show actionable test names.

## 9. Code Preview

**What/why:** Web tasks need immediate visual feedback. Preview iframe is sandboxed (`client/src/templates/Challenges/utils/frame.ts`, `components/preview.tsx`); Python uses terminal.

**Journey/UI:** Edit HTML/CSS/JS → preview updates → inspect visuals while tests grade semantics.

**Tech/data:** Sandboxed iframe messaging, preview timeout, accessible iframe `title`; project preview modal. Timeout/failure surfaces preview error; tests remain authoritative.

**Mobile:** Preview is a toggled pane/tab.

**EduNexus:** Add sandboxed preview (`srcdoc`/Blob, strict `sandbox` + CSP) for web challenges, isolated from app origin, capped runtime and network; clear “Preview unavailable/timed out” state. SQL/Python use text output. Original chrome only.

## 10. Multi-File Editing

**What/why:** Real projects need multiple files. fCC uses `react-reflex` panes, `multifile-editor.tsx`, `editor-tabs.tsx`, and `challengeFiles[]` (`fileKey`, `ext`, `name`, `contents`, `seed`, `editableRegionBoundaries`).

**Journey/UI:** Switch tabs (HTML/CSS/JS/JSX/TS/Python/config), edit allowed regions, resize panes; layout persists.

**Tech/data:** Redux file state; localStorage persistence (`code-storage-epic.js`); optional server `savedChallenges` when `saveSubmissionToDB`; `usesMultifileEditor` flag. Editable-region boundaries restrict edits; reset restores seed.

**Mobile:** Tab/modal switching; one pane visible.

**EduNexus:** Add JSON `files` (`path`, `language`, `seed`, `editable`) to `Challenge` when multi-file labs arrive; keep `seedCode` backward-compatible. Local drafts per user+challenge; server save only on explicit submit. Start with 2–3 web tabs, not a full IDE.

## 11. Workshop & Lab Experience

**What/why:** Workshops are guided step builds (142 `workshop-*` dirs); labs are open-ended “Objective/User Stories” tasks (193 `lab-*` dirs; types 25–27).

**Journey/UI:** Workshop advances step-by-step with seed + tests per step. Lab shows user stories, editor, run tests, complete on all assertions passing.

**Tech/data:** Workshop steps are Markdown with `editableRegionBoundaries`, hooks, optional `--hints--`; labs use `demoType`, `--before-all--`, assertions; layouts list steps as grids.

**Validation/errors:** Step tests gate progression; hints reveal on request; failing lab tests explain missing stories.

**Mobile:** Step grid stacks; editor/instructions tabs.

**EduNexus:** Reuse `Challenge` as mini-lab; add `kind` (`workshop`/`lab`), optional ordered steps (`stepOrder` or child challenges), and an original user-stories field. Hints optional and freshly authored. High value for non-browser topics (embedded/electronics) via output assertions.

## 12. Project-Based Learning

**What/why:** Certification projects (types 3/4/5/10/14/23) ask for real apps submitted as hosted URLs or multifile code, proving applied skill.

**Journey/UI:** Read user stories → build → submit repo/live URL or pass tests → project appears on profile/cert → some enter moderation.

**Tech/data:** Frontend requires live URL; backend requires live + repo URLs; multifile projects set `isManuallyApproved=false`, `needsModeration=true`; `project-completed` validates URL format; moderation models in `api/prisma/exam-environment.prisma`.

**Validation/errors:** URL presence/format checked; invalid links rejected; manual approval for abuse-prone projects. Project list cards/submission dialogs.

**Mobile:** Cards and dialogs adapt.

**EduNexus:** Existing `Project`, `ProjectSubmission`, `AssignmentSubmission`, `AdminReviewQueue`. Add course project stage: free submission; shared admin reviews; completion feeds certificate eligibility. Require validated live + repo URLs, store review status/feedback, show status to students. Use original briefs.

## 13. Quizzes

**What/why:** Inline checks (MCQ type 19, fill-in-blank 22) differ from summative quizzes (type 8: 10 or 20 questions, 3 distractors + answer, 90% pass, random set + shuffled answers, locked after submit, pass-only completion) — `client/src/templates/Challenges/quiz/show.tsx`, `challenge-schema.js`.

**Journey/UI:** Answer all → submit → pass/fail + explanation; exit confirmation prevents loss; pass advances.

**Tech/data:** `@freecodecamp/ui` `Quiz/useQuiz`; `user.quizAttempts` `{challengeId, quizId, timestamp}`; server `POST /submit-quiz-attempt` exists but no client caller found at this commit.

**Validation/errors:** Schema enforces 10/20 questions, exactly 3 unique distractors excluding answer; client blocks incomplete submit.

**Mobile:** One-question card with progress.

**EduNexus:** Existing `QuizQuestion`, `QuizResult`, `ModuleProgress.quizPassed`, threshold 60% (`businessRules.ts`). Keep server grading (address audit's forgeable-grading finding). Add shuffled questions/options, progress, require all answers, leave confirmation, locked answers, explanations, and attempt persistence. Define exam pass threshold/attempt policy centrally.

## 14. Review Experience

**What/why:** Review blocks (`challengeType: 31`, 108 `review-*`; `moduleType: review`) consolidate a module before its quiz. No tests; condensed summary with optional interactive editor/content outline (`client/src/templates/Challenges/generic/show.tsx`).

**Journey/UI:** Lessons/workshops/labs → review → skim key points → optional practice → quiz.

**Tech/data:** Rendered by generic view; action row toggles content outline; markdown nodules; interactive editor optional. Completion by viewing/marking, not pass/fail.

**Mobile:** Outline becomes toggleable panel.

**EduNexus:** Before each module quiz, auto-assemble revision from topic summaries or an admin-authored “revision notes” field. Show key concepts + links to weak topics + lightweight self-check. Track review completion separately from quiz pass. Original text only.

## 15. Progress Tracking

**What/why:** User arrays in `api/prisma/schema.prisma`: `completedChallenges[]` (id, type, date, files, links, approval), `partiallyCompletedChallenges`, `savedChallenges`, `completedExams`, `quizAttempts`, `progressTimestamps`. Completion % computed client-side against block/challenge lists (`client/src/utils/get-completion-percentage.ts`).

**Journey/UI:** Checkmarks on completed blocks, path/module %, activity timeline; reset-progress/reset-module restarts.

**Tech/data:** Redux joins completed IDs with metadata; reset endpoints in `api/src/routes/protected/user.ts`; `currentChallengeId` persisted locally only (server update commented out). Completion idempotent; reset confirms; points derived from timestamps.

**Mobile:** Bars/checkmarks stack; timeline paginates.

**EduNexus:** Existing `TopicProgress`, `ModuleProgress`, `ChallengeProgress`, `CourseProgress`, `User.progress/points/streak`. Expose one server-computed read model for dashboard/challenge UI; derive percentages server-side; add confirmed reset-module; update `lastActiveAt` on real learning events.

## 16. Student Dashboard

**What/why:** `/learn` is signed-in home (welcome, alerts/claimable certs, path map, daily challenge). `/learn/:superBlock` is course dashboard (continue CTA, chapters, search). Public profile shows bio/stats/heatmap/certs/timeline (`client/src/components/profile/`).

**Journey/UI:** Sign in → resume last challenge or pick path → track progress/badges → share profile.

**Tech/data:** Redux/Gatsby; claimable-cert notification hook; `profileUI` privacy flags; public route strips sensitive fields and blocks non-browser user agents; JSON download.

**Validation/errors:** Not-found/ineligible messages; private sections hidden.

**Mobile:** Cards stack; nav collapses.

**EduNexus:** Evolve `Dashboard.tsx`: Continue learning, per-course progress, exam/certificate status, recent activity, streak, certificates. Minimal public profile (name + certificates). Show explicit eligibility (“learning complete — exam pending / payment pending”) because EduNexus monetizes issuance.

## 17. Learning Streaks

**What/why:** `currentStreak`/`longestStreak` computed from calendar-day timestamps with 1-day grace, plus heatmap (`client/src/components/profile/components/stats.tsx`, `heat-map.tsx`); daily coding challenge calendar (`client/src/components/daily-coding-challenge/`).

**Journey/UI:** Student sees streaks and activity calendar; daily challenge encourages return.

**Tech/data:** `progressTimestamps`; `calculateStreaks` with `date-fns` day normalization; `react-calendar-heatmap`; `completedDailyCodingChallenges`. Streak expires after >1 calendar-day gap; timezone normalization matters; no server enforcement.

**Mobile:** Heatmap compresses; stats cards stack.

**EduNexus:** Existing `User.streak`, `lastActiveAt`, `points`. Compute server-side in student timezone (configurable; IST default acceptable), 1-day grace, update only on real learning. Build heatmap from activity records; no daily challenge unless real content exists.

## 18. Responsive Behavior

**What/why:** Coding UIs must work on phones. fCC has separate `classic/desktop-layout.tsx` and `classic/mobile-layout.tsx`, `react-responsive` breakpoints, tabbed action row, and Playwright mobile e2e (`e2e/`).

**Journey/UI:** On phone: read instructions, full-screen editor, switch to console/preview, same progression.

**Tech/data:** Media queries + `MAX_MOBILE_WIDTH`; flex panes desktop vs tabs mobile. Same API on both layouts.

**Mobile:** First-class target.

**EduNexus:** Make `ChallengeRunnerPage` responsive: stack description → editor → run/results, or tabs; sticky run button; test at ~400px with Playwright; Tailwind breakpoints and ≥44px touch targets. Admin can remain desktop-oriented; student flows mobile-first.

## 19. Accessibility

**What/why:** fCC has skip link (`client/src/components/Header/index.tsx`), `sr-only` labels, `aria-label`/`aria-expanded`/`aria-live`, focus management, hotkeys, accessible code regions, xterm screen-reader log, Monaco a11y mode/tab trap.

**Journey/UI:** Keyboard/screen-reader user skips nav, navigates menus, hears results/terminal output, uses shortcuts.

**Tech/data:** Semantic landmarks, focus to challenge container on mount, aria-live search count, `jsx-a11y` lint. No automated axe CI found. Errors are textual, focus restored after modals.

**Mobile:** Same semantics, larger targets.

**EduNexus:** Add skip link, one `h1`, labeled errors (`aria-describedby`), aria-live test/quiz results, dialog focus trap/restore, keyboard tabs, screen-reader output for code/terminal. Run axe + keyboard checks in CI.

## 20. Theme System

**What/why:** Light/dark via body class (`client/src/components/layouts/default.tsx` Helmet `bodyAttributes.class`), initial theme from localStorage → user setting → `prefers-color-scheme`, nav toggle, Monaco custom themes, Prism night CSS (`client/src/redux/theme-saga.js`, `classic/editor.tsx`).

**Journey/UI:** Toggle applies to UI/editor/code blocks and persists.

**Tech/data:** Redux theme state, CSS palettes/variables, editor theme switch; system fallback. Toggle in mobile menu.

**EduNexus:** Tailwind semantic tokens; consistent dark mode across student + admin; persist in localStorage (optionally user setting); honor system preference on first visit; verify contrast in both themes.

## 21. Localization

**What/why:** 12 languages (`packages/shared/src/config/i18n.ts`), i18next UI namespaces, separate curriculum localization, Arabic RTL (`dir='rtl'`), locale JSON schema validation (`client/i18n/schema-validation.ts`), `getLangCode` for certificates.

**Journey/UI:** Nav language selector switches UI/translated content; untranslated lessons flag translation-pending.

**Tech/data:** Locale bundles, build-time `CLIENT_LOCALE`/`CURRICULUM_LOCALE`, RTL direction, focus-managed selector. Schema validation prevents key drift; missing keys fall back.

**Mobile:** Language menu in mobile nav.

**EduNexus:** Not near-term. Architect strings centrally now (no hardcoded copy), so English/Hinglish/other locales can be added. If adding Hindi, start with UI chrome; keep content editorially controlled. Single localized source for certificate labels.

## 22. Certificates

**What/why:** fCC certs are free: complete required challenges/projects and (V9) pass exam. Settings claim calls `PUT /certificate/verify`; server checks slug, user/name, required tests in `completedChallenges`, sets `isXCert` (`api/src/routes/protected/certificate.ts`, `client/src/components/settings/certification.tsx`). Output is HTML with print CSS; no server PDF generator.

**Journey/UI:** Complete learning → requirements green → claim → cert on profile → share QR/link.

**Tech/data:** Certification YAML → `certLookup`; user boolean flags; exam moderation (`ExamModeration`, `challengesAwarded`); congratulatory email; `isHonest` exists but claim/view routes inspected don't check it.

**Validation/errors:** Unknown slug 400; missing name 400; already claimed 200 info; incomplete 400; banned/cheater excluded publicly.

**Mobile:** Settings stack; cert page responsive/printable.

**EduNexus:** Existing verifiable `CertificateRecord` (`verificationCode`, admin `verificationStatus`) and PDF pipeline. Gate issuance on: (1) recorded learning completion (modules/topics/challenges), (2) passed final exam, (3) verified certificate-only `Payment`; (4) server-enforced, idempotent, audited admin override. All lessons free. Don't adopt fCC's free-claim model or copy.

## 23. Public Verification

**What/why:** `GET /certificate/showCert/:username/:certSlug` checks known slug, user, bans/cheaters, privacy, name, cert flag; `/certification/:username/:certSlug` renders QR, verification URL, signatures, share links (LinkedIn/X/Bluesky/Threads/Facebook), project links (`api/src/routes/public/certificate.ts`, `client/src/client-only-routes/show-certification.tsx`).

**Journey/UI:** Employer opens link/QR → sees name, title, date, hours, verification link → shares.

**Tech/data:** Public JSON + page; `qrcode.react`; print CSS; explicit not-found/private/ineligible messages. Exact-match lookup, no auth.

**Mobile:** Certificate scales; share buttons wrap.

**EduNexus:** Existing `/verify` (`Verify.tsx`) and `GET /certificate/verify/:id` with unguessable `NEX-...` codes and admin `verificationStatus`. Add public code/token page, QR to canonical EduNexus URL, valid/invalid/pending states, minimal data (name, course, issue date, status), rate limiting against enumeration, share links. Use EduNexus certificate design.

## 24. Community Integration

**What/why:** Help routes to external forum: `forumTopicId` → `forum.freecodecamp.org/t/:id`, else search; “create question” prefills `/new-topic` with code, browser info, challenge URL, editable regions (`utils/index.ts`, `help-modal.tsx`, `create-question-epic.js`). No native comments/DMs; Socrates gives optional AI hints with daily quotas (`api/src/routes/protected/socrates.ts`).

**Journey/UI:** Stuck → Help modal → hints/link → open/prefill forum post → human help.

**Tech/data:** Forum URL builder, help modal; Socrates behind GrowthBook, English-only, quota errors surfaced.

**Mobile:** Help modal responsive.

**EduNexus:** Existing `Discussion`/`ForumComment` + forum route. Build course-scoped Q&A: “Ask a doubt” on topic/challenge with attached context (lesson title, code, error), threaded replies, admin/mentor moderation, notifications. No fCC forum scheme or Socrates; any AI hints later must be opt-in, rate-limited, labeled.

## 25. Content Authoring & Maintenance

**What/why:** fCC authors Markdown/YAML/JSON in Git with automation: parser (`tools/challenge-parser`), helper scripts (`tools/challenge-helper-scripts`: create/insert/delete/reorder steps/projects/quizzes/blocks), linter (`packages/challenge-linter`), Joi schemas, curriculum build, CI content tests (Puppeteer). Main app has no admin role/CMS; external `challenge-editor` and exam tools exist.

**Journey/UI:** Indirect: validation keeps broken lessons, failing seeds, duplicate IDs, and invalid quizzes from learners.

**Tech/data:** Git PRs, content CI (`.github/workflows/`), linter, build nodes, GrowthBook staged rollout.

**Validation/errors:** Build/CI failures; linter file/line reports; seed-fail/solution-pass checks.

**Mobile:** N/A (authoring).

**EduNexus:** Single shared admin (`User.role === 'ADMIN'`, `AdminDashboard.tsx`) is a strength for a small team. Add authoring safeguards rather than Git-only workflow: schema-validated admin forms, preview, draft/published, ordering, unique `(courseId, dashedName)`/`(moduleId, order)`, quiz checks (options, answer, threshold), challenge checks (seed/tests/solution/language), “try as student” preview, content health script, audit logging, JSON import/export with dry-run.

---

## EduNexus Adaptation Principles

| fCC pattern | Why it works | EduNexus adaptation |
|---|---|---|
| Free complete learning paths | Removes friction, maximizes reach | **All learning free.** Do not gate `Topic`/`Module`/`Challenge`/quiz content behind `Enrollment`/`Payment`; revisit the enrollment gate for learning content. Enrollment may track cohort access, but reading/practice is free. |
| Certification via projects/exam, free to claim | Credibility, zero payment friction | **Certificate-only payment.** Issuance requires recorded learning completion + passed final exam + verified certificate `Payment`. Never charge for access. Message: “Learn free · Pay only to get certified.” |
| No in-app admin; Git + CI | Scales to many contributors | **Single shared admin.** Keep `ADMIN` role and one `AdminDashboard`; add validation, drafts, preview, audit log, content health checks. Simpler than fCC's multi-tool pipeline. |
| Client-side test execution/trust | Cheap, instant | **Server-trusted grading.** Keep EduNexus sandbox `/challenges/:id/run-test` as source of truth; record progress only after verified pass; add timeouts/rate limits. |
| Denormalized user arrays (Mongo) | Flexible progress | **Normalized Postgres** (`ChallengeProgress`, `TopicProgress`, `ModuleProgress`, `QuizResult`, `CertificateRecord`, `Payment`); server-computed progress; idempotent unique constraints. |
| External forum + Socrates | Community without social build | Native course-scoped Q&A on `Discussion`/`ForumComment`; optional later rate-limited, labeled AI hints. |
| 12-language platform | Broad access | Make components i18n-ready now; translate later; never copy curriculum translations. |
| Split desktop/mobile coding layouts | Phone usability | Mobile-first `ChallengeRunnerPage`/quiz; verify ~400px. |
| Schema + CI checks | Prevents broken learning | Admin-time validation + seed/content health script + preview-as-student. |

**Old-data reset.** Treat this redesign as a controlled clean slate where needed: define target schema (free learning, exam+payment certificate gate, shared admin, normalized progress), write an additive migration (prod is migration-managed; local DB is not Prisma-managed — never run `migrate deploy` locally), and ship a backed-up, dry-run-capable reset/backfill script. Clear legacy progress/quiz artifacts only with approval; preserve or reissue historic certificates with new unguessable codes; re-seed canonical courses/modules/topics/challenges/quizzes/exams. Reset must be explicit and audited.

**Single shared admin.** One admin identity/role manages courses, content, quizzes, exams, payments, issuance/verification, users, and review queues. Enforce server-side role checks on every admin route (EduNexus has `isAdmin`), audit sensitive actions (certificate grant, refund, publish), and avoid per-course role sprawl.

**Branding.** All UI, certificates, emails, metadata, icons, and copy must be original EduNexus work. No fCC logo, wordmark, “freeCodeCamp” strings, curriculum prose, tests, quiz items, hints, illustrations, or layout pixels copied. Use fCC only as an interaction benchmark.

---

## Licensing & Brand Caution

- **Code:** `LICENSE.md` is **BSD-3-Clause** (© 2014 freeCodeCamp). It permits reuse with copyright notice + disclaimer retention and **forbids using copyright holder/contributor names to endorse** derived products. Prefer independent implementation to avoid notice/brand complexity.
- **Curriculum ambiguous at HEAD:** `README.md` says software is BSD-3-Clause and learning resources in `/curriculum` are “copyright © 2014 freeCodeCamp.org” without a named open license. `curriculum/licenses/` contains only `the-odin-project.txt` (**CC BY-NC-SA 4.0**). Historical repos referenced CC-BY-SA-4.0, but current HEAD does not clearly grant reuse. **Treat all fCC curriculum text, challenges, tests, quizzes, and hints as all-rights-reserved/unclear — do not copy.** Legal confirmation would be required before reuse.
- **Odin:** CC BY-NC-SA 4.0 (non-commercial + share-alike) is incompatible with EduNexus's paid-certificate model; do not reuse.
- **Brand:** BSD-3 clause 3 and fCC FAQ/ToS forbid implying endorsement/affiliation. Never use fCC names, logos, domain-like styling, or “freeCodeCamp” in EduNexus marketing, certificates, or metadata.
- **Third-party libraries/assets:** Monaco (MIT), Pyodide (MPL-2.0), Sandpack, xterm, react-reflex, `@freecodecamp/ui`, bundled React types — verify each license independently; do not bundle fCC-themed assets or type bundles without review.
- **Safe approach:** Reimplement original UX patterns from this report with EduNexus copy, content, components, and tests. This report is analysis, not a reuse license.

## Confidence & Limitations

- **High:** paths, counts, enums, schemas, quiz/review/lab/certificate/progress/streak/theme/i18n/a11y logic, license text — verified in clone at `0d5bbe3`.
- **Medium:** login-gated flows (settings claim, exam token, owner profile controls) read from source/tests; external services (forum, Socrates, Auth0, Algolia, Microsoft) not run.
- **fCC gaps noted:** API does not run challenge tests (client-trusted); quiz-attempt endpoint lacked client caller; no global curriculum search; no axe CI; no server PDF generator.
- **EduNexus context:** adapted against current `/home/abhi/repo/edunexuspro` schema/routes/pages; owner requirements taken from task brief and project docs. No EduNexus source files were modified.
