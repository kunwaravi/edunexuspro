import prisma from '../lib/prisma';
import { AppError } from '../middleware/errorHandler';
import { gradeFinalExam, isExamTimedOut } from '../lib/finalExamRules';
import { shuffleOptions } from '../lib/quizRules';
import { awardPointsWithClient } from './pointsService';
import { notify } from './notificationService';

const safeQuestion = (q: any) => ({
  id: q.id,
  text: q.text,
  options: shuffleOptions(Array.isArray(q.options) ? q.options : []),
});

const parseQuestionIds = (raw: any): number[] => {
  if (!Array.isArray(raw)) return [];
  return raw.map((v) => Number(v)).filter((n) => Number.isFinite(n));
};

const getCourseExamConfig = async (courseId: string) => {
  const course = await prisma.course.findUnique({
    where: { id: courseId },
    select: {
      id: true,
      title: true,
      requireFinalExam: true,
      finalExamPassPercent: true,
      finalExamTimeLimitSec: true,
    },
  });
  if (!course) throw new AppError(`Course ${courseId} not found.`, 404);
  return course;
};

const getEligibility = async (userId: number, courseId: string) => {
  const [totalModules, passedModules] = await Promise.all([
    prisma.module.count({ where: { courseId } }),
    prisma.moduleProgress.count({ where: { userId, courseId, quizPassed: true } }),
  ]);
  const eligible = totalModules === 0 || passedModules >= totalModules;
  return {
    eligible,
    totalModules,
    passedModules,
    reason: eligible
      ? null
      : `Complete and pass all ${totalModules} module quizzes first (${passedModules}/${totalModules} passed).`,
  };
};

export const getExamMeta = async (userId: number, courseId: string) => {
  const course = await getCourseExamConfig(courseId);
  const [questionCount, eligibility, attempts] = await Promise.all([
    prisma.finalExamQuestion.count({ where: { courseId } }),
    getEligibility(userId, courseId),
    prisma.finalExamAttempt.findMany({
      where: { userId, courseId, finishedAt: { not: null } },
      orderBy: { createdAt: 'desc' },
      take: 10,
    }),
  ]);

  const active = await prisma.finalExamAttempt.findFirst({
    where: { userId, courseId, finishedAt: null },
    orderBy: { startedAt: 'desc' },
  });

  return {
    courseId,
    courseTitle: course.title,
    requireFinalExam: course.requireFinalExam,
    passPercent: course.finalExamPassPercent,
    timeLimitSec: course.finalExamTimeLimitSec,
    questionCount,
    eligible: eligibility.eligible,
    reason: eligibility.reason,
    totalModules: eligibility.totalModules,
    passedModules: eligibility.passedModules,
    attempts: attempts.map((a) => ({
      id: a.id,
      score: a.score,
      correctCount: a.correctCount,
      totalQuestions: a.totalQuestions,
      passed: a.passed,
      startedAt: a.startedAt,
      finishedAt: a.finishedAt,
      createdAt: a.createdAt,
    })),
    bestPassed: attempts.some((a) => a.passed),
    activeAttempt: active
      ? {
          id: active.id,
          startedAt: active.startedAt,
          expiresAt: new Date(active.startedAt.getTime() + course.finalExamTimeLimitSec * 1000),
          timedOut: isExamTimedOut(active.startedAt, course.finalExamTimeLimitSec),
        }
      : null,
  };
};

export const startExam = async (
  userId: number,
  courseId: string,
  opts: { isAdmin?: boolean } = {}
) => {
  const course = await getCourseExamConfig(courseId);
  const questions = await prisma.finalExamQuestion.findMany({ where: { courseId } });
  if (questions.length === 0) {
    throw new AppError('No final exam questions are configured for this course yet.', 404);
  }

  if (!opts.isAdmin) {
    const eligibility = await getEligibility(userId, courseId);
    if (!eligibility.eligible) {
      throw new AppError(eligibility.reason || 'You are not eligible to take the final exam yet.', 403);
    }
  }

  const now = new Date();
  // Expire overdue in-progress attempts so a student gets a fresh timer.
  await prisma.finalExamAttempt.updateMany({
    where: {
      userId,
      courseId,
      finishedAt: null,
      startedAt: { lt: new Date(now.getTime() - course.finalExamTimeLimitSec * 1000) },
    },
    data: { finishedAt: now, passed: false },
  });

  const active = await prisma.finalExamAttempt.findFirst({
    where: { userId, courseId, finishedAt: null },
    orderBy: { startedAt: 'desc' },
  });

  if (active) {
    const ids = parseQuestionIds(active.questionIds);
    const ordered = ids
      .map((id) => questions.find((q) => q.id === id))
      .filter((q): q is (typeof questions)[number] => Boolean(q));
    if (ordered.length > 0) {
      return {
        attemptId: active.id,
        resumed: true,
        startedAt: active.startedAt,
        expiresAt: new Date(active.startedAt.getTime() + course.finalExamTimeLimitSec * 1000),
        passPercent: course.finalExamPassPercent,
        timeLimitSec: course.finalExamTimeLimitSec,
        questions: ordered.map(safeQuestion),
      };
    }
    // Stored questions were deleted — finalize stale attempt and start fresh.
    await prisma.finalExamAttempt.update({
      where: { id: active.id },
      data: { finishedAt: now, passed: false },
    });
  }

  const questionIds = shuffleOptions(questions.map((q) => q.id));
  const attempt = await prisma.finalExamAttempt.create({
    data: {
      userId,
      courseId,
      totalQuestions: questions.length,
      questionIds: questionIds as any,
      startedAt: now,
    },
  });

  const ordered = questionIds
    .map((id) => questions.find((q) => q.id === id))
    .filter((q): q is (typeof questions)[number] => Boolean(q));

  return {
    attemptId: attempt.id,
    resumed: false,
    startedAt: attempt.startedAt,
    expiresAt: new Date(attempt.startedAt.getTime() + course.finalExamTimeLimitSec * 1000),
    passPercent: course.finalExamPassPercent,
    timeLimitSec: course.finalExamTimeLimitSec,
    questions: ordered.map(safeQuestion),
  };
};

export const submitExam = async (
  userId: number,
  courseId: string,
  answers: Record<string, string | number>
) => {
  const course = await getCourseExamConfig(courseId);
  const attempt = await prisma.finalExamAttempt.findFirst({
    where: { userId, courseId, finishedAt: null },
    orderBy: { startedAt: 'desc' },
  });
  if (!attempt) {
    throw new AppError('No active final exam attempt. Start the exam first.', 400);
  }

  const timedOut = isExamTimedOut(attempt.startedAt, course.finalExamTimeLimitSec);
  let questionIds = parseQuestionIds(attempt.questionIds);
  if (questionIds.length === 0) {
    const all = await prisma.finalExamQuestion.findMany({ where: { courseId }, select: { id: true } });
    questionIds = all.map((q) => q.id);
  }
  const questions = await prisma.finalExamQuestion.findMany({
    where: { id: { in: questionIds }, courseId },
  });

  const graded = gradeFinalExam({
    questionIds,
    questions,
    answers,
    passPercent: course.finalExamPassPercent,
    timedOut,
  });

  const finishedAt = new Date();
  await prisma.$transaction(async (tx) => {
    await tx.finalExamAttempt.update({
      where: { id: attempt.id },
      data: {
        score: graded.score,
        correctCount: graded.correctCount,
        totalQuestions: graded.totalQuestions,
        passed: graded.passed,
        answers: answers as any,
        finishedAt,
      },
    });
    if (graded.passed) {
      await awardPointsWithClient(tx, {
        userId,
        points: 50,
        sourceType: 'final_exam',
        sourceId: attempt.id,
      });
    }
  });

  notify({
    userId,
    type: 'FINAL_EXAM_RESULT',
    title: graded.passed ? 'Final exam passed' : 'Final exam not passed',
    message: `You scored ${graded.score}% (${graded.correctCount}/${graded.totalQuestions}) on the ${courseId} final exam.`,
    link: `/course/${courseId}/final-exam`,
    dedupeKey: `final_exam:${attempt.id}`,
    sendEmail: false,
  });

  return {
    attemptId: attempt.id,
    courseId,
    ...graded,
    timedOut,
    passPercent: course.finalExamPassPercent,
    completedAt: finishedAt,
  };
};

export const getExamHistory = async (userId: number, courseId: string) => {
  return prisma.finalExamAttempt.findMany({
    where: { userId, courseId, finishedAt: { not: null } },
    orderBy: { createdAt: 'desc' },
    take: 20,
  });
};

// --- Admin question management ---------------------------------------------

const validateQuestionInput = (data: { text?: string; options?: unknown; correctAnswer?: string }) => {
  if (data.text !== undefined && !String(data.text).trim()) {
    throw new AppError('Question text is required.', 400);
  }
  if (data.options !== undefined) {
    if (!Array.isArray(data.options) || data.options.length < 2 || data.options.some((o: any) => typeof o !== 'string' || !o.trim())) {
      throw new AppError('options must be an array of at least 2 non-empty strings.', 400);
    }
  }
  if (data.correctAnswer !== undefined && (!data.correctAnswer || !String(data.correctAnswer).trim())) {
    throw new AppError('correctAnswer is required.', 400);
  }
};

export const listExamQuestions = async (courseId: string) => {
  await getCourseExamConfig(courseId);
  return prisma.finalExamQuestion.findMany({
    where: { courseId },
    orderBy: { id: 'asc' },
  });
};

export const createExamQuestion = async (
  courseId: string,
  data: { text: string; options: string[]; correctAnswer: string; explanation?: string | null }
) => {
  await getCourseExamConfig(courseId);
  validateQuestionInput(data);
  if (!data.options.includes(data.correctAnswer)) {
    throw new AppError('correctAnswer must be one of the options.', 400);
  }
  return prisma.finalExamQuestion.create({
    data: {
      courseId,
      text: data.text.trim(),
      options: data.options,
      correctAnswer: data.correctAnswer,
      explanation: data.explanation ?? null,
    },
  });
};

export const updateExamQuestion = async (
  questionId: number,
  data: { text?: string; options?: string[]; correctAnswer?: string; explanation?: string | null }
) => {
  const existing = await prisma.finalExamQuestion.findUnique({ where: { id: questionId } });
  if (!existing) throw new AppError(`Final exam question ${questionId} not found.`, 404);
  validateQuestionInput(data);

  const nextOptions = data.options ?? existing.options;
  const nextCorrect = data.correctAnswer ?? existing.correctAnswer;
  if (!nextOptions.includes(nextCorrect)) {
    throw new AppError('correctAnswer must be one of the options.', 400);
  }

  return prisma.finalExamQuestion.update({
    where: { id: questionId },
    data: {
      text: data.text !== undefined ? data.text.trim() : undefined,
      options: data.options,
      correctAnswer: data.correctAnswer,
      explanation: data.explanation,
    },
  });
};

export const deleteExamQuestion = async (questionId: number) => {
  const existing = await prisma.finalExamQuestion.findUnique({ where: { id: questionId }, select: { id: true } });
  if (!existing) throw new AppError(`Final exam question ${questionId} not found.`, 404);
  await prisma.finalExamQuestion.delete({ where: { id: questionId } });
  return { success: true };
};
