import prisma from '../lib/prisma';
import { AppError } from '../middleware/errorHandler';
import { awardPointsWithClient } from './pointsService';

// Ordered challenges for a course (grouped by module/week) with per-user completion flags
export const getCourseChallenges = async (courseId: string, userId: number) => {
  const course = await prisma.course.findUnique({
    where: { id: courseId },
    include: {
      modules: {
        orderBy: { week: 'asc' },
        include: {
          challenges: {
            where: { isPublished: true },
            orderBy: { order: 'asc' }
          }
        }
      }
    }
  });

  if (!course) {
    throw new AppError('Course not found', 404);
  }

  const completedRows = await prisma.challengeProgress.findMany({
    where: { userId, courseId },
    select: { challengeId: true }
  });
  const completedSet = new Set(completedRows.map(r => r.challengeId));

  const blocks = course.modules
    .filter(module => module.challenges.length > 0)
    .map(module => ({
      moduleId: module.id,
      week: module.week,
      title: module.title,
      challenges: module.challenges.map(c => ({
        id: c.id,
        title: c.title,
        dashedName: c.dashedName,
        order: c.order,
        challengeType: c.challengeType,
        completed: completedSet.has(c.id)
      }))
    }));

  return {
    course: { id: course.id, title: course.title },
    blocks
  };
};

// Single challenge without the solution code (kept secret)
export const getChallenge = async (challengeId: number) => {
  const challenge = await prisma.challenge.findUnique({
    where: { id: challengeId },
    include: {
      module: { select: { id: true, week: true, title: true } }
    }
  });

  if (!challenge || !challenge.isPublished) {
    throw new AppError('Challenge not found', 404);
  }

  const { solutionCode: _solutionCode, ...safeChallenge } = challenge;
  return safeChallenge;
};

// Per-course challenge completion counts for the curriculum page
export const getChallengeCounts = async (userId: number) => {
  const all = await prisma.challenge.findMany({
    where: { isPublished: true },
    select: { courseId: true, id: true }
  });

  const doneRows = await prisma.challengeProgress.findMany({
    where: { userId },
    select: { challengeId: true }
  });
  const doneSet = new Set(doneRows.map(r => r.challengeId));

  const result: Record<string, { total: number; completed: number }> = {};
  for (const c of all) {
    if (!result[c.courseId]) result[c.courseId] = { total: 0, completed: 0 };
    result[c.courseId].total += 1;
    if (doneSet.has(c.id)) result[c.courseId].completed += 1;
  }
  return result;
};

// Mark a challenge complete; advance module/course progress when all module challenges are done
export const completeChallenge = async (userId: number, challengeId: number) => {
  const challenge = await prisma.challenge.findUnique({
    where: { id: challengeId },
    include: { module: true }
  });

  if (!challenge || !challenge.isPublished) {
    throw new AppError('Challenge not found', 404);
  }

  // Light sequential gate: the previous challenge in this module must be completed first
  const prevChallenge = await prisma.challenge.findFirst({
    where: { moduleId: challenge.moduleId, order: { lt: challenge.order }, isPublished: true },
    orderBy: { order: 'desc' }
  });
  if (prevChallenge) {
    const prevDone = await prisma.challengeProgress.findUnique({
      where: { userId_challengeId: { userId, challengeId: prevChallenge.id } }
    });
    if (!prevDone) {
      throw new AppError('Complete the previous challenge first.', 403);
    }
  }

  const existing = await prisma.challengeProgress.findUnique({
    where: { userId_challengeId: { userId, challengeId } }
  });

  if (!existing) {
    await prisma.$transaction(async (tx) => {
      await tx.challengeProgress.create({
        data: {
          userId,
          courseId: challenge.courseId,
          moduleId: challenge.moduleId,
          challengeId
        }
      });
      // Centralized/idempotent XP award (P3-007).
      await awardPointsWithClient(tx, {
        userId,
        points: 10,
        sourceType: 'challenge',
        sourceId: challengeId,
      });
    });

    // Progress integrity: completing challenges awards challenge XP/progress
    // only. It must NOT set ModuleProgress.quizPassed or advance course
    // completion — those are earned by passing the module quiz (and final exam
    // eligibility later).
  }

  const updatedUser = await prisma.user.findUnique({
    where: { id: userId },
    include: {
      progresses: true,
      results: true
    }
  });

  return {
    completed: !existing,
    updatedUser
  };
};


// --- Admin challenge management (P3-003) ----------------------------------

export const CHALLENGE_TYPES = ['HTML', 'CSS', 'JavaScript', 'Python', 'C', 'C++', 'SQL'] as const;
const VALID_CHALLENGE_TYPES = new Set<string>(CHALLENGE_TYPES);

const normalizeAdminChallengeInput = (input: any) => {
  const normalized: any = {};
  if (input.title !== undefined) normalized.title = String(input.title).trim();
  if (input.dashedName !== undefined) normalized.dashedName = String(input.dashedName).trim();
  if (input.challengeType !== undefined) normalized.challengeType = String(input.challengeType).trim();
  if (input.description !== undefined) normalized.description = String(input.description);
  if (input.instructions !== undefined) normalized.instructions = String(input.instructions);
  if (input.seedCode !== undefined) normalized.seedCode = String(input.seedCode);
  if (input.solutionCode !== undefined) normalized.solutionCode = input.solutionCode === null ? null : String(input.solutionCode);
  if (input.testCode !== undefined) normalized.testCode = String(input.testCode);
  if (input.order !== undefined) normalized.order = Number(input.order);
  if (input.isPublished !== undefined) normalized.isPublished = Boolean(input.isPublished);
  if (input.moduleId !== undefined) normalized.moduleId = Number(input.moduleId);
  if (input.hints !== undefined) normalized.hints = Array.isArray(input.hints) ? input.hints.map((h: any) => String(h).trim()).filter(Boolean) : [];
  return normalized;
};

const assertValidChallengeFields = (data: any, opts: { requireCore?: boolean } = {}) => {
  if (opts.requireCore) {
    for (const field of ['title', 'dashedName', 'challengeType', 'moduleId']) {
      if (data[field] === undefined || data[field] === null || data[field] === '' || (field === 'moduleId' && !Number.isFinite(data[field]))) {
        throw new AppError(`${field} is required.`, 400);
      }
    }
  }
  if (data.challengeType !== undefined && !VALID_CHALLENGE_TYPES.has(data.challengeType)) {
    throw new AppError(`challengeType must be one of: ${CHALLENGE_TYPES.join(', ')}.`, 400);
  }
  if (data.dashedName !== undefined && !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(data.dashedName)) {
    throw new AppError('dashedName must be lowercase letters/numbers separated by hyphens.', 400);
  }
  if (data.order !== undefined && (!Number.isFinite(data.order) || data.order < 0)) {
    throw new AppError('order must be a non-negative number.', 400);
  }
  if (data.hints !== undefined && data.hints.length > 20) {
    throw new AppError('At most 20 hints are allowed.', 400);
  }
};

export const listChallengesAdmin = async (courseId?: string) => {
  return prisma.challenge.findMany({
    where: courseId ? { courseId } : {},
    orderBy: [{ courseId: 'asc' }, { moduleId: 'asc' }, { order: 'asc' }],
    include: { module: { select: { id: true, week: true, title: true } } },
  });
};

export const listAdminChallengeModules = async (courseId: string) => {
  const modules = await prisma.module.findMany({
    where: { courseId },
    orderBy: { week: 'asc' },
    select: { id: true, week: true, title: true },
  });
  return modules;
};

export const createChallenge = async (raw: any) => {
  const data = normalizeAdminChallengeInput(raw);
  assertValidChallengeFields(data, { requireCore: true });
  const moduleRecord = await prisma.module.findUnique({
    where: { id: data.moduleId },
    select: { id: true, courseId: true },
  });
  if (!moduleRecord) throw new AppError(`Module ${data.moduleId} not found.`, 404);

  const duplicateName = await prisma.challenge.findUnique({
    where: { courseId_dashedName: { courseId: moduleRecord.courseId, dashedName: data.dashedName } },
    select: { id: true },
  });
  if (duplicateName) throw new AppError('A challenge with this dashedName already exists in this course.', 409);

  if (data.order === undefined) {
    const last = await prisma.challenge.findFirst({
      where: { moduleId: data.moduleId },
      orderBy: { order: 'desc' },
      select: { order: true },
    });
    data.order = (last?.order ?? -1) + 1;
  } else {
    const conflict = await prisma.challenge.findUnique({
      where: { moduleId_order: { moduleId: data.moduleId, order: data.order } },
      select: { id: true },
    });
    if (conflict) throw new AppError('Another challenge already uses this order in the module.', 409);
  }

  return prisma.challenge.create({
    data: {
      courseId: moduleRecord.courseId,
      moduleId: data.moduleId,
      title: data.title,
      dashedName: data.dashedName,
      challengeType: data.challengeType,
      description: data.description ?? '',
      instructions: data.instructions ?? '',
      seedCode: data.seedCode ?? '',
      solutionCode: data.solutionCode ?? null,
      testCode: data.testCode ?? '',
      hints: data.hints ?? [],
      order: data.order,
      isPublished: data.isPublished ?? true,
    },
    include: { module: { select: { id: true, week: true, title: true } } },
  });
};

export const updateChallenge = async (challengeId: number, raw: any) => {
  const existing = await prisma.challenge.findUnique({ where: { id: challengeId } });
  if (!existing) throw new AppError('Challenge not found.', 404);

  const data = normalizeAdminChallengeInput(raw);
  assertValidChallengeFields(data);

  if (data.moduleId !== undefined && data.moduleId !== existing.moduleId) {
    const moduleRecord = await prisma.module.findUnique({ where: { id: data.moduleId }, select: { id: true } });
    if (!moduleRecord) throw new AppError(`Module ${data.moduleId} not found.`, 404);
  }
  const targetModuleId = data.moduleId ?? existing.moduleId;
  const targetDashedName = data.dashedName ?? existing.dashedName;
  if (targetDashedName !== existing.dashedName) {
    const duplicateName = await prisma.challenge.findUnique({
      where: { courseId_dashedName: { courseId: existing.courseId, dashedName: targetDashedName } },
      select: { id: true },
    });
    if (duplicateName && duplicateName.id !== existing.id) {
      throw new AppError('A challenge with this dashedName already exists in this course.', 409);
    }
  }
  if (data.order !== undefined && (data.order !== existing.order || targetModuleId !== existing.moduleId)) {
    const conflict = await prisma.challenge.findUnique({
      where: { moduleId_order: { moduleId: targetModuleId, order: data.order } },
      select: { id: true },
    });
    if (conflict && conflict.id !== existing.id) {
      throw new AppError('Another challenge already uses this order in the module.', 409);
    }
  }

  return prisma.challenge.update({
    where: { id: challengeId },
    data: {
      moduleId: data.moduleId,
      title: data.title,
      dashedName: data.dashedName,
      challengeType: data.challengeType,
      description: data.description,
      instructions: data.instructions,
      seedCode: data.seedCode,
      solutionCode: data.solutionCode,
      testCode: data.testCode,
      hints: data.hints,
      order: data.order,
      isPublished: data.isPublished,
    },
    include: { module: { select: { id: true, week: true, title: true } } },
  });
};

export const deleteChallenge = async (challengeId: number) => {
  const existing = await prisma.challenge.findUnique({ where: { id: challengeId }, select: { id: true } });
  if (!existing) throw new AppError('Challenge not found.', 404);
  await prisma.challenge.delete({ where: { id: challengeId } });
  return { success: true };
};
