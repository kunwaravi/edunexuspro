# Known Limitations — EduNexus Pro

> **Updated:** 2026-12-21 (Phase 0). This file tracks verified current limitations and unresolved items; update as phases land.

## Discovery / Process Limitations
- **Production runtime not probed in Phase 0:** no SSH/prod DB queries/deploy performed. Production container health, production `_prisma_migrations` state, prod DB row counts, SMTP injection, and `unshare` capability are runtime-unverified. All prod-related tasks are owner-gated.
- **REA skill not used for source analysis:** `reverse-engineer-anything` targets shipped/runtime artifacts and explicitly recommends skipping REA for ordinary source-repository analysis; source inspection + existing fCC shallow clone/API evidence used instead.
- **freeCodeCamp reference:** login-gated flows verified from source/tests only; current English academic honesty URL returned 404 at snapshot; curriculum licensing ambiguous (see `licensing-and-content-reuse-review` in prior audit output).
- **No project-level `.claude` skills/agents/hooks**; user-level skills/plugin agents used (see `docs/engineering/SKILL-AND-AGENT-INVENTORY.md`).

## Verified Current Platform Limitations (pre-rebuild, baseline `dcd39d5`)
- **Learning is paywalled:** modules/quizzes/challenges/assignments/projects require ACTIVE `Enrollment` created via admin-verified payment — conflicts with owner "all learning free" rule.
- **Certificate eligibility coupled to payment:** `certificateService.ts` requires VERIFIED payment; no final exam requirement.
- **Quiz XP/badges never awarded** due to ordering bug (`quizService.ts:128-171`); re-approval repeats XP (+20/+100) without transaction/idempotency; non-atomic points updates.
- **No sequential module gating:** last-week module quiz can mark course completed.
- **Forum cross-course leak** when `GET /api/forum` called without `courseId` (`routes/forum.ts:23-28` — verify current code).
- **Payment `/verify` can regress status** VERIFIED/FAILED → PENDING and overwrite reference; verify+enroll+coupon consume non-transactional; delete payment does not deactivate enrollment.
- **Certificate duplicate issuance race** (no unique user+course constraint) and auto-creation on GET; hardcoded 9-course display names/signatures; no server PDF.
- **Contact settings leak:** public `GET /api/contact/settings` returns all `Setting` rows.
- **Unpublished course public detail** not filtered by `isPublished` in `getPublicCourseDetails`.
- **Migration drift:** 8 tables (`CertificateRecord`, `Discussion`, `ForumComment`, `PracticeQuestion`, `PracticeAttempt`, `Project`, `ContactMessage`, `Setting`) lack CREATE migrations; fresh DB bootstrap fails; legacy native PG enums remain.
- **Auth gaps (updated 2026-12-26):** email verification links and password reset email delivery are now implemented and tested (Gmail SMTP, pending prod deploy; see `docs/engineering/AUTH-EMAIL-VERIFICATION-RECOVERY-REPORT.md`); email normalization/validation fixed. Remaining: JWT in localStorage, no logout/revocation route, in-memory rate limiter per instance, no zod on multiple admin/mutating endpoints.
- **Sandbox gaps:** backend Docker image (`node:24-alpine`) lacks gcc/g++/python3 → C/C++/Python sandbox fails in that image; SQL executes in API parent via `node:sqlite`; weak filesystem isolation; network-off best-effort.
- **Challenge engine limited:** 11 seeded challenges (WebDesign 6, Python 3, SQL 2); regex DOM shim for HTML/CSS; textarea editors; no hints/retry UI beyond single expected output in lesson playground; no multi-file/preview.
- **Missing product features:** Monaco editor, final exam (model inert), learning paths (hardcoded only), standalone forum page/moderation, notifications, global search, profile/settings pages, real file uploads (mock `/uploads/mock_*` unserved), workshops/labs, achievements/heatmap/timeline, admin modules for many entities, audit logs, dynamic cert templates/PDF.
- **A11y/responsive gaps:** clickable `div`s, 177/220 untyped buttons, many unbound labels, no skip link, no focus trap on mobile drawer/promo popup, PayPage zero breakpoints, Quiz/Certificate weak responsive, theme FOUC/no system preference.
- **Testing/CI gaps:** backend `npm test` exits 1; no jest dependency despite config; frontend has no test framework; CI comments out tests; deploy workflow triggers on `main` while repo default is `master`; no content validation/migration tests.
- **Repo hygiene:** no `LICENSE`, no `README`; backend package.json says ISC while no repo license.

## Deliberate / Owner-pending Limitations
- **Branding (logo/seal/certificate redesign):** pending separate owner instructions — no irreversible branding changes made.
- **Old student reset/archive and production deploy:** BLOCKED pending explicit owner approval after backup/restore test/dry run.
- **SMTP/email provider:** prod likely unconfigured; email-dependent flows fail-safe until configured (env names only, never secrets in repo).
- **Payment gateway:** manual UPI + admin verification retained for now; gateway decision pending.
- **Localization:** not required initial scope; English only until prioritized.
- **fCC parity:** fCC's huge curriculum volume, 12-language i18n, external forum/Auth0 don't need to be replicated; EduNexus builds comparable learning quality with its own content/business model.
