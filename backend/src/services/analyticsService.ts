import prisma from '../lib/prisma';
import {
  buildHeatmap,
  buildTimeseries,
  computeAchievements,
  startOfUtcDay,
  utcDateKey,
  type TimeSeriesEvent,
} from '../lib/analyticsRules';

const daysAgoUtc = (days: number, now: Date = new Date()): Date => {
  const d = startOfUtcDay(now);
  d.setUTCDate(d.getUTCDate() - (days - 1));
  return d;
};

export const getActivityHeatmap = async (userId: number, days = 180, now: Date = new Date()) => {
  const since = daysAgoUtc(days, now);
  const [
    quizzes,
    challenges,
    practice,
    topics,
    workshopSteps,
    exams,
    assignments,
    projects,
    certificates,
    ledger,
  ] = await Promise.all([
    prisma.quizResult.findMany({ where: { userId, createdAt: { gte: since } }, select: { createdAt: true } }),
    prisma.challengeProgress.findMany({ where: { userId, completedAt: { gte: since } }, select: { completedAt: true } }),
    prisma.practiceAttempt.findMany({ where: { userId, createdAt: { gte: since } }, select: { createdAt: true } }),
    prisma.topicProgress.findMany({ where: { userId, updatedAt: { gte: since }, completed: true }, select: { updatedAt: true } }),
    prisma.workshopStepProgress.findMany({ where: { userId, completedAt: { gte: since } }, select: { completedAt: true } }),
    prisma.finalExamAttempt.findMany({ where: { userId, finishedAt: { gte: since, not: null } }, select: { finishedAt: true } }),
    prisma.assignmentSubmission.findMany({ where: { userId, submittedAt: { gte: since } }, select: { submittedAt: true } }),
    prisma.projectSubmission.findMany({ where: { userId, submittedAt: { gte: since } }, select: { submittedAt: true } }),
    prisma.certificateRecord.findMany({ where: { userId, createdAt: { gte: since } }, select: { createdAt: true } }),
    prisma.pointLedger.findMany({ where: { userId, createdAt: { gte: since } }, select: { createdAt: true, points: true } }),
  ]);

  const dates: Date[] = [
    ...quizzes.map((r) => r.createdAt),
    ...challenges.map((r) => r.completedAt),
    ...practice.map((r) => r.createdAt),
    ...topics.map((r) => r.updatedAt),
    ...workshopSteps.map((r) => r.completedAt),
    ...exams.map((r) => r.finishedAt as Date),
    ...assignments.map((r) => r.submittedAt),
    ...projects.map((r) => r.submittedAt),
    ...certificates.map((r) => r.createdAt),
  ];

  const xpByDate: Record<string, number> = {};
  for (const row of ledger) {
    const key = utcDateKey(row.createdAt);
    xpByDate[key] = (xpByDate[key] || 0) + (row.points || 0);
  }

  const heatmap = buildHeatmap(dates, days, now, xpByDate);
  const activeDays = heatmap.filter((d) => d.count > 0).length;
  const totalXp = heatmap.reduce((sum, d) => sum + d.xp, 0);
  return { days: heatmap, activeDays, totalXp };
};

export const getActivityTimeline = async (userId: number, limit = 20) => {
  const take = Math.min(Math.max(1, limit), 100);
  const [
    quizzes,
    exams,
    challenges,
    practice,
    assignments,
    projects,
    certificates,
    workshopSteps,
  ] = await Promise.all([
    prisma.quizResult.findMany({ where: { userId }, orderBy: { createdAt: 'desc' }, take }),
    prisma.finalExamAttempt.findMany({ where: { userId, finishedAt: { not: null } }, orderBy: { finishedAt: 'desc' }, take }),
    prisma.challengeProgress.findMany({
      where: { userId },
      orderBy: { completedAt: 'desc' },
      take,
      include: { challenge: { select: { id: true, title: true, courseId: true } } },
    }),
    prisma.practiceAttempt.findMany({ where: { userId }, orderBy: { createdAt: 'desc' }, take }),
    prisma.assignmentSubmission.findMany({ where: { userId }, orderBy: { submittedAt: 'desc' }, take }),
    prisma.projectSubmission.findMany({ where: { userId }, orderBy: { submittedAt: 'desc' }, take }),
    prisma.certificateRecord.findMany({ where: { userId }, orderBy: { createdAt: 'desc' }, take }),
    prisma.workshopStepProgress.findMany({
      where: { userId },
      orderBy: { completedAt: 'desc' },
      take,
      include: { step: { select: { title: true, topicId: true } } },
    }),
  ]);

  const events: Array<{ type: string; title: string; detail: string; link?: string; date: Date }> = [];
  quizzes.forEach((q) => events.push({
    type: 'quiz',
    title: `Quiz ${q.passed ? 'passed' : 'attempted'} · ${q.courseId}`,
    detail: `Week ${q.week} · ${q.score}%${q.grade ? ` (${q.grade})` : ''}`,
    link: `/course/${encodeURIComponent(q.courseId)}`,
    date: q.createdAt,
  }));
  exams.forEach((e) => events.push({
    type: 'final_exam',
    title: `Final exam ${e.passed ? 'passed' : 'not passed'} · ${e.courseId}`,
    detail: `${e.score}% · ${e.correctCount}/${e.totalQuestions} correct`,
    link: `/course/${encodeURIComponent(e.courseId)}/final-exam`,
    date: e.finishedAt as Date,
  }));
  challenges.forEach((c) => events.push({
    type: 'challenge',
    title: 'Challenge completed',
    detail: c.challenge?.title || `Challenge #${c.challengeId}`,
    link: `/challenges/${c.challengeId}`,
    date: c.completedAt,
  }));
  practice.forEach((p) => events.push({
    type: 'practice',
    title: `Practice attempt · ${p.category}`,
    detail: `${p.score}/${p.totalQuestions}${p.topic ? ` · ${p.topic}` : ''}`,
    link: `/practice/arena?category=${encodeURIComponent(p.category)}`,
    date: p.createdAt,
  }));
  assignments.forEach((a) => events.push({
    type: 'assignment',
    title: `Assignment ${a.status.toLowerCase()} · ${a.courseId}`,
    detail: `Week ${a.weekNumber}${a.marks != null ? ` · Marks ${a.marks}` : ''}`,
    link: `/course/${encodeURIComponent(a.courseId)}`,
    date: a.submittedAt,
  }));
  projects.forEach((p) => events.push({
    type: 'project',
    title: `Project ${p.status.toLowerCase()} · ${p.courseId}`,
    detail: p.title,
    link: `/course/${encodeURIComponent(p.courseId)}`,
    date: p.submittedAt,
  }));
  certificates.forEach((c) => events.push({
    type: 'certificate',
    title: `Certificate ${c.verificationStatus.toLowerCase()}`,
    detail: c.verificationCode,
    link: `/verify?id=${encodeURIComponent(c.verificationCode)}`,
    date: c.createdAt,
  }));
  workshopSteps.forEach((w) => events.push({
    type: 'workshop',
    title: 'Workshop step completed',
    detail: w.step?.title || 'Workshop step',
    link: w.step?.topicId ? `/workshops/${w.step.topicId}` : undefined,
    date: w.completedAt,
  }));

  return events.sort((a, b) => b.date.getTime() - a.date.getTime()).slice(0, take);
};

export const getAchievements = async (userId: number) => {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { badges: true, points: true, streak: true },
  });
  if (!user) return null;

  const [
    quizzesPassed,
    challengesCompleted,
    practiceAttempts,
    finalExamsPassed,
    certificates,
    assignmentsApproved,
    projectsApproved,
    workshopSteps,
    labsCompleted,
  ] = await Promise.all([
    prisma.quizResult.count({ where: { userId, passed: true } }),
    prisma.challengeProgress.count({ where: { userId } }),
    prisma.practiceAttempt.count({ where: { userId } }),
    prisma.finalExamAttempt.count({ where: { userId, passed: true } }),
    prisma.certificateRecord.count({ where: { userId } }),
    prisma.assignmentSubmission.count({ where: { userId, status: 'APPROVED' } }),
    prisma.projectSubmission.count({ where: { userId, status: 'APPROVED' } }),
    prisma.workshopStepProgress.count({ where: { userId } }),
    prisma.topicProgress.count({ where: { userId, completed: true, topic: { kind: 'lab' } } }),
  ]);

  const stats = {
    quizzesPassed,
    challengesCompleted,
    practiceAttempts,
    finalExamsPassed,
    certificates,
    streak: user.streak || 0,
    assignmentsApproved,
    projectsApproved,
    workshopSteps,
    labsCompleted,
  };

  return {
    stats,
    badges: user.badges || [],
    points: user.points || 0,
    achievements: computeAchievements(stats),
  };
};

export const getStudentAnalyticsSummary = async (userId: number) => {
  const [user, quizStats, passedQuizzes, challenges, practice, finalExams, certificates, heatmap] = await Promise.all([
    prisma.user.findUnique({ where: { id: userId }, select: { points: true, streak: true } }),
    prisma.quizResult.aggregate({ where: { userId }, _avg: { score: true }, _count: { _all: true } }),
    prisma.quizResult.count({ where: { userId, passed: true } }),
    prisma.challengeProgress.count({ where: { userId } }),
    prisma.practiceAttempt.count({ where: { userId } }),
    prisma.finalExamAttempt.count({ where: { userId, passed: true } }),
    prisma.certificateRecord.count({ where: { userId } }),
    getActivityHeatmap(userId, 180),
  ]);

  return {
    totalXp: user?.points || 0,
    streak: user?.streak || 0,
    quizAttempts: quizStats._count._all || 0,
    quizzesPassed: passedQuizzes,
    quizAverageScore: Math.round(quizStats._avg.score || 0),
    challengesCompleted: challenges,
    practiceAttempts: practice,
    finalExamsPassed: finalExams,
    certificates,
    activeDays: heatmap.activeDays,
  };
};

const ADMIN_KINDS = ['users', 'payments', 'certificates', 'quizzes', 'finalExams', 'assignments', 'projects'];

export const getAdminTimeseries = async (days = 30, now: Date = new Date()) => {
  const safeDays = Math.min(Math.max(1, Math.floor(days)), 180);
  const since = daysAgoUtc(safeDays, now);
  const [users, payments, certs, quizzes, exams, assignments, projects] = await Promise.all([
    prisma.user.findMany({ where: { createdAt: { gte: since } }, select: { createdAt: true } }),
    prisma.payment.findMany({ where: { status: 'VERIFIED', updatedAt: { gte: since } }, select: { updatedAt: true } }),
    prisma.certificateRecord.findMany({ where: { createdAt: { gte: since } }, select: { createdAt: true } }),
    prisma.quizResult.findMany({ where: { createdAt: { gte: since } }, select: { createdAt: true } }),
    prisma.finalExamAttempt.findMany({ where: { finishedAt: { gte: since, not: null } }, select: { finishedAt: true } }),
    prisma.assignmentSubmission.findMany({ where: { submittedAt: { gte: since } }, select: { submittedAt: true } }),
    prisma.projectSubmission.findMany({ where: { submittedAt: { gte: since } }, select: { submittedAt: true } }),
  ]);

  const events: TimeSeriesEvent[] = [
    ...users.map((u) => ({ date: u.createdAt, kind: 'users' })),
    ...payments.map((p) => ({ date: p.updatedAt, kind: 'payments' })),
    ...certs.map((c) => ({ date: c.createdAt, kind: 'certificates' })),
    ...quizzes.map((q) => ({ date: q.createdAt, kind: 'quizzes' })),
    ...exams.map((e) => ({ date: e.finishedAt as Date, kind: 'finalExams' })),
    ...assignments.map((a) => ({ date: a.submittedAt, kind: 'assignments' })),
    ...projects.map((p) => ({ date: p.submittedAt, kind: 'projects' })),
  ];

  const series = buildTimeseries(events, ADMIN_KINDS, safeDays, now);
  const totals: Record<string, number> = {};
  for (const kind of ADMIN_KINDS) {
    totals[kind] = series.reduce((sum, day) => sum + (day.counts[kind] || 0), 0);
  }
  return { days: safeDays, kinds: ADMIN_KINDS, series, totals };
};
