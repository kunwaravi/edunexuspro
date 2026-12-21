import prisma from '../lib/prisma';
import crypto from 'crypto';
import { getReferralStats } from './authService';
import { syncEnrollmentFromVerifiedPayment } from './enrollmentService';
import { notify } from './notificationService';
import { getCertificateEligibility } from './eligibilityService';
import { CertificateService } from './certificateService';
import { logger } from '../lib/logger';
import { CERTIFICATE_PAYMENT_PURPOSE, getCertificateFee, legacyPaymentRejection } from '../lib/certificatePaymentRules';
import {
  canSubmitPaymentProof,
  getProofSubmissionRejection,
  canAdminVerifyPayment,
  getAdminVerifyRejection,
} from '../lib/paymentState';
import {
  claimCoupon,
  consumeCouponForPayment,
  CouponUnavailableError,
  quoteCoupon,
  releaseCouponForPayment,
  releaseStaleReservations,
} from './couponService';

export const getAllPayments = async () => {
  return await prisma.payment.findMany({
    include: {
      user: {
        select: {
          id: true,
          name: true,
          email: true
        }
      }
    },
    orderBy: {
      createdAt: 'desc'
    }
  });
};

// A payment is considered "paid" only when Admin has manually verified it
export const getPaymentStatus = async (userId: number, courseId: string) => {
  const payment = await prisma.payment.findFirst({
    where: {
      userId,
      courseId,
      purpose: CERTIFICATE_PAYMENT_PURPOSE,
      status: 'VERIFIED'
    }
  });
  return payment;
};

// Latest row still awaiting admin action (PENDING or legacy PENDING_VERIFICATION).
// Used by the /pay page to resume the "awaiting verification" state after a refresh.
export const getPendingPaymentStatus = async (userId: number, courseId: string) => {
  return await prisma.payment.findFirst({
    where: {
      userId,
      courseId,
      purpose: CERTIFICATE_PAYMENT_PURPOSE,
      status: { in: ['PENDING', 'PENDING_VERIFICATION'] }
    },
    orderBy: { createdAt: 'desc' }
  });
};

/**
 * NOTE (master task §24/§27): `amount` is part of the route contract but is
 * deliberately NOT read — the price is re-derived below from the course row in
 * the database. A client-supplied amount must never be trusted; tsc flags this
 * parameter as unused, and "fixing" that by actually charging `amount` would
 * let a caller name their own price. Behaviour unchanged.
 */
export const createOrder = async (userId: number, courseId: string, amount: number, couponCode?: string) => {
  // Fetch course details to get the actual certificate fee.
  const course = await prisma.course.findUnique({
    where: { id: courseId }
  });
  if (!course || !course.isPublished) {
    return { error: 'Course not found.', status: 404 };
  }

  // P5-001: payment never unlocks learning. A certificate order can only be
  // created AFTER learning + quiz + final-exam eligibility is satisfied.
  const eligibility = await getCertificateEligibility(userId, courseId);
  if (!eligibility.eligible) {
    return {
      error: `Certificate eligibility not met: ${eligibility.missing.join(' ')}`,
      status: 403,
    };
  }

  const existingPayment = await prisma.payment.findFirst({
    where: {
      userId,
      courseId,
      purpose: CERTIFICATE_PAYMENT_PURPOSE,
      status: { in: ['VERIFIED', 'PENDING', 'PENDING_VERIFICATION'] },
    },
  });

  if (existingPayment?.status === 'VERIFIED') {
    return { error: 'Certificate payment is already verified for this course.', status: 400 };
  }
  if (existingPayment?.status === 'PENDING' || existingPayment?.status === 'PENDING_VERIFICATION') {
    return { error: 'Payment proof already submitted and is pending admin verification. Please wait.', status: 400 };
  }

  const basePrice = getCertificateFee(course);

  // Fetch user's referral code and calculate referral count
  const user = await prisma.user.findUnique({
    where: { id: userId }
  });

  let referralDiscount = 0;
  let referralCount = 0;
  if (user && user.referralCode) {
    const stats = await getReferralStats(user.referralCode);
    referralCount = stats.referralCount;
    if (stats.referralSuccess) {
      // BUSINESS (#68): cap referral discount at 50% — 100% free was a
      // money-loss exploit via fake-referral signups.
      referralDiscount = 0.5;
    }
  }

  // Coupon quote. Database coupons (Diwali) are globally limited and are
  // claimed atomically inside the payment transaction below. Legacy hardcoded
  // coupons keep their previous behaviour.
  let couponQuote: Awaited<ReturnType<typeof quoteCoupon>> | null = null;
  if (couponCode) {
    // Release coupons abandoned in INITIATED checkouts > 24h ago before
    // deciding whether this code is still available.
    await releaseStaleReservations();
    couponQuote = await quoteCoupon(userId, courseId, couponCode);

    // An inactive/expired/used database coupon is a hard error: the student
    // must never pay full price while believing a discount was applied.
    if (!couponQuote.valid && couponQuote.globallyLimited) {
      return { error: couponQuote.message || 'This coupon is not available.', status: 400 };
    }
  }

  const couponApplied = !!couponQuote?.valid && couponQuote.couponApplied;
  const couponRupees = couponQuote?.valid ? couponQuote.couponDiscountAmount : 0;
  const referralRupees = couponQuote?.referralDiscountAmount ?? Math.round(basePrice * referralDiscount);
  const discountRupees = Math.max(referralRupees, couponApplied ? couponRupees : 0);
  const finalDiscount = basePrice > 0 ? discountRupees / basePrice : 0;
  // Clamp so a ≥100% discount can never produce a zero/negative amount that a
  // later auto-VERIFY check could treat as "paid".
  const finalAmount = Math.max(0, basePrice - discountRupees);

  // Payment state machine (#100): INITIATED → PENDING → VERIFIED / FAILED.
  // SECURITY: EVERY order starts INITIATED — even a ₹0 order requires manual
  // admin verification. No coupon/discount path may auto-VERIFY payment.
  const status = 'INITIATED';

  try {
    const payment = await prisma.$transaction(async (tx) => {
      const created = await tx.payment.create({
        data: {
          userId,
          courseId,
          amount: finalAmount,
          status,
          purpose: CERTIFICATE_PAYMENT_PURPOSE,
          eligibilitySnapshot: eligibility as any,
          couponCode: couponApplied ? couponQuote!.code : null,
          discountAmount: discountRupees,
        }
      });

      // Claim last, in the same transaction: if another checkout already used
      // the code, this throws and the Payment row above is rolled back.
      if (couponApplied && couponQuote?.coupon) {
        await claimCoupon(
          tx,
          couponQuote.coupon.id,
          couponQuote.coupon.maxRedemptions,
          userId,
          created.id
        );
      }

      return created;
    });

    return {
      orderId: payment.id,
      amount: payment.amount,
      courseId: payment.courseId,
      discountApplied: finalDiscount * 100,
      referralCount,
      isFree: finalAmount === 0
    };
  } catch (error) {
    if (error instanceof CouponUnavailableError) {
      return { error: error.message, status: 400 };
    }
    throw error;
  }
};

// Student submits payment proof — sets status to PENDING for admin review, or VERIFIED if free.
// SECURITY (#100): the old "cryptographic signature" was mock theater — the client simply echoed an HMAC
// the server had handed it, so it gated nothing. The real gates are (1) ownership: the authenticated
// submitter must own the order (IDOR fix) and (2) manual admin verification.
export const submitPaymentForVerification = async (
  orderId: string,
  userId: number,
  gatewayReference?: string
) => {
  const payment = await prisma.payment.findUnique({
    where: { id: orderId }
  });

  if (!payment) return { error: 'Order not found', status: 404 };

  if (payment.userId !== userId) {
    return { error: 'This payment order does not belong to your account.', status: 403 };
  }

  const legacyError = legacyPaymentRejection(payment.purpose);
  if (legacyError) {
    return { error: legacyError, status: 400 };
  }

  // SECURITY: monotonic state machine. Only a fresh INITIATED order may move to
  // PENDING; re-submitting must never regress VERIFIED/FAILED/PENDING or
  // overwrite an existing proof reference.
  if (!canSubmitPaymentProof(payment.status)) {
    return { error: getProofSubmissionRejection(payment.status), status: 400 };
  }

  // SECURITY: always route to admin verification — even ₹0 (fully-discounted)
  // orders require manual approval. No order may auto-VERIFY on submit.
  const newStatus = 'PENDING';
  const updatedPayment = await prisma.payment.updateMany({
    where: { id: orderId, userId, status: 'INITIATED' },
    data: {
      status: newStatus,
      reference: gatewayReference || `UPI_REF_${crypto.randomBytes(6).toString('hex').toUpperCase()}`
    }
  });

  if (updatedPayment.count !== 1) {
    return { error: 'Payment status changed while submitting. Please refresh and try again.', status: 409 };
  }

  const fresh = await prisma.payment.findUnique({ where: { id: orderId } });
  return { success: true, payment: fresh };
};

// Admin manually verifies and approves a payment — unlocks certificate for student
// TASK 4: the VERIFIED transition also activates the student's Enrollment
// (access record), so premium learning unlocks together with the certificate.
// Idempotent: enrollment upsert keys on [userId, courseId]. Payment remains the
// financial/audit record and is never replaced by enrollment.
export const adminVerifyPayment = async (paymentId: string) => {
  const payment = await prisma.payment.findUnique({
    where: { id: paymentId }
  });

  if (!payment) return { error: 'Payment not found', status: 404 };

  // P5-001: only certificate-purpose orders are verifiable; legacy course
  // payments must never unlock a new certificate.
  const legacyError = legacyPaymentRejection(payment.purpose);
  if (legacyError) {
    return { error: legacyError, status: 400 };
  }

  // SECURITY: monotonic state machine — cannot verify FAILED/VERIFIED rows.
  if (!canAdminVerifyPayment(payment.status)) {
    return { error: getAdminVerifyRejection(payment.status), status: 400 };
  }

  // Re-check eligibility at verification time: payment must never replace the
  // required learning/exam completion.
  const eligibility = await getCertificateEligibility(payment.userId, payment.courseId);
  if (!eligibility.eligible) {
    return {
      error: `Student certificate eligibility was not met at verification: ${eligibility.missing.join(' ')}`,
      status: 409,
    };
  }

  try {
    const updatedPayment = await prisma.$transaction(async (tx) => {
      // Conditional transition prevents two concurrent admin actions from both
      // succeeding (the loser rolls back with the coupon/enrollment writes).
      const changed = await tx.payment.updateMany({
        where: {
          id: paymentId,
          status: { in: ['INITIATED', 'PENDING', 'PENDING_VERIFICATION'] }
        },
        data: { status: 'VERIFIED' }
      });
      if (changed.count !== 1) {
        throw new Error('PAYMENT_STATE_CONFLICT');
      }

      // The coupon is now permanently consumed. A RESERVED row may only be
      // consumed here — never by createOrder or proof submission.
      await consumeCouponForPayment(paymentId, tx);

      // P5-001: certificate payments NEVER unlock learning (learning is free).
      // Enrollment sync is intentionally not performed here.

      return await tx.payment.findUnique({ where: { id: paymentId } });
    });

    notify({
      userId: payment.userId,
      type: 'PAYMENT_VERIFIED',
      title: 'Payment verified',
      message: `Your certificate payment for ${payment.courseId} has been verified.`,
      link: '/dashboard',
      dedupeKey: `payment_verified:${paymentId}`,
      sendEmail: true,
    });

    // P5-002: admin payment verification triggers idempotent certificate issuance.
    let certificate = null;
    try {
      certificate = await CertificateService.issueForVerifiedPayment(paymentId);
    } catch (issueErr: any) {
      logger.error(`Certificate issuance failed after payment ${paymentId} verification: ${issueErr?.message || issueErr}`);
    }

    return { success: true, payment: updatedPayment, certificate };
  } catch (error: any) {
    if (error?.message === 'PAYMENT_STATE_CONFLICT') {
      return { error: 'Payment status changed while verifying. Please refresh and try again.', status: 409 };
    }
    throw error;
  }
};

// Admin manually marks a payment as failed (e.g. proof invalid / no UPI received).
// Completes the #100 state machine: INITIATED → PENDING → VERIFIED / FAILED.
export const adminMarkFailed = async (paymentId: string) => {
  const payment = await prisma.payment.findUnique({
    where: { id: paymentId }
  });

  if (!payment) return { error: 'Payment not found', status: 404 };

  if (payment.status === 'VERIFIED' || payment.status === 'SUCCESS') {
    return { error: 'Cannot fail an already verified payment.', status: 400 };
  }

  const updatedPayment = await prisma.payment.update({
    where: { id: paymentId },
    data: { status: 'FAILED' }
  });

  // Failed payment → the reserved coupon returns to the pool. Only RESERVED
  // redemptions are released; a VERIFIED (CONSUMED) coupon stays spent.
  await releaseCouponForPayment(paymentId);

  notify({
    userId: payment.userId,
    type: 'PAYMENT_FAILED',
    title: 'Payment could not be verified',
    message: `Your payment for ${payment.courseId} was marked failed. Please contact support if this is a mistake.`,
    link: '/dashboard',
    dedupeKey: `payment_failed:${paymentId}`,
    sendEmail: true,
  });

  return { success: true, payment: updatedPayment };
};

// Admin manually deletes a payment record (spam/duplicates/invalid)
export const deletePayment = async (paymentId: string) => {
  const payment = await prisma.payment.findUnique({
    where: { id: paymentId }
  });

  if (!payment) return { error: 'Payment not found', status: 404 };

  // Release a still-reserved coupon before the cascade delete removes the
  // redemption row. A CONSUMED coupon is untouched.
  await releaseCouponForPayment(paymentId);

  await prisma.payment.delete({
    where: { id: paymentId }
  });

  return { success: true };
};
