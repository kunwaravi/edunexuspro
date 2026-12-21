import { Router } from 'express';
import prisma from '../lib/prisma';
import * as paymentService from '../services/paymentService';
import { quoteCoupon } from '../services/couponService';
import { authenticateToken, isAdmin } from '../middleware/auth';
import { validate, createOrderSchema, verifyPaymentSchema, couponValidateSchema } from '../middleware/validation';
import { rateLimiter } from '../middleware/rateLimiter';
import { getCertificateEligibility } from '../services/eligibilityService';
import { CERTIFICATE_PAYMENT_PURPOSE, getCertificateFee } from '../lib/certificatePaymentRules';

const router = Router();

// --- ADMIN Coupon management (P5-003) --------------------------------------

const parseCouponPayload = (body: any, existing?: any) => {
  const code = String(body.code ?? existing?.code ?? '').toUpperCase().trim();
  const discountType = String(body.discountType ?? existing?.discountType ?? 'FLAT').toUpperCase();
  const discountValue = Number(body.discountValue ?? existing?.discountValue);
  const maxRedemptions = Number(body.maxRedemptions ?? existing?.maxRedemptions ?? 1);
  const active = body.active !== undefined ? Boolean(body.active) : (existing?.active ?? true);
  const parseDate = (v: any) => {
    if (v === undefined) return undefined;
    if (v === null || v === '') return null;
    const d = new Date(v);
    return Number.isNaN(d.getTime()) ? 'INVALID' : d;
  };
  const validFromRaw = parseDate(body.validFrom);
  const validUntilRaw = parseDate(body.validUntil);
  const errors: string[] = [];
  if (!code || !/^[A-Z0-9_-]{3,30}$/.test(code)) errors.push('code must be 3-30 uppercase letters/numbers.');
  if (!['FLAT', 'PERCENT'].includes(discountType)) errors.push('discountType must be FLAT or PERCENT.');
  if (!Number.isFinite(discountValue) || discountValue <= 0 || !Number.isInteger(discountValue)) errors.push('discountValue must be a positive integer.');
  if (discountType === 'PERCENT' && discountValue > 50) errors.push('PERCENT discount is capped at 50.');
  if (!Number.isInteger(maxRedemptions) || maxRedemptions < 1) errors.push('maxRedemptions must be >= 1.');
  if (validFromRaw === 'INVALID') errors.push('validFrom is invalid.');
  if (validUntilRaw === 'INVALID') errors.push('validUntil is invalid.');
  return {
    errors,
    data: {
      code,
      description: body.description !== undefined ? (body.description ? String(body.description).trim() : null) : existing?.description ?? null,
      discountType,
      discountValue,
      maxRedemptions,
      active,
      ...(validFromRaw !== undefined ? { validFrom: validFromRaw } : {}),
      ...(validUntilRaw !== undefined ? { validUntil: validUntilRaw } : {}),
    },
  };
};

router.get('/admin/coupons', authenticateToken, isAdmin, async (_req: any, res: any, next: any) => {
  try {
    const coupons = await prisma.coupon.findMany({ orderBy: { createdAt: 'desc' } });
    res.json(coupons);
  } catch (error) { next(error); }
});

router.post('/admin/coupons', authenticateToken, isAdmin, async (req: any, res: any, next: any) => {
  try {
    const parsed = parseCouponPayload(req.body || {});
    if (parsed.errors.length > 0) return res.status(400).json({ message: parsed.errors.join(' ') });
    const existing = await prisma.coupon.findUnique({ where: { code: parsed.data.code } });
    if (existing) return res.status(409).json({ message: `Coupon ${parsed.data.code} already exists.` });
    const coupon = await prisma.coupon.create({ data: parsed.data as any });
    res.status(201).json(coupon);
  } catch (error) { next(error); }
});

router.put('/admin/coupons/:id', authenticateToken, isAdmin, async (req: any, res: any, next: any) => {
  try {
    const id = req.params.id as string;
    const existing = await prisma.coupon.findUnique({ where: { id } });
    if (!existing) return res.status(404).json({ message: 'Coupon not found.' });
    const parsed = parseCouponPayload(req.body || {}, existing);
    if (parsed.errors.length > 0) return res.status(400).json({ message: parsed.errors.join(' ') });
    if (parsed.data.code !== existing.code) {
      const dup = await prisma.coupon.findUnique({ where: { code: parsed.data.code } });
      if (dup) return res.status(409).json({ message: `Coupon ${parsed.data.code} already exists.` });
    }
    const coupon = await prisma.coupon.update({ where: { id }, data: parsed.data as any });
    res.json(coupon);
  } catch (error) { next(error); }
});

router.delete('/admin/coupons/:id', authenticateToken, isAdmin, async (req: any, res: any, next: any) => {
  try {
    const id = req.params.id as string;
    const existing = await prisma.coupon.findUnique({ where: { id } });
    if (!existing) return res.status(404).json({ message: 'Coupon not found.' });
    const redemptions = await prisma.couponRedemption.count({ where: { couponId: id } });
    if (redemptions > 0) {
      return res.status(409).json({ message: 'Coupon has redemption records — deactivate it instead of deleting.' });
    }
    await prisma.coupon.delete({ where: { id } });
    res.json({ success: true });
  } catch (error) { next(error); }
});

// GET /api/payments/admin/all - Fetch all transactions for admin audit dashboard
router.get('/admin/all', authenticateToken, isAdmin, async (req: any, res: any, next: any) => {
  try {
    const payments = await paymentService.getAllPayments();
    res.json(payments);
  } catch (error) {
    next(error);
  }
});

// POST /api/payments/admin/verify/:paymentId - Admin manually approves a payment
router.post('/admin/verify/:paymentId', authenticateToken, isAdmin, async (req: any, res: any, next: any) => {
  try {
    const { paymentId } = req.params;
    const result = await paymentService.adminVerifyPayment(paymentId);

    if ('error' in result) {
      return res.status(result.status || 500).json({ message: result.error });
    }

    res.json({
      success: true,
      message: 'Payment verified by admin. Student certificate has been issued.',
      payment: result.payment,
      certificate: (result as any).certificate || null,
    });
  } catch (error) {
    next(error);
  }
});

// POST /api/payments/admin/fail/:paymentId - Admin marks a payment as failed
router.post('/admin/fail/:paymentId', authenticateToken, isAdmin, async (req: any, res: any, next: any) => {
  try {
    const { paymentId } = req.params;
    const result = await paymentService.adminMarkFailed(paymentId);

    if ('error' in result) {
      return res.status(result.status || 500).json({ message: result.error });
    }

    res.json({
      success: true,
      message: 'Payment marked as failed.',
      payment: result.payment
    });
  } catch (error) {
    next(error);
  }
});

// DELETE /api/payments/admin/:paymentId - Admin deletes a payment record
router.delete('/admin/:paymentId', authenticateToken, isAdmin, async (req: any, res: any, next: any) => {
  try {
    const { paymentId } = req.params;
    const result = await paymentService.deletePayment(paymentId);

    if ('error' in result) {
      return res.status(result.status || 500).json({ message: result.error });
    }

    res.json({
      success: true,
      message: 'Payment record deleted successfully.'
    });
  } catch (error) {
    next(error);
  }
});

// GET /api/payments/status/:courseId - Get current payment status for active user
router.get('/status/:courseId', authenticateToken, async (req: any, res: any, next: any) => {
  try {
    const userId = req.user.id;
    const { courseId } = req.params;

    const payment = await paymentService.getPaymentStatus(userId, courseId);
    const pendingPayment = await paymentService.getPendingPaymentStatus(userId, courseId);
    const course = await prisma.course.findUnique({
      where: { id: courseId },
      select: { certificateFee: true, price: true },
    });
    const eligibility = await getCertificateEligibility(userId, courseId);

    res.json({
      paid: !!payment,
      payment,
      pending: pendingPayment ? { id: pendingPayment.id, status: pendingPayment.status } : null,
      purpose: CERTIFICATE_PAYMENT_PURPOSE,
      certificateFee: getCertificateFee(course),
      eligible: eligibility.eligible,
      eligibility,
    });
  } catch (error) {
    next(error);
  }
});

// POST /api/payments/coupon/validate - Preview a coupon against the server
// price. Read-only: no Payment, no reservation, no lifecycle change.
router.post('/coupon/validate', authenticateToken, rateLimiter(20, 60_000), validate(couponValidateSchema), async (req: any, res: any, next: any) => {
  try {
    const quote = await quoteCoupon(req.user.id, req.body.courseId, req.body.couponCode);

    // Only expose fields the checkout UI needs — never internal coupon limits.
    res.json({
      valid: quote.valid,
      code: quote.code,
      discountAmount: quote.discountAmount,
      finalAmount: quote.finalAmount,
      couponApplied: quote.couponApplied,
      globallyLimited: quote.globallyLimited,
      message: quote.message,
    });
  } catch (error) {
    next(error);
  }
});

// POST /api/payments/create-order - Initialize checkout order
router.post('/create-order', authenticateToken, rateLimiter(10, 60_000), validate(createOrderSchema), async (req: any, res: any, next: any) => {
  try {
    const userId = req.user.id;
    const { courseId, amount, couponCode } = req.body;

    const orderData = await paymentService.createOrder(userId, courseId, parseInt(amount), couponCode);

    if ('error' in orderData) {
      return res.status(orderData.status || 400).json({ message: orderData.error });
    }

    res.json(orderData);
  } catch (error) {
    next(error);
  }
});

// POST /api/payments/verify - Student submits UPI payment proof, sets PENDING (admin verification)
router.post('/verify', authenticateToken, rateLimiter(10, 60_000), validate(verifyPaymentSchema), async (req: any, res: any, next: any) => {
  try {
    const { orderId, gatewayReference } = req.body;

    const verificationResult = await paymentService.submitPaymentForVerification(orderId, req.user.id, gatewayReference);

    if ('error' in verificationResult) {
      return res.status(verificationResult.status || 500).json({ message: verificationResult.error });
    }

    res.json({
      success: true,
      message: 'Payment submitted for admin verification. Your certificate will be unlocked once approved.',
      payment: verificationResult.payment
    });
  } catch (error) {
    next(error);
  }
});

export default router;
