import test from 'node:test';
import assert from 'node:assert/strict';
import {
  slugify,
  validateLearningPathInput,
  normalizeOrderedCourseIds,
} from '../../src/lib/learningPathRules';

test('slugify creates URL-safe slugs', () => {
  assert.equal(slugify('  Web Development & MERN! '), 'web-development-mern');
  assert.equal(slugify('C++'), 'c');
  assert.equal(slugify(''), '');
});

test('validateLearningPathInput requires title on create', () => {
  assert.deepEqual(validateLearningPathInput({ title: 'Python' }, { requireTitle: true }), []);
  assert.ok(validateLearningPathInput({}, { requireTitle: true }).includes('title is required'));
  assert.ok(validateLearningPathInput({ title: '   ' }, { requireTitle: true }).includes('title is required'));
});

test('validateLearningPathInput rejects bad sortOrder and oversized fields', () => {
  assert.ok(validateLearningPathInput({ sortOrder: -1 }).includes('sortOrder must be a non-negative number'));
  assert.ok(validateLearningPathInput({ title: 'x'.repeat(161) }).length > 0);
});

test('normalizeOrderedCourseIds dedupes and trims but preserves order', () => {
  assert.deepEqual(normalizeOrderedCourseIds([' C ', 'Python', 'C', '', 42, 'SQL']), ['C', 'Python', 'SQL']);
  assert.deepEqual(normalizeOrderedCourseIds('not-an-array'), []);
});
