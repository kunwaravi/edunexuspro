import prisma from '../lib/prisma';
import {
  computeUtcStreak,
  isSameUtcDay,
  startOfUtcDay,
  utcDayKey,
} from '../lib/practiceRules';
import { awardPointsWithClient } from './pointsService';

/**
 * Daily Coding Challenge + streak tracking (issue #74, fixed in P3-005).
 *
 * - One deterministic practice question per day (rotated by UTC date).
 * - Streak only advances on a CORRECT answer (wrong answers award no points
 *   and must not increment the streak).
 * - Streak semantics (User.streak + User.lastActiveAt):
 *     last active == today (UTC)     → unchanged
 *     last active == yesterday (UTC) → streak + 1
 *     otherwise                      → reset to 1
 * - Bonus XP every 7-day streak milestone.
 */

const BONUS_XP = 50;

const hashString = (s: string): number => {
  let h = 0;
  for (let i = 0; i < s.length; i++) {
    h = (h * 31 + s.charCodeAt(i)) >>> 0;
  }
  return h;
};

/** Backward-compatible alias (tests/imports may reference computeStreak). */
export const computeStreak = (streak: number, lastActiveAt: Date | null, now: Date = new Date()): number =>
  computeUtcStreak(streak, lastActiveAt, now);

export const getDailyChallenge = async (userId: number, now: Date = new Date()) => {
  const [total, user] = await Promise.all([
    prisma.practiceQuestion.count(),
    prisma.user.findUnique({ where: { id: userId }, select: { streak: true, lastActiveAt: true } })
  ]);

  if (total === 0 || !user) return null;

  const date = utcDayKey(now);
  const idx = hashString(date) % total;
  const question = await prisma.practiceQuestion.findFirst({ skip: idx, take: 1 });
  if (!question) return null;

  const streak = computeUtcStreak(user.streak, user.lastActiveAt, now);
  const solvedToday = user.lastActiveAt ? isSameUtcDay(user.lastActiveAt, now) : false;

  const { correctAnswer, explanation, ...safe } = question;
  return {
    date,
    question: safe,
    streak,
    solvedToday,
    bonusOnNextMilestone: (7 - (streak % 7)) % 7
  };
};

const alreadySolvedResponse = (streak: number) => ({
  correct: false,
  alreadySolved: true,
  streak,
  milestone: false,
  bonusXp: 0,
  pointsEarned: 0,
  correctAnswer: '',
  explanation: ''
});

export const submitDailyChallenge = async (
  userId: number,
  answer: string,
  now: Date = new Date()
) => {
  const daily = await getDailyChallenge(userId, now);
  if (!daily) return null;

  if (daily.solvedToday) return alreadySolvedResponse(daily.streak);

  const question = await prisma.practiceQuestion.findUnique({
    where: { id: daily.question.id },
    select: { correctAnswer: true, explanation: true, text: true }
  });
  if (!question) return null;

  const correct = answer.trim() === question.correctAnswer.trim();

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { streak: true, lastActiveAt: true, points: true }
  });
  if (!user) return null;

  const currentStreak = computeUtcStreak(user.streak, user.lastActiveAt, now);

  // Wrong answer: no streak advance, no points, no daily completion — the
  // student can study the explanation and try again.
  if (!correct) {
    return {
      correct: false,
      streak: currentStreak,
      milestone: false,
      bonusXp: 0,
      pointsEarned: 0,
      correctAnswer: question.correctAnswer,
      explanation: question.explanation
    };
  }

  const milestone = currentStreak > 0 && currentStreak % 7 === 0;
  const bonusXp = milestone ? BONUS_XP : 0;
  const pointsEarned = 10 + bonusXp;

  // Atomically claim today's reward. The updateMany WHERE guard means only one
  // concurrent request can win — lastActiveAt must still be before today (UTC).
  const claimed = await prisma.$transaction(async (tx) => {
    const claim = await tx.user.updateMany({
      where: {
        id: userId,
        OR: [
          { lastActiveAt: null },
          { lastActiveAt: { lt: startOfUtcDay(now) } }
        ]
      },
      data: {
        streak: currentStreak,
        lastActiveAt: now,
      }
    });
    if (claim.count === 0) return false;
    await awardPointsWithClient(tx, {
      userId,
      points: pointsEarned,
      sourceType: 'daily_challenge',
      sourceId: utcDayKey(now),
    });
    return true;
  });

  if (!claimed) return alreadySolvedResponse(currentStreak);

  return {
    correct: true,
    streak: currentStreak,
    milestone,
    bonusXp,
    pointsEarned,
    correctAnswer: question.correctAnswer,
    explanation: question.explanation
  };
};
