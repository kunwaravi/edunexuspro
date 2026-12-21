# Security Decisions — EduNexus Pro

> **Updated:** 2026-12-21 (Phase 0). Full finding matrix in `docs/security/SECURITY-REVIEW.md`.
> Decisions below are architecture/security policy proposals; implementation tracked in `docs/engineering/MASTER-IMPLEMENTATION-TRACKER.md`.

| ID | Decision | Rationale | Status |
|---|---|---|---|
| SD-001 | Preserve existing bcrypt password hashes and User IDs; never rewrite hashes or recreate accounts during reset | Owner login-compatibility requirement | Policy |
| SD-002 | Move from localStorage Bearer JWT to httpOnly Secure SameSite cookie + CSRF (or short-lived access + refresh cookie with rotation) and add server logout/revocation | XSS token theft, no revocation | Proposed (P1-008) |
| SD-003 | Normalize emails (trim/lowercase); add email verification + password reset email; keep dev reset URL out of production | Account takeover/UX gaps | Proposed (P1-008) |
| SD-004 | Single shared ADMIN account enforced at API/DB level; no admin self-registration/promotion; admin password change + rate-limited login + audit log; shared-account attribution limitation documented | Owner requirement + accountability | Proposed (P1-013/P5-004) |
| SD-005 | All learning endpoints are authenticated but payment-free; payment endpoints accept only eligible certificate orders; payment state machine is monotonic and transactional | Owner model + integrity | Proposed (Phase 2/5) |
| SD-006 | Old payments/certificates archived with no FK/claim path to new entitlements; public verify rejects archived legacy credentials; restricted archive access | Owner reset requirement + fraud prevention | Proposed (Phase 7, owner gate) |
| SD-007 | Untrusted code executes only in isolated runner service/container: non-root, limits, timeouts, output caps, no network (fail closed), fs restrictions, no prod secrets; SQL never in API parent | RCE/DoS/data exfiltration prevention | Proposed (P1-010/P3-003) |
| SD-008 | Real upload storage with MIME/size validation and owner-scoped access; remove unserved mock URLs; serve via controlled route/signed URLs | Arbitrary upload/traversal risk | Proposed (P4-001) |
| SD-009 | Redis-backed rate limiting (in-memory dev fallback) on auth, quiz/exam submit, challenge/sandbox, payments, forum, uploads | Prevent brute force/abuse | Proposed (P1-008/P1-010) |
| SD-010 | Central zod validation on all mutating admin/user endpoints; admin allow-list for role changes; last-admin protection | Input/injection/privilege escalation | Proposed (P1-008) |
| SD-011 | Public settings endpoint returns explicit allow-listed keys only; unpublished courses filtered everywhere public | Data exposure | Proposed (P1-007) |
| SD-012 | New public credential verification returns policy-appropriate data (no unnecessary private PII); legacy certificates remain legacy-verifiable per SD-015 (with only the fields colleges need to verify) | Privacy | Proposed (P5-002) |
| SD-013 | No fCC code/content/brand copying; original implementation only | Licensing/brand safety | Policy |
| SD-014 | Production destructive migration/deploy requires explicit owner approval + backup + restore test + dry run | Data safety | Policy |
| SD-015 | Legacy issued certificates remain publicly verifiable (read-only legacy registry) for college/employer checks, while never granting new-platform entitlements; migration preserves verification data | Owner clarification 2026-12-21 | Policy (Phase 7) |

## Baseline security invariants
- Never print/commit `.env` values or SSH keys.
- Never modify co-tenant VPS services/containers.
- Never run `prisma migrate deploy` against local non-migration-managed DB.
- Every security fix ships with a regression test and evidence.
