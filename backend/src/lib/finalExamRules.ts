import { scoreToGrade } from './quizRules';

export interface ExamQuestionLike {
  id: number;
  text: string;
  options: string[];
  correctAnswer: string;
  explanation?: string | null;
}

export interface ExamBreakdownItem {
  questionId: number;
  text: string;
  userAnswer: string | null;
  correctAnswer: string;
  isCorrect: boolean;
  explanation: string | null;
}

export interface GradedFinalExam {
  score: number;
  correctCount: number;
  totalQuestions: number;
  passed: boolean;
  grade: string;
  breakdown: ExamBreakdownItem[];
}

export const isExamTimedOut = (
  startedAt: Date | string,
  timeLimitSec: number,
  now: Date | number = Date.now()
): boolean => {
  const startedMs = typeof startedAt === 'string' ? Date.parse(startedAt) : startedAt.getTime();
  const nowMs = typeof now === 'number' ? now : now.getTime();
  if (!Number.isFinite(startedMs)) return true;
  return nowMs - startedMs > timeLimitSec * 1000;
};

export const gradeFinalExam = (input: {
  questionIds: number[];
  questions: ExamQuestionLike[];
  answers: Record<string, string | number>;
  passPercent: number;
  timedOut?: boolean;
}): GradedFinalExam => {
  const { questionIds, questions, answers, passPercent, timedOut = false } = input;
  const byId = new Map<number, ExamQuestionLike>();
  for (const q of questions) byId.set(Number(q.id), q);

  const validIds = questionIds.map(Number).filter((id) => byId.has(id));
  let correctCount = 0;
  const breakdown: ExamBreakdownItem[] = validIds.map((id) => {
    const q = byId.get(id)!;
    const raw = answers[String(id)] ?? (answers as Record<number, unknown>)[id];
    const userAnswer = raw === undefined || raw === null ? null : String(raw);
    const isCorrect = userAnswer !== null && userAnswer === q.correctAnswer;
    if (isCorrect) correctCount++;
    return {
      questionId: id,
      text: q.text,
      userAnswer,
      correctAnswer: q.correctAnswer,
      isCorrect,
      explanation: q.explanation ?? null,
    };
  });

  const totalQuestions = validIds.length;
  const score = totalQuestions > 0 ? Math.round((correctCount / totalQuestions) * 100) : 0;
  const passed = !timedOut && totalQuestions > 0 && score >= passPercent;

  return {
    score,
    correctCount,
    totalQuestions,
    passed,
    grade: scoreToGrade(score),
    breakdown,
  };
};
