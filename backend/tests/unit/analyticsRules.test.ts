import test from 'node:test';
import assert from 'node:assert/strict';
import { buildHeatmap, buildTimeseries, computeAchievements } from '../../src/lib/analyticsRules';

test('buildHeatmap fills continuous UTC days with counts and xp', () => {
  const now = new Date('2026-12-21T10:00:00Z');
  const heat = buildHeatmap([new Date('2026-12-20T05:00:00Z'), new Date('2026-12-20T06:00:00Z'), new Date('2026-12-21T01:00:00Z')], 3, now, { '2026-12-20': 40 });
  assert.equal(heat.length, 3);
  assert.equal(heat[0].date, '2026-12-19');
  assert.equal(heat[0].count, 0);
  assert.equal(heat[1].date, '2026-12-20');
  assert.equal(heat[1].count, 2);
  assert.equal(heat[1].xp, 40);
  assert.equal(heat[2].count, 1);
});

test('computeAchievements evaluates thresholds and caps progress', () => {
  const base = {
    quizzesPassed: 0, challengesCompleted: 0, practiceAttempts: 0, finalExamsPassed: 0,
    certificates: 0, streak: 0, assignmentsApproved: 0, projectsApproved: 0,
    workshopSteps: 0, labsCompleted: 0,
  };
  const none = computeAchievements(base);
  assert.ok(none.every((a) => !a.earned));
  const some = computeAchievements({ ...base, quizzesPassed: 12, streak: 7, certificates: 1 });
  const earnedIds = some.filter((a) => a.earned).map((a) => a.id);
  assert.ok(earnedIds.includes('first_quiz'));
  assert.ok(earnedIds.includes('quiz_10'));
  assert.ok(earnedIds.includes('streak_7'));
  assert.ok(earnedIds.includes('certified'));
  assert.equal(some.find((a) => a.id === 'quiz_10')!.current, 10);
});

test('buildTimeseries aggregates kinds per UTC day', () => {
  const now = new Date('2026-12-21T12:00:00Z');
  const series = buildTimeseries([
    { date: new Date('2026-12-21T01:00:00Z'), kind: 'users' },
    { date: new Date('2026-12-21T02:00:00Z'), kind: 'quizzes' },
    { date: new Date('2026-12-20T02:00:00Z'), kind: 'quizzes' },
  ], ['users', 'quizzes'], 2, now);
  assert.equal(series.length, 2);
  assert.deepEqual(series[0].counts, { users: 0, quizzes: 1 });
  assert.deepEqual(series[1].counts, { users: 1, quizzes: 1 });
  assert.equal(series[1].total, 2);
});
