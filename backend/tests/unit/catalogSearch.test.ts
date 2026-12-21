import test from 'node:test';
import assert from 'node:assert/strict';
import { buildCatalogWhere, normalizeCatalogPaging } from '../../src/lib/catalogSearch';

test('catalog always filters to published courses', () => {
  assert.deepEqual(buildCatalogWhere({}), { isPublished: true });
});

test('search is trimmed and searches title/description/tags', () => {
  const where = buildCatalogWhere({ search: '  python  ' }) as any;
  assert.equal(where.OR.length, 5);
  assert.deepEqual(where.OR[0], { title: { contains: 'python', mode: 'insensitive' } });
  assert.deepEqual(where.OR[4], { tags: { has: 'python' } });
});

test('category and difficulty combine with search', () => {
  const where = buildCatalogWhere({ categorySlug: 'programming', difficulty: 'beginner', search: 'c' }) as any;
  assert.deepEqual(where.category, { slug: 'programming' });
  assert.deepEqual(where.difficulty, { equals: 'beginner', mode: 'insensitive' });
  assert.ok(Array.isArray(where.OR));
});

test('paging normalizes invalid values and caps limit at 50', () => {
  assert.deepEqual(normalizeCatalogPaging(undefined, undefined), { page: 1, limit: 12, skip: 0 });
  assert.deepEqual(normalizeCatalogPaging('3', '20'), { page: 3, limit: 20, skip: 40 });
  assert.deepEqual(normalizeCatalogPaging('-1', '999'), { page: 1, limit: 50, skip: 0 });
});
