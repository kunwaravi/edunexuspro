/** Pure quiz helpers (P2-004): option shuffling and grade mapping. */

export type Rng = () => number;

/** Fisher-Yates shuffle returning a new array; injected rng keeps tests deterministic. */
export const shuffleOptions = <T>(options: T[], rng: Rng = Math.random): T[] => {
  const copy = [...options];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
};

/** Map a 0-100 quiz score to a letter grade. Pass threshold remains 60 (D). */
export const scoreToGrade = (score: number): string => {
  if (score >= 90) return 'A';
  if (score >= 80) return 'B';
  if (score >= 70) return 'C';
  if (score >= 60) return 'D';
  return 'F';
};
