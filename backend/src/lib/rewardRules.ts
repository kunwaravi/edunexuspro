/**
 * Pure reward rules shared by quiz and review flows.
 *
 * Extracted so the regression tests can verify award decisions without a
 * database connection. Callers remain responsible for persisting the award
 * transactionally/idempotently.
 */

export interface QuizAwardInput {
  /** True when the user already had a passing QuizResult before this submission. */
  alreadyPassed: boolean;
  score: number;
  week: number;
  currentBadges: string[];
}

export interface QuizAward {
  xp: number;
  badges: string[];
}

/** Compute the XP/badge award for a passing quiz submission. Returns null if no award is due. */
export const computeQuizAward = ({
  alreadyPassed,
  score,
  week,
  currentBadges,
}: QuizAwardInput): QuizAward | null => {
  if (alreadyPassed) return null;

  let xp = 100;
  if (score === 100) xp += 50;

  const badges = [...currentBadges];
  if (score === 100 && !badges.includes('perfect_score')) {
    badges.push('perfect_score');
  }
  if (week === 1 && !badges.includes('week_1_master')) {
    badges.push('week_1_master');
  }

  return { xp, badges };
};

/**
 * XP is awarded only on the transition into APPROVED — never on re-approval of
 * an already-approved assignment/project, and never for REJECTED.
 */
export const shouldAwardApprovalXp = (previousStatus: string, nextStatus: string): boolean => {
  return nextStatus === 'APPROVED' && previousStatus !== 'APPROVED';
};
