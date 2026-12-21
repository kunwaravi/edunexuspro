import { Router, Request, Response, NextFunction } from 'express';
import { authenticateToken, isAdmin } from '../middleware/auth';
import * as learningPathService from '../services/learningPathService';
import { normalizeOrderedCourseIds, validateLearningPathInput } from '../lib/learningPathRules';

const router = Router();

const parseId = (raw: string): number | null => {
  const n = parseInt(raw, 10);
  return Number.isFinite(n) && n > 0 ? n : null;
};

// GET /api/learning-paths - public list of published learning paths
router.get('/', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const paths = await learningPathService.listPublicLearningPaths();
    res.json(paths);
  } catch (error) {
    next(error);
  }
});

// GET /api/learning-paths/admin/all - admin list (including unpublished)
// Declared BEFORE /:slug so "admin" is not treated as a path slug.
router.get('/admin/all', authenticateToken, isAdmin, async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const paths = await learningPathService.adminListLearningPaths();
    res.json(paths);
  } catch (error) {
    next(error);
  }
});

// GET /api/learning-paths/:slug - public path detail with ordered courses
router.get('/:slug', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const path = await learningPathService.getPublicLearningPathBySlug(req.params.slug as string);
    if (!path) {
      return res.status(404).json({ message: 'Learning path not found.' });
    }
    res.json(path);
  } catch (error) {
    next(error);
  }
});

// ADMIN: create path
router.post('/', authenticateToken, isAdmin, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const errors = validateLearningPathInput(req.body || {}, { requireTitle: true });
    if (errors.length > 0) {
      return res.status(400).json({ message: `Validation error: ${errors.join(', ')}` });
    }
    const path = await learningPathService.createLearningPath({
      title: req.body.title,
      slug: req.body.slug,
      description: req.body.description,
      level: req.body.level ?? null,
      duration: req.body.duration ?? null,
      isPublished: req.body.isPublished,
      sortOrder: req.body.sortOrder,
    });
    res.status(201).json(path);
  } catch (error) {
    next(error);
  }
});

// ADMIN: update path metadata
router.put('/:id', authenticateToken, isAdmin, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const id = parseId(req.params.id as string);
    if (!id) return res.status(400).json({ message: 'Invalid learning path ID.' });
    const errors = validateLearningPathInput(req.body || {});
    if (errors.length > 0) {
      return res.status(400).json({ message: `Validation error: ${errors.join(', ')}` });
    }
    const path = await learningPathService.updateLearningPath(id, req.body || {});
    res.json(path);
  } catch (error) {
    next(error);
  }
});

// ADMIN: delete path
router.delete('/:id', authenticateToken, isAdmin, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const id = parseId(req.params.id as string);
    if (!id) return res.status(400).json({ message: 'Invalid learning path ID.' });
    const result = await learningPathService.deleteLearningPath(id);
    res.json(result);
  } catch (error) {
    next(error);
  }
});

// ADMIN: add course to path
router.post('/:id/courses', authenticateToken, isAdmin, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const id = parseId(req.params.id as string);
    if (!id) return res.status(400).json({ message: 'Invalid learning path ID.' });
    const courseId = typeof req.body?.courseId === 'string' ? req.body.courseId.trim() : '';
    if (!courseId) return res.status(400).json({ message: 'courseId is required.' });
    const path = await learningPathService.addCourseToLearningPath(id, courseId);
    res.status(201).json(path);
  } catch (error) {
    next(error);
  }
});

// ADMIN: remove course from path
router.delete('/:id/courses/:courseId', authenticateToken, isAdmin, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const id = parseId(req.params.id as string);
    if (!id) return res.status(400).json({ message: 'Invalid learning path ID.' });
    const path = await learningPathService.removeCourseFromLearningPath(id, req.params.courseId as string);
    res.json(path);
  } catch (error) {
    next(error);
  }
});

// ADMIN: reorder path courses (full ordered list)
router.put('/:id/courses/reorder', authenticateToken, isAdmin, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const id = parseId(req.params.id as string);
    if (!id) return res.status(400).json({ message: 'Invalid learning path ID.' });
    const courseIds = normalizeOrderedCourseIds(req.body?.courseIds);
    if (courseIds.length === 0) {
      return res.status(400).json({ message: 'courseIds must be a non-empty array.' });
    }
    const path = await learningPathService.reorderLearningPathCourses(id, courseIds);
    res.json(path);
  } catch (error) {
    next(error);
  }
});

export default router;
