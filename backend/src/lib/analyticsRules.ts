/** Pure analytics/achievement rules (P4-007). */

export const utcDateKey = (date: Date): string => date.toISOString().slice(0, 10);

export const startOfUtcDay = (date: Date): Date =>
  new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));

export interface HeatmapDay {
  date: string;
  count: number;
  xp: number;
}

/** Build a continuous UTC daily heatmap for the last `days` days (oldest first). */
export const buildHeatmap = (
  eventDates: Date[],
  days = 180,
  now: Date = new Date(),
  xpByDate: Record<string, number> = {}
): HeatmapDay[] => {
  const safeDays = Math.min(Math.max(1, Math.floor(days)), 400);
  const counts = new Map<string, number>();
  for (const d of eventDates) {
    const key = utcDateKey(d);
    counts.set(key, (counts.get(key) || 0) + 1);
  }
  const today = startOfUtcDay(now);
  const out: HeatmapDay[] = [];
  for (let i = safeDays - 1; i >= 0; i--) {
    const date = new Date(today);
    date.setUTCDate(today.getUTCDate() - i);
    const key = utcDateKey(date);
    out.push({ date: key, count: counts.get(key) || 0, xp: xpByDate[key] || 0 });
  }
  return out;
};

export interface AchievementStats {
  quizzesPassed: number;
  challengesCompleted: number;
  practiceAttempts: number;
  finalExamsPassed: number;
  certificates: number;
  streak: number;
  assignmentsApproved: number;
  projectsApproved: number;
  workshopSteps: number;
  labsCompleted: number;
}

export interface AchievementDef {
  id: string;
  title: string;
  description: string;
  target: number;
  current: number;
  earned: boolean;
}

const ACHIEVEMENT_RULES: Array<{
  id: string;
  title: string;
  description: string;
  stat: keyof AchievementStats;
  target: number;
}> = [
  { id: 'first_quiz', title: 'First Quiz Passed', description: 'Pass your first chapter or topic quiz.', stat: 'quizzesPassed', target: 1 },
  { id: 'quiz_10', title: 'Quiz Explorer', description: 'Pass 10 quizzes across your courses.', stat: 'quizzesPassed', target: 10 },
  { id: 'first_challenge', title: 'First Challenge', description: 'Solve your first coding challenge.', stat: 'challengesCompleted', target: 1 },
  { id: 'challenge_10', title: 'Challenge Champion', description: 'Complete 10 coding challenges.', stat: 'challengesCompleted', target: 10 },
  { id: 'practice_10', title: 'Practice Regular', description: 'Complete 10 practice arena attempts.', stat: 'practiceAttempts', target: 10 },
  { id: 'streak_7', title: '7-Day Streak', description: 'Maintain a 7-day learning streak.', stat: 'streak', target: 7 },
  { id: 'final_exam', title: 'Final Exam Cleared', description: 'Pass a course final exam.', stat: 'finalExamsPassed', target: 1 },
  { id: 'assignment_1', title: 'Assignment Approved', description: 'Get an assignment approved by a reviewer.', stat: 'assignmentsApproved', target: 1 },
  { id: 'project_1', title: 'Project Approved', description: 'Get your final project approved.', stat: 'projectsApproved', target: 1 },
  { id: 'workshop_3', title: 'Workshop Builder', description: 'Complete 3 guided workshop steps.', stat: 'workshopSteps', target: 3 },
  { id: 'lab_1', title: 'Lab Finisher', description: 'Complete a hands-on lab.', stat: 'labsCompleted', target: 1 },
  { id: 'certified', title: 'Certified Learner', description: 'Earn a certificate.', stat: 'certificates', target: 1 },
];

export const computeAchievements = (stats: AchievementStats): AchievementDef[] => {
  return ACHIEVEMENT_RULES.map((rule) => {
    const current = Number(stats[rule.stat] || 0);
    return {
      id: rule.id,
      title: rule.title,
      description: rule.description,
      target: rule.target,
      current: Math.min(current, rule.target),
      earned: current >= rule.target,
    };
  });
};

export interface TimeSeriesEvent {
  date: Date;
  kind: string;
}

export interface TimeSeriesDay {
  date: string;
  counts: Record<string, number>;
  total: number;
}

/** Aggregate dated events into a continuous UTC daily series. */
export const buildTimeseries = (
  events: TimeSeriesEvent[],
  kinds: string[],
  days = 30,
  now: Date = new Date()
): TimeSeriesDay[] => {
  const safeDays = Math.min(Math.max(1, Math.floor(days)), 400);
  const byDate = new Map<string, Record<string, number>>();
  for (const e of events) {
    const key = utcDateKey(e.date);
    if (!byDate.has(key)) byDate.set(key, {});
    const bucket = byDate.get(key)!;
    bucket[e.kind] = (bucket[e.kind] || 0) + 1;
  }
  const today = startOfUtcDay(now);
  const out: TimeSeriesDay[] = [];
  for (let i = safeDays - 1; i >= 0; i--) {
    const date = new Date(today);
    date.setUTCDate(today.getUTCDate() - i);
    const key = utcDateKey(date);
    const raw = byDate.get(key) || {};
    const counts: Record<string, number> = {};
    let total = 0;
    for (const kind of kinds) {
      counts[kind] = raw[kind] || 0;
      total += counts[kind];
    }
    out.push({ date: key, counts, total });
  }
  return out;
};
