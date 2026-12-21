import test from 'node:test';
import assert from 'node:assert/strict';
import { submitQuiz } from '../../src/services/quizService';

const makeDb = (
  alreadyPassed: boolean,
  opts: { modules?: Array<{ id: number; week: number }>; passedModuleIds?: number[] } = {}
) => {
  const state = {
    alreadyPassed,
    modules: opts.modules ?? [{ id: 10, week: 1 }],
    passedModuleIds: opts.passedModuleIds ?? [],
    userUpdates: [] as any[],
    createdResults: [] as any[],
    ledger: new Set<string>(),
    points: 0,
    badges: [] as string[],
  };

  const db: any = {
    module: {
      findFirst: async () => ({ id: state.modules[state.modules.length - 1].id, _count: { quizQuestions: 1 } }),
      findMany: async () => state.modules,
      count: async () => state.modules.length,
    },
    quizQuestion: {
      findMany: async () => [
        {
          id: 1,
          text: 'What is 1+1?',
          correctAnswer: '2',
          topicId: null,
          moduleId: state.modules[state.modules.length - 1].id,
          module: { courseId: 'C' },
          topic: null,
        },
      ],
    },
    quizResult: {
      findFirst: async () => (state.alreadyPassed ? { id: 99 } : null),
      create: async ({ data }: any) => {
        state.createdResults.push(data);
        return { id: 1, ...data };
      },
    },
    user: {
      findUnique: async () => ({
        id: 7,
        points: state.points,
        badges: state.badges,
        progresses: [],
        results: [],
      }),
      update: async ({ data }: any) => {
        state.userUpdates.push(data);
        if (data.points?.increment) state.points += data.points.increment;
        if (data.badges) state.badges = data.badges;
        return { id: 7, points: state.points, badges: state.badges };
      },
    },
    pointLedger: {
      create: async ({ data }: any) => {
        const key = `${data.userId}:${data.sourceType}:${data.sourceId}`;
        if (state.ledger.has(key)) {
          const err: any = new Error('Unique constraint failed');
          err.code = 'P2002';
          throw err;
        }
        state.ledger.add(key);
        return data;
      },
    },
    moduleProgress: {
      findMany: async () => state.passedModuleIds.map((id) => ({ moduleId: id })),
      upsert: async () => ({}),
    },
    courseProgress: {
      findUnique: async () => null,
      upsert: async () => ({}),
    },
    topicProgress: { upsert: async () => ({}) },
  };

  return { db, state };
};

test('first passing quiz submission awards XP once and records perfect badge', async () => {
  const { db, state } = makeDb(false);
  const res = await submitQuiz(7, 'C', 1, { 1: '2' }, undefined, db);

  assert.equal(res?.passed, true);
  assert.equal(res?.score, 100);
  assert.equal(state.userUpdates.length, 1);
  assert.deepEqual(state.userUpdates[0].points, { increment: 150 });
  assert.ok(state.userUpdates[0].badges.includes('perfect_score'));
  assert.ok(state.userUpdates[0].badges.includes('week_1_master'));
});

test('repeat pass of an already-passed quiz does not award XP again', async () => {
  const { db, state } = makeDb(true);
  const res = await submitQuiz(7, 'C', 1, { 1: '2' }, undefined, db);

  assert.equal(res?.passed, true);
  assert.equal(state.userUpdates.length, 0);
  assert.equal(state.points, 0);
});

test('later module quiz is blocked until earlier module quiz is passed', async () => {
  const { db } = makeDb(false, {
    modules: [
      { id: 5, week: 1 },
      { id: 10, week: 2 },
    ],
    passedModuleIds: [],
  });
  // makeDb target is last module (id 10, week 2); earlier module 5 not passed.
  await assert.rejects(
    () => submitQuiz(7, 'C', 2, { 1: '2' }, undefined, db),
    (err: any) => err.statusCode === 403 || err.status === 403 || /earlier module/i.test(err.message)
  );
});

test('later module quiz is allowed once earlier module quiz is passed', async () => {
  const { db, state } = makeDb(false, {
    modules: [
      { id: 5, week: 1 },
      { id: 10, week: 2 },
    ],
    passedModuleIds: [5],
  });
  const res = await submitQuiz(7, 'C', 2, { 1: '2' }, undefined, db);
  assert.equal(res?.passed, true);
  assert.equal(state.userUpdates.length, 1);
});

test('every attempt persists answers, accuracy, grade and totalQuestions', async () => {
  const { db, state } = makeDb(false);
  await submitQuiz(7, 'C', 1, { 1: '2' }, undefined, db);
  assert.equal(state.createdResults.length, 1);
  const saved = state.createdResults[0];
  assert.equal(saved.accuracy, 100);
  assert.equal(saved.grade, 'A');
  assert.equal(saved.totalQuestions, 1);
  assert.deepEqual(saved.answers, { 1: '2' });
});
