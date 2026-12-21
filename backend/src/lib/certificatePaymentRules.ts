/** Pure helpers for certificate-only payment orders (P5-001). */

export const CERTIFICATE_PAYMENT_PURPOSE = 'CERTIFICATE';
export const LEGACY_COURSE_PAYMENT_PURPOSE = 'COURSE';

export const PAYMENT_ACTIVE_STATUSES_FOR_CERTIFICATE = ['PENDING', 'PENDING_VERIFICATION', 'VERIFIED'] as const;

/** Certificate fee comes from Course.certificateFee, falling back to legacy price. */
export const getCertificateFee = (course: { certificateFee?: number | null; price?: number | null } | null | undefined): number => {
  if (!course) return 0;
  if (typeof course.certificateFee === 'number' && Number.isFinite(course.certificateFee) && course.certificateFee > 0) {
    return Math.floor(course.certificateFee);
  }
  if (typeof course.price === 'number' && Number.isFinite(course.price) && course.price > 0) {
    return Math.floor(course.price);
  }
  return 0;
};

export const isCertificatePayment = (payment: { purpose?: string | null } | null | undefined): boolean =>
  payment?.purpose === CERTIFICATE_PAYMENT_PURPOSE;

export const legacyPaymentRejection = (purpose?: string | null): string | null =>
  purpose === CERTIFICATE_PAYMENT_PURPOSE
    ? null
    : 'Legacy course payment orders are not valid for certificate issuance. Only certificate-only payments can be verified.';
