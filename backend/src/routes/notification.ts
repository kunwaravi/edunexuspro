import { Router, Response, NextFunction } from 'express';
import { authenticateToken, isAdmin } from '../middleware/auth';
import prisma from '../lib/prisma';
import { createNotification } from '../services/notificationService';
import {
  deleteNotification,
  getUnreadCount,
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from '../services/notificationService';

const router = Router();

// POST /api/notifications/admin/broadcast — send announcement to all students
router.post('/admin/broadcast', authenticateToken, isAdmin, async (req: any, res: Response, next: NextFunction) => {
  try {
    const title = typeof req.body?.title === 'string' ? req.body.title.trim() : '';
    const message = typeof req.body?.message === 'string' ? req.body.message.trim() : '';
    const link = typeof req.body?.link === 'string' && req.body.link.trim() ? req.body.link.trim().slice(0, 500) : null;
    const sendEmail = Boolean(req.body?.sendEmail);
    if (!title || title.length > 200) return res.status(400).json({ message: 'title is required (max 200 chars).' });
    if (!message || message.length > 2000) return res.status(400).json({ message: 'message is required (max 2000 chars).' });
    if (link && !link.startsWith('/')) return res.status(400).json({ message: 'link must be a relative app path starting with /.' });

    const users = await prisma.user.findMany({ where: { role: 'USER' }, select: { id: true } });
    let created = 0;
    for (const u of users) {
      try {
        await createNotification({ userId: u.id, type: 'ADMIN_ANNOUNCEMENT', title, message, link, sendEmail });
        created++;
      } catch {
        /* continue with remaining users */
      }
    }
    res.status(201).json({ success: true, recipients: created, totalUsers: users.length });
  } catch (error) { next(error); }
});

// GET /api/notifications - paginated list + unread count
router.get('/', authenticateToken, async (req: any, res: Response, next: NextFunction) => {
  try {
    const page = typeof req.query.page === 'string' ? parseInt(req.query.page, 10) : undefined;
    const limit = typeof req.query.limit === 'string' ? parseInt(req.query.limit, 10) : undefined;
    const unreadOnly = req.query.unread === 'true';
    const data = await listNotifications(req.user.id, { page, limit, unreadOnly });
    res.json(data);
  } catch (error) {
    next(error);
  }
});

// GET /api/notifications/unread-count
router.get('/unread-count', authenticateToken, async (req: any, res: Response, next: NextFunction) => {
  try {
    const count = await getUnreadCount(req.user.id);
    res.json({ count });
  } catch (error) {
    next(error);
  }
});

// POST /api/notifications/read-all
router.post('/read-all', authenticateToken, async (req: any, res: Response, next: NextFunction) => {
  try {
    res.json(await markAllNotificationsRead(req.user.id));
  } catch (error) {
    next(error);
  }
});

// POST /api/notifications/:id/read
router.post('/:id/read', authenticateToken, async (req: any, res: Response, next: NextFunction) => {
  try {
    const id = parseInt(req.params.id as string, 10);
    if (!Number.isFinite(id)) return res.status(400).json({ message: 'Invalid notification ID.' });
    const updated = await markNotificationRead(req.user.id, id);
    if (!updated) return res.status(404).json({ message: 'Notification not found.' });
    res.json(updated);
  } catch (error) {
    next(error);
  }
});

// DELETE /api/notifications/:id
router.delete('/:id', authenticateToken, async (req: any, res: Response, next: NextFunction) => {
  try {
    const id = parseInt(req.params.id as string, 10);
    if (!Number.isFinite(id)) return res.status(400).json({ message: 'Invalid notification ID.' });
    const result = await deleteNotification(req.user.id, id);
    if (!result) return res.status(404).json({ message: 'Notification not found.' });
    res.json(result);
  } catch (error) {
    next(error);
  }
});

export default router;
