import prisma from '../lib/prisma';

const RECENT_LIMIT = 5;

/**
 * Student dashboard summary (P2-006). Reads only active learning/assessment
 * records for the authenticated user — after the legacy reset migration old
 * history is gone from these tables, so it cannot reappear on the dashboard.
 */
export const getDashboardSummary = async (userId: number, db: any = prisma) => {
  const [
    progresses,
    quizResults,
    examAttempts,
    assignments,
    projects,
    certificates,
    notifications,
  ] = await Promise.all([
    db.courseProgress.findMany({
      where: { userId },
      orderBy: { updatedAt: 'desc' },
      include: { course: { select: { id: true, title: true, slug: true } } },
    }),
    db.quizResult.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: RECENT_LIMIT,
      include: { course: { select: { id: true, title: true, slug: true } } },
    }),
    db.finalExamAttempt.findMany({
      where: { userId, finishedAt: { not: null } },
      orderBy: { createdAt: 'desc' },
      take: RECENT_LIMIT,
      include: { course: { select: { id: true, title: true, slug: true } } },
    }),
    db.assignmentSubmission.findMany({
      where: { userId },
      orderBy: { submittedAt: 'desc' },
      take: RECENT_LIMIT,
    }),
    db.projectSubmission.findMany({
      where: { userId },
      orderBy: { submittedAt: 'desc' },
      take: RECENT_LIMIT,
    }),
    db.certificateRecord.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: RECENT_LIMIT,
    }),
    db.notification.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: RECENT_LIMIT,
    }),
  ]);

  const activeProgress = progresses.find((p: any) => !p.completed && (p.progress > 0 || p.weekCompleted > 0))
    || progresses.find((p: any) => !p.completed)
    || null;

  // Resolve course titles for records without a Course relation (assignments/projects/certs).
  const knownCourses = new Map<string, { title: string; slug?: string | null }>();
  for (const p of progresses) {
    if (p.course) knownCourses.set(p.courseId, { title: p.course.title, slug: p.course.slug });
  }
  for (const q of quizResults) {
    if (q.course) knownCourses.set(q.courseId, { title: q.course.title, slug: q.course.slug });
  }
  for (const e of examAttempts) {
    if (e.course) knownCourses.set(e.courseId, { title: e.course.title, slug: e.course.slug });
  }

  const missingCourseIds = [
    ...new Set([
      ...assignments.map((a: any) => a.courseId),
      ...projects.map((p: any) => p.courseId),
      ...certificates.map((c: any) => c.courseId).filter(Boolean),
    ]),
  ].filter((id) => !knownCourses.has(id));

  if (missingCourseIds.length > 0) {
    const extra = await db.course.findMany({
      where: { id: { in: missingCourseIds } },
      select: { id: true, title: true, slug: true },
    });
    for (const c of extra) knownCourses.set(c.id, { title: c.title, slug: c.slug });
  }

  const courseTitle = (id: string | null | undefined) => (id ? knownCourses.get(id)?.title || id : null);

  return {
    continueLearning: activeProgress
      ? {
          courseId: activeProgress.courseId,
          courseTitle: activeProgress.course?.title || activeProgress.courseId,
          courseSlug: activeProgress.course?.slug || null,
          weekCompleted: activeProgress.weekCompleted,
          progress: activeProgress.progress,
          completed: activeProgress.completed,
          updatedAt: activeProgress.updatedAt,
        }
      : null,
    activeCourseCount: progresses.filter((p: any) => !p.completed).length,
    completedCourseCount: progresses.filter((p: any) => p.completed).length,
    recentQuizzes: quizResults.map((q: any) => ({
      id: q.id,
      courseId: q.courseId,
      courseTitle: q.course?.title || courseTitle(q.courseId),
      courseSlug: q.course?.slug || null,
      week: q.week,
      score: q.score,
      grade: q.grade,
      passed: q.passed,
      totalQuestions: q.totalQuestions,
      createdAt: q.createdAt,
    })),
    recentFinalExams: examAttempts.map((e: any) => ({
      id: e.id,
      courseId: e.courseId,
      courseTitle: e.course?.title || courseTitle(e.courseId),
      courseSlug: e.course?.slug || null,
      score: e.score,
      correctCount: e.correctCount,
      totalQuestions: e.totalQuestions,
      passed: e.passed,
      createdAt: e.createdAt,
      finishedAt: e.finishedAt,
    })),
    recentAssignments: assignments.map((a: any) => ({
      id: a.id,
      courseId: a.courseId,
      courseTitle: courseTitle(a.courseId),
      weekNumber: a.weekNumber,
      fileName: a.fileName,
      status: a.status,
      feedback: a.feedback,
      submittedAt: a.submittedAt,
    })),
    recentProjects: projects.map((p: any) => ({
      id: p.id,
      courseId: p.courseId,
      courseTitle: courseTitle(p.courseId),
      title: p.title,
      status: p.status,
      feedback: p.feedback,
      submittedAt: p.submittedAt,
    })),
    certificates: certificates.map((c: any) => ({
      id: c.id,
      courseId: c.courseId,
      certificateType: c.certificateType,
      courseTitle: courseTitle(c.courseId) || (c.certificateType === 'INTERNSHIP' ? 'Internship Certificate' : c.courseId),
      credentialId: c.verificationCode,
      verificationStatus: c.verificationStatus,
      verifiedAt: c.verifiedAt,
      createdAt: c.createdAt,
    })),
    notifications: notifications.map((n: any) => ({
      id: n.id,
      type: n.type,
      title: n.title,
      message: n.message,
      link: n.link,
      readAt: n.readAt,
      createdAt: n.createdAt,
    })),
  };
};
