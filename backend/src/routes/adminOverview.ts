import { Router, Response, NextFunction } from 'express';
import prisma from '../lib/prisma';
import { authenticateToken, isAdmin } from '../middleware/auth';
import bcrypt from 'bcryptjs';
import { listAuditLogs } from '../services/auditLogService';
import { validatePasswordChange } from '../lib/profileRules';
import { rateLimiter } from '../middleware/rateLimiter';

const router = Router();

// GET /api/admin/overview — one-shot admin dashboard overview counts
router.get('/overview', authenticateToken, isAdmin, async (_req: any, res: Response, next: NextFunction) => {
  try {
    const [
      users,
      courses,
      publishedCourses,
      modules,
      topics,
      quizQuestions,
      challenges,
      finalExamQuestions,
      practiceQuestions,
      paymentsPending,
      paymentsVerified,
      certificatesTotal,
      certificatesPending,
      assignmentsPending,
      projectsPending,
      internshipAppsPending,
      forumReportsOpen,
      couponsActive,
      notificationsTotal,
      auditLogsTotal,
    ] = await Promise.all([
      prisma.user.count(),
      prisma.course.count(),
      prisma.course.count({ where: { isPublished: true } }),
      prisma.module.count(),
      prisma.topic.count(),
      prisma.quizQuestion.count(),
      prisma.challenge.count(),
      prisma.finalExamQuestion.count(),
      prisma.practiceQuestion.count(),
      prisma.payment.count({ where: { status: { in: ['PENDING', 'PENDING_VERIFICATION'] } } }),
      prisma.payment.count({ where: { status: 'VERIFIED', purpose: 'CERTIFICATE' } }),
      prisma.certificateRecord.count(),
      prisma.certificateRecord.count({ where: { verificationStatus: 'PENDING' } }),
      prisma.assignmentSubmission.count({ where: { status: 'PENDING' } }),
      prisma.projectSubmission.count({ where: { status: 'PENDING' } }),
      prisma.internshipApplication.count({ where: { status: { in: ['PENDING', 'UNDER_REVIEW', 'NEED_MORE_INFO'] } } }),
      prisma.forumReport.count({ where: { status: 'OPEN' } }),
      prisma.coupon.count({ where: { active: true } }),
      prisma.notification.count(),
      prisma.adminAuditLog.count(),
    ]);

    res.json({
      users,
      courses,
      publishedCourses,
      modules,
      topics,
      quizQuestions,
      challenges,
      finalExamQuestions,
      practiceQuestions,
      paymentsPending,
      paymentsVerified,
      certificatesTotal,
      certificatesPending,
      assignmentsPending,
      projectsPending,
      internshipAppsPending,
      forumReportsOpen,
      couponsActive,
      notificationsTotal,
      auditLogsTotal,
    });
  } catch (error) {
    next(error);
  }
});

// GET /api/admin/audit-logs?page=&limit=&action= — shared-admin action log
router.get('/audit-logs', authenticateToken, isAdmin, async (req: any, res: Response, next: NextFunction) => {
  try {
    const page = typeof req.query.page === 'string' ? parseInt(req.query.page, 10) : 1;
    const limit = typeof req.query.limit === 'string' ? parseInt(req.query.limit, 10) : 30;
    const action = typeof req.query.action === 'string' && req.query.action ? req.query.action : undefined;
    res.json(await listAuditLogs({ page: Number.isFinite(page) ? page : 1, limit: Number.isFinite(limit) ? limit : 30, action }));
  } catch (error) {
    next(error);
  }
});

// GET /api/admin/account — single shared admin account status
router.get('/account', authenticateToken, isAdmin, async (req: any, res: Response, next: NextFunction) => {
  try {
    const [adminCount, admin] = await Promise.all([
      prisma.user.count({ where: { role: 'ADMIN' } }),
      prisma.user.findUnique({
        where: { id: req.user.id },
        select: { id: true, name: true, email: true, role: true, createdAt: true },
      }),
    ]);
    res.json({
      admin,
      adminCount,
      isSingleAdmin: adminCount === 1,
      warning: adminCount > 1
        ? `Single-admin policy violation: ${adminCount} ADMIN accounts exist. Run prisma/enforce_single_admin.ts dry-run and review with the owner.`
        : null,
    });
  } catch (error) { next(error); }
});

// POST /api/admin/account/password — change the shared admin's password
router.post('/account/password', authenticateToken, isAdmin, rateLimiter(5, 300_000), async (req: any, res: Response, next: NextFunction) => {
  try {
    const validationError = validatePasswordChange(req.body || {});
    if (validationError) return res.status(400).json({ message: validationError });
    const admin = await prisma.user.findUnique({ where: { id: req.user.id }, select: { id: true, password: true } });
    if (!admin) return res.status(404).json({ message: 'Admin account not found.' });
    const matches = await bcrypt.compare(String(req.body.currentPassword), admin.password);
    if (!matches) return res.status(400).json({ message: 'Current password is incorrect.' });
    const hash = await bcrypt.hash(String(req.body.newPassword), 10);
    await prisma.user.update({ where: { id: admin.id }, data: { password: hash } });
    res.json({ success: true, message: 'Admin password updated successfully.' });
  } catch (error) { next(error); }
});

export default router;
