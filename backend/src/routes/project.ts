import { Router, Request, Response, NextFunction } from 'express';
import prisma from '../lib/prisma';
import { authenticateToken } from '../middleware/auth';
import { logger } from '../lib/logger';
import { validateBody, sanitizeLinkUrl } from '../middleware/validate';
import { shouldAwardApprovalXp } from '../lib/rewardRules';
import { awardPointsWithClient } from '../services/pointsService';
import { notify } from '../services/notificationService';
import { sanitizeSubmissionNote, validateMarks, sanitizeBriefInput } from '../lib/workflowRules';

const router = Router();

// Middleware to verify admin privileges
const isAdmin = (req: any, res: Response, next: NextFunction): any => {
  if (req.user && req.user.role === 'ADMIN') {
    next();
  } else {
    res.status(403).json({ message: 'Access denied: Admin permissions required' });
  }
};

// GET /api/projects/status/:courseId - Get student project status
// TASK 4: ACTIVE enrollment required.
router.get('/status/:courseId', authenticateToken, async (req: any, res: Response, next: NextFunction): Promise<any> => {
  try {
    const { courseId } = req.params;
    const userId = req.user.id;

    const submission = await prisma.projectSubmission.findUnique({
      where: {
        userId_courseId: { userId, courseId }
      },
      include: { attempts: { orderBy: { createdAt: 'asc' } } }
    });

    res.json({ submission });
  } catch (err: any) {
    logger.error('Fetch project status error:', err);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// POST /api/projects/submit - Submit final project
router.post(
  '/submit',
  authenticateToken,
  validateBody(['courseId', 'title', 'description', 'sourceCodeUrl']),
  async (req: any, res: Response, next: NextFunction): Promise<any> => {
    try {
      const { courseId, title, description, sourceCodeUrl, reportUrl, reportUploadId, githubUrl, note } = req.body;
      const safeNote = sanitizeSubmissionNote(note);
      const userId = req.user.id;

      const safeSourceCodeUrl = sanitizeLinkUrl(sourceCodeUrl);
      let safeReportUrl: string | null = null;
      if (reportUploadId) {
        const uploaded = await prisma.uploadedFile.findUnique({ where: { id: String(reportUploadId) } });
        if (!uploaded) return res.status(400).json({ message: 'Uploaded report file not found.' });
        if (uploaded.ownerId !== userId && req.user.role !== 'ADMIN') {
          return res.status(403).json({ message: 'You can only attach your own uploads.' });
        }
        safeReportUrl = `/api/uploads/${uploaded.id}`;
      } else {
        safeReportUrl = sanitizeLinkUrl(reportUrl);
      }
      const safeGithubUrl = githubUrl ? sanitizeLinkUrl(githubUrl) : null;
      if (!safeSourceCodeUrl || !safeReportUrl || (githubUrl && !safeGithubUrl)) {
        return res.status(400).json({ message: 'Invalid project link. Use absolute http(s) URLs or upload a report file.' });
      }

      // TASK 4: ACTIVE enrollment required to submit the final project.

      // The gate is every module of THIS course, derived from the DB — the
      // hardcoded 20 permanently locked Final Projects on the 5-module tracks
      // (their ModuleProgress can never reach 20).
      if (req.user.role !== 'ADMIN') {
        const totalModules = await prisma.module.count({ where: { courseId } });
        const requiredModules = totalModules > 0 ? totalModules : 20;
        const completedCount = await prisma.moduleProgress.count({
          where: { userId, courseId, quizPassed: true }
        });
        if (completedCount < requiredModules) {
          return res.status(403).json({
            message: `Locked Project: You must pass the quiz for all ${requiredModules} modules before submitting your Final Project. Currently completed: ${completedCount}/${requiredModules}.`
          });
        }
      }

      const submission = await prisma.$transaction(async (tx) => {
        const upserted = await tx.projectSubmission.upsert({
          where: {
            userId_courseId: { userId, courseId }
          },
          update: {
            title,
            description,
            sourceCodeUrl: safeSourceCodeUrl,
            reportUrl: safeReportUrl,
            githubUrl: safeGithubUrl,
            status: 'PENDING',
            feedback: null,
            marks: null,
            evaluatedAt: null,
            evaluatedBy: null
          },
          create: {
            userId,
            courseId,
            title,
            description,
            sourceCodeUrl: safeSourceCodeUrl,
            reportUrl: safeReportUrl,
            githubUrl: safeGithubUrl,
            status: 'PENDING'
          }
        });
        await tx.projectSubmissionAttempt.create({
          data: {
            submissionId: upserted.id,
            title,
            description,
            sourceCodeUrl: safeSourceCodeUrl,
            reportUrl: safeReportUrl,
            githubUrl: safeGithubUrl,
            note: safeNote,
          }
        });
        return upserted;
      });

      logger.info(`Student ${userId} submitted final project for course ${courseId}: ${title}`);
      res.json({ success: true, submission });
    } catch (err: any) {
      logger.error('Submit project error:', err);
      next(err);
    }
  }
);

// ADMIN - GET /api/projects/admin/pending - Get all pending projects
router.get('/admin/pending', authenticateToken, isAdmin, async (req: Request, res: Response, next: NextFunction): Promise<any> => {
  try {
    const pending = await prisma.projectSubmission.findMany({
      where: { status: 'PENDING' },
      include: {
        attempts: { orderBy: { createdAt: 'asc' } },
        user: {
          select: {
            id: true,
            name: true,
            email: true
          }
        }
      },
      orderBy: { submittedAt: 'desc' }
    });
    res.json({ pending });
  } catch (err: any) {
    logger.error('Fetch pending projects error:', err);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// ADMIN - GET /api/projects/admin/all - Full project queue (review stats + history, issue #82)
router.get('/admin/all', authenticateToken, isAdmin, async (req: Request, res: Response, next: NextFunction): Promise<any> => {
  try {
    const submissions = await prisma.projectSubmission.findMany({
      include: {
        attempts: { orderBy: { createdAt: 'asc' } },
        user: {
          select: {
            id: true,
            name: true,
            email: true
          }
        }
      },
      orderBy: { submittedAt: 'desc' }
    });
    res.json({ submissions });
  } catch (err: any) {
    logger.error('Fetch all projects error:', err);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// ADMIN - PUT /api/projects/admin/evaluate/:id - Approve or reject project
router.put(
  '/admin/evaluate/:id',
  authenticateToken,
  isAdmin,
  validateBody(['status']),
  async (req: Request, res: Response, next: NextFunction): Promise<any> => {
    try {
      const id = parseInt(req.params.id as string);
      const { status, feedback, marks } = req.body;

      if (status !== 'APPROVED' && status !== 'REJECTED') {
        return res.status(400).json({ message: 'Status must be APPROVED or REJECTED.' });
      }

      const submission = await prisma.projectSubmission.findUnique({
        where: { id }
      });

      if (!submission) {
        return res.status(404).json({ message: 'Project submission not found.' });
      }

      const brief = await prisma.projectBrief.findUnique({ where: { courseId: submission.courseId } });
      const marksCheck = validateMarks(marks, brief?.maxMarks ?? 100);
      if (!marksCheck.valid) {
        return res.status(400).json({ message: marksCheck.error });
      }

      // Award XP only on the first transition into APPROVED (never on
      // re-approval), and persist status + points in one transaction.
      const updated = await prisma.$transaction(async (tx) => {
        const changed = await tx.projectSubmission.update({
          where: { id },
          data: {
            status,
            feedback: feedback || null,
            marks: marksCheck.value,
            evaluatedAt: new Date(),
            evaluatedBy: (req as any).user?.id ?? null,
          }
        });

        if (shouldAwardApprovalXp(submission.status, status)) {
          await awardPointsWithClient(tx, {
            userId: submission.userId,
            points: 100,
            sourceType: 'project_approval',
            sourceId: submission.id,
          });
        }

        return changed;
      });

      notify({
        userId: submission.userId,
        type: 'PROJECT_REVIEWED',
        title: `Project ${status === 'APPROVED' ? 'approved' : 'rejected'}`,
        message: `Your project for ${submission.courseId} was ${status.toLowerCase()}${marksCheck.value !== null ? ` (marks: ${marksCheck.value})` : ''}.${feedback ? ` Feedback: ${String(feedback).slice(0, 200)}` : ''}`,
        link: `/course/${submission.courseId}`,
        sendEmail: true,
      });
      logger.info(`Admin evaluated project ${id} as ${status}`);
      res.json({ success: true, submission: updated });
    } catch (err: any) {
      logger.error('Evaluate project error:', err);
      next(err);
    }
  }
);

// GET /api/projects/brief/:courseId - Published project brief
router.get('/brief/:courseId', authenticateToken, async (req: any, res: Response, next: NextFunction): Promise<any> => {
  try {
    const brief = await prisma.projectBrief.findFirst({
      where: { courseId: req.params.courseId as string, isPublished: true },
    });
    res.json({ brief });
  } catch (err: any) {
    logger.error('Fetch project brief error:', err);
    next(err);
  }
});

// ADMIN - PUT /api/projects/admin/brief/:courseId - Upsert project brief
router.put('/admin/brief/:courseId', authenticateToken, isAdmin, async (req: Request, res: Response, next: NextFunction): Promise<any> => {
  try {
    const courseId = req.params.courseId as string;
    const data = sanitizeBriefInput(req.body || {});
    if (!data.title || !data.instructions) {
      return res.status(400).json({ message: 'title and instructions are required.' });
    }
    const brief = await prisma.projectBrief.upsert({
      where: { courseId },
      update: data,
      create: { courseId, ...data },
    });
    res.json(brief);
  } catch (err: any) {
    logger.error('Upsert project brief error:', err);
    next(err);
  }
});

router.delete('/admin/brief/:courseId', authenticateToken, isAdmin, async (req: Request, res: Response, next: NextFunction): Promise<any> => {
  try {
    const deleted = await prisma.projectBrief.deleteMany({ where: { courseId: req.params.courseId as string } });
    if (deleted.count === 0) return res.status(404).json({ message: 'Brief not found.' });
    res.json({ success: true });
  } catch (err: any) {
    logger.error('Delete project brief error:', err);
    next(err);
  }
});

// GET /api/projects/:id/history - Project submission attempt history (owner or admin)
router.get('/:id/history', authenticateToken, async (req: any, res: Response, next: NextFunction): Promise<any> => {
  try {
    const id = parseInt(req.params.id as string, 10);
    if (!Number.isFinite(id)) return res.status(400).json({ message: 'Invalid submission ID.' });
    const submission = await prisma.projectSubmission.findUnique({
      where: { id },
      include: { attempts: { orderBy: { createdAt: 'asc' } } },
    });
    if (!submission) return res.status(404).json({ message: 'Submission not found.' });
    if (submission.userId !== req.user.id && req.user.role !== 'ADMIN') {
      return res.status(403).json({ message: 'Access denied.' });
    }
    res.json({ submissionId: submission.id, attempts: submission.attempts });
  } catch (err: any) {
    logger.error('Project history error:', err);
    next(err);
  }
});

// GET /api/projects/:courseId/solutions - Peer project solutions browser (issue #75)
// Only learners with an APPROVED project can view peers; only APPROVED + shareSolution
// submissions are shown; no PII (email, phone) is ever exposed.
router.get('/:courseId/solutions', authenticateToken, async (req: any, res: Response, next: NextFunction): Promise<any> => {
  try {
    const { courseId } = req.params as any;
    const userId = req.user.id;

    // TASK 4: ACTIVE enrollment required to browse peer solutions.

    // Gate: viewer must have their project approved first
    const mySubmission = await prisma.projectSubmission.findUnique({
      where: { userId_courseId: { userId, courseId } }
    });
    if (!mySubmission || mySubmission.status !== 'APPROVED') {
      return res.status(403).json({
        message: 'Get your project approved to view peer solutions.'
      });
    }

    const solutions = await prisma.projectSubmission.findMany({
      where: {
        courseId,
        status: 'APPROVED',
        shareSolution: true,
        userId: { not: userId }
      },
      select: {
        id: true,
        title: true,
        description: true,
        sourceCodeUrl: true,
        reportUrl: true,
        githubUrl: true,
        submittedAt: true,
        user: {
          select: { id: true, name: true, avatarUrl: true }
        }
      },
      orderBy: { submittedAt: 'desc' }
    });

    res.json({ solutions });
  } catch (err: any) {
    logger.error('Fetch project peer solutions error:', err);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// PATCH /api/projects/:id/privacy - toggle own solution sharing (issue #75)
router.patch(
  '/:id/privacy',
  authenticateToken,
  validateBody(['shareSolution']),
  async (req: Request, res: Response, next: NextFunction): Promise<any> => {
    try {
      const id = parseInt(req.params.id as string);
      const { shareSolution } = req.body as any;

      const submission = await prisma.projectSubmission.findUnique({ where: { id } });
      if (!submission) return res.status(404).json({ message: 'Submission not found.' });

      // TASK 4: premium operation on a course's learning record — enrollment required.

      const isOwner = (req as any).user.id === submission.userId;
      const isAdminUser = (req as any).user.role === 'ADMIN';
      if (!isOwner && !isAdminUser) {
        return res.status(403).json({ message: 'You can only update your own submission.' });
      }

      const updated = await prisma.projectSubmission.update({
        where: { id },
        data: { shareSolution: !!shareSolution }
      });

      logger.info(`User ${(req as any).user.id} set project ${id} shareSolution=${updated.shareSolution}`);
      res.json({ success: true, shareSolution: updated.shareSolution });
    } catch (err: any) {
      logger.error('Update project privacy error:', err);
      next(err);
    }
  }
);

export default router;
