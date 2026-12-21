import { Router, Request, Response, NextFunction } from 'express';
import prisma from '../lib/prisma';
import { authenticateToken } from '../middleware/auth';
import { logger } from '../lib/logger';
import { validateBody, sanitizeLinkUrl, sanitizeFileName, ASSIGNMENT_WEEKS_PER_COURSE } from '../middleware/validate';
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

// GET /api/assignments/status/:courseId - Get all submissions for course
// TASK 4: ACTIVE enrollment required.
router.get('/status/:courseId', authenticateToken, async (req: any, res: Response, next: NextFunction): Promise<any> => {
  try {
    const { courseId } = req.params as any;
    const userId = req.user.id;

    const submissions = await prisma.assignmentSubmission.findMany({
      where: { userId, courseId },
      orderBy: { weekNumber: 'asc' },
      include: { attempts: { orderBy: { createdAt: 'asc' } } }
    });

    res.json({ submissions });
  } catch (err: any) {
    logger.error('Fetch assignment status error:', err);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// POST /api/assignments/submit - Submit assignment
router.post(
  '/submit',
  authenticateToken,
  validateBody(['courseId', 'weekNumber']),
  async (req: any, res: Response, next: NextFunction): Promise<any> => {
    try {
      const { courseId, weekNumber, fileName, fileUrl, uploadId, note } = req.body;
      const safeNote = sanitizeSubmissionNote(note);
      const userId = req.user.id;
      const weekNum = parseInt(weekNumber);

      // P4-001: resolve either an uploaded file (owner-scoped) or a safe URL.
      // The old /uploads/mock_* fallback is no longer created.
      let finalFileUrl: string | null = null;
      let finalFileName = '';
      if (uploadId) {
        const uploaded = await prisma.uploadedFile.findUnique({ where: { id: String(uploadId) } });
        if (!uploaded) return res.status(400).json({ message: 'Uploaded file not found.' });
        if (uploaded.ownerId !== userId && req.user.role !== 'ADMIN') {
          return res.status(403).json({ message: 'You can only attach your own uploads.' });
        }
        finalFileUrl = `/api/uploads/${uploaded.id}`;
        finalFileName = uploaded.originalName;
      } else {
        // fileUrl is echoed back to peers in the solutions browser and linked in
        // the admin console, so an unchecked scheme (javascript:/data:) would be a
        // stored-XSS payload against those viewers.
        const safeFileUrl = fileUrl === undefined || fileUrl === null || fileUrl === ''
          ? null
          : sanitizeLinkUrl(fileUrl);
        if (fileUrl && !safeFileUrl) {
          return res.status(400).json({ message: 'Invalid file URL. Use an absolute http(s) link or an /api/uploads path.' });
        }
        if (!safeFileUrl) {
          return res.status(400).json({ message: 'Upload a file (uploadId) or provide a valid fileUrl.' });
        }
        finalFileUrl = safeFileUrl;
        const rawName = fileName || decodeURIComponent(safeFileUrl.split('/').pop() || 'submission');
        if (String(rawName).length > 200) {
          return res.status(400).json({ message: 'File name is too long.' });
        }
        finalFileName = sanitizeFileName(rawName) || 'submission';
      }

      // TASK 4: ACTIVE enrollment required to submit course assignments.

      // Verify that student has passed modules up to that week. The mapping is
      // derived from the course's real module count so it stays 5/10/15/20 on the
      // 20-module tracks, while the 5-module tracks resolve to 2/3/4/5 instead of
      // demanding modules 10/15/20 that do not exist ("Invalid week number").
      const totalModules = await prisma.module.count({ where: { courseId } });
      const requiredModules = totalModules > 0 ? totalModules : 20;
      const reqModuleOrder = Math.ceil((weekNum / ASSIGNMENT_WEEKS_PER_COURSE) * requiredModules);
      const moduleRecord = await prisma.module.findFirst({
        where: { courseId, week: reqModuleOrder }
      });

      if (!moduleRecord && req.user.role !== 'ADMIN') {
        return res.status(400).json({ message: `Invalid week number: Module ${reqModuleOrder} does not exist.` });
      }

      if (moduleRecord && req.user.role !== 'ADMIN') {
        const moduleProgress = await prisma.moduleProgress.findUnique({
          where: { userId_moduleId: { userId, moduleId: moduleRecord.id } }
        });
        if (!moduleProgress || !moduleProgress.quizPassed) {
          return res.status(403).json({ 
            message: `Locked Assignment: You must complete Module ${reqModuleOrder} and pass its quiz before submitting Week ${weekNum} Assignment.` 
          });
        }
      }

      const submission = await prisma.$transaction(async (tx) => {
        const upserted = await tx.assignmentSubmission.upsert({
          where: {
            userId_courseId_weekNumber: {
              userId,
              courseId,
              weekNumber: weekNum
            }
          },
          update: {
            fileName: finalFileName,
            fileUrl: finalFileUrl,
            status: 'PENDING',
            feedback: null,
            marks: null,
            evaluatedAt: null,
            evaluatedBy: null
          },
          create: {
            userId,
            courseId,
            weekNumber: weekNum,
            fileName: finalFileName,
            fileUrl: finalFileUrl,
            status: 'PENDING'
          }
        });
        await tx.assignmentSubmissionAttempt.create({
          data: {
            submissionId: upserted.id,
            fileUrl: finalFileUrl,
            fileName: finalFileName,
            note: safeNote,
          }
        });
        return upserted;
      });

      logger.info(`Student ${userId} submitted Week ${weekNum} assignment for course ${courseId}`);
      res.json({ success: true, submission });
    } catch (err: any) {
      logger.error('Submit assignment error:', err);
      next(err);
    }
  }
);

// ADMIN - GET /api/assignments/admin/pending - Get all pending assignments
router.get('/admin/pending', authenticateToken, isAdmin, async (req: Request, res: Response, next: NextFunction): Promise<any> => {
  try {
    const pending = await prisma.assignmentSubmission.findMany({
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
    logger.error('Fetch pending assignments error:', err);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// ADMIN - GET /api/assignments/admin/all - Full submission queue (review stats + history, issue #82)
router.get('/admin/all', authenticateToken, isAdmin, async (req: Request, res: Response, next: NextFunction): Promise<any> => {
  try {
    const submissions = await prisma.assignmentSubmission.findMany({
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
    logger.error('Fetch all assignments error:', err);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// ADMIN - PUT /api/assignments/admin/evaluate/:id - Approve or reject assignment
router.put(
  '/admin/evaluate/:id',
  authenticateToken,
  isAdmin,
  validateBody(['status']),
  async (req: Request, res: Response, next: NextFunction): Promise<any> => {
    try {
      const { id } = req.params as any;
      const idNum = parseInt(id);
      const { status, feedback, marks } = req.body;

      if (status !== 'APPROVED' && status !== 'REJECTED') {
        return res.status(400).json({ message: 'Status must be APPROVED or REJECTED.' });
      }

      const submission = await prisma.assignmentSubmission.findUnique({
        where: { id: idNum }
      });

      if (!submission) {
        return res.status(404).json({ message: 'Assignment submission not found.' });
      }

      const brief = await prisma.assignmentBrief.findUnique({
        where: { courseId_weekNumber: { courseId: submission.courseId, weekNumber: submission.weekNumber } },
      });
      const marksCheck = validateMarks(marks, brief?.maxMarks ?? 100);
      if (!marksCheck.valid) {
        return res.status(400).json({ message: marksCheck.error });
      }

      // Award XP only on the first transition into APPROVED (never on
      // re-approval), and persist status + points in one transaction.
      const updated = await prisma.$transaction(async (tx) => {
        const changed = await tx.assignmentSubmission.update({
          where: { id: idNum },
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
            points: 20,
            sourceType: 'assignment_approval',
            sourceId: submission.id,
          });
        }

        return changed;
      });

      notify({
        userId: submission.userId,
        type: 'ASSIGNMENT_REVIEWED',
        title: `Assignment ${status === 'APPROVED' ? 'approved' : 'rejected'}`,
        message: `Week ${submission.weekNumber} assignment for ${submission.courseId} was ${status.toLowerCase()}${marksCheck.value !== null ? ` (marks: ${marksCheck.value})` : ''}.${feedback ? ` Feedback: ${String(feedback).slice(0, 200)}` : ''}`,
        link: `/course/${submission.courseId}`,
        sendEmail: true,
      });
      logger.info(`Admin evaluated assignment ${idNum} as ${status}`);
      res.json({ success: true, submission: updated });
    } catch (err: any) {
      logger.error('Evaluate assignment error:', err);
      next(err);
    }
  }
);

// GET /api/assignments/briefs/:courseId - Published assignment briefs for a course
router.get('/briefs/:courseId', authenticateToken, async (req: any, res: Response, next: NextFunction): Promise<any> => {
  try {
    const briefs = await prisma.assignmentBrief.findMany({
      where: { courseId: req.params.courseId as string, isPublished: true },
      orderBy: { weekNumber: 'asc' },
    });
    res.json({ briefs });
  } catch (err: any) {
    logger.error('Fetch assignment briefs error:', err);
    next(err);
  }
});

// ADMIN - PUT /api/assignments/admin/briefs/:courseId/:weekNumber - Upsert assignment brief
router.put('/admin/briefs/:courseId/:weekNumber', authenticateToken, isAdmin, async (req: Request, res: Response, next: NextFunction): Promise<any> => {
  try {
    const courseId = req.params.courseId as string;
    const weekNumber = parseInt(req.params.weekNumber as string, 10);
    if (!Number.isFinite(weekNumber) || weekNumber < 1) {
      return res.status(400).json({ message: 'Invalid weekNumber.' });
    }
    const data = sanitizeBriefInput(req.body || {});
    if (!data.title || !data.instructions) {
      return res.status(400).json({ message: 'title and instructions are required.' });
    }
    const brief = await prisma.assignmentBrief.upsert({
      where: { courseId_weekNumber: { courseId, weekNumber } },
      update: data,
      create: { courseId, weekNumber, ...data },
    });
    res.json(brief);
  } catch (err: any) {
    logger.error('Upsert assignment brief error:', err);
    next(err);
  }
});

router.delete('/admin/briefs/:courseId/:weekNumber', authenticateToken, isAdmin, async (req: Request, res: Response, next: NextFunction): Promise<any> => {
  try {
    const courseId = req.params.courseId as string;
    const weekNumber = parseInt(req.params.weekNumber as string, 10);
    const deleted = await prisma.assignmentBrief.deleteMany({ where: { courseId, weekNumber } });
    if (deleted.count === 0) return res.status(404).json({ message: 'Brief not found.' });
    res.json({ success: true });
  } catch (err: any) {
    logger.error('Delete assignment brief error:', err);
    next(err);
  }
});

// GET /api/assignments/:id/history - Submission attempt history (owner or admin)
router.get('/:id/history', authenticateToken, async (req: any, res: Response, next: NextFunction): Promise<any> => {
  try {
    const id = parseInt(req.params.id as string, 10);
    if (!Number.isFinite(id)) return res.status(400).json({ message: 'Invalid submission ID.' });
    const submission = await prisma.assignmentSubmission.findUnique({
      where: { id },
      include: { attempts: { orderBy: { createdAt: 'asc' } } },
    });
    if (!submission) return res.status(404).json({ message: 'Submission not found.' });
    if (submission.userId !== req.user.id && req.user.role !== 'ADMIN') {
      return res.status(403).json({ message: 'Access denied.' });
    }
    res.json({ submissionId: submission.id, attempts: submission.attempts });
  } catch (err: any) {
    logger.error('Assignment history error:', err);
    next(err);
  }
});

// GET /api/assignments/:courseId/solutions?weekNumber=N - Peer solutions browser (issue #75)
// Only learners with an APPROVED submission for that week can view peers; only APPROVED + shareSolution
// submissions are shown; no PII (email, phone) is ever exposed.
router.get('/:courseId/solutions', authenticateToken, async (req: any, res: Response, next: NextFunction): Promise<any> => {
  try {
    const { courseId } = req.params as any;
    const weekNumber = parseInt(req.query.weekNumber as string);
    const userId = req.user.id;

    if (isNaN(weekNumber)) {
      return res.status(400).json({ message: 'Valid weekNumber query param is required.' });
    }

    // TASK 4: ACTIVE enrollment required to browse peer solutions.

    // Gate: viewer must have this week approved before browsing peers (freeCodeCamp-style)
    const mySubmission = await prisma.assignmentSubmission.findUnique({
      where: { userId_courseId_weekNumber: { userId, courseId, weekNumber } }
    });
    if (!mySubmission || mySubmission.status !== 'APPROVED') {
      return res.status(403).json({
        message: 'Complete this week and get it approved to view peer solutions.'
      });
    }

    const solutions = await prisma.assignmentSubmission.findMany({
      where: {
        courseId,
        weekNumber,
        status: 'APPROVED',
        shareSolution: true,
        userId: { not: userId }
      },
      select: {
        id: true,
        fileName: true,
        fileUrl: true,
        submittedAt: true,
        user: {
          select: { id: true, name: true, avatarUrl: true }
        }
      },
      orderBy: { submittedAt: 'desc' }
    });

    res.json({ solutions });
  } catch (err: any) {
    logger.error('Fetch peer solutions error:', err);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// PATCH /api/assignments/:id/privacy - toggle own solution sharing (issue #75)
router.patch(
  '/:id/privacy',
  authenticateToken,
  validateBody(['shareSolution']),
  async (req: Request, res: Response, next: NextFunction): Promise<any> => {
    try {
      const id = parseInt(req.params.id as string);
      const { shareSolution } = req.body as any;

      const submission = await prisma.assignmentSubmission.findUnique({ where: { id } });
      if (!submission) return res.status(404).json({ message: 'Submission not found.' });

      // TASK 4: premium operation on a course's learning record — enrollment required.

      const isOwner = (req as any).user.id === submission.userId;
      const isAdminUser = (req as any).user.role === 'ADMIN';
      if (!isOwner && !isAdminUser) {
        return res.status(403).json({ message: 'You can only update your own submission.' });
      }

      const updated = await prisma.assignmentSubmission.update({
        where: { id },
        data: { shareSolution: !!shareSolution }
      });

      logger.info(`User ${(req as any).user.id} set assignment ${id} shareSolution=${updated.shareSolution}`);
      res.json({ success: true, shareSolution: updated.shareSolution });
    } catch (err: any) {
      logger.error('Update assignment privacy error:', err);
      next(err);
    }
  }
);

export default router;
