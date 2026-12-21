import { Router, Request, Response, NextFunction } from 'express';
import fs from 'fs';
import path from 'path';
import bcrypt from 'bcryptjs';
import prisma from '../lib/prisma';
import { authenticateToken } from '../middleware/auth';
import { rateLimiter } from '../middleware/rateLimiter';
import { AppError } from '../middleware/errorHandler';
import { validatePasswordChange, validateProfileUpdate } from '../lib/profileRules';
import { getUploadDir } from '../services/uploadService';
import { isPathInside } from '../lib/uploadRules';

const router = Router();

const SAFE_PROFILE_SELECT = {
  id: true,
  email: true,
  name: true,
  fatherName: true,
  collegeName: true,
  branchName: true,
  bio: true,
  avatarUrl: true,
  avatarUploadId: true,
  role: true,
  points: true,
  badges: true,
  grade: true,
  streak: true,
  referralCode: true,
  emailNotificationsEnabled: true,
  createdAt: true,
} as const;

// GET /api/profile/avatar/:userId - Public avatar image (only for users with an uploaded avatar)
router.get('/avatar/:userId', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = parseInt(req.params.userId as string, 10);
    if (!Number.isFinite(userId)) return res.status(400).json({ message: 'Invalid user ID.' });
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { avatarUploadId: true },
    });
    if (!user?.avatarUploadId) return res.status(404).json({ message: 'Avatar not found.' });

    const upload = await prisma.uploadedFile.findUnique({ where: { id: user.avatarUploadId } });
    if (!upload || upload.ownerId !== userId || !upload.mimeType.startsWith('image/')) {
      return res.status(404).json({ message: 'Avatar not found.' });
    }

    const dir = getUploadDir();
    const filePath = path.join(dir, upload.storedName);
    if (!isPathInside(dir, filePath) || !fs.existsSync(filePath)) {
      return res.status(404).json({ message: 'Avatar file missing.' });
    }

    res.setHeader('Content-Type', upload.mimeType);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'public, max-age=60');
    fs.createReadStream(filePath).pipe(res);
  } catch (error) {
    next(error);
  }
});

// GET /api/profile/me - Full self profile (safe fields only)
router.get('/me', authenticateToken, async (req: any, res: Response, next: NextFunction) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user.id },
      select: SAFE_PROFILE_SELECT,
    });
    if (!user) return res.status(404).json({ message: 'User not found.' });
    res.json(user);
  } catch (error) {
    next(error);
  }
});

// PATCH /api/profile/me - Update own profile / avatar / notification preference
router.patch('/me', authenticateToken, async (req: any, res: Response, next: NextFunction) => {
  try {
    const checked = validateProfileUpdate(req.body || {});
    if (!checked.valid) return res.status(400).json({ message: checked.error });
    const data: Record<string, unknown> = { ...checked.data };

    if (data.avatarUploadId !== undefined) {
      const uploadId = data.avatarUploadId as string | null;
      if (uploadId === null) {
        data.avatarUrl = null;
      } else {
        const upload = await prisma.uploadedFile.findUnique({ where: { id: uploadId } });
        if (!upload) return res.status(400).json({ message: 'Uploaded avatar not found.' });
        if (upload.ownerId !== req.user.id) {
          return res.status(403).json({ message: 'You can only use your own uploaded image as an avatar.' });
        }
        if (!upload.mimeType.startsWith('image/')) {
          return res.status(400).json({ message: 'Avatar must be an image (png, jpg, webp or gif).' });
        }
        data.avatarUrl = `/api/profile/avatar/${req.user.id}?v=${encodeURIComponent(upload.id)}`;
      }
    }

    if (Object.keys(data).length === 0) {
      return res.status(400).json({ message: 'No profile fields to update.' });
    }

    const updated = await prisma.user.update({
      where: { id: req.user.id },
      data: data as any,
      select: SAFE_PROFILE_SELECT,
    });
    res.json(updated);
  } catch (error) {
    next(error);
  }
});

// POST /api/profile/change-password - Verify current password and set a new one
router.post('/change-password', authenticateToken, rateLimiter(5, 300_000), async (req: any, res: Response, next: NextFunction) => {
  try {
    const validationError = validatePasswordChange(req.body || {});
    if (validationError) return res.status(400).json({ message: validationError });

    const user = await prisma.user.findUnique({
      where: { id: req.user.id },
      select: { id: true, password: true },
    });
    if (!user) throw new AppError('User not found.', 404);

    const matches = await bcrypt.compare(String(req.body.currentPassword), user.password);
    if (!matches) {
      return res.status(400).json({ message: 'Current password is incorrect.' });
    }

    const newHash = await bcrypt.hash(String(req.body.newPassword), 10);
    await prisma.user.update({ where: { id: user.id }, data: { password: newHash } });

    res.json({ success: true, message: 'Password updated successfully.' });
  } catch (error) {
    next(error);
  }
});

export default router;
