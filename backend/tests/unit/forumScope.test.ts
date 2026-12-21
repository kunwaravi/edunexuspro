import test from 'node:test';
import assert from 'node:assert/strict';
import { buildForumListWhere } from '../../src/lib/forumScope';

test('free learning: forum list without courseId returns all threads', () => {
  const where = buildForumListWhere({ isAdmin: false, enrolledCourseIds: [] });
  assert.deepEqual(where, {});
});

test('courseId filters to that course', () => {
  const where = buildForumListWhere({ courseId: 'C' }) as any;
  assert.equal(where.courseId, 'C');
});

test('courseId + search are combined with AND so filters cannot be overwritten', () => {
  const where = buildForumListWhere({ courseId: 'C', search: 'pointers' }) as any;
  assert.equal(where.courseId, 'C');
  assert.equal(where.AND.length, 1);
  assert.ok(Array.isArray(where.AND[0].OR));
});
