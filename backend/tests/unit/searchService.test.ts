import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeSearchQuery, isValidSearchQuery } from '../../src/lib/searchRules';
import { searchAll } from '../../src/services/searchService';

test('normalizeSearchQuery trims/collapses spaces and enforces min length', () => {
  assert.equal(normalizeSearchQuery('   pointer   basics  '), 'pointer basics');
  assert.equal(normalizeSearchQuery('x'.repeat(150)).length, 100);
  assert.equal(isValidSearchQuery('a'), false);
  assert.equal(isValidSearchQuery('ab'), true);
  assert.equal(normalizeSearchQuery(null), '');
});

test('searchAll returns empty for short queries without querying DB', async () => {
  let called = false;
  const db: any = {
    course: { findMany: async () => { called = true; return []; } },
  };
  const res = await searchAll('a', db);
  assert.equal(called, false);
  assert.deepEqual(res.courses, []);
});

test('searchAll applies visibility filters and shapes grouped results', async () => {
  const whereSeen: any = {};
  const db: any = {
    course: {
      findMany: async (args: any) => {
        whereSeen.course = args.where;
        return [{ id: 'C', slug: 'c', title: 'C Programming', shortDescription: 'Learn C', category: { name: 'Programming' } }];
      },
    },
    learningPath: { findMany: async () => [{ id: 1, slug: 'python', title: 'Python', description: 'Path' }] },
    topic: {
      findMany: async () => [{ id: 2, title: 'Pointers', module: { week: 2, title: 'Memory', course: { id: 'C', slug: 'c', title: 'C Programming' } } }],
    },
    challenge: {
      findMany: async () => [{ id: 3, title: 'Loop 1 to 5', challengeType: 'C', courseId: 'C', course: { title: 'C Programming' } }],
    },
    discussion: { findMany: async () => [{ id: 4, title: 'Pointer doubt', createdAt: new Date('2026-12-21') }] },
  };
  const res = await searchAll('  pointer ', db);
  assert.equal(whereSeen.course.isPublished, true);
  assert.equal(res.query, 'pointer');
  assert.equal(res.courses[0].category, 'Programming');
  assert.equal(res.paths[0].slug, 'python');
  assert.equal(res.topics[0].courseSlug, 'c');
  assert.equal(res.challenges[0].challengeType, 'C');
  assert.equal(res.forum[0].title, 'Pointer doubt');
});
