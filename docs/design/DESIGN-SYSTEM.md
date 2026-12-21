# EduNexus Pro — Nexus Learning OS Design System

> **Status:** Implemented (P6-001, 2026-12-21; fCC-inspired navy/gold palette + public-page redesign P6-006, 2026-12-22) · **Source of truth:** `frontend/src/index.css` + `frontend/src/components/{atoms,ui,layout}` · **Origin:** `docs/design/UX-AND-FRONTEND-ARCHITECTURE.md` §3 + owner instruction for P6-006
> **Direction (owner-approved P6-006):** fCC-inspired dark-navy + gold learning UI, built with EduNexus branding, original code and original content. No fCC logo/branding/text/content copied.
> **Branding freeze:** EduNexus logo, name, seal, and certificate template artwork are unchanged.

---

## 1. Architecture

1. **Runtime CSS custom properties** (`--nx-*`) hold the palette. Dark is the default on `:root`; `ThemeContext` adds `.light` to `<html>` to switch to the light palette. `color-scheme` is set per theme so native controls/scrollbars follow.
2. **Tailwind v4 `@theme inline`** exposes each token as a utility (`bg-nx-surface`, `text-nx-text-muted`, `border-nx-border`, `ring-nx-focus`, …). `inline` makes utilities read the live CSS variable, so theme switching needs no CSS rebuild.
3. **Shape tokens** live in the same block (`rounded-nx-control`, `rounded-nx-card`, `rounded-nx-panel`, `rounded-nx-dialog`).
4. **Primitives consume tokens.** `Button`, `Card`, `Badge`, `Input`, `Select`, `ConfirmDialog`, `EmptyState`, `ErrorState`, `Skeleton`, `Spinner`, and `RetryButton` are token-driven and work in both themes without `!important`.
5. **Legacy palette remap.** Older screens still use raw Tailwind palette utilities (`bg-slate-900`, `text-slate-400`, `bg-amber-500`, `text-blue-400`, `bg-emerald-500`, …). The `@theme` block in `index.css` remaps those scales onto the fCC-inspired navy/gold/blue/green families so every existing screen shifts to the new design language automatically; the `.light … !important` chain still covers legacy light-mode classes. New UI must use `nx-*` tokens directly.
6. **Fonts.** No third-party font requests. The stack is `Inter, system-ui, …` for UI/body and `JetBrains Mono, ui-monospace, …` for code. (Self-hosting via `@fontsource` is optional later; the token names stay the same.)

Theme contract:

| Selector | Meaning | `color-scheme` |
|---|---|---|
| `:root` / `.dark` | Dark palette (fCC navy/gold) | `dark` |
| `:root.light` | Light palette (white/grey + dark-gold text) | `light` |

**Theme resolution (P6-004):**
1. `index.html` runs a synchronous inline pre-paint script in `<head>` *before* the stylesheet: explicit `localStorage.theme` (`light`/`dark`) wins; otherwise the OS `prefers-color-scheme` decides (dark fallback when unsupported). It applies `.light`/`.dark`, `color-scheme`, and `meta[name="theme-color"]` before first paint → no flash of the wrong theme.
2. `ThemeContext` reads the class placed by the pre-paint script, follows live OS `prefers-color-scheme` changes while no explicit choice is saved, syncs across tabs via the `storage` event, and only persists `localStorage.theme` when the user clicks the theme toggle. The toggle therefore overrides the OS preference until changed again.

Code panes, editor, and console stay dark in **both** themes.

---

## 2. Color tokens

| Tailwind utility | CSS variable | Light | Dark | Role |
|---|---|---|---|---|
| `bg-nx-bg` | `--nx-bg` | `#F5F6F7` | `#0A0A23` | App/page ground (fCC navy) |
| `bg-nx-surface` | `--nx-surface` | `#FFFFFF` | `#1B1B32` | Cards, panels, dialogs |
| `bg-nx-raised` | `--nx-raised` | `#FFFFFF` | `#2A2A40` | Inputs, hover fills, nested blocks |
| `border-nx-border` | `--nx-border` | `#D0D0D5` | `#3B3B4F` | Default 1px border |
| `border-nx-border-strong` | `--nx-border-strong` | `#A6A6BC` | `#5A5A78` | Hover/emphasis border |
| `text-nx-text` | `--nx-text` | `#0A0A23` | `#FFFFFF` | Primary text |
| `text-nx-text-muted` | `--nx-text-muted` | `#3B3B4F` | `#D0D0D5` | Secondary text, labels |
| `text-nx-text-subtle` | `--nx-text-subtle` | `#55556E` | `#A8A8C0` | Captions, placeholders, icons |
| `*-nx-primary` | `--nx-primary` | `#8A5A00` | `#F1BE32` | Gold accent for text/borders/icons (AA on both grounds) |
| `*-nx-primary-strong` | `--nx-primary-strong` | `#6B4500` | `#F7CF5A` | Primary hover |
| `text-nx-on-primary` | `--nx-on-primary` | `#FFFFFF` | `#0A0A23` | Text on filled primary |
| `bg-nx-accent` / `*-nx-accent` | `--nx-accent` | `#F1BE32` | `#F1BE32` | Filled gold CTA background |
| `*-nx-accent-strong` | `--nx-accent-strong` | `#DBA91F` | `#F7CF5A` | Gold CTA hover |
| `text-nx-on-accent` | `--nx-on-accent` | `#0A0A23` | `#0A0A23` | Text on gold CTA |
| `*-nx-signal` | `--nx-signal` | `#002EAD` | `#99C9FF` | Links, info accent, focus |
| `*-nx-success` | `--nx-success` | `#1A7F37` | `#ACD157` | Success / completion / free badge |
| `text-nx-on-success` | `--nx-on-success` | `#FFFFFF` | `#0A0A23` | Text on filled success |
| `*-nx-warning` | `--nx-warning` | `#8A5A00` | `#F1BE32` | Warning / pending / streak |
| `text-nx-on-warning` | `--nx-on-warning` | `#FFFFFF` | `#0A0A23` | Text on filled warning |
| `*-nx-danger` | `--nx-danger` | `#C92A2A` | `#FF7B72` | Error / destructive |
| `text-nx-on-danger` | `--nx-on-danger` | `#FFFFFF` | `#0A0A23` | Text on filled danger |
| `*-nx-gold` | `--nx-gold` | `#8A6A1F` | `#D4AF37` | Certificates / achievements only |
| `text-nx-on-gold` | `--nx-on-gold` | `#FFFFFF` | `#0A0A23` | Text on filled gold |
| `ring-nx-focus` / `outline` | `--nx-focus` | `#002EAD` | `#99C9FF` | Keyboard focus ring |

**Contrast guarantee (WCAG 2.2 AA, ≥ 4.5:1):** `frontend/scripts/check-design-system.mjs` checks 36 pairings across both themes on every run — body text (`text` 19.4/18.0, `muted` 12.7/10.1, `subtle` 8.4/6.7), accents used as text (`primary` 11.3/5.5, `signal` 11.3/10.5, `success` 9.6/5.1, `warning` 9.7/5.9, `danger` 6.7/5.5) and every `on-*` pair over its filled background (≥ 5.1; `on-accent` 11.3). `--nx-accent` is a **fill-only** gold (1.7:1 as text on white); use `text-nx-primary` for gold-coloured text — it resolves to dark gold in light mode and fCC gold in dark mode.

### Usage rules
- Prefer semantic tokens over raw palette classes (`bg-nx-surface`, not `bg-slate-900`).
- Opacity modifiers work (`bg-nx-primary/10`, `border-nx-danger/30`) — use 10% fill + 30% border for soft tints/badges.
- Never encode meaning by color alone; pair status color with text/icon.
- `nx-gold` is reserved for certificates/achievements.

---

## 3. Typography

| Role | Stack | Size (desktop / mobile) | Weight |
|---|---|---|---|
| Display / hero | `font-sans` (Inter/system) | 40 / 32px | 800–900 |
| H1 | `font-sans` | 32 / 26px | 800 |
| H2 | `font-sans` | 24 / 21px | 700–800 |
| H3 | `font-sans` | 20 / 18px | 700 |
| Body | `font-sans` | 16px | 400–500 |
| Small / UI | `font-sans` | 14px | 500–600 |
| Caption / badge | `font-sans` | 12px minimum | 600–700 |
| Code | `font-mono` | 13–14px | 400–500 |

- **Micro-text floor:** no UI text below 12px (`text-[12px]` is the minimum; `text-[10px]`/`text-[8.5px]` are legacy debt being retired).
- **Measure:** lesson/reading column ≈ 68ch (`max-w-3xl`-class column, reading width 760px).
- **Sentence case** for headings, buttons and body; uppercase only for short eyebrow labels and small badges.
- One `<h1>` per route; heading levels stay ordered.

---

## 4. Spacing, grid, shape, elevation

- **Base unit:** 4px (Tailwind spacing scale). Gutters: 16 / 24 / 32px.
- **Max widths:** standard content 1280px (`PageContainer max-w-7xl`), lesson workspace 1440px, reading column 760px.
- **Radii:**
  | Utility | Value | Use |
  |---|---|---|
  | `rounded-nx-control` | 6px (`0.375rem`) | Buttons, chips, small controls |
  | `rounded-nx-card` | 8px (`0.5rem`) | Cards, inputs, selects |
  | `rounded-nx-panel` | 12px (`0.75rem`) | Panels, empty/error states |
  | `rounded-nx-dialog` | 16px (`1rem`) | Modal dialogs |

  The legacy Tailwind radius scale is tightened globally (`rounded-lg` 6px, `rounded-xl` 8px, `rounded-2xl` 12px, `rounded-3xl` 16px) for the flatter fCC-style chrome.
- **Elevation:** 1px borders define surfaces; shadows only on overlays (dialogs/dropdowns/toasts). No always-on card shadows, no neon glows, no decorative gradients on chrome.
- **z-index scale** (documented in `index.css`): 50 overlays/dialogs, 60 confirm dialogs, 9999 support FAB, 10001 toasts.

---

## 5. Motion policy

- Functional motion only: 120–180ms ease-out for menus/tabs, 200–240ms dialogs, 300ms progress.
- No infinite/decorative animation on content (ambient pulse, bounce, hover lift/scale, confetti by default).
- `prefers-reduced-motion: reduce` collapses animation/transition durations globally (`index.css`); framer-motion runs with `MotionConfig reducedMotion="user"` and `lib/motion.ts`.
- Loading spinners/skeletons convey state and remain allowed.

---

## 6. Component contracts

All primitives live in `frontend/src/components/atoms` and `frontend/src/components/ui`. Every component defines default / hover / focus-visible / active / loading / disabled / error / empty states where applicable. Buttons default to `type="button"`.

| Component | Contract (props → behaviour) | States | Notes |
|---|---|---|---|
| `Button` | `variant: primary\|secondary\|accent\|ghost\|outline\|danger`, `size: sm\|md\|lg`, `isLoading`, `leftIcon`, `rightIcon`, `fullWidth`, native button props; default `type="button"` | default, hover, focus-visible, active (`scale-[0.98]`), loading spinner, disabled | Token-driven; loading disables button |
| `Badge` / `StatusBadge` | `variant: primary\|secondary\|accent\|neutral\|success\|warning\|error`, `size`, `icon`; `StatusBadge` maps API status strings to one canonical variant/label | static | Unknown status shown verbatim as neutral; never color-only (label always present) |
| `Card` | `variant: default\|glass\|accent\|outline`, `hoverable`, `onClick` | default, hover border-strong | Flat surface + border; no shadow |
| `Input` / `FormField` | `label`, `error`, `leftIcon`/`icon`, `rightIcon`, native input props; auto `useId` | default, focus-visible, error (`aria-invalid` + `aria-describedby`), disabled | Explicit `id` overrides generated id; error uses `role="alert"` |
| `Select` | Native `<select>` wrapper: `label`, `error`, options as children | default, focus, error, disabled | Keeps OS picker; label bound via `useId` |
| `Dialog` | `open`, `onClose`, `title`, `descriptionId`, `size: sm\|md\|lg\|xl\|full`, `placement: center\|right`, `busy`, `closeOnBackdrop`, `closeOnEscape`, `zIndex` | open/closed, busy (blocks close) | `role="dialog"`, `aria-modal`, focus trap, initial focus (`[data-dialog-autofocus]`), focus restore, scroll lock (nested-safe), Escape |
| `ConfirmDialog` | Promise-driven via `useUI().confirmDialog({ title, message, confirmLabel, cancelLabel, danger })` | default, danger, busy | Built on `Dialog` (z-60); safe action auto-focused |
| `Tabs` | Compound: `Tabs(value,onValueChange)` + `TabsList` + `TabsTrigger(value)` + `TabsContent(value)` | selected, focus | ARIA tab pattern, arrow/Home/End roving focus, inactive panels unmount |
| `Table` primitives | `Table`, `TableHeader`, `TableBody`, `TableRow`, `TableHead`, `TableCell`; `Table` wraps `overflow-x-auto` | static | Structure only; sorting/filtering/pagination stay page-level |
| `PageContainer` | `maxWidth?: PageMaxWidth` (default `max-w-7xl`) | static | Single authority for page horizontal padding/max-width |
| `EmptyState` | `icon`, `title`, `description`, `action?: {label,onClick}`, `tone: neutral\|positive` | empty (successful fetch, no rows) | Distinct from `ErrorState` |
| `ErrorState` + `RetryButton` | `title`, `message`, `onRetry`, `retryLabel`, `retrying` | error, retrying | `role="alert"`; retry button disables while in flight |
| `Skeleton` / `Spinner` | `Skeleton({className, rounded})`; `Spinner({size, color})` | loading | Skeleton `aria-hidden` (pair with `role="status"` text); Spinner `role="status"` + sr-only label |
| `ErrorBoundary` | Wraps route content; catches render/lazy-import errors | error | Recovery UI with refresh |

### Building new UI
1. Compose pages from `PageContainer` + the primitives above.
2. Use `nx-*` tokens for all colors; use `rounded-nx-*` radii.
3. Bind every form label, wire `aria-invalid`/`aria-describedby`, and use `ConfirmDialog` for destructive actions.
4. Use semantic HTML (`button`, `a`, `table`, headings) — no clickable `div`s; add accessible names to icon-only controls.
5. Run `npm run check:design`, `npm run lint`, and `npm run build` in `frontend/`.

---

## 7. Accessibility & responsive baseline

- WCAG 2.2 AA target: landmarks, one `<h1>` per route, ordered headings, skip link, visible focus (`--nx-focus`), keyboard operability, bound labels/errors, live announcements for timers/tests/toasts/completion, named SVGs, target size ≥ 44px (P6-003 sweeps remaining debt), no color-only meaning, reflow at 320px/400% zoom, reduced motion.
- Mobile-first breakpoints: 360 / 480 / 768 / 1024 / 1280 / 1440.
- Tables keep an `overflow-x-auto` wrapper; on narrow screens tables become labeled scroll regions or card lists (P6-002).

---

## 8. Guardrails & verification

`frontend/scripts/check-design-system.mjs` (`npm run check:design`) fails if:
- any required `--nx-*` token is missing from the dark or light palette,
- any token is missing from the `@theme inline` utility bridge (or radius tokens are missing),
- any documented core primitive stops consuming `nx-*` tokens,
- any AA contrast pairing falls below 4.5:1,
- legacy/freeCodeCamp artifacts return (`freeCodeCamp` copy, Lato font, Google Fonts request, dead `#77` tokens).

Legacy debt intentionally still present (tracked under P6-002/P6-003/P6-005): raw `slate-*` utilities on older screens, the `.light !important` override chain, sub-12px text in legacy screens, and inline duplicated buttons/cards. Migrate screens incrementally to the tokens above.
