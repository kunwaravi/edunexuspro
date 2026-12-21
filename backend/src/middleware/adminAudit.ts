import { Response, NextFunction } from 'express';
import { logAdminAction } from '../services/auditLogService';

const MUTATING = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

/** Automatically records mutating requests performed by an authenticated ADMIN. */
export const adminAuditMiddleware = (req: any, res: Response, next: NextFunction) => {
  if (!MUTATING.has(req.method)) return next();
  res.on('finish', () => {
    try {
      const user = req.user;
      if (!user || user.role !== 'ADMIN') return;
      // Never audit login/password form bodies; metadata only has route + status.
      const path = String(req.originalUrl || req.url || '').split('?')[0];
      if (path === '/api/auth/login') return;
      const segments = path.split('/').filter(Boolean);
      // /api/<resource>/...
      const targetType = segments[1] || 'unknown';
      const targetId = segments.length > 2 ? segments[segments.length - 1] : null;
      void logAdminAction({
        adminId: user.id,
        action: `${req.method} ${path}`,
        targetType,
        targetId,
        metadata: { statusCode: res.statusCode, method: req.method },
        ip: req.ip || req.socket?.remoteAddress || null,
        userAgent: req.headers?.['user-agent'] || null,
      });
    } catch {
      /* auditing must never break the request */
    }
  });
  next();
};
