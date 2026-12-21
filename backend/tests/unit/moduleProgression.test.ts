import test from 'node:test';
import assert from 'node:assert/strict';
import { findBlockingModules } from '../../src/lib/moduleProgression';

test('first module is never blocked', () => {
  const modules = [
    { id: 1, week: 1 },
    { id: 2, week: 2 },
  ];
  assert.deepEqual(findBlockingModules(modules, [], 1), []);
});

test('later module is blocked by unpassed earlier modules', () => {
  const modules = [
    { id: 1, week: 1 },
    { id: 2, week: 2 },
    { id: 3, week: 3 },
  ];
  assert.deepEqual(findBlockingModules(modules, [1], 3), [{ id: 2, week: 2 }]);
});

test('target module is exempt so it can be retaken', () => {
  const modules = [
    { id: 1, week: 1 },
    { id: 2, week: 2 },
  ];
  assert.deepEqual(findBlockingModules(modules, [], 2), [{ id: 1, week: 1 }]);
  assert.deepEqual(findBlockingModules(modules, [1], 2), []);
});
