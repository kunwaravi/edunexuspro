/**
 * Payment state-machine guards.
 *
 * Lifecycle: INITIATED → PENDING (student submits proof) → VERIFIED | FAILED
 * (admin decision). Transitions are monotonic: an already-submitted, verified,
 * failed or legacy-success payment must never regress to PENDING or VERIFIED.
 */

export const PAYMENT_VERIFY_ALLOWED_STATUSES = [
  'INITIATED',
  'PENDING',
  'PENDING_VERIFICATION',
] as const;

/** Only a fresh INITIATED order may receive student payment proof. */
export const canSubmitPaymentProof = (status: string): boolean => status === 'INITIATED';

/** Human-readable reason why proof submission is rejected, or null if allowed. */
export const getProofSubmissionRejection = (status: string): string | null => {
  if (canSubmitPaymentProof(status)) return null;
  if (status === 'PENDING' || status === 'PENDING_VERIFICATION') {
    return 'Payment proof already submitted and is pending admin verification. Please wait.';
  }
  if (status === 'VERIFIED' || status === 'SUCCESS') {
    return 'Payment is already verified.';
  }
  if (status === 'FAILED') {
    return 'This payment was marked failed and cannot be resubmitted. Please create a new order.';
  }
  return 'This payment can no longer be submitted for verification.';
};

/** Admin may verify INITIATED (legacy), PENDING or legacy PENDING_VERIFICATION rows only. */
export const canAdminVerifyPayment = (status: string): boolean => {
  return (PAYMENT_VERIFY_ALLOWED_STATUSES as readonly string[]).includes(status);
};

export const getAdminVerifyRejection = (status: string): string | null => {
  if (canAdminVerifyPayment(status)) return null;
  if (status === 'VERIFIED' || status === 'SUCCESS') return 'Payment is already verified';
  if (status === 'FAILED') return 'Cannot verify a failed payment.';
  return 'Payment cannot be verified from its current status.';
};
