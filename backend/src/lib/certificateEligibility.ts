/**
 * Pure certificate eligibility rules (P2-008).
 *
 * Eligibility is strictly learning/assessment based — payment is NOT an input
 * here. The certificate-only payment flow (Phase 5) sits after eligibility.
 */
export interface EligibilityInput {
  /** Number of modules in the course (0 = course has no modules configured). */
  moduleCount: number;
  /** Number of modules whose quiz the student has passed. */
  passedModuleCount: number;
  /** Legacy CourseProgress.completed flag (used only when moduleCount is 0). */
  courseProgressCompleted: boolean;
  /** True when the course requires a final exam pass. */
  requireFinalExam: boolean;
  /** True when the student has at least one passed final exam attempt. */
  finalExamPassed: boolean;
}

export interface EligibilityResult {
  eligible: boolean;
  courseCompleted: boolean;
  quizzesPassed: boolean;
  finalExamRequired: boolean;
  finalExamPassed: boolean;
  missing: string[];
}

export const evaluateCertificateEligibility = (input: EligibilityInput): EligibilityResult => {
  const {
    moduleCount,
    passedModuleCount,
    courseProgressCompleted,
    requireFinalExam,
    finalExamPassed,
  } = input;

  const courseCompleted =
    moduleCount === 0 ? courseProgressCompleted : passedModuleCount >= moduleCount;
  const quizzesPassed = courseCompleted;
  const finalExamSatisfied = !requireFinalExam || finalExamPassed;

  const missing: string[] = [];
  if (!courseCompleted) {
    missing.push(
      moduleCount === 0
        ? 'Complete the course modules.'
        : `Complete and pass all ${moduleCount} module quizzes (${passedModuleCount}/${moduleCount} passed).`
    );
  }
  if (requireFinalExam && !finalExamPassed) {
    missing.push('Pass the final exam.');
  }

  return {
    eligible: missing.length === 0,
    courseCompleted,
    quizzesPassed,
    finalExamRequired: requireFinalExam,
    finalExamPassed,
    missing,
  };
};
