import test from 'node:test';
import assert from 'node:assert/strict';
import { gradeFinalExam, isExamTimedOut } from '../../src/lib/finalExamRules';

const questions = [
  { id: 1, text: 'Q1', options: ['A', 'B'], correctAnswer: 'A', explanation: 'Because A.' },
  { id: 2, text: 'Q2', options: ['C', 'D'], correctAnswer: 'D', explanation: null },
];

test('grades final exam against the full question set (unanswered = wrong)', () => {
  const res = gradeFinalExam({
    questionIds: [1, 2],
    questions,
    answers: { 1: 'A' },
    passPercent: 60,
  });
  assert.equal(res.correctCount, 1);
  assert.equal(res.totalQuestions, 2);
  assert.equal(res.score, 50);
  assert.equal(res.passed, false);
  assert.equal(res.grade, 'F');
  assert.equal(res.breakdown[0].explanation, 'Because A.');
  assert.equal(res.breakdown[1].userAnswer, null);
});

test('passes at or above passPercent and maps grade', () => {
  const res = gradeFinalExam({
    questionIds: [1, 2],
    questions,
    answers: { 1: 'A', 2: 'D' },
    passPercent: 60,
  });
  assert.equal(res.score, 100);
  assert.equal(res.passed, true);
  assert.equal(res.grade, 'A');
});

test('timed-out submission always fails even with all correct answers', () => {
  const res = gradeFinalExam({
    questionIds: [1, 2],
    questions,
    answers: { 1: 'A', 2: 'D' },
    passPercent: 60,
    timedOut: true,
  });
  assert.equal(res.score, 100);
  assert.equal(res.passed, false);
});

test('isExamTimedOut enforces the time limit boundary', () => {
  const start = new Date('2026-12-21T10:00:00Z');
  assert.equal(isExamTimedOut(start, 1800, new Date('2026-12-21T10:30:00Z')), false);
  assert.equal(isExamTimedOut(start, 1800, new Date('2026-12-21T10:30:01Z')), true);
});
