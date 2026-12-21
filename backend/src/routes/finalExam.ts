import { Router, Request, Response, NextFunction } from 'express';
import { authenticateToken, isAdmin } from '../middleware/auth';
import * as finalExamService from '../services/finalExamService';

const router = Router();

const parseId = (raw: string): number | null => {
  const n = parseInt(raw, 10);
  return Number.isFinite(n) && n > 0 ? n : null;
};

// GET /api/final-exam/:courseId/meta — exam config, eligibility, attempts, active timer
router.get('/:courseId/meta', authenticateToken, async (req: any, res: Response, next: NextFunction) => {
  try {
    const meta = await finalExamService.getExamMeta(req.user.id, req.params.courseId as string);
    res.json(meta);
  } catch (error) {
    next(error);
  }
});

// POST /api/final-exam/:courseId/start — start (or resume) a free final exam attempt
router.post('/:courseId/start', authenticateToken, async (req: any, res: Response, next: NextFunction) => {
  try {
    const result = await finalExamService.startExam(req.user.id, req.params.courseId as string, {
      isAdmin: req.user.role === 'ADMIN',
    });
    res.json(result);
  } catch (error) {
    next(error);
  }
});

// POST /api/final-exam/:courseId/submit — server-grade the active attempt (answers keyed by question id)
router.post('/:courseId/submit', authenticateToken, async (req: any, res: Response, next: NextFunction) => {
  try {
    const answers = req.body?.answers;
    if (!answers || typeof answers !== 'object' || Array.isArray(answers)) {
      return res.status(400).json({ message: 'answers object is required.' });
    }
    const result = await finalExamService.submitExam(req.user.id, req.params.courseId as string, answers);
    res.json(result);
  } catch (error) {
    next(error);
  }
});

// GET /api/final-exam/:courseId/history — completed attempts for the current student
router.get('/:courseId/history', authenticateToken, async (req: any, res: Response, next: NextFunction) => {
  try {
    const history = await finalExamService.getExamHistory(req.user.id, req.params.courseId as string);
    res.json(history);
  } catch (error) {
    next(error);
  }
});

// --- Admin question management ---------------------------------------------

router.get('/admin/:courseId/questions', authenticateToken, isAdmin, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const questions = await finalExamService.listExamQuestions(req.params.courseId as string);
    res.json(questions);
  } catch (error) {
    next(error);
  }
});

router.post('/admin/:courseId/questions', authenticateToken, isAdmin, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { text, options, correctAnswer, explanation } = req.body || {};
    const question = await finalExamService.createExamQuestion(req.params.courseId as string, {
      text,
      options,
      correctAnswer,
      explanation,
    });
    res.status(201).json(question);
  } catch (error) {
    next(error);
  }
});

router.put('/admin/questions/:questionId', authenticateToken, isAdmin, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const id = parseId(req.params.questionId as string);
    if (!id) return res.status(400).json({ message: 'Invalid question ID.' });
    const { text, options, correctAnswer, explanation } = req.body || {};
    const question = await finalExamService.updateExamQuestion(id, { text, options, correctAnswer, explanation });
    res.json(question);
  } catch (error) {
    next(error);
  }
});

router.delete('/admin/questions/:questionId', authenticateToken, isAdmin, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const id = parseId(req.params.questionId as string);
    if (!id) return res.status(400).json({ message: 'Invalid question ID.' });
    const result = await finalExamService.deleteExamQuestion(id);
    res.json(result);
  } catch (error) {
    next(error);
  }
});

export default router;
