import { Router, Request, Response, NextFunction } from 'express';
import { authenticateToken, isAdmin } from '../middleware/auth';
import { CertificateService } from '../services/certificateService';
import { getCertificateEligibility } from '../services/eligibilityService';
import { buildCertificatePdf, buildInternshipCertificatePdf } from '../services/certificatePdfService';
import { notify } from '../services/notificationService';
import { rateLimiter } from '../middleware/rateLimiter';

const router = Router();

// GET /api/certificate/verify/:credentialId - Public verification registry endpoint
// SECURITY: rate-limited so predictable legacy credential IDs can't be
// enumerated to harvest student PII.
router.get('/verify/:credentialId', rateLimiter(20, 60_000), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const credentialId = req.params.credentialId as string;
    const verificationData = await CertificateService.verifyCertificate(credentialId);
    res.json(verificationData);
  } catch (error) {
    next(error);
  }
});

// GET /api/certificate/admin/all - List all issued credentials with verification
// status for the admin console (issue #101). Must be registered BEFORE /:courseId
// so "admin" isn't swallowed by the courseId param route.
router.get('/admin/all', authenticateToken, isAdmin, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const records = await CertificateService.getAllCertificateRecords();
    res.json(records);
  } catch (error) {
    next(error);
  }
});

// POST /api/certificate/admin/:recordId/verify - Admin marks a credential VERIFIED (issue #101)
router.post('/admin/:recordId/verify', authenticateToken, isAdmin, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const recordId = req.params.recordId as string;
    const result = await CertificateService.setCredentialVerification(recordId, true);

    if ('error' in result) {
      return res.status(result.status || 500).json({ message: result.error });
    }

    notify({
      userId: result.record.userId,
      type: 'CERTIFICATE_VERIFIED',
      title: 'Certificate verified',
      message: `Your credential ${result.record.verificationCode} is now verified and publicly checkable.`,
      link: `/verify?id=${encodeURIComponent(result.record.verificationCode)}`,
      dedupeKey: `cert_verified:${result.record.id}:${result.record.verifiedAt ? new Date(result.record.verifiedAt).getTime() : 'na'}`,
      sendEmail: true,
    });
    res.json({ success: true, message: 'Credential verified. QR scan now reports Verified.', record: result.record });
  } catch (error) {
    next(error);
  }
});

// POST /api/certificate/admin/:recordId/unverify - Admin reverts a credential to PENDING (issue #101)
router.post('/admin/:recordId/unverify', authenticateToken, isAdmin, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const recordId = req.params.recordId as string;
    const result = await CertificateService.setCredentialVerification(recordId, false);

    if ('error' in result) {
      return res.status(result.status || 500).json({ message: result.error });
    }

    notify({
      userId: result.record.userId,
      type: 'CERTIFICATE_UNVERIFIED',
      title: 'Certificate verification withdrawn',
      message: `Your credential ${result.record.verificationCode} was moved back to pending verification.`,
      link: '/dashboard',
      sendEmail: true,
    });
    res.json({ success: true, message: 'Credential un-verified (status: PENDING).', record: result.record });
  } catch (error) {
    next(error);
  }
});

// GET /api/certificate/eligibility/:courseId - Learning/assessment eligibility (NO payment input)
// Declared BEFORE /:courseId so "eligibility" is not treated as a courseId.
router.get('/eligibility/:courseId', authenticateToken, async (req: any, res: Response, next: NextFunction) => {
  try {
    const eligibility = await getCertificateEligibility(req.user.id, req.params.courseId as string);
    res.json(eligibility);
  } catch (error) {
    next(error);
  }
});

// GET /api/certificate/:courseId/pdf - Server-side certificate PDF download (auth)
router.get('/:courseId/pdf', authenticateToken, async (req: any, res: Response, next: NextFunction) => {
  try {
    const courseId = req.params.courseId as string;
    const isAdmin = req.user.role === 'ADMIN';
    const data = await CertificateService.generateCertificate(req.user.id, courseId, isAdmin);
    const siteUrl = (process.env.PUBLIC_SITE_URL || 'https://edunexus.kibm.in').replace(/\/$/, '');
    const verificationUrl = `${siteUrl}/verify?id=${encodeURIComponent(data.credentialId)}`;
    const pdf = await buildCertificatePdf({
      name: data.name,
      courseName: data.courseName,
      grade: data.grade,
      credentialId: data.credentialId,
      completionDate: data.completionDate,
      verificationUrl,
    });
    const safeName = `EduNexus-Certificate-${data.credentialId}`.replace(/[^A-Za-z0-9._-]/g, '_');
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${safeName}.pdf"`);
    res.setHeader('Cache-Control', 'private, no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.send(pdf);
  } catch (error: any) {
    if (error.paymentRequired) {
      return res.status(error.statusCode || 402).json({ message: error.message, paymentRequired: true });
    }
    next(error);
  }
});

// GET /api/certificate/:courseId - Generate certificate data for the current authenticated user
router.get('/:courseId', authenticateToken, async (req: any, res: Response, next: NextFunction) => {
  try {
    const userId = req.user.id;
    const courseId = req.params.courseId as string;
    const isAdmin = req.user.role === 'ADMIN';

    const certificateData = await CertificateService.generateCertificate(userId, courseId, isAdmin);
    res.json(certificateData);
  } catch (error: any) {
    if (error.paymentRequired) {
      return res.status(error.statusCode || 402).json({
        message: error.message,
        paymentRequired: true
      });
    }
    next(error);
  }
});

// GET /api/certificate/internship/:internshipId/pdf - Internship certificate PDF download.
// Owner-or-admin. Mirrors the course PDF route (P5-002) for the internship flow.
router.get('/internship/:internshipId/pdf', authenticateToken, async (req: any, res: Response, next: NextFunction) => {
  try {
    const data = await CertificateService.getInternshipCertificateDisplay(
      req.params.internshipId,
      req.user.id,
      req.user.role
    );
    const siteUrl = (process.env.PUBLIC_SITE_URL || 'https://edunexus.kibm.in').replace(/\/$/, '');
    const verificationUrl = `${siteUrl}/verify?id=${encodeURIComponent(data.credentialId)}`;
    const pdf = await buildInternshipCertificatePdf({
      name: data.name || 'EduNexus Intern',
      programTitle: data.programTitle || 'Internship Program',
      domain: data.domain || '—',
      role: data.role || '—',
      duration: data.duration || '—',
      credentialId: data.credentialId,
      completionDate: data.endDate || '—',
      verificationUrl,
    });
    const safeName = `EduNexus-Internship-Certificate-${data.credentialId}`.replace(/[^A-Za-z0-9._-]/g, '_');
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${safeName}.pdf"`);
    res.setHeader('Cache-Control', 'private, no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.send(pdf);
  } catch (error) { next(error); }
});

// GET /api/certificate/internship/:internshipId - Internship certificate page data.
// Owner-or-admin. Declared before /:userId/:courseId so "internship" is not
// treated as a userId.
router.get('/internship/:internshipId', authenticateToken, async (req: any, res: Response, next: NextFunction) => {
  try {
    const payload = await CertificateService.getInternshipCertificateDisplay(
      req.params.internshipId,
      req.user.id,
      req.user.role
    );
    res.json(payload);
  } catch (error) { next(error); }
});

// GET /api/certificate/:userId/:courseId - Generate certificate data for a specific user (restricted to ADMIN or self)
router.get('/:userId/:courseId', authenticateToken, async (req: any, res: Response, next: NextFunction) => {
  try {
    const targetUserId = parseInt(req.params.userId as string);
    const courseId = req.params.courseId as string;
    const currentUserId = req.user.id;
    const isAdmin = req.user.role === 'ADMIN';

    // Access control: only ADMIN or the user themselves can view this certificate
    if (!isAdmin && currentUserId !== targetUserId) {
      return res.status(403).json({ message: 'Access denied: You can only view your own certificates.' });
    }

    const certificateData = await CertificateService.generateCertificate(targetUserId, courseId, isAdmin);
    res.json(certificateData);
  } catch (error: any) {
    if (error.paymentRequired) {
      return res.status(error.statusCode || 402).json({
        message: error.message,
        paymentRequired: true
      });
    }
    next(error);
  }
});

export default router;
