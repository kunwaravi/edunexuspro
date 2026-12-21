import { Router, Request, Response, NextFunction } from 'express';
import { authenticateToken } from '../middleware/auth';
import { getDashboardSummary } from '../services/dashboardService';

const router = Router();

// GET /api/dashboard/summary — authenticated student's dashboard data from active records
router.get('/summary', authenticateToken, async (req: any, res: Response, next: NextFunction) => {
  try {
    const summary = await getDashboardSummary(req.user.id);
    res.json(summary);
  } catch (error) {
    next(error);
  }
});

export default router;
