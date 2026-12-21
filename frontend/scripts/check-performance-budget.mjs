#!/usr/bin/env node
/**
 * Performance budget guard (P6-005).
 *
 * Runs against a fresh production build (`dist/`) after `npm run build`.
 * Measures gzip sizes (level 9) and fails when critical-path or lazy-monaco
 * budgets are exceeded or when the lazy editor leaks into the initial load.
 *
 * Run: npm run check:perf
 */
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const dist = resolve(root, 'dist');
const assetsDir = resolve(dist, 'assets');
const KB = 1024;

// Budgets (gzip unless noted) — keep in sync with docs/quality/PERFORMANCE-BUDGETS.md
const BUDGETS = {
  initialJsGzipKB: 190,
  initialCssGzipKB: 40,
  initialTotalGzipKB: 230,
  maxChunkGzipKB: 75, // any non-Monaco JS chunk (route/shared/vendor)
  monacoLazyGzipKB: 1100, // editor core + wrapper + editor worker + codicons/fonts
  navLogoKB: 16, // optimized navbar logo asset
  distTotalRawMB: 8,
};

const failures = [];
const fail = (msg) => failures.push(msg);
const gz = (file) => gzipSync(readFileSync(file), { level: 9 }).length;
const kb = (bytes) => bytes / KB;

if (!existsSync(dist) || !existsSync(resolve(dist, 'index.html'))) {
  console.error('✗ dist/index.html not found — run `npm run build` first.');
  process.exit(1);
}

const htmlPath = resolve(dist, 'index.html');
const html = readFileSync(htmlPath, 'utf8');

// Initial critical-path assets: entry module script + modulepreload scripts +
// stylesheets declared in index.html.
const refs = new Set([...html.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)].map((m) => m[1]));
let initialJs = 0;
let initialCss = 0;
for (const ref of refs) {
  const file = resolve(dist, ref.slice(1));
  if (!existsSync(file)) {
    fail(`index.html references missing asset ${ref}`);
    continue;
  }
  if (ref.endsWith('.js')) initialJs += gz(file);
  if (ref.endsWith('.css')) initialCss += gz(file);
}
const initialTotal = initialJs + initialCss;

if (kb(initialJs) > BUDGETS.initialJsGzipKB) {
  fail(`initial JS ${kb(initialJs).toFixed(1)} KB gz > budget ${BUDGETS.initialJsGzipKB} KB`);
}
if (kb(initialCss) > BUDGETS.initialCssGzipKB) {
  fail(`initial CSS ${kb(initialCss).toFixed(1)} KB gz > budget ${BUDGETS.initialCssGzipKB} KB`);
}
if (kb(initialTotal) > BUDGETS.initialTotalGzipKB) {
  fail(`initial total ${kb(initialTotal).toFixed(1)} KB gz > budget ${BUDGETS.initialTotalGzipKB} KB`);
}

// Monaco must stay off the initial critical path.
const monacoName = /^(editor\.api|MonacoEditor|editor\.worker|codicon)/;
for (const ref of refs) {
  const name = ref.split('/').pop() || '';
  if (monacoName.test(name)) fail(`lazy Monaco asset leaked into initial HTML: ${ref}`);
}

// Per-chunk budgets + lazy Monaco total.
const assetFiles = readdirSync(assetsDir);
let monacoTotal = 0;
let distRaw = statSync(htmlPath).size;
const chunkSummary = [];
for (const name of assetFiles) {
  const file = resolve(assetsDir, name);
  const size = statSync(file).size;
  distRaw += size;
  if (!/\.(js|css)$/.test(name)) {
    if (monacoName.test(name)) monacoTotal += gz(file);
    continue;
  }
  const g = gz(file);
  chunkSummary.push([name, g]);
  if (monacoName.test(name)) {
    monacoTotal += g;
  } else if (name.endsWith('.js') && kb(g) > BUDGETS.maxChunkGzipKB) {
    fail(`chunk ${name} ${kb(g).toFixed(1)} KB gz > per-chunk budget ${BUDGETS.maxChunkGzipKB} KB`);
  }
}
if (kb(monacoTotal) > BUDGETS.monacoLazyGzipKB) {
  fail(`lazy Monaco bundle ${kb(monacoTotal).toFixed(1)} KB gz > budget ${BUDGETS.monacoLazyGzipKB} KB`);
}
if (kb(distRaw) / KB > BUDGETS.distTotalRawMB) {
  fail(`dist total ${(distRaw / KB / KB).toFixed(2)} MB > budget ${BUDGETS.distTotalRawMB} MB`);
}

// Optimized navbar logo (first-paint image on every page).
const navLogo = resolve(root, 'public/logo-nav.webp');
if (!existsSync(navLogo)) {
  fail('public/logo-nav.webp missing (optimized navbar logo)');
} else if (statSync(navLogo).size > BUDGETS.navLogoKB * KB) {
  fail(`logo-nav.webp ${(statSync(navLogo).size / KB).toFixed(1)} KB > budget ${BUDGETS.navLogoKB} KB`);
}

chunkSummary.sort((a, b) => b[1] - a[1]);
if (failures.length) {
  console.error(`✗ Performance budget check failed (${failures.length}):`);
  for (const f of failures) console.error(`  - ${f}`);
  process.exit(1);
}

console.log('✓ Performance budget check passed');
console.log(
  `  initial: JS ${kb(initialJs).toFixed(1)} KB gz · CSS ${kb(initialCss).toFixed(1)} KB gz · total ${kb(initialTotal).toFixed(1)} KB gz`,
);
console.log(
  `  lazy Monaco (not on initial path): ${kb(monacoTotal).toFixed(1)} KB gz · largest chunk ${chunkSummary[0][0]} ${kb(chunkSummary[0][1]).toFixed(1)} KB gz`,
);
console.log(
  `  logo-nav.webp: ${(statSync(navLogo).size / KB).toFixed(1)} KB · dist total: ${(distRaw / KB / KB).toFixed(2)} MB`,
);
