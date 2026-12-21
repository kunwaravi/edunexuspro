import test from 'node:test';
import assert from 'node:assert/strict';
import { sanitizeSubmissionNote, validateMarks, sanitizeBriefInput } from '../../src/lib/workflowRules';

test('validateMarks accepts empty, zero, max and rejects negatives/decimals/overflow', () => {
  assert.deepEqual(validateMarks(undefined, 100), { valid: true, value: null });
  assert.deepEqual(validateMarks(0, 100), { valid: true, value: 0 });
  assert.deepEqual(validateMarks(100, 100), { valid: true, value: 100 });
  assert.equal(validateMarks(-1, 100).valid, false);
  assert.equal(validateMarks(12.5, 100).valid, false);
  assert.equal(validateMarks(101, 100).valid, false);
  assert.equal(validateMarks('abc', 100).valid, false);
});

test('sanitizeSubmissionNote trims and caps length', () => {
  assert.equal(sanitizeSubmissionNote('  hello  '), 'hello');
  assert.equal(sanitizeSubmissionNote('   '), null);
  assert.equal(sanitizeSubmissionNote(null), null);
  assert.equal(sanitizeSubmissionNote('a'.repeat(3000))!.length, 2000);
});

test('sanitizeBriefInput normalizes defaults', () => {
  assert.deepEqual(sanitizeBriefInput({ title: ' Week 1 ', instructions: ' Do it ', maxMarks: 50 }), {
    title: 'Week 1', instructions: 'Do it', rubric: null, maxMarks: 50, isPublished: true,
  });
  assert.equal(sanitizeBriefInput({ title: 'x', instructions: 'y', maxMarks: -5 }).maxMarks, 100);
});
