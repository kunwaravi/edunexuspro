/** Pure practice-arena rules (P3-005): UTC day/streak + grading. */

export const utcDayKey = (date: Date = new Date()): string => date.toISOString().slice(0, 10);

export const startOfUtcDay = (date: Date): Date =>
  new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));

export const isSameUtcDay = (a: Date, b: Date): boolean => utcDayKey(a) === utcDayKey(b);

/**
 * Streak that applies for `now` given stored streak + last active date.
 * Same UTC day → keep streak; yesterday → streak + 1; otherwise → 1.
 */
export const computeUtcStreak = (
  streak: number,
  lastActiveAt: Date | null,
  now: Date = new Date()
): number => {
  if (!lastActiveAt) return 1;
  const today = startOfUtcDay(now);
  const last = startOfUtcDay(lastActiveAt);
  if (isSameUtcDay(last, today)) return Math.max(streak, 1);
  const yesterday = new Date(today);
  yesterday.setUTCDate(today.getUTCDate() - 1);
  if (isSameUtcDay(last, yesterday)) return streak + 1;
  return 1;
};

export interface PracticeQuestionLike {
  id: number;
  text: string;
  topic: string;
  difficulty: string;
  correctAnswer: string;
  explanation?: string | null;
}

export interface PracticeBreakdownItem {
  questionId: number;
  text: string;
  topic: string;
  difficulty: string;
  userAnswer: string;
  correctAnswer: string;
  explanation: string | null;
  isCorrect: boolean;
}

export interface GradedPractice {
  correctCount: number;
  totalQuestions: number;
  accuracy: number;
  breakdown: PracticeBreakdownItem[];
}

export const gradePracticeQuestions = (
  questions: PracticeQuestionLike[],
  answers: Record<string | number, string>
): GradedPractice => {
  let correctCount = 0;
  const breakdown = questions.map((q) => {
    const raw = answers[q.id] ?? answers[String(q.id)] ?? '';
    const userAnswer = String(raw);
    const isCorrect = userAnswer.trim() === q.correctAnswer.trim();
    if (isCorrect) correctCount++;
    return {
      questionId: q.id,
      text: q.text,
      topic: q.topic,
      difficulty: q.difficulty,
      userAnswer,
      correctAnswer: q.correctAnswer,
      explanation: q.explanation ?? null,
      isCorrect,
    };
  });
  const totalQuestions = questions.length;
  const accuracy = totalQuestions > 0 ? Math.round((correctCount / totalQuestions) * 100) : 0;
  return { correctCount, totalQuestions, accuracy, breakdown };
};
