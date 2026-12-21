import test from 'node:test';
import assert from 'node:assert/strict';
import { computeQuizAward, shouldAwardApprovalXp } from '../../src/lib/rewardRules';

test('computeQuizAward awards 100 XP and badges on first pass', () => {
  const award = computeQuizAward({
    alreadyPassed: false,
    score: 80,
    week: 1,
    currentBadges: [],
  });
  assert.deepEqual(award, { xp: 100, badges: ['week_1_master'] });
});

test('computeQuizAward awards perfect_score bonus on 100 score', () => {
  const award = computeQuizAward({
    alreadyPassed: false,
    score: 100,
    week: 2,
    currentBadges: ['week_1_master'],
  });
  assert.deepEqual(award, { xp: 150, badges: ['week_1_master', 'perfect_score'] });
});

test('computeQuizAward returns null for an already-passed quiz (no re-farming)', () => {
  const award = computeQuizAward({
    alreadyPassed: true,
    score: 100,
    week: 1,
    currentBadges: [],
  });
  assert.equal(award, null);
});

test('shouldAwardApprovalXp awards only on first transition to APPROVED', () => {
  assert.equal(shouldAwardApprovalXp('PENDING', 'APPROVED'), true);
  assert.equal(shouldAwardApprovalXp('REJECTED', 'APPROVED'), true);
  assert.equal(shouldAwardApprovalXp('APPROVED', 'APPROVED'), false);
  assert.equal(shouldAwardApprovalXp('APPROVED', 'REJECTED'), false);
  assert.equal(shouldAwardApprovalXp('PENDING', 'REJECTED'), false);
});
