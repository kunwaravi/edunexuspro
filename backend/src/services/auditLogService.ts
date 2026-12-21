import prisma from '../lib/prisma';
import { logger } from '../lib/logger';

export interface AuditEntryInput {
  adminId: number;
  action: string;
  targetType?: string | null;
  targetId?: string | null;
  metadata?: Record<string, unknown> | null;
  ip?: string | null;
  userAgent?: string | null;
}

export const logAdminAction = async (input: AuditEntryInput): Promise<void> => {
  try {
    await prisma.adminAuditLog.create({
      data: {
        adminId: input.adminId,
        action: input.action.slice(0, 300),
        targetType: input.targetType ?? null,
        targetId: input.targetId ? String(input.targetId).slice(0, 200) : null,
        metadata: (input.metadata ?? null) as any,
        ip: input.ip ? String(input.ip).slice(0, 100) : null,
        userAgent: input.userAgent ? String(input.userAgent).slice(0, 300) : null,
      },
    });
  } catch (err: any) {
    logger.error('[audit] failed to write admin audit log:', err?.message || err);
  }
};

export const listAuditLogs = async (opts: { page?: number; limit?: number; action?: string } = {}) => {
  const page = Math.max(1, opts.page ?? 1);
  const limit = Math.min(Math.max(1, opts.limit ?? 30), 100);
  const where: any = {};
  if (opts.action) where.action = { contains: opts.action, mode: 'insensitive' };
  const [logs, total] = await Promise.all([
    prisma.adminAuditLog.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.adminAuditLog.count({ where }),
  ]);
  return { logs, meta: { total, page, limit, totalPages: Math.max(1, Math.ceil(total / limit)) } };
};
