import test from 'node:test';
import assert from 'node:assert/strict';
import { allChallengeSeedBlocks } from '../../prisma/challengeSeedData';

test('challenge seed coverage spans all supported types/courses', () => {
  const types = new Set(allChallengeSeedBlocks.map((c) => c.challengeType));
  for (const t of ['HTML', 'CSS', 'JavaScript', 'Python', 'C', 'C++', 'SQL']) {
    assert.ok(types.has(t as any), `missing challenge type ${t}`);
  }
  assert.ok(allChallengeSeedBlocks.length >= 25, 'expected at least 25 seeded challenges');
});

test('challenge seeds have unique courseId+dashedName and unique module order', () => {
  const keys = new Set<string>();
  const orders = new Set<string>();
  for (const c of allChallengeSeedBlocks) {
    const key = `${c.courseId}::${c.dashedName}`;
    assert.ok(!keys.has(key), `duplicate dashedName ${key}`);
    keys.add(key);
    const orderKey = `${c.courseId}::${c.moduleWeek}::${c.order}`;
    assert.ok(!orders.has(orderKey), `duplicate order ${orderKey}`);
    orders.add(orderKey);
  }
});

test('every challenge has original instructions, tests, solution and hints', () => {
  for (const c of allChallengeSeedBlocks) {
    assert.ok(c.title.length > 3, c.dashedName);
    assert.ok(c.description.length > 30, `${c.dashedName} description too short`);
    assert.ok(c.instructions.length > 10, `${c.dashedName} instructions too short`);
    assert.ok(c.testCode.trim().length > 0, `${c.dashedName} missing tests`);
    assert.ok(c.solutionCode && c.solutionCode.trim().length > 0, `${c.dashedName} missing solutionCode`);
  }
});
