/**
 * Query scoping for the forum list endpoint.
 *
 * Free-learning model: courses and their discussions are free learning
 * material for every authenticated learner, so omitting `courseId` lists all
 * threads (general + course-scoped). An explicit `courseId` filters to that
 * course and `search` is combined with AND so filters cannot overwrite each
 * other. Route still requires authentication.
 */

export interface ForumListScopeInput {
  isAdmin?: boolean;
  courseId?: string;
  search?: string;
  enrolledCourseIds?: string[];
}

export const buildForumListWhere = ({
  courseId,
  search,
}: ForumListScopeInput): Record<string, unknown> => {
  const where: Record<string, unknown> = {};
  const andClauses: Record<string, unknown>[] = [];

  if (courseId) {
    where.courseId = courseId;
  }

  if (search) {
    andClauses.push({
      OR: [
        { title: { contains: search, mode: 'insensitive' } },
        { content: { contains: search, mode: 'insensitive' } },
      ],
    });
  }

  if (andClauses.length > 0) {
    where.AND = andClauses;
  }

  return where;
};
