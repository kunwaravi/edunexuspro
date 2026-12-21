import { Router, Request, Response, NextFunction } from 'express';
import { authenticateToken, isAdmin } from '../middleware/auth';
import { rateLimiter } from '../middleware/rateLimiter';
import * as svc from '../services/workshopLabService';

export const workshopRouter = Router();
export const labRouter = Router();

const parseId = (raw: string): number | null => {
  const n = parseInt(raw, 10);
  return Number.isFinite(n) && n > 0 ? n : null;
};

// --- Workshops -------------------------------------------------------------

workshopRouter.get('/:topicId', authenticateToken, async (req: any, res: Response, next: NextFunction) => {
  try {
    const topicId = parseId(req.params.topicId as string);
    if (!topicId) return res.status(400).json({ message: 'Invalid topic ID.' });
    res.json(await svc.getWorkshop(req.user.id, topicId));
  } catch (error) {
    next(error);
  }
});

workshopRouter.post('/:topicId/steps/:stepId/run', authenticateToken, rateLimiter(20, 60_000), async (req: any, res: Response, next: NextFunction) => {
  try {
    const topicId = parseId(req.params.topicId as string);
    const stepId = parseId(req.params.stepId as string);
    if (!topicId || !stepId) return res.status(400).json({ message: 'Invalid IDs.' });
    const code = req.body?.code;
    if (typeof code !== 'string' || code.length === 0) {
      return res.status(400).json({ message: 'code is required.' });
    }
    res.json(await svc.runWorkshopStep(req.user.id, topicId, stepId, code));
  } catch (error) {
    next(error);
  }
});

// Admin: upsert/delete workshop steps
workshopRouter.put('/admin/:topicId/steps', authenticateToken, isAdmin, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const topicId = parseId(req.params.topicId as string);
    if (!topicId) return res.status(400).json({ message: 'Invalid topic ID.' });
    res.json(await svc.upsertWorkshopStep(topicId, req.body || {}));
  } catch (error) {
    next(error);
  }
});

workshopRouter.delete('/admin/:topicId/steps/:stepId', authenticateToken, isAdmin, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const topicId = parseId(req.params.topicId as string);
    const stepId = parseId(req.params.stepId as string);
    if (!topicId || !stepId) return res.status(400).json({ message: 'Invalid IDs.' });
    res.json(await svc.deleteWorkshopStep(topicId, stepId));
  } catch (error) {
    next(error);
  }
});

// --- Labs ------------------------------------------------------------------

labRouter.get('/:topicId', authenticateToken, async (req: any, res: Response, next: NextFunction) => {
  try {
    const topicId = parseId(req.params.topicId as string);
    if (!topicId) return res.status(400).json({ message: 'Invalid topic ID.' });
    res.json(await svc.getLab(req.user.id, topicId));
  } catch (error) {
    next(error);
  }
});

labRouter.post('/:topicId/run', authenticateToken, rateLimiter(20, 60_000), async (req: any, res: Response, next: NextFunction) => {
  try {
    const topicId = parseId(req.params.topicId as string);
    if (!topicId) return res.status(400).json({ message: 'Invalid topic ID.' });
    const code = req.body?.code;
    if (typeof code !== 'string' || code.length === 0) {
      return res.status(400).json({ message: 'code is required.' });
    }
    res.json(await svc.runLab(req.user.id, topicId, code));
  } catch (error) {
    next(error);
  }
});

labRouter.put('/admin/:topicId', authenticateToken, isAdmin, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const topicId = parseId(req.params.topicId as string);
    if (!topicId) return res.status(400).json({ message: 'Invalid topic ID.' });
    res.json(await svc.upsertLab(topicId, req.body || {}));
  } catch (error) {
    next(error);
  }
});

labRouter.delete('/admin/:topicId', authenticateToken, isAdmin, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const topicId = parseId(req.params.topicId as string);
    if (!topicId) return res.status(400).json({ message: 'Invalid topic ID.' });
    res.json(await svc.deleteLab(topicId));
  } catch (error) {
    next(error);
  }
});
