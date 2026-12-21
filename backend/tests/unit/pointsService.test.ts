import test from 'node:test';
import assert from 'node:assert/strict';
import { awardPointsWithClient, getLedgerTotal } from '../../src/services/pointsService';

const makeClient = (initialBadges: string[] = []) => {
  const ledger = new Map<string, any>();
  const state = {
    badges: [...initialBadges],
    points: 0,
    updates: [] as any[],
  };
  const client: any = {
    pointLedger: {
      create: async ({ data }: any) => {
        const key = `${data.userId}:${data.sourceType}:${data.sourceId}`;
        if (ledger.has(key)) {
          const err: any = new Error('Unique constraint failed');
          err.code = 'P2002';
          throw err;
        }
        ledger.set(key, data);
        return data;
      },
      findMany: async () => [...ledger.values()],
    },
    user: {
      findUnique: async () => ({ badges: state.badges, points: state.points }),
      update: async ({ data }: any) => {
        state.updates.push(data);
        if (data.points?.increment) state.points += data.points.increment;
        if (data.badges) state.badges = data.badges;
      },
    },
  };
  return { client, state, ledger };
};

test('awards points and new badges once per source (idempotent)', async () => {
  const { client, state } = makeClient(['existing']);
  const first = await awardPointsWithClient(client, {
    userId: 1, points: 50, sourceType: 'quiz_pass', sourceId: 'C:1', badges: ['existing', 'perfect_score'],
  });
  assert.equal(first.awarded, true);
  assert.equal(first.pointsAwarded, 50);
  assert.deepEqual(first.badgesAdded, ['perfect_score']);
  assert.equal(state.points, 50);
  assert.deepEqual(state.badges, ['existing', 'perfect_score']);

  const retry = await awardPointsWithClient(client, {
    userId: 1, points: 50, sourceType: 'quiz_pass', sourceId: 'C:1', badges: ['perfect_score'],
  });
  assert.equal(retry.awarded, false);
  assert.equal(retry.duplicate, true);
  assert.equal(state.points, 50);
  assert.equal(state.updates.length, 1);
});

test('different sources award independently; ledger total matches', async () => {
  const { client, state } = makeClient();
  await awardPointsWithClient(client, { userId: 2, points: 10, sourceType: 'challenge', sourceId: 5 });
  await awardPointsWithClient(client, { userId: 2, points: 25, sourceType: 'lab', sourceId: 9 });
  await awardPointsWithClient(client, { userId: 2, points: 10, sourceType: 'challenge', sourceId: 5 });
  assert.equal(state.points, 35);
  assert.equal(await getLedgerTotal(2, client), 35);
});

test('zero points and no badges is a no-op', async () => {
  const { client, state } = makeClient();
  const res = await awardPointsWithClient(client, { userId: 3, points: 0, sourceType: 'practice', sourceId: 1 });
  assert.equal(res.awarded, false);
  assert.equal(state.updates.length, 0);
});
