import { Router, Response, NextFunction } from 'express';
import { authenticateToken, isAdmin } from '../middleware/auth';
import {
  getAchievements,
  getActivityHeatmap,
  getActivityTimeline,
  getAdminTimeseries,
  getStudentAnalyticsSummary,
} from '../services/analyticsService';

const router = Router();

router.get('/me/summary', authenticateToken, async (req: any, res: Response, next: NextFunction) => {
  try {
    res.json(await getStudentAnalyticsSummary(req.user.id));
  } catch (error) { next(error); }
});

router.get('/me/heatmap', authenticateToken, async (req: any, res: Response, next: NextFunction) => {
  try {
    const days = typeof req.query.days === 'string' ? parseInt(req.query.days, 10) : 180;
    res.json(await getActivityHeatmap(req.user.id, Number.isFinite(days) ? days : 180));
  } catch (error) { next(error); }
});

router.get('/me/timeline', authenticateToken, async (req: any, res: Response, next: NextFunction) => {
  try {
    const limit = typeof req.query.limit === 'string' ? parseInt(req.query.limit, 10) : 20;
    res.json(await getActivityTimeline(req.user.id, Number.isFinite(limit) ? limit : 20));
  } catch (error) { next(error); }
});

router.get('/me/achievements', authenticateToken, async (req: any, res: Response, next: NextFunction) => {
  try {
    const data = await getAchievements(req.user.id);
    if (!data) return res.status(404).json({ message: 'User not found.' });
    res.json(data);
  } catch (error) { next(error); }
});

router.get('/admin/timeseries', authenticateToken, isAdmin, async (req: any, res: Response, next: NextFunction) => {
  try {
    const days = typeof req.query.days === 'string' ? parseInt(req.query.days, 10) : 30;
    res.json(await getAdminTimeseries(Number.isFinite(days) ? days : 30));
  } catch (error) { next(error); }
});

export default router;
