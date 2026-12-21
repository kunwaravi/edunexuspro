import test from 'node:test';
import assert from 'node:assert/strict';
import { validateCourseContent, validateQuizShape } from '../../src/lib/contentValidation';

const validQuiz = { text: 'What is 2+2?', options: ['3', '4', '5', '6'], correctAnswer: '4' };
const validSections = [
  {
    week: 1,
    title: 'Basics',
    description: 'Intro module',
    topics: [{ title: 'Topic One', text: 'Lesson text', note: 'Takeaway' }],
    quizzes: [validQuiz],
  },
];

test('validateQuizShape accepts a valid 4-option quiz', () => {
  assert.deepEqual(validateQuizShape(validQuiz, 'q'), []);
});

test('validateQuizShape rejects wrong option count, duplicates and answer not in options', () => {
  assert.ok(validateQuizShape({ ...validQuiz, options: ['A', 'B', 'C'] }, 'q').length > 0);
  assert.ok(validateQuizShape({ ...validQuiz, options: ['A', 'A', 'B', 'C'], correctAnswer: 'A' }, 'q').some((e) => /duplicate/i.test(e)));
  assert.ok(validateQuizShape({ ...validQuiz, correctAnswer: 'Z' }, 'q').some((e) => /not one of the options/i.test(e)));
});

test('validateCourseContent passes valid content with complete topic quiz map', () => {
  const res = validateCourseContent(validSections, { 'Topic One': [validQuiz] });
  assert.deepEqual(res.errors, []);
  assert.equal(res.stats.sections, 1);
  assert.equal(res.stats.topics, 1);
  assert.equal(res.stats.topicQuizzes, 1);
});

test('validateCourseContent flags missing topic quizzes, unknown keys, duplicate weeks/topics', () => {
  const missing = validateCourseContent(validSections, {});
  assert.ok(missing.errors.some((e) => /missing quizzes/i.test(e)));

  const unknown = validateCourseContent(validSections, { 'Topic One': [validQuiz], Ghost: [validQuiz] });
  assert.ok(unknown.errors.some((e) => /unknown topic key/i.test(e)));

  const dup = validateCourseContent(
    [
      { ...validSections[0], topics: [validSections[0].topics[0], validSections[0].topics[0]] },
      { ...validSections[0] },
    ],
    { 'Topic One': [validQuiz] }
  );
  assert.ok(dup.errors.some((e) => /duplicate week/i.test(e)));
  assert.ok(dup.errors.some((e) => /duplicate topic title/i.test(e)));
});
