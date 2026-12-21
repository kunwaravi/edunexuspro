import { Router, Request, Response, NextFunction } from 'express';
import fs from 'fs';
import multer from 'multer';
import { authenticateToken } from '../middleware/auth';
import { rateLimiter } from '../middleware/rateLimiter';
import { getUploadMaxBytes } from '../lib/uploadRules';
import { getUploadForUser, saveUploadedFile } from '../services/uploadService';

const router = Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: getUploadMaxBytes(), files: 1 },
});

// POST /api/uploads — secure file upload (multipart/form-data, field "file")
router.post(
  '/',
  authenticateToken,
  rateLimiter(10, 60_000),
  (req: Request, res: Response, next: NextFunction) => {
    upload.single('file')(req, res, (err: any) => {
      if (err) {
        if (err.code === 'LIMIT_FILE_SIZE') {
          return res.status(413).json({ message: 'File is too large.' });
        }
        return res.status(400).json({ message: err.message || 'Invalid upload.' });
      }
      next();
    });
  },
  async (req: any, res: Response, next: NextFunction) => {
    try {
      if (!req.file) return res.status(400).json({ message: 'file is required.' });
      const saved = await saveUploadedFile(req.user.id, req.file);
      res.status(201).json({
        id: saved.id,
        originalName: saved.originalName,
        mimeType: saved.mimeType,
        size: saved.size,
        createdAt: saved.createdAt,
        url: `/api/uploads/${saved.id}`,
      });
    } catch (error) {
      next(error);
    }
  }
);

// GET /api/uploads/:id — owner-or-admin download (served as attachment, no inline execution)
router.get('/:id', authenticateToken, async (req: any, res: Response, next: NextFunction) => {
  try {
    const { upload, filePath } = await getUploadForUser(
      req.params.id as string,
      req.user.id,
      req.user.role === 'ADMIN'
    );
    if (!fs.existsSync(filePath)) {
      return res.status(404).json({ message: 'Stored file is missing.' });
    }
    const safeAsciiName = upload.originalName.replace(/[^\x20-\x7e]/g, '_').replace(/["\\]/g, '_');
    res.setHeader('Content-Type', 'application/octet-stream');
    res.setHeader('Content-Disposition', `attachment; filename="${safeAsciiName}"`);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'private, no-store');
    fs.createReadStream(filePath).pipe(res);
  } catch (error) {
    next(error);
  }
});

export default router;
