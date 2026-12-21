import prisma from '../lib/prisma';
import { AppError, notFoundTo404 } from '../middleware/errorHandler';
import { computeQuizAward } from '../lib/rewardRules';
import { findBlockingModules } from '../lib/moduleProgression';
import { shuffleOptions, scoreToGrade } from '../lib/quizRules';
import { awardPointsWithClient } from './pointsService';

export const getQuizQuestions = async (courseId: string, week: number) => {
  const moduleRecord = await prisma.module.findFirst({
    where: {
      courseId,
      week
    },
    include: {
      quizQuestions: true
    }
  });

  if (!moduleRecord) return null;

  const safeQuestions = moduleRecord.quizQuestions.map(({ correctAnswer, explanation, ...q }: any) => ({
    ...q,
    explanation: explanation ?? null,
    options: shuffleOptions(Array.isArray(q.options) ? q.options : [])
  }));

  return {
    courseId,
    week,
    questions: safeQuestions
  };
};

// Questions a topic quiz serves — and therefore the size of the graded set.
const TOPIC_QUIZ_SIZE = 5;

export const submitQuiz = async (
  userId: number,
  courseId: string,
  week: number,
  answers: Record<number, string>,
  topicId?: number,
  db: any = prisma
) => {
  const questionIds = Object.keys(answers).map(id => parseInt(id));
  if (questionIds.length === 0) return null;

  // The claimed week must resolve to a real module of this course: progress is
  // written against that module, so an unknown week is a 404, never an upsert.
  const moduleRecord = await db.module.findFirst({
    where: { courseId, week },
    include: { _count: { select: { quizQuestions: true } } }
  });

  if (!moduleRecord) return null;

  // Sequential progression: earlier modules' quizzes must be passed before a
  // later module (or its topics) can be submitted. The target module itself is
  // exempt so an already-passed module can be retaken.
  const courseModules = await db.module.findMany({
    where: { courseId },
    orderBy: { week: 'asc' },
    select: { id: true, week: true },
  });
  const passedModules = await db.moduleProgress.findMany({
    where: { userId, courseId, quizPassed: true },
    select: { moduleId: true },
  });
  const blocking = findBlockingModules(
    courseModules,
    passedModules.map((p: { moduleId: number }) => p.moduleId),
    moduleRecord.id
  );
  if (blocking.length > 0) {
    throw new AppError(
      `Complete and pass the quiz for earlier module(s) first: ${blocking.map((m) => `Week ${m.week}`).join(', ')}.`,
      403
    );
  }

  // Use the course's real module count instead of a hardcoded 20 (issue #70).
  // A fixed /20 left short courses stuck at 25% (CADDED originally had 5 weeks;
  // both CADDED reseeds now run the full 20-week curriculum like any other course).
  const totalModules = await db.module.count({ where: { courseId } });
  const requiredWeeks = totalModules > 0 ? totalModules : 20;

  const questions = await db.quizQuestion.findMany({
    where: {
      id: { in: questionIds }
    },
    include: {
      topic: { select: { id: true, title: true } },
      module: { select: { courseId: true } }
    }
  });

  if (questions.length === 0) return null;

  // SECURITY (TASK 4 §J): ownership chain — every submitted question id must
  // resolve AND belong to a module of `courseId`. A user enrolled in C cannot
  // submit C++ questions (or a mixed bank) against courseId=C.
  const allResolved = questions.length === questionIds.length;
  const allOwnedByCourse = questions.every((q: any) => q.module.courseId === courseId);
  if (!allResolved || !allOwnedByCourse) {
    throw new AppError('Quiz submission contains questions that do not belong to this course.', 403);
  }

  // SECURITY: grade the quiz that was served, not the subset the client chose to
  // send. `totalQuestions` used to be answers.length, so one correct answer
  // scored 100 and passed the module (which then advanced ModuleProgress,
  // CourseProgress and every downstream gate). Unanswered questions now count as
  // wrong, matching what the quiz UI tells the student.
  let totalQuestions: number;

  if (topicId !== undefined) {
    // topicId must also belong to courseId and this week's module.
    const topicOwnership = await db.topic.findUnique({
      where: { id: topicId },
      include: {
        module: { select: { courseId: true, week: true } },
        _count: { select: { quizQuestions: true } }
      }
    });
    if (!topicOwnership || topicOwnership.module.courseId !== courseId || topicOwnership.module.week !== week) {
      throw new AppError('Topic does not belong to this course/week.', 403);
    }
    if (!questions.every((q: any) => q.topicId === topicId)) {
      throw new AppError('Quiz submission contains questions that do not belong to this topic.', 403);
    }
    totalQuestions = Math.min(TOPIC_QUIZ_SIZE, topicOwnership._count.quizQuestions);
  } else {
    // A question from another week of the same course must not mark THIS week
    // complete (the course-level check above is not a module-level check).
    if (!questions.every((q: any) => q.moduleId === moduleRecord.id)) {
      throw new AppError('Quiz submission contains questions that do not belong to this week.', 403);
    }
    totalQuestions = moduleRecord._count.quizQuestions;
  }

  // A submission must never be able to shrink its own denominator to zero.
  if (totalQuestions < 1) return null;

  let correctCount = 0;
  const breakdown = questions.map((q: any) => {
    const userAnswer = answers[q.id];
    const isCorrect = userAnswer === q.correctAnswer;
    if (isCorrect) correctCount++;
    return {
      questionId: q.id,
      text: q.text,
      userAnswer,
      correctAnswer: q.correctAnswer,
      isCorrect,
      // Per-section grouping for the results modal (issue #76)
      topicId: q.topicId ?? undefined,
      topicTitle: q.topic?.title ?? null,
      explanation: q.explanation ?? null
    };
  });

  // Capped at 100: a topic quiz may legitimately be answered with more questions
  // than the sample it served, which would otherwise report >100%.
  const score = Math.min(100, Math.round((correctCount / totalQuestions) * 100));
  const passed = score >= 60;

  // SECURITY (#100) / regression fix: determine whether this user already had
  // a passing result BEFORE inserting the new row. Querying after the insert
  // made `alreadyPassed` always true, so quiz XP/badges were never awarded.
  const alreadyPassed = passed
    ? await db.quizResult.findFirst({
        where: { userId, courseId, week, passed: true },
        select: { id: true },
      })
    : null;

  const result = await db.quizResult.create({
    data: {
      userId,
      courseId,
      week,
      score,
      accuracy: score,
      grade: scoreToGrade(score),
      passed,
      totalQuestions,
      answers: answers as any
    }
  });

  if (passed) {
    const userRecord = await db.user.findUnique({ where: { id: userId } });
    if (userRecord) {
      const award = computeQuizAward({
        alreadyPassed: !!alreadyPassed,
        score,
        week,
        currentBadges: userRecord.badges || [],
      });

      if (award) {
        await awardPointsWithClient(db, {
          userId,
          points: award.xp,
          sourceType: 'quiz_pass',
          sourceId: `${courseId}:${week}`,
          badges: award.badges,
        });
      }
    }

    if (topicId) {
      // Create/Update TopicProgress
      await db.topicProgress.upsert({
        where: {
          userId_topicId: {
            userId,
            topicId
          }
        },
        update: {
          completed: true,
          quizPassed: true,
          quizScore: score
        },
        create: {
          userId,
          courseId,
          topicId,
          completed: true,
          quizPassed: true,
          quizScore: score
        }
      });

      // Verify if it is the last topic to mark module/course completion
      const topicRecord = await db.topic.findUnique({
        where: { id: topicId },
        include: {
          module: {
            include: {
              topics: {
                orderBy: { order: 'asc' }
              }
            }
          }
        }
      });

      if (topicRecord) {
        const topicsInModule = topicRecord.module.topics;
        const lastTopic = topicsInModule[topicsInModule.length - 1];

        if (lastTopic && lastTopic.id === topicId) {
          // Mark module-level progress as completed
          await db.moduleProgress.upsert({
            where: {
              userId_moduleId: {
                userId,
                moduleId: topicRecord.moduleId
              }
            },
            update: {
              completed: true,
              quizPassed: true,
              quizScore: score
            },
            create: {
              userId,
              courseId,
              moduleId: topicRecord.moduleId,
              completed: true,
              quizPassed: true,
              quizScore: score
            }
          });

          // Advance overall CourseProgress
          const currentProgress = await db.courseProgress.findUnique({
            where: {
              userId_courseId: {
                userId,
                courseId
              }
            }
          });

          const currentWeekCompleted = currentProgress?.weekCompleted || 0;

          if (week > currentWeekCompleted) {
            await db.courseProgress.upsert({
              where: {
                userId_courseId: {
                  userId,
                  courseId
                }
              },
              update: {
                weekCompleted: week,
                progress: Math.min(Math.round((week / requiredWeeks) * 100), 100),
                completed: week >= requiredWeeks
              },
              create: {
                userId,
                courseId,
                weekCompleted: week,
                progress: Math.min(Math.round((week / requiredWeeks) * 100), 100),
                completed: week >= requiredWeeks
              }
            });
          }
        }
      }
    } else {
      // Standard Module-level progress update (e.g. CADDED) — moduleRecord was
      // already resolved and validated against the claimed week above.
      if (moduleRecord) {
        await db.moduleProgress.upsert({
          where: {
            userId_moduleId: {
              userId,
              moduleId: moduleRecord.id
            }
          },
          update: {
            completed: true,
            quizPassed: true,
            quizScore: score
          },
          create: {
            userId,
            courseId,
            moduleId: moduleRecord.id,
            completed: true,
            quizPassed: true,
            quizScore: score
          }
        });
      }

      const currentProgress = await db.courseProgress.findUnique({
        where: {
          userId_courseId: {
            userId,
            courseId
          }
        }
      });

      const currentWeekCompleted = currentProgress?.weekCompleted || 0;

      if (week > currentWeekCompleted) {
        await db.courseProgress.upsert({
          where: {
            userId_courseId: {
              userId,
              courseId
            }
          },
          update: {
            weekCompleted: week,
            progress: Math.min(Math.round((week / requiredWeeks) * 100), 100),
            completed: week >= requiredWeeks
          },
          create: {
            userId,
            courseId,
            weekCompleted: week,
            progress: Math.min(Math.round((week / requiredWeeks) * 100), 100),
            completed: week >= requiredWeeks
          }
        });
      }
    }
  }

  const updatedUser = await db.user.findUnique({
    where: { id: userId },
    include: {
      progresses: true,
      results: true
    }
  });

  return {
    result,
    score,
    passed,
    breakdown,
    updatedUser
  };
};

export const getQuizHistory = async (
  userId: number,
  opts: { courseId?: string; week?: number; limit?: number; db?: any } = {}
) => {
  const db = opts.db || prisma;
  const limit = Math.min(Math.max(1, opts.limit ?? 20), 100);
  const where: Record<string, unknown> = { userId };
  if (opts.courseId) where.courseId = opts.courseId;
  if (opts.week !== undefined) where.week = opts.week;

  return db.quizResult.findMany({
    where,
    orderBy: { createdAt: 'desc' },
    take: limit,
    include: { course: { select: { id: true, title: true, slug: true } } },
  });
};

export const createQuizQuestion = async (moduleId: number, data: { text: string; options: string[]; correctAnswer: string; explanation?: string | null }) => {
  const newQuestion = await prisma.quizQuestion.create({
    data: {
      moduleId,
      text: data.text,
      options: data.options,
      correctAnswer: data.correctAnswer,
      explanation: data.explanation ?? null
    }
  });
  return newQuestion;
};

export const updateQuizQuestion = async (questionId: number, data: { text?: string; options?: string[]; correctAnswer?: string; explanation?: string | null }) => {
  return await notFoundTo404(prisma.quizQuestion.update({
    where: { id: questionId },
    data: {
      text: data.text,
      options: data.options,
      correctAnswer: data.correctAnswer,
      explanation: data.explanation
    }
  }), `Quiz question ${questionId} not found`);
};

export const deleteQuizQuestion = async (questionId: number) => {
  return await notFoundTo404(prisma.quizQuestion.delete({ where: { id: questionId } }), `Quiz question ${questionId} not found`);
};

export const getTopicQuizQuestions = async (topicId: number) => {
  const questions = await prisma.quizQuestion.findMany({
    where: { topicId }
  });

  if (questions.length === 0) return null;

  // Shuffle and take TOPIC_QUIZ_SIZE random questions to create a dynamic/randomized
  // question bank experience. The same constant is the graded denominator in submitQuiz.
  const shuffled = [...questions].sort(() => 0.5 - Math.random());
  const selected = shuffled.slice(0, TOPIC_QUIZ_SIZE);

  const safeQuestions = selected.map(({ correctAnswer, explanation, ...q }: any) => ({
    ...q,
    explanation: explanation ?? null,
    options: shuffleOptions(Array.isArray(q.options) ? q.options : [])
  }));

  const topicRecord = await prisma.topic.findUnique({
    where: { id: topicId },
    include: {
      module: true
    }
  });

  return {
    courseId: topicRecord?.module.courseId || '',
    week: topicRecord?.module.week || 0,
    topicId,
    questions: safeQuestions
  };
};
