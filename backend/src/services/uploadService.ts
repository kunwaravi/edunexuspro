import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import prisma from '../lib/prisma';
import { AppError } from '../middleware/errorHandler';
import {
  getFileExtension,
  getUploadMaxBytes,
  isAllowedUpload,
  isPathInside,
  sanitizeUploadName,
} from '../lib/uploadRules';

export const getUploadDir = (): string => {
  const configured = process.env.UPLOAD_DIR;
  if (configured && configured.trim()) return path.resolve(configured.trim());
  return path.resolve(process.cwd(), 'uploads');
};

const ensureUploadDir = async (): Promise<string> => {
  const dir = getUploadDir();
  await fs.promises.mkdir(dir, { recursive: true });
  return dir;
};

export interface IncomingUpload {
  originalname: string;
  mimetype: string;
  size: number;
  buffer: Buffer;
}

export const saveUploadedFile = async (ownerId: number, file: IncomingUpload) => {
  const maxBytes = getUploadMaxBytes();
  if (!file || !file.buffer || file.size <= 0) {
    throw new AppError('Uploaded file is empty.', 400);
  }
  if (file.size > maxBytes) {
    throw new AppError(`File is too large (max ${Math.round(maxBytes / (1024 * 1024))} MB).`, 413);
  }
  if (!isAllowedUpload(file.mimetype, file.originalname)) {
    throw new AppError('File type is not allowed.', 400);
  }

  const originalName = sanitizeUploadName(file.originalname);
  const ext = getFileExtension(originalName);
  const storedName = `${crypto.randomUUID()}${ext ? `.${ext}` : ''}`;
  const dir = await ensureUploadDir();
  const targetPath = path.join(dir, storedName);
  if (!isPathInside(dir, targetPath)) {
    throw new AppError('Invalid upload path.', 400);
  }

  await fs.promises.writeFile(targetPath, file.buffer, { mode: 0o600 });

  try {
    return await prisma.uploadedFile.create({
      data: {
        ownerId,
        originalName,
        storedName,
        mimeType: file.mimetype.split(';')[0].trim().toLowerCase(),
        size: file.size,
      },
    });
  } catch (err) {
    // Roll back the written file if the metadata row could not be created.
    await fs.promises.unlink(targetPath).catch(() => undefined);
    throw err;
  }
};

export const getUploadForUser = async (id: string, userId: number, isAdmin: boolean) => {
  const upload = await prisma.uploadedFile.findUnique({ where: { id } });
  if (!upload) throw new AppError('Uploaded file not found.', 404);
  if (upload.ownerId !== userId && !isAdmin) {
    throw new AppError('Access denied: you can only access your own uploads.', 403);
  }
  const dir = getUploadDir();
  const filePath = path.join(dir, upload.storedName);
  if (!isPathInside(dir, filePath)) throw new AppError('Invalid file path.', 400);
  return { upload, filePath };
};
