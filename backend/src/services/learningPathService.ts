import prisma from '../lib/prisma';
import { AppError } from '../middleware/errorHandler';
import { slugify, type LearningPathInput } from '../lib/learningPathRules';

const COURSE_CARD_SELECT = {
  id: true,
  slug: true,
  title: true,
  shortTitle: true,
  shortDescription: true,
  description: true,
  difficulty: true,
  duration: true,
  thumbnail: true,
  banner: true,
  certificateAvailable: true,
  tags: true,
  comingSoon: true,
  category: { select: { slug: true, name: true } },
  _count: { select: { modules: true } },
} as const;

const PATH_INCLUDE = {
  courses: {
    orderBy: { order: 'asc' as const },
    include: { course: { select: COURSE_CARD_SELECT } },
  },
} as const;

const shapePath = (path: any) => ({
  ...path,
  courses: (path.courses || []).map((link: any) => ({
    order: link.order,
    course: {
      ...link.course,
      moduleCount: link.course?._count?.modules ?? 0,
      _count: undefined,
    },
  })),
});

export const listPublicLearningPaths = async () => {
  const paths = await prisma.learningPath.findMany({
    where: { isPublished: true },
    orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
    include: PATH_INCLUDE,
  });
  return paths.map(shapePath);
};

export const getPublicLearningPathBySlug = async (slug: string) => {
  const path = await prisma.learningPath.findFirst({
    where: { slug, isPublished: true },
    include: PATH_INCLUDE,
  });
  return path ? shapePath(path) : null;
};

export const adminListLearningPaths = async () => {
  const paths = await prisma.learningPath.findMany({
    orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
    include: PATH_INCLUDE,
  });
  return paths.map(shapePath);
};

export const createLearningPath = async (input: LearningPathInput) => {
  const title = (input.title || '').trim();
  const slug = slugify(input.slug || title);
  if (!title || !slug) throw new AppError('title and slug are required.', 400);

  const existing = await prisma.learningPath.findUnique({ where: { slug } });
  if (existing) throw new AppError(`Learning path slug "${slug}" already exists.`, 409);

  const path = await prisma.learningPath.create({
    data: {
      slug,
      title,
      description: (input.description || '').trim(),
      level: input.level ?? null,
      duration: input.duration ?? null,
      isPublished: input.isPublished ?? true,
      sortOrder: input.sortOrder ?? 0,
    },
    include: PATH_INCLUDE,
  });
  return shapePath(path);
};

export const updateLearningPath = async (id: number, input: LearningPathInput) => {
  const existing = await prisma.learningPath.findUnique({ where: { id } });
  if (!existing) throw new AppError(`Learning path ${id} not found.`, 404);

  const data: Record<string, unknown> = {};
  if (input.title !== undefined) {
    const title = input.title.trim();
    if (!title) throw new AppError('title cannot be empty.', 400);
    data.title = title;
  }
  if (input.slug !== undefined) {
    const slug = slugify(input.slug);
    if (!slug) throw new AppError('slug cannot be empty.', 400);
    if (slug !== existing.slug) {
      const conflict = await prisma.learningPath.findUnique({ where: { slug } });
      if (conflict) throw new AppError(`Learning path slug "${slug}" already exists.`, 409);
    }
    data.slug = slug;
  }
  if (input.description !== undefined) data.description = input.description.trim();
  if (input.level !== undefined) data.level = input.level;
  if (input.duration !== undefined) data.duration = input.duration;
  if (input.isPublished !== undefined) data.isPublished = input.isPublished;
  if (input.sortOrder !== undefined) data.sortOrder = input.sortOrder;

  const path = await prisma.learningPath.update({
    where: { id },
    data,
    include: PATH_INCLUDE,
  });
  return shapePath(path);
};

export const deleteLearningPath = async (id: number) => {
  const existing = await prisma.learningPath.findUnique({ where: { id }, select: { id: true } });
  if (!existing) throw new AppError(`Learning path ${id} not found.`, 404);
  await prisma.learningPath.delete({ where: { id } });
  return { success: true };
};

export const addCourseToLearningPath = async (pathId: number, courseId: string) => {
  const [path, course] = await Promise.all([
    prisma.learningPath.findUnique({ where: { id: pathId }, include: { courses: true } }),
    prisma.course.findUnique({ where: { id: courseId }, select: { id: true } }),
  ]);
  if (!path) throw new AppError(`Learning path ${pathId} not found.`, 404);
  if (!course) throw new AppError(`Course ${courseId} not found.`, 404);
  if (path.courses.some((c) => c.courseId === courseId)) {
    throw new AppError('Course is already in this learning path.', 409);
  }
  const nextOrder = path.courses.reduce((max, c) => Math.max(max, c.order), 0) + 1;
  await prisma.learningPathCourse.create({
    data: { pathId, courseId, order: nextOrder },
  });
  return getAdminLearningPathById(pathId);
};

export const removeCourseFromLearningPath = async (pathId: number, courseId: string) => {
  const deleted = await prisma.learningPathCourse.deleteMany({
    where: { pathId, courseId },
  });
  if (deleted.count === 0) throw new AppError('Course is not in this learning path.', 404);
  return getAdminLearningPathById(pathId);
};

export const reorderLearningPathCourses = async (pathId: number, orderedCourseIds: string[]) => {
  const path = await prisma.learningPath.findUnique({ where: { id: pathId } });
  if (!path) throw new AppError(`Learning path ${pathId} not found.`, 404);

  await prisma.$transaction(async (tx) => {
    await tx.learningPathCourse.deleteMany({ where: { pathId } });
    if (orderedCourseIds.length > 0) {
      await tx.learningPathCourse.createMany({
        data: orderedCourseIds.map((courseId, idx) => ({ pathId, courseId, order: idx + 1 })),
      });
    }
  });
  return getAdminLearningPathById(pathId);
};

export const getAdminLearningPathById = async (id: number) => {
  const path = await prisma.learningPath.findUnique({ where: { id }, include: PATH_INCLUDE });
  if (!path) throw new AppError(`Learning path ${id} not found.`, 404);
  return shapePath(path);
};
