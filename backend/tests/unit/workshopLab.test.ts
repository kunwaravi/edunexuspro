import test from 'node:test';
import assert from 'node:assert/strict';
import { workshopSeed, labSeed } from '../../prisma/workshopLabSeedData';
import { runChallengeTests } from '../../src/services/challengeRunnerService';

test('workshop steps: starter fails and solution passes every step', async () => {
  for (const step of workshopSeed.steps) {
    const seeded = await runChallengeTests({ challengeType: step.language, seedCode: '', testCode: step.testCode }, step.seedCode);
    assert.equal(seeded.passed, false, `step ${step.order} seed should fail`);
    const solved = await runChallengeTests({ challengeType: step.language, seedCode: '', testCode: step.testCode }, step.solutionCode);
    assert.equal(solved.passed, true, `step ${step.order} solution should pass`);
  }
});

test('lab: starter fails, solution passes all user-story tests', async () => {
  const challenge = { challengeType: labSeed.lab.language, seedCode: labSeed.lab.seedCode, testCode: labSeed.lab.testCode };
  const seeded = await runChallengeTests(challenge, labSeed.lab.seedCode);
  assert.equal(seeded.passed, false);
  const solved = await runChallengeTests(challenge, labSeed.lab.solutionCode);
  assert.equal(solved.passed, true);
  assert.equal(solved.passedCount, labSeed.lab.userStories.length);
});
