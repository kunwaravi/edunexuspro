import test from 'node:test';
import assert from 'node:assert/strict';
import { computeUtcStreak, gradePracticeQuestions, utcDayKey } from '../../src/lib/practiceRules';

test('UTC streak increments on consecutive day, stays same-day, resets after gap', () => {
  const last = new Date('2026-12-20T10:00:00Z');
  assert.equal(computeUtcStreak(4, last, new Date('2026-12-21T01:00:00Z')), 5);
  assert.equal(computeUtcStreak(4, last, new Date('2026-12-20T23:00:00Z')), 4);
  assert.equal(computeUtcStreak(4, last, new Date('2026-12-22T00:00:01Z')), 1);
  assert.equal(computeUtcStreak(0, null, new Date()), 1);
});

test('utcDayKey uses UTC date', () => {
  assert.equal(utcDayKey(new Date('2026-12-21T23:30:00Z')), '2026-12-21');
});

test('gradePracticeQuestions grades the served subset and keeps explanations', () => {
  const questions = [
    { id: 1, text: 'Q1', topic: 'T', difficulty: 'Easy', correctAnswer: 'A', explanation: 'Because A' },
    { id: 2, text: 'Q2', topic: 'T', difficulty: 'Easy', correctAnswer: 'B', explanation: null },
  ];
  const res = gradePracticeQuestions(questions, { 1: 'A', 2: 'C' });
  assert.equal(res.correctCount, 1);
  assert.equal(res.totalQuestions, 2);
  assert.equal(res.accuracy, 50);
  assert.equal(res.breakdown[0].isCorrect, true);
  assert.equal(res.breakdown[0].explanation, 'Because A');
  assert.equal(res.breakdown[1].isCorrect, false);
});
