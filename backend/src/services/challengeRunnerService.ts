import { runCode } from './sandboxService';

/**
 * Challenge test runner (issue #72, upgraded in P3-003).
 *
 * Executes the WIP Challenge model's `testCode` (JS assertions) against a
 * student's submitted code, producing per-assertion pass/fail results.
 *
 * Runner context per challenge type:
 *  - HTML / CSS → real DOM via jsdom (`document`, `window`, `getComputedStyle`), `__userSource`
 *  - JavaScript → `console` captured into `stdout`, `__userSource`
 *  - Python     → `stdout`, `stderr`, `exitCode`, `pyEval(expr)`, `__userSource`
 *  - C / C++    → compiled + run in sandbox; `stdout`, `stderr`, `exitCode`, `__userSource`
 *  - SQL        → `result` = { columns, values } from seedCode + user query (run in child)
 *
 * Security: ALL untrusted execution — user code, SQL, DOM parsing and the
 * assertion script — happens inside a separate child Node process via
 * sandboxService (ulimit'd, wall-clock + CPU capped, process-group killed,
 * best-effort network isolation). The API parent process never executes user
 * code or SQL. Output is length-capped.
 */

export interface ChallengeTestResult {
  name: string;
  pass: boolean;
  message?: string;
}

export interface RunTestOutcome {
  passed: boolean;
  passedCount: number;
  totalCount: number;
  tests: ChallengeTestResult[];
  stdout: string;
}

const MAX_TEST_LINES = 30;
const MAX_SINGLE_LINE_CHARS = 200;

const RESULTS_MARKER = '__EDUNEXUS_RESULTS__';

let JSDOM_PATH: string | null = null;
try {
  // Resolved in the parent so the child can require jsdom by absolute path
  // without inheriting any server environment variables (NODE_PATH etc.).
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  JSDOM_PATH = require.resolve('jsdom');
} catch {
  JSDOM_PATH = null;
}

/** Split the assertion source into individual lines (one assertion per line in seed data). */
function splitAssertions(testCode: string): string[] {
  return testCode
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.length > 0 && !l.startsWith('//'))
    .slice(0, MAX_TEST_LINES);
}

/** Evaluate a single Python expression against the user's code (returns coerced literal). */
async function evalPythonExpr(userCode: string, expr: string): Promise<unknown> {
  const combined = `import json\n${userCode}\n\nprint("__EDUNEXUS_EVAL__", json.dumps(${expr}))`;
  const res = await runCode('python', combined);
  const line = (res.stdout || '').split('\n').find((l) => l.includes('__EDUNEXUS_EVAL__'));
  if (!line) return undefined;
  const val = line.split('__EDUNEXUS_EVAL__')[1]?.trim();
  if (val === undefined) return undefined;
  try {
    return JSON.parse(val);
  } catch {
    if (/^-?\d+$/.test(val)) return parseInt(val, 10);
    if (/^-?\d+\.\d+$/.test(val)) return parseFloat(val);
    return val;
  }
}

/** Extract the argument of every pyEval('...') call in a testCode string. */
function extractPyEvalExprs(testCode: string): string[] {
  const regex = /pyEval\(\s*(['"])(.*?)\1\s*\)/g;
  const out: string[] = [];
  let m: RegExpExecArray | null;
  while ((m = regex.exec(testCode))) out.push(m[2]);
  return out;
}

interface RunnerPayload {
  userCode: string;
  assertions: string[];
  domHtml?: string;
  jsdomPath?: string;
  sqlBootstrap?: string;
  pyEvalCache?: Record<string, unknown>;
  preStdout?: string;
  stderr?: string;
  exitCode?: number | null;
  runUserCode: boolean;
}

/**
 * Build a self-contained Node runner script. Payloads are injected via
 * JSON.stringify (never raw code interpolation), and the user's code is only
 * ever eval'd at runtime inside the sandboxed child process.
 */
function buildJsRunnerScript(payload: RunnerPayload): string {
  const injected = JSON.stringify(payload);
  return `
const assert = require('node:assert');
if (typeof assert.notMatch !== 'function') assert.notMatch = assert.doesNotMatch;
const __prepare = (src) => String(src).replace(/^(\\s*)(const|let)\\s+/gm, '$1var ');
const __payload = ${injected};
const captured = [];
global.console = {
  log: (...a) => captured.push(a.map(String).join(' ')),
  error: (...a) => captured.push('[error] ' + a.map(String).join(' ')),
  warn: (...a) => captured.push('[warn] ' + a.map(String).join(' '))
};
global.assert = assert;
global.__userSource = __payload.userCode;
global.stdout = __payload.preStdout || '';
global.stderr = __payload.stderr || '';
global.exitCode = __payload.exitCode === undefined ? null : __payload.exitCode;
let setupError = null;
if (__payload.domHtml !== undefined) {
  try {
    const { JSDOM } = require(__payload.jsdomPath);
    const dom = new JSDOM(__payload.domHtml);
    global.document = dom.window.document;
    global.window = dom.window;
    global.navigator = dom.window.navigator;
    if (typeof dom.window.getComputedStyle === 'function') {
      global.getComputedStyle = dom.window.getComputedStyle.bind(dom.window);
    }
  } catch (err) {
    setupError = 'DOM setup failed: ' + ((err && err.message) || String(err));
  }
}
if (__payload.sqlBootstrap !== undefined) {
  try {
    const { DatabaseSync } = require('node:sqlite');
    const db = new DatabaseSync(':memory:');
    try {
      db.exec(__payload.sqlBootstrap);
      const stmt = db.prepare(String(__payload.userCode).replace(/;\\s*$/, ''));
      const rows = stmt.all();
      const columns = rows.length > 0 ? Object.keys(rows[0]) : [];
      const values = rows.map((r) => Object.values(r));
      global.result = { columns, values };
    } finally {
      db.close();
    }
  } catch (err) {
    setupError = 'SQL error: ' + ((err && err.message) || String(err));
  }
}
if (__payload.pyEvalCache) {
  global.pyEval = (expr) => __payload.pyEvalCache[expr];
}
let userCodeError = setupError;
if (!userCodeError && __payload.runUserCode) {
  try { (0, eval)(__prepare(__payload.userCode)); }
  catch (err) { userCodeError = (err && err.message) ? String(err.message) : String(err); }
}
const tests = [];
for (const line of __payload.assertions) {
  try {
    (0, eval)(__prepare(String(line)));
    tests.push({ name: String(line).slice(0, 200), pass: true });
  } catch (err) {
    tests.push({ name: String(line).slice(0, 200), pass: false, message: String((err && err.message) || err).slice(0, 300) });
  }
}
process.stdout.write('${RESULTS_MARKER}' + JSON.stringify({ captured, tests, userCodeError }));
`;
}

function failAll(assertionLines: string[], message: string, stdout: string): RunTestOutcome {
  return {
    passed: false,
    passedCount: 0,
    totalCount: assertionLines.length,
    tests: assertionLines.map((line) => ({
      name: line.slice(0, MAX_SINGLE_LINE_CHARS),
      pass: false,
      message
    })),
    stdout
  };
}

const normalizeChallengeType = (raw: string): string => {
  const t = (raw || '').trim().toUpperCase();
  if (t === 'C++' || t === 'CPP' || t === 'CPLUSPLUS') return 'CPP';
  if (t === 'CSS') return 'CSS';
  if (t === 'HTML') return 'HTML';
  if (t === 'JAVASCRIPT' || t === 'JS') return 'JAVASCRIPT';
  if (t === 'PYTHON' || t === 'PY') return 'PYTHON';
  if (t === 'SQL') return 'SQL';
  return t;
};

export async function runChallengeTests(
  challenge: { challengeType: string; seedCode: string; testCode: string },
  userCode: string
): Promise<RunTestOutcome> {
  const type = normalizeChallengeType(challenge.challengeType);
  const assertionLines = splitAssertions(challenge.testCode);

  let domHtml: string | undefined;
  let pyEvalCache: Record<string, unknown> | undefined;
  let sqlBootstrap: string | undefined;
  let preStdout = '';
  let stderr = '';
  let exitCode: number | null = null;
  let runUserCode = false;

  try {
    if (type === 'SQL') {
      // Executed inside the sandboxed child (never in the API parent).
      sqlBootstrap = challenge.seedCode;
    } else if (type === 'PYTHON') {
      const py = await runCode('python', userCode);
      preStdout = py.stdout || '';
      stderr = py.stderr || '';
      exitCode = py.exitCode;
      const cache: Record<string, unknown> = {};
      for (const expr of extractPyEvalExprs(challenge.testCode)) {
        cache[expr] = await evalPythonExpr(userCode, expr);
      }
      pyEvalCache = cache;
    } else if (type === 'C' || type === 'CPP') {
      const compiled = await runCode(type === 'C' ? 'c' : 'cpp', userCode);
      preStdout = compiled.stdout || '';
      stderr = compiled.stderr || (compiled.compileError ? '[compile failed]' : '');
      exitCode = compiled.exitCode;
      if (compiled.compileError) {
        return failAll(assertionLines, 'Compilation failed: ' + (compiled.stderr || 'compiler error').slice(0, 200), preStdout);
      }
    } else if (type === 'HTML' || type === 'CSS') {
      if (!JSDOM_PATH) {
        return failAll(assertionLines, 'DOM evaluator is unavailable (jsdom not installed).', '');
      }
      domHtml = userCode;
    } else if (type === 'JAVASCRIPT') {
      runUserCode = true;
    } else {
      return failAll(assertionLines, `Unsupported challenge type: ${challenge.challengeType}`, '');
    }
  } catch (err: any) {
    return failAll(assertionLines, 'Runner failed to build context: ' + (err?.message || String(err)).slice(0, 200), '');
  }

  // DOM (jsdom) loading overhead can exceed the default 3s runtime cap under load.
  const assertionTimeoutMs = (type === 'HTML' || type === 'CSS') ? 10000 : 3000;
  const res = await runCode('javascript', buildJsRunnerScript({
    userCode,
    assertions: assertionLines,
    domHtml,
    jsdomPath: domHtml !== undefined ? (JSDOM_PATH as string) : undefined,
    sqlBootstrap,
    pyEvalCache,
    preStdout,
    stderr,
    exitCode,
    runUserCode
  }), { timeoutMs: assertionTimeoutMs });

  const markerLine = (res.stdout || '').split('\n').find((l) => l.startsWith(RESULTS_MARKER));
  if (!markerLine) {
    const reason = res.timedOut
      ? 'Timed out running tests (3s limit).'
      : (res.stderr || 'Runner crashed before producing results.').slice(0, 200);
    return failAll(assertionLines, reason, '');
  }

  let parsed: { captured: string[]; tests: ChallengeTestResult[]; userCodeError?: string | null };
  try {
    parsed = JSON.parse(markerLine.slice(RESULTS_MARKER.length));
  } catch {
    return failAll(assertionLines, 'Runner produced unparseable output.', '');
  }

  const capturedOut = (parsed.captured || []).join('\n');
  const userStdout = (type === 'PYTHON' || type === 'C' || type === 'CPP' ? preStdout : capturedOut).slice(0, 4096);

  if (parsed.userCodeError) {
    return failAll(assertionLines, 'User code error: ' + String(parsed.userCodeError).slice(0, 200), userStdout);
  }

  const tests = (parsed.tests || []).slice(0, assertionLines.length);
  const passedCount = tests.filter((t) => t.pass).length;

  return {
    passed: assertionLines.length > 0 && passedCount === assertionLines.length,
    passedCount,
    totalCount: assertionLines.length,
    tests,
    stdout: userStdout
  };
}
