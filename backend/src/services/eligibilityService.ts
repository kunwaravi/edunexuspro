import prisma from '../lib/prisma';
import { AppError } from '../middleware/errorHandler';
import { evaluateCertificateEligibility } from '../lib/certificateEligibility';

/**
 * Compute certificate eligibility for a student/course from current learning
 * and assessment records. Deliberately reads NO payment/enrollment records.
 */
export const getCertificateEligibility = async (
  userId: number,
  courseId: string,
  db: any = prisma
) => {
  const course = await db.course.findUnique({
    where: { id: courseId },
    select: { id: true, title: true, requireFinalExam: true },
  });
  if (!course) throw new AppError(`Course ${courseId} not found.`, 404);

  const [moduleCount, passedModuleCount, progress, passedExamCount] = await Promise.all([
    db.module.count({ where: { courseId } }),
    db.moduleProgress.count({ where: { userId, courseId, quizPassed: true } }),
    db.courseProgress.findUnique({ where: { userId_courseId: { userId, courseId } } }),
    db.finalExamAttempt.count({ where: { userId, courseId, passed: true, finishedAt: { not: null } } }),
  ]);

  const evaluateInput = {
    moduleCount,
    passedModuleCount,
    courseProgressCompleted: Boolean(progress?.completed),
    requireFinalExam: Boolean(course.requireFinalExam),
    finalExamPassed: passedExamCount > 0,
  };

  return {
    courseId,
    courseTitle: course.title,
    moduleCount,
    passedModuleCount,
    passedExamCount,
    ...evaluateCertificateEligibility(evaluateInput),
  };
};
