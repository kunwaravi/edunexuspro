import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluateCertificateEligibility } from '../../src/lib/certificateEligibility';

test('incomplete modules are not eligible even with final exam passed', () => {
  const res = evaluateCertificateEligibility({
    moduleCount: 5,
    passedModuleCount: 3,
    courseProgressCompleted: false,
    requireFinalExam: true,
    finalExamPassed: true,
  });
  assert.equal(res.eligible, false);
  assert.equal(res.courseCompleted, false);
  assert.ok(res.missing.some((m) => /module quizzes/i.test(m)));
});

test('all module quizzes passed is eligible when final exam not required', () => {
  const res = evaluateCertificateEligibility({
    moduleCount: 5,
    passedModuleCount: 5,
    courseProgressCompleted: false,
    requireFinalExam: false,
    finalExamPassed: false,
  });
  assert.equal(res.eligible, true);
  assert.deepEqual(res.missing, []);
});

test('final exam required blocks eligibility until passed', () => {
  const before = evaluateCertificateEligibility({
    moduleCount: 5,
    passedModuleCount: 5,
    courseProgressCompleted: false,
    requireFinalExam: true,
    finalExamPassed: false,
  });
  assert.equal(before.eligible, false);
  assert.ok(before.missing.includes('Pass the final exam.'));

  const after = evaluateCertificateEligibility({
    moduleCount: 5,
    passedModuleCount: 5,
    courseProgressCompleted: false,
    requireFinalExam: true,
    finalExamPassed: true,
  });
  assert.equal(after.eligible, true);
  assert.equal(after.finalExamPassed, true);
});

test('course with zero modules falls back to CourseProgress.completed', () => {
  const done = evaluateCertificateEligibility({
    moduleCount: 0,
    passedModuleCount: 0,
    courseProgressCompleted: true,
    requireFinalExam: false,
    finalExamPassed: false,
  });
  assert.equal(done.eligible, true);

  const notDone = evaluateCertificateEligibility({
    moduleCount: 0,
    passedModuleCount: 0,
    courseProgressCompleted: false,
    requireFinalExam: false,
    finalExamPassed: false,
  });
  assert.equal(notDone.eligible, false);
});
