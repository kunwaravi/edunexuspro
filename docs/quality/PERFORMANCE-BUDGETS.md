# Performance Budgets — EduNexus Pro Frontend (P6-005)

> **Enforced by:** `cd frontend && npm run build && npm run check:perf`
> **Measured with:** Node `zlib.gzipSync(level 9)` over `frontend/dist` on 2026-12-22 (Vite 8 / Rolldown production build).
> **Scope:** client bundle, initial critical path, lazy Monaco editor assets, first-paint logo image.

## Budgets (gzip unless noted)

| Metric | Budget | Measured (2026-12-22) | Status |
|---|---|---|---|
| Initial JS (entry + modulepreload chunks) | ≤ 190 KB | **160.3 KB** | ✅ |
| Initial CSS | ≤ 40 KB | **26.6 KB** | ✅ |
| Initial total (JS + CSS) | ≤ 230 KB | **186.8 KB** | ✅ |
| Any single non-Monaco JS chunk | ≤ 75 KB | AdminDashboard **46.8 KB** (largest route) | ✅ |
| Lazy Monaco bundle (editor.admin + wrapper + worker + codicons/fonts) | ≤ 1100 KB | **854.6 KB** (editor.api 692.6 KB) | ✅ |
| Navbar logo asset | ≤ 16 KB | `logo-nav.webp` **7.0 KB** | ✅ |
| Total `dist/` raw size | ≤ 8 MB | **4.97 MB** | ✅ |

Rules enforced by `frontend/scripts/check-performance-budget.mjs`:
- `dist/index.html` references only existing initial assets and keeps **Monaco off the initial critical path** (no `editor.api`, `MonacoEditor`, `editor.worker`, `codicon` in script/modulepreload tags).
- Every JS/CSS chunk that is not part of the lazy Monaco set respects the per-chunk budget.
- The optimized first-paint logo `public/logo-nav.webp` exists and stays under budget.

## What changed in P6-005

1. **Monaco trimmed to core + used languages** (`components/molecules/MonacoEditor.tsx`)
   - Was: `import * as monaco from 'monaco-editor'` (package root) → pulled every language definition, all language-service workers, the high-contrast contribution bundle and a large contrib catalog (175 build assets, ~15 MB of editor/worker chunks).
   - Now: `monaco-editor/editor/editor.api` + only the language definitions the app offers (C/C++, Python, JavaScript, TypeScript, HTML, CSS, SQL, Java, Markdown) + a small set of editing contributions (core commands, find, bracket matching, comment, indentation, clipboard, cursor undo, word operations, tab focus mode). Only the `editor.worker` is bundled; TS/CSS/HTML/JSON language-service workers and `toggleHighContrast` chunk are gone (no runtime CDN — still local).
2. **Lazy editor wrapper** (`components/molecules/CodeEditor.tsx`)
   - `CodeEditor` is now a tiny lazy boundary around `MonacoEditor`; pages import it normally but Monaco chunks download only when an editor mounts (challenge runner, lab, workshop, coding playground).
3. **Route splitting** (`App.tsx`)
   - `LoginPage`, `ForgotPasswordPage`, `ResetPassword` and `Verify` are `React.lazy` chunks (matching the rest of the routes).
4. **Image optimization**
   - Navbar/NotFound now use `logo-nav.webp` (96px source, **7.0 KB** vs `logo.png` **210 KB**), with explicit `width/height` + `decoding="async"`; original `logo.png` kept for certificate printing (75px print badge, now with width/height + async decode); certificate signature images load lazily.
5. **Network loop fix** (`hooks/useCodeDraft.ts` + consumers)
   - `useCodeDraft` returned a new object each render, and `ChallengeRunnerPage`'s fetch effect depended on `draft` — causing repeated `GET /api/challenges/:id` requests. The hook is memoized and consumers depend on stable `load`/`save` callbacks (same pattern applied to LabPage, WorkshopPage, CodePlayground).
6. **Vite warning threshold** — `chunkSizeWarningLimit: 3000` set with a comment explaining the lazy Monaco core; the gzip budget script is the authoritative guard.

## Verification evidence

- `npm run build` → success (4.99s); `npm run check:perf` → **pass** with the numbers above; `dist/` 107 files / 4.97 MB total.
- Production preview (`vite preview`) network check on `/`: 12 JS/CSS requests (entry + vendor-react + vendor-motion + api + icon chunks + index CSS), **0 Monaco requests** on Home.
- Lazy Monaco probe against production preview (`/challenges/1` with stubbed API): `.monaco-editor` mounted, seed code rendered, no page errors; only one `GET /api/challenges/1` (no fetch loop).
- `npm run check:design` → pass; `npm run lint` → 0 errors (8 pre-existing warnings).
- Lighthouse CLI is not installed in this workspace; budgets are measured deterministically via the build-output script. A Lighthouse mobile run on production is recommended at release (Phase 7).

## Maintenance

- After any change to dependencies/routes/editor setup, run `npm run build && npm run check:perf`.
- To raise a budget, update both `frontend/scripts/check-performance-budget.mjs` and this document with the reason (prefer optimising instead).
