import test from 'node:test';
import assert from 'node:assert/strict';
import { runChallengeTests } from '../../src/services/challengeRunnerService';

test('HTML challenges are evaluated against a real DOM (jsdom)', async () => {
  const challenge = {
    challengeType: 'HTML',
    seedCode: '',
    testCode:
      "assert.equal(document.querySelectorAll('p').length, 1);\n" +
      "assert.equal(document.querySelector('p').textContent.trim(), 'Hello Paragraph');",
  };
  const good = await runChallengeTests(challenge, '<h1>Hi</h1><p>Hello Paragraph</p>');
  assert.equal(good.passed, true);
  assert.equal(good.passedCount, 2);

  const bad = await runChallengeTests(challenge, '<h1>Hi</h1>');
  assert.equal(bad.passed, false);
  assert.equal(bad.passedCount, 0);
});

test('JavaScript challenges run user code and assertions in child', async () => {
  const challenge = {
    challengeType: 'JavaScript',
    seedCode: '',
    testCode: "assert.equal(add(2, 3), 5);\nassert.equal(typeof add, 'function');",
  };
  const good = await runChallengeTests(challenge, 'function add(a, b) { return a + b; }');
  assert.equal(good.passed, true);
  const bad = await runChallengeTests(challenge, 'function add(a, b) { return a - b; }');
  assert.equal(bad.passed, false);
});

test('SQL challenges execute in the sandboxed child and expose result', async () => {
  const challenge = {
    challengeType: 'SQL',
    seedCode: "CREATE TABLE students (id INTEGER, name TEXT);\nINSERT INTO students VALUES (1, 'Riya');\nINSERT INTO students VALUES (2, 'Arjun');",
    testCode: "assert.equal(result.values.length, 1);\nassert.equal(result.values[0][1], 'Arjun');",
  };
  const res = await runChallengeTests(challenge, "SELECT * FROM students WHERE name = 'Arjun';");
  assert.equal(res.passed, true);
  assert.equal(res.passedCount, 2);
});

test('unsupported challenge type fails gracefully', async () => {
  const res = await runChallengeTests({ challengeType: 'Fortran', seedCode: '', testCode: 'assert.ok(true);' }, 'x');
  assert.equal(res.passed, false);
  assert.ok(res.tests[0].message?.includes('Unsupported'));
});
