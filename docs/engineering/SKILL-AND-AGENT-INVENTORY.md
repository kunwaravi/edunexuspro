# Skill & Agent Inventory — EduNexus Pro Rebuild

> **Generated:** 2026-12-21 · **Repo:** `/home/abhi/repo/edunexuspro` (git HEAD `dcd39d5`, branch `master`)
> **Scope:** Discovery inventory of Claude Code capabilities available for the EduNexus Pro rebuild. No skill configurations, plugins, hooks, or settings were modified.

---

## 1. Project-Level Configuration

| Item | Finding |
|---|---|
| `CLAUDE.md` | **Absent** |
| `AGENTS.md` | **Absent** |
| `GEMINI.md` | Present (10,343 bytes, Aug 2026) — legacy handoff: production-grade UI redesign/refactoring context; stack (React 19/Vite/Tailwind/Express/Prisma/PostgreSQL 15/Docker/VPS), design spec pointer `docs/superpowers/specs/2026-06-03-production-grade-refactoring-design.md` |
| `.claude/` (project) | **Absent** — no project skills, agents, hooks, settings |
| `.mcp.json` (project) | **Absent** |
| `.superpowers/` | Present — `brainstorm/` directory (project-level superpowers scratch) |
| `.github/workflows/` | `ci.yml`, `deploy.yml` (see QA report for gaps) |
| `.worktrees/` | `code-security-fixes/`, `gh-live/` (pre-existing worktrees; preserved, not modified) |

## 2. User-Level Skills (`/home/abhi/.claude/skills/`)

| Skill | Purpose | Relevance to rebuild |
|---|---|---|
| `reverse-engineer-anything` | REA skill (v63, 285 MCP tools listed) for native/managed/Electron/packaged/firmware/browser artifacts, AgentEnv bundles, runtime evidence. Explicitly says: **"Skip REA for ordinary source-repository architecture analysis."** | **Selected (scoped)** — primary platform analysis uses source tools; REA browser/web capabilities considered only if runtime web evidence beyond source is required and tooling is reachable. Not used to decompile anything. |
| `project-context` | Scans repo and writes/updates `PROJECT_CONTEXT.md` + `CURRENT_STATE.md` | **Selected** — load/refresh project context at session boundaries; reuse existing `PROJECT_CONTEXT.md`/`CURRENT_STATE.md` |
| `security-harden` | Systematic security review (auth, authz, IDOR, rate limits, payment/coupon/certificate abuse, client/server trust); propose first, implement with approval | **Selected** — Phase 0 security review + Phase 1 fixes/regression tests |
| `e2e-harness` | Generates/runs write-free Playwright validation harness against a running app | **Selected** — browser journey tests, responsive, validation gates |
| `schema-drift` | Diagnoses Prisma schema vs DB vs migration-state mismatch before changing anything | **Selected** — migration-drift analysis and fresh-DB baseline verification |
| `ssh-access` | Helper for known servers (`edunexus` VPS via `~/.ssh/hostinger_edunexus.pem`); read-only prod default | **Available, not used without explicit approval** — production/reset/deploy are owner-gated |
| `git-flow` | Branch/worktree/commit/push/PR flows; remote-default branching, drift detection | **Selected** — safe branching/worktree discipline for phased implementation |
| `release` | Project deploy flow (backup → sync → build → up → healthcheck → prod smoke) | **Available, owner-gated** — only with explicit deploy approval |
| `certificate-ops` | EduNexus certificate pipeline (data → verification codes → PDFs → recipients → preview → test → bulk send); bulk send requires approval | **Reference for certificate workflow** — inspect for compatibility with new certificate-only payment flow |
| `content-batch` | Batch content topic pipeline (issue→content→diagram→tracker→commit) for nexus/edunexus curriculum | **Available** — may help content authoring phases |
| `multi-agent-ops` | Agent-driven operations/cron/PR auto-merge/LLM review loops | **Reference** — subagent coordination conventions |
| `skill-router` | Natural-language Hinglish/English instruction → right skill dispatch | **Meta** — used implicitly for skill selection |

## 3. Plugin Skills (Superpowers `superpowers@superpowers-marketplace` v6.2.0)

Installed at `/home/abhi/.claude/plugins/cache/superpowers-marketplace/superpowers/6.2.0`; enabled in `~/.claude/settings.json`.

Available superpowers skills (from skill listing): `brainstorming`, `dispatching-parallel-agents`, `executing-plans`, `finishing-a-development-branch`, `receiving-code-review`, `requesting-code-review`, `subagent-driven-development`, `systematic-debugging`, `test-driven-development`, `using-git-worktrees`, `using-superpowers`, `verification-before-completion`, `writing-plans`, `writing-skills`.

**Selected for this work:** `dispatching-parallel-agents` (Phase 0 specialist agents), `writing-plans`/`executing-plans` (phase plans), `test-driven-development` + `verification-before-completion` (implementation/verification), `systematic-debugging` (bug fixes), `using-git-worktrees` (isolated feature branches), `requesting-code-review` (pre-merge review), `writing-skills` (if project skills added later, with owner permission).

## 4. Available Agents (Claude Code subagent types)

| Agent type | Capability | Planned use |
|---|---|---|
| `general-purpose` | Research + multi-step tasks, all tools | Phase 0 specialist team (agents 1–6: platform RE, fCC research, DB/migration, security, UX/frontend, QA); later isolated verification agents |
| `Explore` | Read-only broad fan-out search | Fast codebase lookups during implementation |
| `Plan` | Architecture planning agent | Optional design reviews |
| `claude` | Catch-all | General tasks |
| `claude-code-guide` | Claude Code/API/SDK feature questions | Tooling questions |
| `statusline-setup` | Statusline config | Not relevant |

**No custom project/user agents** in `~/.claude/agents/` (directory absent) and no `.claude/agents/` in repo. **No agents currently modify source files in parallel** — Phase 0 agents only write their assigned documentation file; implementation is sequenced by the orchestrator.

## 5. MCP Capabilities

- **Registered MCP servers:** `rea` only (`~/.claude.json` → `mcpServers.rea`, Node v24.22.1 + `rea mcp`).
- **REA tool surface (285 tools):** reverse-engineering for binaries/managed/JS/runtime, ADB/mobile, browser/web capture (`capture_web_screenshot`, `observe_web_session`, `inspect_web_page`, `inspect_web_network_capture`, `capture_browser_scenario`, etc.), evidence bundles.
- **MCP native engines:** none installed (Ghidra/IDA/Hopper absent) per prior setup; not required for web/source work.
- **Usage decision:** Source repo analysis uses normal file tools (REA skill explicit guidance). If live-site runtime interaction evidence is needed (e.g., `edunexus.kibm.in` rendering or network), REA browser tools can be used read-only; no production mutations.

## 6. Existing Hooks, Settings & Workflows

- `~/.claude/settings.json`: `model`, `theme`, `enabledPlugins` (superpowers), `extraKnownMarketplaces`. **No hooks configured** (`hooks: []`).
- No project-level settings/hooks.
- **Existing custom workflows/docs in repo:**
  - `docs/superpowers/specs/` — production-grade refactoring, fCC-clone master plan (2026-08-07), backlog/UX roadmap, internship certificates, Diwali coupon offer.
  - `docs/superpowers/plans/2026-09-04-internship-certificate-management.md`.
  - `docs/master-action-plan.md` (M-0XX convention), per-task reports (`docs/taskN-*-report.md`, `docs/m0XX-*`), content audits, `docs/universal-course-architecture.md`, `docs/course-platform-expansion-plan.md`.
  - Root: `CURRENT_STATE.md`, `PROJECT_CONTEXT.md`, `implementation_plan.md`, `task.md`, `walkthrough.md`, `MASTER-TASK-REPORT.html`, `DEPLOY.md` (secret-bearing — do not copy values).
- **Test/browser tooling outside repo:** `/home/abhi/playwright` (multiple Playwright verify scripts + `run.sh` + `node_modules`), `/home/abhi/m045-e2e` etc. (m049 prod smoke references). No tests inside frontend; backend manual integration scripts in `backend/tests/`.
- **Memory files (persistent facts):** `/home/abhi/.claude/projects/-home-abhi/memory/` — deployment state, deploy scripts, enrollment gate, certificate name mapping, local DB migration state, Playwright setup, REA setup, node/nvm setup.

## 7. Missing / Unavailable Capabilities (Documented Limitations)

| Capability | Status | Mitigation |
|---|---|---|
| Dedicated project-level reverse-engineering skill | Only user-level `reverse-engineer-anything` (REA) exists; it targets shipped artifacts, not source repos | Use normal source inspection + specialist agents; document that REA is not appropriate for source-repo architecture |
| Skills named `reverse-engineering`, `frontend-reverse-engineering`, `backend-reverse-engineering`, `database-analysis`, `ui-ux-analysis`, `accessibility`, `performance`, `refactoring` | **Do not exist** | Covered by inspection methodology, superpowers skills, and specialist agent prompts |
| Dedicated browser-automation skill | `e2e-harness` (Playwright harness generator) exists; `/home/abhi/playwright` workspace exists | Use `e2e-harness` + Playwright scripts |
| Automated a11y/perf audit skill | None | Manual code review + Playwright/a11y-audit script (`/home/abhi/playwright/a11y-audit.js`) + Lighthouse-style checks in implementation |
| Database inspection skill | `schema-drift` exists | Use Prisma/migrations analysis + `schema-drift` workflow; **no prod DB writes** |
| Production runtime credentials for discovery | Not used in this session (SSH helper available but owner-gated) | Runtime investigation limited to safe local/read-only checks; document untested items |
| Plugins beyond superpowers | None installed | No auto-install of unknown skills/plugins |

## 8. How Selected Capabilities Will Be Used

| Capability | Phase / Usage |
|---|---|
| Specialist subagents (6) | Phase 0: produce reverse-engineering, reference, DB/migration, security, UX, QA reports in parallel; orchestrator reconciles |
| `schema-drift` / DB analysis | Verify 15 migrations vs 30 models, design fresh-DB baseline + old-account reset plan (owner-approval gated) |
| `security-harden` + Security agent | Phase 0 review; Phase 1 security fixes with regression tests |
| `test-driven-development` + QA agent | Phases 0–7: tests first for every fix/feature; verification evidence required |
| `e2e-harness` + `/home/abhi/playwright` | Browser journey, responsive, accessibility validation after each phase |
| `git-flow` / `using-git-worktrees` | Controlled branches/worktrees per phase; preserve existing dirty files/branches |
| `superpowers:dispatching-parallel-agents` | Independent research/verification tasks only; no parallel edits to shared critical files |
| `verification-before-completion` | No task marked VERIFIED without command output/evidence |
| `project-context` | Refresh `PROJECT_CONTEXT.md`/`CURRENT_STATE.md` when repository state changes materially |
| `release` / `ssh-access` | **Only after explicit owner approval** for migration/deploy; never in Phase 0 |

## 9. Skill Utilization Statement

- `reverse-engineer-anything` was invoked via the Skill tool and its instructions were followed. It explicitly recommends **skipping REA for ordinary source-repository architecture analysis**, so source inspection + the existing shallow fCC clone/API evidence were used for code analysis.
- **REA runtime evidence was collected** for the public UX comparison using `capture_browser_scenario` against the live freeCodeCamp homepage and the live EduNexus homepage (owned temporary Chromium profile, read-only, unauthenticated, no mutations). Evidence IDs and observed accessibility findings are recorded in `docs/reverse-engineering/REA-RUNTIME-EVIDENCE.md`.
- MCP `rea` server remained the only registered MCP server; no skill files, plugins, hooks, or settings were modified. No untrusted skills were installed.
- No production DB, SSH, deploy, or destructive actions were performed.
- No untrusted skills were installed.
- All capabilities listed were verified on disk/config; unavailable items are explicitly documented above.
