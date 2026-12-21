#!/usr/bin/env node
/**
 * Nexus Learning OS design-system guard (P6-001).
 *
 * Verifies the token contract documented in docs/design/DESIGN-SYSTEM.md:
 *   1. every required --nx-* token exists in both dark and light palettes,
 *   2. every token is bridged to Tailwind utilities via @theme inline,
 *   3. the documented core primitives consume nx-* tokens,
 *   4. WCAG AA contrast (>= 4.5:1) holds for all body-text pairings,
 *   5. no legacy/freeCodeCamp artifacts (fCC copy, Lato, Google Fonts, dead tokens).
 *
 * Run: npm run check:design
 */
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => readFileSync(resolve(root, rel), 'utf8');

const TOKENS = [
  'bg',
  'surface',
  'raised',
  'border',
  'border-strong',
  'text',
  'text-muted',
  'text-subtle',
  'primary',
  'primary-strong',
  'on-primary',
  'accent',
  'accent-strong',
  'on-accent',
  'signal',
  'success',
  'on-success',
  'warning',
  'on-warning',
  'danger',
  'on-danger',
  'gold',
  'on-gold',
  'focus',
];

const RADIUS_TOKENS = ['nx-control', 'nx-card', 'nx-panel', 'nx-dialog'];

const PRIMITIVES = [
  'src/components/atoms/Button.tsx',
  'src/components/atoms/Card.tsx',
  'src/components/atoms/Badge.tsx',
  'src/components/atoms/Input.tsx',
  'src/components/ui/Select.tsx',
  'src/components/atoms/ConfirmDialog.tsx',
  'src/components/atoms/EmptyState.tsx',
  'src/components/atoms/ErrorState.tsx',
  'src/components/atoms/Skeleton.tsx',
  'src/components/atoms/Spinner.tsx',
  'src/components/atoms/RetryButton.tsx',
];

const CONTRAST_PAIRS = [
  ['text', 'bg'],
  ['text', 'surface'],
  ['text-muted', 'bg'],
  ['text-muted', 'surface'],
  ['text-subtle', 'bg'],
  ['text-subtle', 'surface'],
  ['primary', 'bg'],
  ['primary', 'surface'],
  ['signal', 'surface'],
  ['success', 'surface'],
  ['warning', 'surface'],
  ['danger', 'surface'],
  ['on-primary', 'primary'],
  ['on-accent', 'accent'],
  ['on-success', 'success'],
  ['on-warning', 'warning'],
  ['on-danger', 'danger'],
  ['on-gold', 'gold'],
];

const failures = [];
const fail = (msg) => failures.push(msg);

const css = read('src/index.css');
const darkStart = css.indexOf(':root {');
const lightStart = css.indexOf(':root.light {');
if (darkStart === -1 || lightStart === -1 || lightStart < darkStart) {
  fail('index.css: could not locate :root and :root.light token blocks');
}
const darkBlock = css.slice(darkStart, lightStart);
const lightBlock = css.slice(lightStart, css.indexOf('}', lightStart) + 1);

const parsePalette = (block) => {
  const out = {};
  for (const m of block.matchAll(/^\s*--nx-([a-z-]+):\s*(#[0-9a-fA-F]{6})\b/gm)) {
    out[m[1]] = m[2];
  }
  return out;
};
const dark = parsePalette(darkBlock);
const light = parsePalette(lightBlock);

for (const name of TOKENS) {
  if (!dark[name]) fail(`index.css: dark palette missing --nx-${name}`);
  if (!light[name]) fail(`index.css: light palette missing --nx-${name}`);
}

// Token -> Tailwind utility bridge
const themeInlineMatch = css.match(/@theme\s+inline\s*\{([\s\S]*?)\n\}/);
if (!themeInlineMatch) {
  fail('index.css: missing `@theme inline` token bridge');
} else {
  const themeInline = themeInlineMatch[1];
  for (const name of TOKENS) {
    if (!name.startsWith('on-') && name !== 'focus') {
      const bridge = `--color-nx-${name}: var(--nx-${name})`;
      if (!themeInline.replace(/\s+/g, ' ').includes(bridge)) {
        fail(`index.css: @theme inline missing "${bridge}"`);
      }
    }
  }
  if (!themeInline.includes('--color-nx-focus: var(--nx-focus)')) {
    fail('index.css: @theme inline missing "--color-nx-focus: var(--nx-focus)"');
  }
  for (const r of RADIUS_TOKENS) {
    if (!new RegExp(`--radius-${r}:\\s*[0-9.]+rem`).test(themeInline)) {
      fail(`index.css: @theme inline missing --radius-${r}`);
    }
  }
}

// Primitives consume tokens
for (const rel of PRIMITIVES) {
  const path = resolve(root, rel);
  if (!existsSync(path)) {
    fail(`${rel}: expected primitive is missing`);
    continue;
  }
  const src = read(rel);
  if (!/\bnx-/.test(src)) fail(`${rel}: does not consume any nx-* design token`);
}

// WCAG AA contrast
const luminance = (hex) => {
  const channels = [1, 3, 5]
    .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)));
  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
};
const contrast = (a, b) => {
  const l1 = luminance(a);
  const l2 = luminance(b);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
};

for (const [themeName, palette] of [
  ['dark', dark],
  ['light', light],
]) {
  for (const [fg, bg] of CONTRAST_PAIRS) {
    if (!palette[fg] || !palette[bg]) continue; // reported above
    const ratio = contrast(palette[fg], palette[bg]);
    if (ratio < 4.5) {
      fail(
        `${themeName}: --nx-${fg} (${palette[fg]}) on --nx-${bg} (${palette[bg]}) = ${ratio.toFixed(2)}:1 (< 4.5)`,
      );
    }
  }
}

// No freeCodeCamp/Lato artifacts or dead legacy tokens
const html = read('index.html');
if (/freecodecamp/i.test(html)) fail('index.html: freeCodeCamp reference present');
if (/fonts\.googleapis\.com/.test(html)) fail('index.html: third-party Google Fonts request present');
if (/\bLato\b/.test(html)) fail('index.html: Lato font reference present');
if (/\bLato\b/i.test(css)) fail('index.css: Lato font reference present');
for (const legacy of ['--color-light-bg', '--color-primary:', '--color-cyan-accent', '--color-streak:']) {
  if (css.includes(legacy)) fail(`index.css: dead legacy token "${legacy}" still declared`);
}

if (failures.length) {
  console.error(`✗ Design system check failed (${failures.length}):`);
  for (const f of failures) console.error(`  - ${f}`);
  process.exit(1);
}

console.log(
  `✓ Design system check passed — ${TOKENS.length} tokens × 2 themes, ${RADIUS_TOKENS.length} radii, ` +
    `${PRIMITIVES.length} primitives, ${CONTRAST_PAIRS.length * 2} AA contrast pairings, no fCC/Lato artifacts.`,
);
