import prisma from '../lib/prisma';
import { AppError } from '../middleware/errorHandler';
import { runChallengeTests } from './challengeRunnerService';
import { awardPointsWithClient } from './pointsService';

const countAssertions = (testCode: string): number =>
  testCode
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.length > 0 && !l.startsWith('//')).length;

export const getWorkshop = async (userId: number, topicId: number) => {
  const topic = await prisma.topic.findUnique({
    where: { id: topicId },
    include: {
      module: { select: { id: true, week: true, title: true, courseId: true } },
      workshopSteps: { orderBy: { order: 'asc' } },
    },
  });
  if (!topic || topic.kind !== 'workshop' || topic.workshopSteps.length === 0) {
    throw new AppError('Workshop not found.', 404);
  }

  const stepIds = topic.workshopSteps.map((s) => s.id);
  const progressRows = await prisma.workshopStepProgress.findMany({
    where: { userId, stepId: { in: stepIds } },
    select: { stepId: true },
  });
  const completedSet = new Set(progressRows.map((p) => p.stepId));

  const steps = topic.workshopSteps.map((s) => ({
    id: s.id,
    order: s.order,
    title: s.title,
    instructions: s.instructions,
    hint: s.hint,
    language: s.language,
    seedCode: s.seedCode,
    completed: completedSet.has(s.id),
  }));

  const completedSteps = steps.filter((s) => s.completed).length;
  return {
    topicId: topic.id,
    title: topic.title,
    text: topic.text,
    note: topic.note,
    kind: topic.kind,
    courseId: topic.module.courseId,
    module: { week: topic.module.week, title: topic.module.title },
    steps,
    completedSteps,
    totalSteps: steps.length,
    allCompleted: steps.length > 0 && completedSteps === steps.length,
  };
};

export const runWorkshopStep = async (
  userId: number,
  topicId: number,
  stepId: number,
  code: string
) => {
  const step = await prisma.workshopStep.findUnique({
    where: { id: stepId },
    include: { topic: { include: { module: { select: { courseId: true } } } } },
  });
  if (!step || step.topicId !== topicId || step.topic.kind !== 'workshop') {
    throw new AppError('Workshop step not found.', 404);
  }

  const outcome = await runChallengeTests(
    { challengeType: step.language, seedCode: '', testCode: step.testCode },
    code
  );

  let allCompleted = false;
  if (outcome.passed) {
    await prisma.workshopStepProgress.upsert({
      where: { userId_stepId: { userId, stepId } },
      update: {},
      create: { userId, topicId, stepId },
    });
    await awardPointsWithClient(prisma, { userId, points: 5, sourceType: 'workshop_step', sourceId: stepId });
    const [totalSteps, completedCount] = await Promise.all([
      prisma.workshopStep.count({ where: { topicId } }),
      prisma.workshopStepProgress.count({ where: { userId, topicId } }),
    ]);
    allCompleted = totalSteps > 0 && completedCount >= totalSteps;

    if (allCompleted) {
      await prisma.topicProgress.upsert({
        where: { userId_topicId: { userId, topicId } },
        update: { completed: true },
        create: { userId, courseId: step.topic.module.courseId, topicId, completed: true },
      });
    }
  }

  return { outcome, stepCompleted: outcome.passed, allCompleted };
};

export const getLab = async (userId: number, topicId: number) => {
  const lab = await prisma.lab.findUnique({
    where: { topicId },
    include: { topic: { include: { module: { select: { week: true, title: true, courseId: true } } } } },
  });
  if (!lab) throw new AppError('Lab not found.', 404);

  const progress = await prisma.topicProgress.findUnique({
    where: { userId_topicId: { userId, topicId } },
  });

  return {
    topicId,
    title: lab.title,
    objective: lab.objective,
    userStories: lab.userStories,
    language: lab.language,
    seedCode: lab.seedCode,
    courseId: lab.topic.module.courseId,
    module: { week: lab.topic.module.week, title: lab.topic.module.title },
    testCount: countAssertions(lab.testCode),
    completed: Boolean(progress?.completed),
  };
};

export const runLab = async (userId: number, topicId: number, code: string) => {
  const lab = await prisma.lab.findUnique({
    where: { topicId },
    include: { topic: { include: { module: { select: { courseId: true } } } } },
  });
  if (!lab) throw new AppError('Lab not found.', 404);

  const outcome = await runChallengeTests(
    { challengeType: lab.language, seedCode: lab.seedCode, testCode: lab.testCode },
    code
  );

  if (outcome.passed) {
    await prisma.topicProgress.upsert({
      where: { userId_topicId: { userId, topicId } },
      update: { completed: true },
      create: { userId, courseId: lab.topic.module.courseId, topicId, completed: true },
    });
    await awardPointsWithClient(prisma, { userId, points: 25, sourceType: 'lab', sourceId: topicId });
  }

  return { outcome, passed: outcome.passed, completed: outcome.passed };
};

// --- Admin helpers ---------------------------------------------------------

export const upsertWorkshopStep = async (topicId: number, data: any) => {
  const topic = await prisma.topic.findUnique({ where: { id: topicId } });
  if (!topic) throw new AppError('Topic not found.', 404);
  if (!data.title || !data.instructions) throw new AppError('title and instructions are required.', 400);
  await prisma.topic.update({ where: { id: topicId }, data: { kind: 'workshop' } });
  const order = Number(data.order ?? 1);
  return prisma.workshopStep.upsert({
    where: { topicId_order: { topicId, order } },
    update: {
      title: String(data.title),
      instructions: String(data.instructions),
      hint: data.hint ?? null,
      language: data.language ?? 'Python',
      seedCode: data.seedCode ?? '',
      solutionCode: data.solutionCode ?? null,
      testCode: data.testCode ?? '',
    },
    create: {
      topicId,
      order,
      title: String(data.title),
      instructions: String(data.instructions),
      hint: data.hint ?? null,
      language: data.language ?? 'Python',
      seedCode: data.seedCode ?? '',
      solutionCode: data.solutionCode ?? null,
      testCode: data.testCode ?? '',
    },
  });
};

export const deleteWorkshopStep = async (topicId: number, stepId: number) => {
  const deleted = await prisma.workshopStep.deleteMany({ where: { id: stepId, topicId } });
  if (deleted.count === 0) throw new AppError('Workshop step not found.', 404);
  return { success: true };
};

export const upsertLab = async (topicId: number, data: any) => {
  const topic = await prisma.topic.findUnique({ where: { id: topicId } });
  if (!topic) throw new AppError('Topic not found.', 404);
  if (!data.title || !data.objective) throw new AppError('title and objective are required.', 400);
  await prisma.topic.update({ where: { id: topicId }, data: { kind: 'lab' } });
  const payload = {
    title: String(data.title),
    objective: String(data.objective),
    userStories: Array.isArray(data.userStories) ? data.userStories.map(String) : [],
    language: data.language ?? 'Python',
    seedCode: data.seedCode ?? '',
    solutionCode: data.solutionCode ?? null,
    testCode: data.testCode ?? '',
  };
  return prisma.lab.upsert({
    where: { topicId },
    update: payload,
    create: { topicId, ...payload },
  });
};

export const deleteLab = async (topicId: number) => {
  const deleted = await prisma.lab.deleteMany({ where: { topicId } });
  if (deleted.count === 0) throw new AppError('Lab not found.', 404);
  return { success: true };
};
