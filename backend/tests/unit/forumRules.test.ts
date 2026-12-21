import test from 'node:test';
import assert from 'node:assert/strict';
import {
  validateForumPostInput,
  validateForumCommentInput,
  validateReportInput,
  normalizeReportStatus,
} from '../../src/lib/forumRules';

test('forum post validation enforces required/length rules', () => {
  assert.equal(validateForumPostInput({ title: 'Help', content: 'Details' }), null);
  assert.ok(validateForumPostInput({ title: '', content: 'x' }));
  assert.ok(validateForumPostInput({ title: 'x', content: '   ' }));
  assert.ok(validateForumPostInput({ title: 'x'.repeat(201), content: 'x' }));
  assert.ok(validateForumPostInput({ title: 'x', content: 'x'.repeat(10001) }));
});

test('comment and report validation', () => {
  assert.equal(validateForumCommentInput('Nice answer'), null);
  assert.ok(validateForumCommentInput(''));
  assert.ok(validateForumCommentInput('x'.repeat(5001)));
  assert.equal(validateReportInput({ reason: 'Spam' }), null);
  assert.ok(validateReportInput({ reason: '' }));
  assert.ok(validateReportInput({ reason: 'x'.repeat(501) }));
});

test('report status normalization', () => {
  assert.equal(normalizeReportStatus('open'), 'OPEN');
  assert.equal(normalizeReportStatus('RESOLVED'), 'RESOLVED');
  assert.equal(normalizeReportStatus('dismissed'), 'DISMISSED');
  assert.equal(normalizeReportStatus('bogus'), null);
});
