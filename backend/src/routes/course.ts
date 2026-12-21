import { Router } from 'express';
import * as courseService from '../services/courseService';
import { authenticateToken, isAdmin } from '../middleware/auth';
import { validate, createCourseSchema, createModuleSchema, createTopicSchema } from '../middleware/validation';

const router = Router();

// GET /api/courses - Published catalog with optional ?category=<slug> filter.
// moduleCount is DERIVED from the Module table (never hardcoded).
router.get('/', async (req: any, res: any, next: any) => {
  try {
    const categorySlug = typeof req.query.category === 'string' ? req.query.category : undefined;
    const search = typeof req.query.q === 'string' ? req.query.q : (typeof req.query.search === 'string' ? req.query.search : undefined);
    const difficulty = typeof req.query.difficulty === 'string' ? req.query.difficulty : undefined;
    const catalog = await courseService.getCatalogCourses(categorySlug, { search, difficulty });
    res.json(catalog);
  } catch (error) {
    next(error);
  }
});

// GET /api/courses/catalog - Paginated public catalog with server-side search/filters.
// Registered BEFORE /:courseId/public and /:slug so "catalog" is not treated as a course slug.
router.get('/catalog', async (req: any, res: any, next: any) => {
  try {
    const result = await courseService.getCatalogPage({
      categorySlug: typeof req.query.category === 'string' ? req.query.category : undefined,
      search: typeof req.query.q === 'string' ? req.query.q : (typeof req.query.search === 'string' ? req.query.search : undefined),
      difficulty: typeof req.query.difficulty === 'string' ? req.query.difficulty : undefined,
      page: typeof req.query.page === 'string' ? req.query.page : undefined,
      limit: typeof req.query.limit === 'string' ? req.query.limit : undefined,
    });
    res.json(result);
  } catch (error) {
    next(error);
  }
});

// GET /api/courses/:courseId/public - Public course details for certificate verification (no auth required)
router.get('/:courseId/public', async (req: any, res: any, next: any) => {
  try {
    const { courseId } = req.params;
    const courseDetails = await courseService.getPublicCourseDetails(courseId);

    if (!courseDetails) {
      return res.status(404).json({ message: `Course ${courseId} not found.` });
    }

    res.json(courseDetails);
  } catch (error) {
    next(error);
  }
});

// GET /api/courses/:courseId/module/:week - Dynamic fetch for ONE module's full topics (Lazy loading detail view)
// TASK 4: premium lesson text/code — requires ACTIVE enrollment (admin exempt).
router.get('/:courseId/module/:week', authenticateToken, async (req: any, res: any, next: any) => {
  try {
    const { courseId, week } = req.params;
    const weekNum = parseInt(week);
    const userId = req.user.id;


    const moduleRecord = await courseService.getModuleByWeek(courseId, weekNum, userId);

    if (!moduleRecord) {
      return res.status(404).json({ message: `Week ${week} for course ${courseId} not found.` });
    }

    res.json(moduleRecord);
  } catch (error) {
    next(error);
  }
});

// GET /api/courses/:slug - Public detail resolved by slug OR legacy id (no premium Topic content).
// Registered AFTER /:courseId/public and /:courseId/module/:week so specific routes win.
router.get('/:slug', async (req: any, res: any, next: any) => {
  try {
    const { slug } = req.params;
    const courseDetails = await courseService.getPublicCourseDetails(slug);

    if (!courseDetails) {
      return res.status(404).json({ message: `Course ${slug} not found.` });
    }

    res.json(courseDetails);
  } catch (error) {
    next(error);
  }
});

// ADMIN CRUD - POST /api/courses (Create new Course)
router.post('/', authenticateToken, isAdmin, validate(createCourseSchema), async (req: any, res: any, next: any) => {
  try {
    const { id, title, description, price, banner, thumbnail, comingSoon } = req.body;
    const course = await courseService.createCourse({ id, title, description, price, banner, thumbnail, comingSoon });
    res.status(201).json(course);
  } catch (error) {
    next(error);
  }
});

// ADMIN CRUD - PUT /api/courses/:courseId (Update Course)
router.put('/:courseId', authenticateToken, isAdmin, async (req: any, res: any, next: any) => {
  try {
    const { courseId } = req.params;
    const { title, description, price, banner, thumbnail, comingSoon } = req.body;

    const course = await courseService.updateCourse(courseId, { title, description, price, banner, thumbnail, comingSoon });
    res.json(course);
  } catch (error) {
    next(error);
  }
});

// ADMIN CRUD - DELETE /api/courses/:courseId (Delete Course)
router.delete('/:courseId', authenticateToken, isAdmin, async (req: any, res: any, next: any) => {
  try {
    const { courseId } = req.params;
    await courseService.deleteCourse(courseId);
    res.json({ message: 'Course deleted successfully' });
  } catch (error) {
    next(error);
  }
});

// ADMIN CRUD - POST /api/courses/:courseId/module (Create Week Module)
router.post('/:courseId/module', authenticateToken, isAdmin, validate(createModuleSchema), async (req: any, res: any, next: any) => {
  try {
    const { courseId } = req.params;
    const { week, title, description } = req.body;

    const newModule = await courseService.createModule(courseId, {
      week: parseInt(week),
      title,
      description
    });
    res.status(201).json(newModule);
  } catch (error) {
    next(error);
  }
});

// ADMIN CRUD - PUT /api/courses/module/:moduleId (Update Module Metadata)
router.put('/module/:moduleId', authenticateToken, isAdmin, async (req: any, res: any, next: any) => {
  try {
    const moduleId = parseInt(req.params.moduleId);
    const { week, title, description } = req.body;

    const updatedModule = await courseService.updateModule(moduleId, {
      week: week !== undefined ? parseInt(week) : undefined,
      title,
      description
    });
    res.json(updatedModule);
  } catch (error) {
    next(error);
  }
});

// ADMIN CRUD - DELETE /api/courses/module/:moduleId (Delete Module)
router.delete('/module/:moduleId', authenticateToken, isAdmin, async (req: any, res: any, next: any) => {
  try {
    const moduleId = parseInt(req.params.moduleId);
    await courseService.deleteModule(moduleId);
    res.json({ message: 'Module deleted successfully' });
  } catch (error) {
    next(error);
  }
});

// ADMIN CRUD - POST /api/courses/module/:moduleId/topic (Create Topic inside Module)
router.post('/module/:moduleId/topic', authenticateToken, isAdmin, validate(createTopicSchema), async (req: any, res: any, next: any) => {
  try {
    const moduleId = parseInt(req.params.moduleId);
    const { title, text, code, note, order } = req.body;

    const newTopic = await courseService.createTopic(moduleId, {
      title,
      text,
      code,
      note,
      order: order !== undefined ? parseInt(order) : undefined
    });
    res.status(201).json(newTopic);
  } catch (error) {
    next(error);
  }
});

// ADMIN CRUD - PUT /api/courses/topic/:topicId (Update Topic)
router.put('/topic/:topicId', authenticateToken, isAdmin, async (req: any, res: any, next: any) => {
  try {
    const topicId = parseInt(req.params.topicId);
    const { title, text, code, note, order } = req.body;

    const updatedTopic = await courseService.updateTopic(topicId, {
      title,
      text,
      code,
      note,
      order: order !== undefined ? parseInt(order) : undefined
    });
    res.json(updatedTopic);
  } catch (error) {
    next(error);
  }
});

// ADMIN CRUD - DELETE /api/courses/topic/:topicId (Delete Topic)
router.delete('/topic/:topicId', authenticateToken, isAdmin, async (req: any, res: any, next: any) => {
  try {
    const topicId = parseInt(req.params.topicId);
    await courseService.deleteTopic(topicId);
    res.json({ message: 'Topic deleted successfully' });
  } catch (error) {
    next(error);
  }
});

export default router;
