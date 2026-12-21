import prisma from '../lib/prisma';
import {
  SEARCH_LIMITS,
  isValidSearchQuery,
  normalizeSearchQuery,
} from '../lib/searchRules';

export interface SearchResults {
  query: string;
  courses: Array<{ id: string; slug?: string | null; title: string; shortDescription?: string | null; category?: string | null }>;
  paths: Array<{ id: number; slug: string; title: string; description: string }>;
  topics: Array<{ id: number; title: string; week?: number; moduleTitle?: string; courseId?: string; courseSlug?: string | null; courseTitle?: string }>;
  challenges: Array<{ id: number; title: string; challengeType: string; courseId: string; courseTitle?: string }>;
  forum: Array<{ id: number; title: string; createdAt: Date }>;
}

const emptyResults = (query = ''): SearchResults => ({
  query,
  courses: [],
  paths: [],
  topics: [],
  challenges: [],
  forum: [],
});

export const searchAll = async (rawQuery: unknown, db: any = prisma): Promise<SearchResults> => {
  const query = normalizeSearchQuery(rawQuery);
  if (!isValidSearchQuery(query)) return emptyResults(query);

  const contains = { contains: query, mode: 'insensitive' as const };
  const take = SEARCH_LIMITS.perSection;

  const [courses, paths, topics, challenges, forum] = await Promise.all([
    db.course.findMany({
      where: {
        isPublished: true,
        OR: [
          { title: contains },
          { shortTitle: contains },
          { description: contains },
          { shortDescription: contains },
          { tags: { has: query } },
        ],
      },
      select: {
        id: true,
        slug: true,
        title: true,
        shortDescription: true,
        category: { select: { name: true } },
      },
      orderBy: [{ featured: 'desc' }, { createdAt: 'asc' }],
      take,
    }),
    db.learningPath.findMany({
      where: {
        isPublished: true,
        OR: [{ title: contains }, { description: contains }],
      },
      select: { id: true, slug: true, title: true, description: true },
      orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
      take,
    }),
    db.topic.findMany({
      where: {
        OR: [{ title: contains }],
        module: { course: { isPublished: true } },
      },
      select: {
        id: true,
        title: true,
        module: {
          select: {
            week: true,
            title: true,
            course: { select: { id: true, slug: true, title: true } },
          },
        },
      },
      take: 8,
    }),
    db.challenge.findMany({
      where: {
        isPublished: true,
        OR: [{ title: contains }, { description: contains }],
      },
      select: {
        id: true,
        title: true,
        challengeType: true,
        courseId: true,
        course: { select: { title: true } },
      },
      orderBy: [{ courseId: 'asc' }, { order: 'asc' }],
      take,
    }),
    db.discussion.findMany({
      where: {
        isHidden: false,
        OR: [{ title: contains }, { content: contains }],
      },
      select: { id: true, title: true, createdAt: true },
      orderBy: { createdAt: 'desc' },
      take,
    }),
  ]);

  return {
    query,
    courses: courses.map((c: any) => ({
      id: c.id,
      slug: c.slug,
      title: c.title,
      shortDescription: c.shortDescription,
      category: c.category?.name ?? null,
    })),
    paths: paths.map((p: any) => ({
      id: p.id,
      slug: p.slug,
      title: p.title,
      description: p.description,
    })),
    topics: topics.map((t: any) => ({
      id: t.id,
      title: t.title,
      week: t.module?.week,
      moduleTitle: t.module?.title,
      courseId: t.module?.course?.id,
      courseSlug: t.module?.course?.slug ?? null,
      courseTitle: t.module?.course?.title,
    })),
    challenges: challenges.map((c: any) => ({
      id: c.id,
      title: c.title,
      challengeType: c.challengeType,
      courseId: c.courseId,
      courseTitle: c.course?.title,
    })),
    forum: forum.map((f: any) => ({
      id: f.id,
      title: f.title,
      createdAt: f.createdAt,
    })),
  };
};
