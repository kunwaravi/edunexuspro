import { Router, Response, NextFunction } from 'express';
import prisma from '../lib/prisma';
import { authenticateToken, isAdmin } from '../middleware/auth';
import { logger } from '../lib/logger';
import { validateBody } from '../middleware/validate';
import { getLeaderboard } from '../services/leaderboardService';
import { getDailyChallenge, submitDailyChallenge } from '../services/practiceService';
import { gradePracticeQuestions } from '../lib/practiceRules';
import { awardPointsWithClient } from '../services/pointsService';

const router = Router();

// --- ADMIN Practice Arena question management (P5-003) --------------------

const validatePracticeQuestionInput = (data: any, requireAll = true) => {
  const errors: string[] = [];
  if (requireAll || data.category !== undefined) {
    if (!data.category || typeof data.category !== 'string' || !data.category.trim()) errors.push('category is required.');
  }
  if (requireAll || data.topic !== undefined) {
    if (!data.topic || typeof data.topic !== 'string' || !data.topic.trim()) errors.push('topic is required.');
  }
  if (requireAll || data.difficulty !== undefined) {
    if (!data.difficulty || typeof data.difficulty !== 'string' || !data.difficulty.trim()) errors.push('difficulty is required.');
  }
  if (requireAll || data.text !== undefined) {
    if (!data.text || typeof data.text !== 'string' || !data.text.trim()) errors.push('text is required.');
  }
  if (requireAll || data.options !== undefined) {
    if (!Array.isArray(data.options) || data.options.length !== 4 || data.options.some((o: any) => typeof o !== 'string' || !o.trim())) {
      errors.push('options must be exactly 4 non-empty strings.');
    }
  }
  if (requireAll || data.correctAnswer !== undefined) {
    if (!data.correctAnswer || typeof data.correctAnswer !== 'string') errors.push('correctAnswer is required.');
    else if (Array.isArray(data.options) && !data.options.includes(data.correctAnswer)) errors.push('correctAnswer must match one of the options.');
  }
  return errors;
};

router.get('/admin/questions', authenticateToken, isAdmin, async (req: any, res: Response, next: NextFunction): Promise<any> => {
  try {
    const category = typeof req.query.category === 'string' && req.query.category ? req.query.category : undefined;
    const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
    const page = Math.max(1, parseInt((req.query.page as string) || '1', 10) || 1);
    const limit = Math.min(Math.max(1, parseInt((req.query.limit as string) || '50', 10) || 50), 100);
    const where: any = {
      ...(category ? { category } : {}),
      ...(search ? { OR: [{ text: { contains: search, mode: 'insensitive' } }, { topic: { contains: search, mode: 'insensitive' } }] } : {}),
    };
    const [questions, total] = await Promise.all([
      prisma.practiceQuestion.findMany({ where, orderBy: [{ category: 'asc' }, { topic: 'asc' }, { id: 'asc' }], skip: (page - 1) * limit, take: limit }),
      prisma.practiceQuestion.count({ where }),
    ]);
    res.json({ questions, meta: { total, page, limit, totalPages: Math.max(1, Math.ceil(total / limit)) } });
  } catch (error) { next(error); }
});

router.post('/admin/questions', authenticateToken, isAdmin, async (req: any, res: Response, next: NextFunction): Promise<any> => {
  try {
    const errors = validatePracticeQuestionInput(req.body || {}, true);
    if (errors.length > 0) return res.status(400).json({ message: errors.join(' ') });
    const { category, topic, difficulty, text, options, correctAnswer, explanation } = req.body;
    const question = await prisma.practiceQuestion.create({
      data: {
        category: String(category).trim(),
        topic: String(topic).trim(),
        difficulty: String(difficulty).trim(),
        text: String(text).trim(),
        options: options.map((o: string) => o.trim()),
        correctAnswer: String(correctAnswer),
        explanation: explanation ? String(explanation).trim() : null,
      },
    });
    res.status(201).json(question);
  } catch (error) { next(error); }
});

router.put('/admin/questions/:id', authenticateToken, isAdmin, async (req: any, res: Response, next: NextFunction): Promise<any> => {
  try {
    const id = parseInt(req.params.id as string, 10);
    if (!Number.isFinite(id)) return res.status(400).json({ message: 'Invalid question ID.' });
    const existing = await prisma.practiceQuestion.findUnique({ where: { id } });
    if (!existing) return res.status(404).json({ message: 'Question not found.' });
    const merged = { ...existing, ...req.body };
    const errors = validatePracticeQuestionInput(merged, true);
    if (errors.length > 0) return res.status(400).json({ message: errors.join(' ') });
    const updated = await prisma.practiceQuestion.update({
      where: { id },
      data: {
        category: String(merged.category).trim(),
        topic: String(merged.topic).trim(),
        difficulty: String(merged.difficulty).trim(),
        text: String(merged.text).trim(),
        options: merged.options.map((o: string) => String(o).trim()),
        correctAnswer: String(merged.correctAnswer),
        explanation: merged.explanation ? String(merged.explanation).trim() : null,
      },
    });
    res.json(updated);
  } catch (error) { next(error); }
});

router.delete('/admin/questions/:id', authenticateToken, isAdmin, async (req: any, res: Response, next: NextFunction): Promise<any> => {
  try {
    const id = parseInt(req.params.id as string, 10);
    if (!Number.isFinite(id)) return res.status(400).json({ message: 'Invalid question ID.' });
    const deleted = await prisma.practiceQuestion.deleteMany({ where: { id } });
    if (deleted.count === 0) return res.status(404).json({ message: 'Question not found.' });
    res.json({ success: true });
  } catch (error) { next(error); }
});

// Practice categories are derived from the seeded question bank (no hardcoded
// list) so new topics/categories appear automatically.

const getPracticeCategories = async (): Promise<string[]> => {
  const rows = await prisma.practiceQuestion.findMany({
    select: { category: true },
    distinct: ['category'],
    orderBy: { category: 'asc' },
  });
  return rows.map((r) => r.category);
};

// GET /api/practice/meta - categories with counts + topics + difficulties for filters
router.get('/meta', authenticateToken, async (req: any, res: Response, next: NextFunction): Promise<any> => {
  try {
    const category = typeof req.query.category === 'string' && req.query.category ? req.query.category : undefined;
    const where = category ? { category } : {};
    const [grouped, topicRows, difficultyRows] = await Promise.all([
      prisma.practiceQuestion.groupBy({ by: ['category'], _count: { _all: true }, orderBy: { category: 'asc' } }),
      prisma.practiceQuestion.findMany({ where, select: { topic: true }, distinct: ['topic'], orderBy: { topic: 'asc' } }),
      prisma.practiceQuestion.findMany({ where, select: { difficulty: true }, distinct: ['difficulty'], orderBy: { difficulty: 'asc' } }),
    ]);
    res.json({
      categories: grouped.map((g) => ({ name: g.category, count: g._count._all })),
      topics: topicRows.map((t) => t.topic).filter(Boolean),
      difficulties: difficultyRows.map((d) => d.difficulty).filter(Boolean),
    });
  } catch (error: any) {
    logger.error('Fetch practice meta error:', error);
    next(error);
  }
});

// GET /api/practice/questions - Fetch practice questions by category (+ optional topic/difficulty/limit)
router.get('/questions', authenticateToken, async (req: any, res: Response, next: NextFunction): Promise<any> => {
  try {
    const { category, topic, difficulty, limit } = req.query;

    const validCategories = await getPracticeCategories();
    if (!category || !validCategories.includes(category)) {
      return res.status(400).json({
        message: `Valid category is required (${validCategories.join(', ') || 'none available'}).`
      });
    }

    const limitNum = typeof limit === 'string' && parseInt(limit, 10) > 0
      ? Math.min(parseInt(limit, 10), 100)
      : undefined;

    const questions = await prisma.practiceQuestion.findMany({
      where: {
        category,
        ...(topic ? { topic: String(topic) } : {}),
        ...(difficulty ? { difficulty: String(difficulty) } : {}),
      },
      orderBy: { id: 'asc' },
      ...(limitNum ? { take: limitNum } : {}),
    });

    // Map questions to omit correct answers and explanations for anti-cheat
    const safeQuestions = questions.map(({ correctAnswer, explanation, ...q }) => ({
      ...q,
      options: typeof q.options === 'string' ? JSON.parse(q.options) : q.options,
    }));

    res.json({
      category,
      filters: {
        topic: topic ? String(topic) : null,
        difficulty: difficulty ? String(difficulty) : null,
        limit: limitNum ?? null,
      },
      questions: safeQuestions,
    });
  } catch (error: any) {
    logger.error('Fetch practice questions error:', error);
    next(error);
  }
});

// POST /api/practice/submit - Submit practice attempt & award points
router.post(
  '/submit',
  authenticateToken,
  validateBody(['category', 'answers']),
  async (req: any, res: Response, next: NextFunction): Promise<any> => {
    try {
      const { category, answers, questionIds, topic, difficulty } = req.body;
      const userId = req.user.id;

      const validCategories = await getPracticeCategories();
      if (!validCategories.includes(category)) {
        return res.status(400).json({ message: 'Invalid category.' });
      }
      if (!answers || typeof answers !== 'object' || Array.isArray(answers)) {
        return res.status(400).json({ message: 'answers object is required.' });
      }

      const where: any = {
        category,
        ...(topic ? { topic: String(topic) } : {}),
        ...(difficulty ? { difficulty: String(difficulty) } : {}),
      };
      const requestedIds = Array.isArray(questionIds)
        ? questionIds.map((id: any) => Number(id)).filter((n: number) => Number.isFinite(n))
        : null;
      if (requestedIds && requestedIds.length > 0) {
        where.id = { in: requestedIds };
      }

      const dbQuestions = await prisma.practiceQuestion.findMany({ where });
      if (dbQuestions.length === 0) {
        return res.status(404).json({ message: 'No practice questions found for this selection.' });
      }
      if (requestedIds && requestedIds.length > 0) {
        const foundIds = new Set(dbQuestions.map((q) => q.id));
        const missing = requestedIds.filter((id: number) => !foundIds.has(id));
        if (missing.length > 0) {
          return res.status(400).json({ message: 'One or more questions do not belong to this category.' });
        }
      }

      // Grade against the served question set (not always the entire category).
      const graded = gradePracticeQuestions(
        dbQuestions.map((q) => ({
          id: q.id,
          text: q.text,
          topic: q.topic,
          difficulty: q.difficulty,
          correctAnswer: q.correctAnswer,
          explanation: q.explanation,
        })),
        answers
      );
      const { correctCount, totalQuestions, accuracy, breakdown } = graded;

      // Previous best for the same category (+ topic/difficulty when scoped).
      const bestPreviousAttempt = await prisma.practiceAttempt.findFirst({
        where: {
          userId,
          category,
          ...(topic ? { topic: String(topic) } : {}),
          ...(difficulty ? { difficulty: String(difficulty) } : {}),
        },
        orderBy: { score: 'desc' },
      });
      const previousBestScore = bestPreviousAttempt ? bestPreviousAttempt.score : 0;
      const newScoreDifference = Math.max(0, correctCount - previousBestScore);
      const pointsEarned = newScoreDifference * 10;

      const result = await prisma.$transaction(async (tx) => {
        const attempt = await tx.practiceAttempt.create({
          data: {
            userId,
            score: correctCount,
            totalQuestions,
            category,
            topic: topic ? String(topic) : null,
            difficulty: difficulty ? String(difficulty) : null,
            details: breakdown as any,
          },
        });

        await awardPointsWithClient(tx, {
          userId,
          points: pointsEarned,
          sourceType: 'practice',
          sourceId: attempt.id,
          badges: correctCount > 0 ? ['bug_hunter'] : [],
        });

        return attempt;
      });

      logger.info(`User ${userId} completed practice test in ${category}. Score: ${correctCount}/${totalQuestions}, Earned: ${pointsEarned} pts.`);

      res.json({
        attemptId: result.id,
        score: correctCount,
        totalQuestions,
        accuracy,
        pointsEarned,
        breakdown,
      });
    } catch (error: any) {
      logger.error('Submit practice attempt error:', error);
      next(error);
    }
  }
);

// GET /api/practice/history - Current user's practice attempt history
router.get('/history', authenticateToken, async (req: any, res: Response, next: NextFunction): Promise<any> => {
  try {
    const category = typeof req.query.category === 'string' && req.query.category ? req.query.category : undefined;
    const limitRaw = typeof req.query.limit === 'string' ? parseInt(req.query.limit, 10) : 20;
    const limit = Math.min(Math.max(1, Number.isFinite(limitRaw) ? limitRaw : 20), 100);
    const attempts = await prisma.practiceAttempt.findMany({
      where: { userId: req.user.id, ...(category ? { category } : {}) },
      orderBy: { createdAt: 'desc' },
      take: limit,
    });
    res.json(attempts.map((a) => ({
      id: a.id,
      category: a.category,
      topic: a.topic,
      difficulty: a.difficulty,
      score: a.score,
      totalQuestions: a.totalQuestions,
      accuracy: a.totalQuestions > 0 ? Math.round((a.score / a.totalQuestions) * 100) : 0,
      createdAt: a.createdAt,
    })));
  } catch (error: any) {
    logger.error('Fetch practice history error:', error);
    next(error);
  }
});

// GET /api/practice/challenges - Published coding challenges for inline coding practice
router.get('/challenges', authenticateToken, async (req: any, res: Response, next: NextFunction): Promise<any> => {
  try {
    const limitRaw = typeof req.query.limit === 'string' ? parseInt(req.query.limit, 10) : 50;
    const limit = Math.min(Math.max(1, Number.isFinite(limitRaw) ? limitRaw : 50), 100);
    const [challenges, doneRows] = await Promise.all([
      prisma.challenge.findMany({
        where: { isPublished: true },
        orderBy: [{ courseId: 'asc' }, { moduleId: 'asc' }, { order: 'asc' }],
        take: limit,
        select: {
          id: true,
          title: true,
          challengeType: true,
          courseId: true,
          order: true,
          course: { select: { id: true, title: true } },
          module: { select: { week: true, title: true } },
        },
      }),
      prisma.challengeProgress.findMany({ where: { userId: req.user.id }, select: { challengeId: true } }),
    ]);
    const done = new Set(doneRows.map((d) => d.challengeId));
    res.json(challenges.map((c) => ({
      id: c.id,
      title: c.title,
      challengeType: c.challengeType,
      courseId: c.courseId,
      courseTitle: c.course?.title || c.courseId,
      week: c.module?.week ?? null,
      moduleTitle: c.module?.title ?? null,
      completed: done.has(c.id),
    })));
  } catch (error: any) {
    logger.error('Fetch practice challenges error:', error);
    next(error);
  }
});

// GET /api/practice/daily - today's daily coding challenge + current streak (issue #74)
router.get('/daily', authenticateToken, async (req: any, res: Response, next: NextFunction): Promise<any> => {
  try {
    const data = await getDailyChallenge(req.user.id);
    if (!data) return res.status(404).json({ message: 'No practice questions available yet.' });
    res.json(data);
  } catch (error: any) {
    logger.error('Fetch daily challenge error:', error);
    next(error);
  }
});

// POST /api/practice/daily/submit - grade today's challenge, update streak + XP (issue #74)
router.post(
  '/daily/submit',
  authenticateToken,
  validateBody(['answer']),
  async (req: any, res: Response, next: NextFunction): Promise<any> => {
    try {
      const { answer } = req.body;
      const result = await submitDailyChallenge(req.user.id, answer);
      if (!result) return res.status(404).json({ message: 'No practice questions available yet.' });
      res.json(result);
    } catch (error: any) {
      logger.error('Submit daily challenge error:', error);
      next(error);
    }
  }
);

// Partial display name for PUBLIC surfaces (master task §17/§26).
//
// The endpoint was labelled "privacy-safe" but returned each student's full
// name and college to an unauthenticated caller — so real learners' full
// identities were published on a public, search-indexable landing page with no
// opt-in. The leaderboard keeps its social-proof value with the surname
// reduced to an initial; the full leaderboard behind auth is unchanged.
const toPublicDisplayName = (name: string | null | undefined): string => {
  const parts = (name || '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'EduNexus Learner';
  if (parts.length === 1) return parts[0];
  return `${parts[0]} ${parts[parts.length - 1][0].toUpperCase()}.`;
};

// GET /api/practice/leaderboard/public - Top student rankings for landing page
router.get('/leaderboard/public', async (req: any, res: Response, next: NextFunction): Promise<any> => {
  try {
    const rows = await prisma.user.findMany({
      where: {
        points: { gt: 0 }
      },
      select: {
        name: true,
        points: true,
        badges: true,
        avatarUrl: true,
        // collegeName is deliberately NOT selected — an institution plus a
        // name fragment is enough to identify a student in a small college.
      },
      orderBy: {
        points: 'desc',
      },
      take: 5,
    });

    const leaderboard = rows.map((row) => ({
      name: toPublicDisplayName(row.name),
      points: row.points,
      badges: row.badges,
      avatarUrl: row.avatarUrl,
    }));

    res.json({ leaderboard });
  } catch (error: any) {
    logger.error('Fetch public leaderboard error:', error);
    next(error);
  }
});

// GET /api/practice/leaderboard - Get global student ranking
router.get('/leaderboard', authenticateToken, async (req: any, res: Response, next: NextFunction): Promise<any> => {
  try {
    const { search, page = '1', limit = '10' } = req.query;

    // Clamp limit to 100 — unbounded `take` from a user-supplied limit is a DoS
    const pageNum = Math.max(1, parseInt(page as string));
    const limitNum = Math.min(Math.max(1, parseInt(limit as string)), 100);

    const { leaderboard, total } = await getLeaderboard(search as string, pageNum, limitNum);

    res.json({
      leaderboard,
      meta: {
        total,
        page: pageNum,
        limit: limitNum,
        totalPages: Math.ceil(total / limitNum)
      }
    });
  } catch (error: any) {
    logger.error('Fetch leaderboard error:', error);
    next(error);
  }
});

export default router;
