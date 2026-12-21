import test from 'node:test';
import assert from 'node:assert/strict';
import { getDashboardSummary } from '../../src/services/dashboardService';

const fakeDb = (overrides: any = {}) => ({
  courseProgress: {
    findMany: async () => overrides.progresses ?? [
      {
        courseId: 'C', weekCompleted: 2, progress: 50, completed: false, updatedAt: new Date('2026-12-20'),
        course: { id: 'C', title: 'C Programming', slug: 'c' },
      },
    ],
  },
  quizResult: {
    findMany: async () => overrides.quizResults ?? [
      { id: 1, courseId: 'C', week: 1, score: 100, grade: 'A', passed: true, totalQuestions: 4, createdAt: new Date('2026-12-20'), course: { id: 'C', title: 'C Programming', slug: 'c' } },
    ],
  },
  finalExamAttempt: {
    findMany: async () => overrides.examAttempts ?? [
      { id: 2, courseId: 'C', score: 80, correctCount: 4, totalQuestions: 5, passed: true, createdAt: new Date('2026-12-21'), finishedAt: new Date('2026-12-21'), course: { id: 'C', title: 'C Programming', slug: 'c' } },
    ],
  },
  assignmentSubmission: {
    findMany: async () => overrides.assignments ?? [
      { id: 3, courseId: 'C', weekNumber: 1, fileName: 'a.pdf', status: 'APPROVED', feedback: 'Good', submittedAt: new Date('2026-12-19') },
    ],
  },
  projectSubmission: {
    findMany: async () => overrides.projects ?? [],
  },
  certificateRecord: {
    findMany: async () => overrides.certificates ?? [
      { id: 'cert-1', courseId: 'C', certificateType: 'TRAINING', verificationCode: 'NEX-X', verificationStatus: 'VERIFIED', verifiedAt: new Date('2026-12-21'), createdAt: new Date('2026-12-21') },
    ],
  },
  notification: {
    findMany: async () => overrides.notifications ?? [
      { id: 9, type: 'TEST', title: 'Hello', message: 'World', link: '/dashboard', readAt: null, createdAt: new Date('2026-12-21') },
    ],
  },
  course: { findMany: async () => [] },
});

test('dashboard summary aggregates active student records with course titles', async () => {
  const s = await getDashboardSummary(7, fakeDb() as any);
  assert.equal(s.continueLearning?.courseId, 'C');
  assert.equal(s.continueLearning?.courseTitle, 'C Programming');
  assert.equal(s.activeCourseCount, 1);
  assert.equal(s.recentQuizzes[0].grade, 'A');
  assert.equal(s.recentFinalExams[0].passed, true);
  assert.equal(s.recentAssignments[0].courseTitle, 'C Programming');
  assert.equal(s.recentAssignments[0].status, 'APPROVED');
  assert.equal(s.certificates[0].credentialId, 'NEX-X');
  assert.equal(s.certificates[0].courseTitle, 'C Programming');
  assert.equal(s.notifications[0].title, 'Hello');
});

test('dashboard summary is empty (no old history) for a fresh user', async () => {
  const s = await getDashboardSummary(99, fakeDb({
    progresses: [], quizResults: [], examAttempts: [], assignments: [], projects: [], certificates: [], notifications: [],
  }) as any);
  assert.equal(s.continueLearning, null);
  assert.equal(s.activeCourseCount, 0);
  assert.equal(s.completedCourseCount, 0);
  assert.deepEqual(s.recentQuizzes, []);
  assert.deepEqual(s.recentFinalExams, []);
  assert.deepEqual(s.recentAssignments, []);
  assert.deepEqual(s.recentProjects, []);
  assert.deepEqual(s.certificates, []);
});
