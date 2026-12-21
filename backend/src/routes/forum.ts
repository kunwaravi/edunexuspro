import { Router, Response, NextFunction } from 'express';
import prisma from '../lib/prisma';
import { authenticateToken, isAdmin } from '../middleware/auth';
import { rateLimiter } from '../middleware/rateLimiter';
import { notify } from '../services/notificationService';
import { logger } from '../lib/logger';
import { validateBody } from '../middleware/validate';
import { buildForumListWhere } from '../lib/forumScope';
import {
  normalizeReportStatus,
  validateForumCommentInput,
  validateForumPostInput,
  validateReportInput,
} from '../lib/forumRules';

const router = Router();

const USER_PUBLIC_SELECT = {
  id: true,
  name: true,
  avatarUrl: true,
  role: true,
} as const;

const parseId = (raw: string): number | null => {
  const n = parseInt(raw, 10);
  return Number.isFinite(n) && n > 0 ? n : null;
};

// GET /api/forum - Fetch discussion forum threads (auth; free learning)
router.get('/', authenticateToken, async (req: any, res: Response, next: NextFunction): Promise<any> => {
  try {
    const { courseId, search, page = '1', limit = '10', includeHidden } = req.query;
    const isAdminUser = req.user.role === 'ADMIN';
    const showHidden = isAdminUser && includeHidden === 'true';

    const pageNum = Math.max(1, parseInt(page as string));
    const limitNum = Math.min(Math.max(1, parseInt(limit as string)), 100);
    const skip = (pageNum - 1) * limitNum;

    const whereClause: any = buildForumListWhere({
      isAdmin: isAdminUser,
      courseId: typeof courseId === 'string' ? courseId : undefined,
      search: typeof search === 'string' && search ? search : undefined,
      enrolledCourseIds: [],
    });
    if (!showHidden) whereClause.isHidden = false;

    const [discussions, total] = await Promise.all([
      prisma.discussion.findMany({
        where: whereClause,
        include: {
          user: { select: USER_PUBLIC_SELECT },
          comments: {
            where: showHidden ? {} : { isHidden: false },
            include: { user: { select: USER_PUBLIC_SELECT } },
            orderBy: { createdAt: 'asc' },
          },
          _count: { select: { comments: true, reports: true } },
        },
        orderBy: [{ isPinned: 'desc' }, { createdAt: 'desc' }],
        skip,
        take: limitNum,
      }),
      prisma.discussion.count({ where: whereClause }),
    ]);

    res.json({
      discussions,
      meta: {
        total,
        page: pageNum,
        limit: limitNum,
        totalPages: Math.ceil(total / limitNum),
      },
    });
  } catch (error: any) {
    logger.error('Fetch forum threads error:', error);
    next(error);
  }
});

// GET /api/forum/admin/reports - Moderation report queue
router.get('/admin/reports', authenticateToken, isAdmin, async (req: any, res: Response, next: NextFunction): Promise<any> => {
  try {
    const status = normalizeReportStatus(req.query.status) || 'OPEN';
    const reports = await prisma.forumReport.findMany({
      where: { status },
      orderBy: { createdAt: 'desc' },
      include: {
        reporter: { select: { id: true, name: true, email: true } },
        post: { select: { id: true, title: true, isHidden: true, userId: true } },
        comment: { select: { id: true, content: true, isHidden: true, postId: true, userId: true } },
      },
      take: 200,
    });
    res.json({ reports });
  } catch (error: any) {
    logger.error('Fetch forum reports error:', error);
    next(error);
  }
});

// PATCH /api/forum/admin/reports/:id - Resolve/dismiss a report
router.patch('/admin/reports/:id', authenticateToken, isAdmin, async (req: any, res: Response, next: NextFunction): Promise<any> => {
  try {
    const id = parseId(req.params.id as string);
    if (!id) return res.status(400).json({ message: 'Invalid report ID.' });
    const status = normalizeReportStatus(req.body?.status);
    if (!status) return res.status(400).json({ message: 'status must be OPEN, RESOLVED or DISMISSED.' });
    const existing = await prisma.forumReport.findUnique({ where: { id } });
    if (!existing) return res.status(404).json({ message: 'Report not found.' });
    const updated = await prisma.forumReport.update({
      where: { id },
      data: {
        status,
        resolvedAt: status === 'OPEN' ? null : new Date(),
        resolvedBy: status === 'OPEN' ? null : req.user.id,
      },
    });
    res.json(updated);
  } catch (error: any) {
    logger.error('Update forum report error:', error);
    next(error);
  }
});

// GET /api/forum/:postId - Fetch a single discussion post with visible comments
router.get('/:postId', authenticateToken, async (req: any, res: Response, next: NextFunction): Promise<any> => {
  try {
    const postIdNum = parseId(req.params.postId as string);
    if (!postIdNum) return res.status(400).json({ message: 'Invalid discussion post ID.' });

    const discussion = await prisma.discussion.findUnique({
      where: { id: postIdNum },
      include: {
        user: { select: USER_PUBLIC_SELECT },
        comments: {
          where: req.user.role === 'ADMIN' ? {} : { isHidden: false },
          include: { user: { select: USER_PUBLIC_SELECT } },
          orderBy: { createdAt: 'asc' },
        },
      },
    });
    if (!discussion || (discussion.isHidden && req.user.role !== 'ADMIN')) {
      return res.status(404).json({ message: 'Discussion post not found.' });
    }
    res.json({ discussion });
  } catch (error: any) {
    logger.error('Fetch single thread error:', error);
    next(error);
  }
});

// POST /api/forum - Create a new discussion post (rate-limited, validated)
router.post(
  '/',
  authenticateToken,
  rateLimiter(10, 60_000),
  validateBody(['title', 'content']),
  async (req: any, res: Response, next: NextFunction): Promise<any> => {
    try {
      const validationError = validateForumPostInput(req.body || {});
      if (validationError) return res.status(400).json({ message: validationError });
      const { title, content, courseId } = req.body;
      const userId = req.user.id;

      const newPost = await prisma.discussion.create({
        data: {
          title: String(title).trim(),
          content: String(content).trim(),
          userId,
          courseId: courseId || null,
        },
        include: {
          user: { select: USER_PUBLIC_SELECT },
          comments: true,
        },
      });
      logger.info(`User ${userId} created discussion post: "${newPost.title}"`);
      res.status(201).json(newPost);
    } catch (error: any) {
      logger.error('Create forum post error:', error);
      next(error);
    }
  }
);

// PATCH /api/forum/:postId - Edit own post (owner/admin)
router.patch('/:postId', authenticateToken, async (req: any, res: Response, next: NextFunction): Promise<any> => {
  try {
    const postIdNum = parseId(req.params.postId as string);
    if (!postIdNum) return res.status(400).json({ message: 'Invalid discussion post ID.' });
    const post = await prisma.discussion.findUnique({ where: { id: postIdNum } });
    if (!post) return res.status(404).json({ message: 'Post not found.' });
    if (req.user.role !== 'ADMIN' && post.userId !== req.user.id) {
      return res.status(403).json({ message: 'You can only edit your own posts.' });
    }
    const nextTitle = req.body?.title !== undefined ? req.body.title : post.title;
    const nextContent = req.body?.content !== undefined ? req.body.content : post.content;
    const validationError = validateForumPostInput({ title: nextTitle, content: nextContent });
    if (validationError) return res.status(400).json({ message: validationError });
    const updated = await prisma.discussion.update({
      where: { id: postIdNum },
      data: { title: String(nextTitle).trim(), content: String(nextContent).trim() },
      include: { user: { select: USER_PUBLIC_SELECT } },
    });
    res.json(updated);
  } catch (error: any) {
    next(error);
  }
});

// PATCH /api/forum/:postId/moderate - Pin / lock / hide (admin)
router.patch('/:postId/moderate', authenticateToken, isAdmin, async (req: any, res: Response, next: NextFunction): Promise<any> => {
  try {
    const postIdNum = parseId(req.params.postId as string);
    if (!postIdNum) return res.status(400).json({ message: 'Invalid discussion post ID.' });
    const data: Record<string, boolean> = {};
    if (req.body?.isPinned !== undefined) data.isPinned = Boolean(req.body.isPinned);
    if (req.body?.isLocked !== undefined) data.isLocked = Boolean(req.body.isLocked);
    if (req.body?.isHidden !== undefined) data.isHidden = Boolean(req.body.isHidden);
    if (Object.keys(data).length === 0) return res.status(400).json({ message: 'Provide isPinned, isLocked or isHidden.' });
    const existing = await prisma.discussion.findUnique({ where: { id: postIdNum } });
    if (!existing) return res.status(404).json({ message: 'Post not found.' });
    const updated = await prisma.discussion.update({ where: { id: postIdNum }, data });
    res.json(updated);
  } catch (error: any) {
    next(error);
  }
});

// POST /api/forum/:postId/comment - Add a comment/reply
router.post(
  '/:postId/comment',
  authenticateToken,
  rateLimiter(20, 60_000),
  validateBody(['content']),
  async (req: any, res: Response, next: NextFunction): Promise<any> => {
    try {
      const postIdNum = parseId(req.params.postId as string);
      if (!postIdNum) return res.status(400).json({ message: 'Invalid discussion post ID.' });
      const validationError = validateForumCommentInput(req.body?.content);
      if (validationError) return res.status(400).json({ message: validationError });
      const userId = req.user.id;

      const discussion = await prisma.discussion.findUnique({ where: { id: postIdNum } });
      if (!discussion || (discussion.isHidden && req.user.role !== 'ADMIN')) {
        return res.status(404).json({ message: 'Discussion post not found.' });
      }
      if (discussion.isLocked && req.user.role !== 'ADMIN') {
        return res.status(403).json({ message: 'This discussion is locked. New replies are disabled.' });
      }

      const comment = await prisma.forumComment.create({
        data: {
          content: String(req.body.content).trim(),
          postId: postIdNum,
          userId,
        },
        include: { user: { select: USER_PUBLIC_SELECT } },
      });
      if (discussion.userId !== userId) {
        notify({
          userId: discussion.userId,
          type: 'FORUM_REPLY',
          title: 'New reply on your discussion',
          message: `${req.user.name || 'A learner'} replied: ${String(req.body.content).trim().slice(0, 140)}`,
          link: `/forum/${postIdNum}`,
          sendEmail: false,
        });
      }
      logger.info(`User ${userId} replied to discussion post ID ${postIdNum}`);
      res.status(201).json(comment);
    } catch (error: any) {
      logger.error('Create forum reply error:', error);
      next(error);
    }
  }
);

// PATCH /api/forum/comment/:commentId - Edit own comment (owner/admin)
router.patch('/comment/:commentId', authenticateToken, async (req: any, res: Response, next: NextFunction): Promise<any> => {
  try {
    const commentIdNum = parseId(req.params.commentId as string);
    if (!commentIdNum) return res.status(400).json({ message: 'Invalid comment ID.' });
    const comment = await prisma.forumComment.findUnique({ where: { id: commentIdNum } });
    if (!comment) return res.status(404).json({ message: 'Comment not found.' });
    if (req.user.role !== 'ADMIN' && comment.userId !== req.user.id) {
      return res.status(403).json({ message: 'You can only edit your own comments.' });
    }
    const validationError = validateForumCommentInput(req.body?.content);
    if (validationError) return res.status(400).json({ message: validationError });
    const updated = await prisma.forumComment.update({
      where: { id: commentIdNum },
      data: { content: String(req.body.content).trim() },
      include: { user: { select: USER_PUBLIC_SELECT } },
    });
    res.json(updated);
  } catch (error: any) {
    next(error);
  }
});

// PATCH /api/forum/comment/:commentId/moderate - Staff-answer / hide (admin)
router.patch('/comment/:commentId/moderate', authenticateToken, isAdmin, async (req: any, res: Response, next: NextFunction): Promise<any> => {
  try {
    const commentIdNum = parseId(req.params.commentId as string);
    if (!commentIdNum) return res.status(400).json({ message: 'Invalid comment ID.' });
    const data: Record<string, boolean> = {};
    if (req.body?.isStaffAnswer !== undefined) data.isStaffAnswer = Boolean(req.body.isStaffAnswer);
    if (req.body?.isHidden !== undefined) data.isHidden = Boolean(req.body.isHidden);
    if (Object.keys(data).length === 0) return res.status(400).json({ message: 'Provide isStaffAnswer or isHidden.' });
    const existing = await prisma.forumComment.findUnique({ where: { id: commentIdNum } });
    if (!existing) return res.status(404).json({ message: 'Comment not found.' });
    const updated = await prisma.forumComment.update({ where: { id: commentIdNum }, data });
    res.json(updated);
  } catch (error: any) {
    next(error);
  }
});

// POST /api/forum/report - Report a post or comment
router.post('/report', authenticateToken, rateLimiter(10, 60_000), async (req: any, res: Response, next: NextFunction): Promise<any> => {
  try {
    const postId = req.body?.postId ? parseId(String(req.body.postId)) : null;
    const commentId = req.body?.commentId ? parseId(String(req.body.commentId)) : null;
    if ((!postId && !commentId) || (postId && commentId)) {
      return res.status(400).json({ message: 'Provide exactly one of postId or commentId.' });
    }
    const validationError = validateReportInput({ reason: req.body?.reason });
    if (validationError) return res.status(400).json({ message: validationError });

    if (postId) {
      const post = await prisma.discussion.findUnique({ where: { id: postId }, select: { id: true } });
      if (!post) return res.status(404).json({ message: 'Post not found.' });
    } else if (commentId) {
      const comment = await prisma.forumComment.findUnique({ where: { id: commentId }, select: { id: true } });
      if (!comment) return res.status(404).json({ message: 'Comment not found.' });
    }

    const duplicate = await prisma.forumReport.findFirst({
      where: {
        reporterId: req.user.id,
        status: 'OPEN',
        ...(postId ? { postId } : { commentId }),
      },
    });
    if (duplicate) {
      return res.status(200).json({ duplicate: true, report: duplicate });
    }

    const report = await prisma.forumReport.create({
      data: {
        postId: postId ?? null,
        commentId: commentId ?? null,
        reporterId: req.user.id,
        reason: String(req.body.reason).trim(),
      },
    });
    res.status(201).json(report);
  } catch (error: any) {
    logger.error('Create forum report error:', error);
    next(error);
  }
});

// DELETE /api/forum/comment/:commentId - Delete own comment or admin
router.delete('/comment/:commentId', authenticateToken, async (req: any, res: Response, next: NextFunction): Promise<any> => {
  try {
    const commentIdNum = parseId(req.params.commentId as string);
    if (!commentIdNum) return res.status(400).json({ message: 'Invalid comment ID.' });
    const comment = await prisma.forumComment.findUnique({ where: { id: commentIdNum } });
    if (!comment) return res.status(404).json({ message: 'Comment not found.' });
    if (req.user.role !== 'ADMIN' && comment.userId !== req.user.id) {
      return res.status(403).json({ message: 'Access denied: You are not authorized to delete this comment.' });
    }
    await prisma.forumComment.delete({ where: { id: commentIdNum } });
    logger.info(`Forum comment ID ${commentIdNum} deleted by user ${req.user.id}.`);
    res.json({ success: true, message: 'Comment deleted successfully.' });
  } catch (error: any) {
    logger.error('Delete forum comment error:', error);
    next(error);
  }
});

// DELETE /api/forum/:postId - Delete own post or admin
router.delete('/:postId', authenticateToken, async (req: any, res: Response, next: NextFunction): Promise<any> => {
  try {
    const postIdNum = parseId(req.params.postId as string);
    if (!postIdNum) return res.status(400).json({ message: 'Invalid ID.' });
    const post = await prisma.discussion.findUnique({ where: { id: postIdNum } });
    if (!post) return res.status(404).json({ message: 'Post not found.' });
    if (req.user.role !== 'ADMIN' && post.userId !== req.user.id) {
      return res.status(403).json({ message: 'Access denied.' });
    }
    await prisma.discussion.delete({ where: { id: postIdNum } });
    logger.info(`Discussion post ID ${postIdNum} deleted.`);
    res.json({ message: 'Discussion post deleted successfully.' });
  } catch (error: any) {
    logger.error('Delete forum post error:', error);
    next(error);
  }
});

export default router;
