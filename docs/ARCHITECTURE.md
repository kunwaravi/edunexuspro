# EduNexus Pro — Architecture (Current + Target)

> **Updated:** 2026-12-21 (Phase 0)
> **Canonical target architecture:** [`docs/engineering/FINAL-ARCHITECTURE.md`](engineering/FINAL-ARCHITECTURE.md)

## Current (verified at HEAD `dcd39d5`)
- **Frontend:** React 19 + TypeScript 6 + Vite 8 + React Router 7 + Tailwind 4 + Framer Motion + Axios + react-markdown + qrcode.react. Context-only state (Auth/Theme/UI), inline API calls, routes in `frontend/src/App.tsx`.
- **Backend:** Express 5 (TypeScript, CommonJS) + Prisma 6 + PostgreSQL 15 + Redis 7. 16 mounted routers (~97 endpoints) under `/api/*`, plus `/health` and `/`. JWT HS256 Bearer auth (localStorage), bcrypt hashes, zod on several routes, in-memory rate limiter, Helmet/CSP, central error handler.
- **Data:** 30 Prisma models, 15 migrations; migration drift: 8 models have no `CREATE TABLE` in migration history (`CertificateRecord`, `Discussion`, `ForumComment`, `PracticeQuestion`, `PracticeAttempt`, `Project`, `ContactMessage`, `Setting`). Learning currently gated by ACTIVE `Enrollment`; payments/certificates coupled.
- **Infra:** Docker Compose (frontend, backend, db, redis), nginx TLS reverse proxy, Hostinger VPS `srv1616850`; CI builds/lints only (tests commented); deploy scripts `scripts/deploy.sh` (backup-first) and `wrap_and_deploy.sh` (down-before-build, no backup).

## Target (owner-approved direction)
- **Free learning:** all lessons, quizzes, final exams, challenges, labs, practice, and learning paths are free for authenticated students; payment exists **only** for certificate issuance after eligibility (learning completion + required quizzes + final exam).
- **Identity reset:** preserve `User` primary key/email/password hash/minimal auth fields; reset old learning/progress/XP/streak/badges and archive legacy payments/certificates with no link to new entitlements; old certificates/payments grant nothing on the new platform.
- **Single shared Admin account:** one `ADMIN` user, secure bootstrap/password change, rate limiting, audit logging (shared-account attribution limitation documented); unified Admin Panel with all operational modules.
- **Coding:** shared Monaco editor, split-pane workspace, structured test results; isolated runner service for untrusted code (non-root, limits, timeouts, output caps, network off by default, fs restrictions, no prod secrets, SQL never in API process).
- **Certificates:** eligibility service (no payment) → certificate-purpose payment order → admin verification → idempotent issuance with unique credentials → download (PDF/print) → public QR verification with minimal data; dynamic course templates; legacy credentials invalidated by migration.
- **Engineering:** additive-only migrations + fresh-DB baseline reconciliation; transactions and idempotency for multi-step writes; automated unit/integration/browser/security/migration tests in CI; original EduNexus design system; no fCC content/brand copying.

See `docs/engineering/FINAL-ARCHITECTURE.md`, `docs/MASTER-FEATURE-COMPARISON.md`, and `docs/engineering/IMPLEMENTATION-ROADMAP.md`.
