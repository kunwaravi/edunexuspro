import test from 'node:test';
import assert from 'node:assert/strict';
import { shuffleOptions, scoreToGrade } from '../../src/lib/quizRules';

test('shuffleOptions preserves all options (no loss/duplication)', () => {
  const options = ['A', 'B', 'C', 'D'];
  const shuffled = shuffleOptions(options, () => 0.42);
  assert.equal(shuffled.length, options.length);
  assert.deepEqual([...shuffled].sort(), [...options].sort());
  assert.deepEqual(options, ['A', 'B', 'C', 'D']); // input not mutated
});

test('shuffleOptions can change order with a deterministic rng', () => {
  const rng = () => 0;
  assert.deepEqual(shuffleOptions(['A', 'B', 'C'], rng), ['B', 'C', 'A']);
});

test('scoreToGrade maps score bands', () => {
  assert.equal(scoreToGrade(100), 'A');
  assert.equal(scoreToGrade(90), 'A');
  assert.equal(scoreToGrade(82), 'B');
  assert.equal(scoreToGrade(71), 'C');
  assert.equal(scoreToGrade(60), 'D');
  assert.equal(scoreToGrade(59), 'F');
});
