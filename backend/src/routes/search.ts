import { Router, Response, NextFunction } from 'express';
import { authenticateToken } from '../middleware/auth';
import { rateLimiter } from '../middleware/rateLimiter';
import { searchAll } from '../services/searchService';

const router = Router();

// GET /api/search?q=... — global visibility-aware search (auth)
router.get('/', authenticateToken, rateLimiter(30, 60_000), async (req: any, res: Response, next: NextFunction) => {
  try {
    const results = await searchAll(req.query.q);
    res.json(results);
  } catch (error) {
    next(error);
  }
});

export default router;
