# Database Migration Log — EduNexus Pro

> **Updated:** 2026-12-21 (Phase 0). Production migrations are **owner-gated**; no migration was run by this phase.
> **Related:** `docs/reverse-engineering/DATABASE-AND-MIGRATION-ANALYSIS.md`, `docs/database/DATA-MIGRATION-PLAN.md`.

## Existing migration history (verified in `backend/prisma/migrations/`)

| # | Migration | Notes |
|---|---|---|
| 1 | `20260530000000_init` | Base schema (also creates legacy native PG enums `"Role"`, `"PaymentStatus"` no longer used by Prisma strings) |
| 2 | `20260603000000_lms_upgrade` | LMS tables |
| 3 | `20260612000000_add_badges_to_user` | `User.badges` |
| 4 | `20260707000000_add_topic_quizzes_and_progress` | Topic quizzes/progress |
| 5 | `20260708000000_update_course_default_price` | Course default price |
| 6 | `20260807000000_add_certificate_dates` | Certificate date fields |
| 7 | `20260807010000_add_challenges` | Challenge tables |
| 8 | `20260812000000_add_certificate_verification` | `CertificateRecord.verificationStatus/verifiedAt` (alters existing table with no CREATE migration) |
| 9 | `20260812120000_add_share_solution` | Share solution flags (comments document drift) |
| 10 | `20260816120000_add_course_catalog` | Dynamic catalog fields/categories |
| 11 | `20260816130000_add_enrollment` | `Enrollment` model |
| 12 | `20260816140000_add_course_banner_coming_soon` | Banner/comingSoon |
| 13 | `20260904160000_add_internship_certificates` | Internship + cert type |
| 14 | `20260912120000_add_internship` | Internship models |
| 15 | `20261028120000_add_diwali_coupons` | Coupon + CouponRedemption + Payment discount fields |

## Confirmed drift (Phase 0)
8 Prisma models have **no `CREATE TABLE`** in any migration: `CertificateRecord`, `Discussion`, `ForumComment`, `PracticeQuestion`, `PracticeAttempt`, `Project`, `ContactMessage`, `Setting`. These pre-date migration history (created via db push). Backend container CMD runs `prisma migrate deploy` on start — works on prod only because tables already exist; a fresh DB would fail at migration #8's `ALTER TABLE "CertificateRecord"`.

## Planned migrations (not yet authored/executed)

| Proposed ID | Change | Type | Gate | Status |
|---|---|---|---|---|
| `baseline_missing_tables` | Additive `CREATE TABLE IF NOT EXISTS` matching live schemas for 8 missing tables | Additive baseline | Requires owner-approved read-only prod schema verification; test fresh Postgres + seed | Not Started |
| `phase1_integrity_indexes` | Indexes (`QuizResult(userId,courseId,week,passed)`, `Discussion.courseId`, etc.) | Additive | Local test; prod deploy gated | Not Started |
| `phase2_learning` | LearningPath tables, QuizQuestion.explanation, QuizResult attempt fields, FinalExamAttempt, Course.requireFinalExam | Additive | Local test; prod deploy gated | Not Started |
| `phase3_coding` | Challenge runnerType/files/hints, SavedCode, lesson kinds/workshops | Additive | Local test | Not Started |
| `phase4_engagement` | Notification, ActivityLog, achievements, reports, audit log | Additive | Local test | Not Started |
| `phase5_certificates` | Certificate purpose/order fields, template fields, unique issuance constraint (after duplicate check) | Additive | Prod duplicate check; owner approval | Not Started |
| `phase7_legacy_archive` | Archive legacy payments/certificates/learning; mark old certs retired; reset active learning; finalize single-admin constraint | Destructive/archival | **Explicit owner approval** + backup + restore test + dry run | BLOCKED (owner gate) |

## Rules for every future migration
- Additive-only in production; never drop/recreate existing tables/enums/data.
- Test on fresh PostgreSQL container: `prisma migrate deploy` + seed/health smoke.
- Local DB is not migration-managed — never run `migrate deploy` locally; apply via psql per documented workflow.
- Production migration deploy requires pre-backup, restore verification, owner approval, and post-deploy row-count/snapshot evidence.
