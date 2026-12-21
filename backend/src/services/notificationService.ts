import prisma from '../lib/prisma';
import { logger } from '../lib/logger';
import { sendMail, type MailResult } from './emailService';

export interface NotificationInput {
  userId: number;
  type: string;
  title: string;
  message: string;
  link?: string | null;
  payload?: Record<string, unknown> | null;
  /** Optional idempotency key per user; repeated calls return the existing notification. */
  dedupeKey?: string | null;
  /** Send an email via SMTP too (fail-safe; never throws). */
  sendEmail?: boolean;
  emailSubject?: string;
  emailText?: string;
}

export interface NotificationServiceDeps {
  db?: any;
  mailer?: typeof sendMail;
}

const escapeHtml = (value: string): string =>
  value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const emailStatusFromResult = (result: MailResult): string => {
  if (result.sent) return 'SENT';
  return result.reason === 'NOT_CONFIGURED' ? 'NOT_CONFIGURED' : 'FAILED';
};

/**
 * Create an in-app notification, optionally sending an email. Email failures
 * are recorded in `emailStatus` and never break the triggering action.
 */
export const createNotification = async (
  input: NotificationInput,
  deps: NotificationServiceDeps = {}
) => {
  const db = deps.db || prisma;
  const mailer = deps.mailer || sendMail;

  if (input.dedupeKey) {
    const existing = await db.notification.findFirst({
      where: { userId: input.userId, dedupeKey: input.dedupeKey },
    });
    if (existing) return existing;
  }

  let emailStatus: string | null = null;
  if (input.sendEmail) {
    try {
      const user = await db.user.findUnique({
        where: { id: input.userId },
        select: { email: true, name: true, emailNotificationsEnabled: true },
      });
      if (user && user.emailNotificationsEnabled === false) {
        emailStatus = 'NOT_SENT';
      } else if (user?.email) {
        const subject = input.emailSubject || input.title;
        const text = input.emailText || `${input.message}\n\nOpen EduNexus Pro: https://edunexus.kibm.in${input.link || ''}`;
        const html = `<!doctype html><html><body style="font-family:Arial,Helvetica,sans-serif;color:#1f2937;padding:24px;">
          <h2 style="margin:0 0 12px;color:#111827;">${escapeHtml(input.title)}</h2>
          <p style="margin:0 0 12px;font-size:15px;">Hello ${escapeHtml(user.name || 'Learner')},</p>
          <p style="margin:0 0 16px;font-size:15px;">${escapeHtml(input.message)}</p>
          ${input.link ? `<p style="margin:0 0 16px;"><a href="https://edunexus.kibm.in${escapeHtml(input.link)}" style="display:inline-block;padding:10px 16px;background:#0ea5e9;color:#ffffff;text-decoration:none;border-radius:6px;font-weight:bold;">Open EduNexus Pro</a></p>` : ''}
          <p style="margin:0;font-size:13px;color:#6b7280;">EduNexus Pro</p>
        </body></html>`;
        const result = await mailer({ to: user.email, subject, html, text });
        emailStatus = emailStatusFromResult(result);
      } else {
        emailStatus = 'NOT_SENT';
      }
    } catch (err: any) {
      // Email is best-effort; the notification row must still be saved.
      logger.error('[notifications] email dispatch failed', err?.message || err);
      emailStatus = 'FAILED';
    }
  }

  try {
    return await db.notification.create({
      data: {
        userId: input.userId,
        type: input.type,
        title: input.title,
        message: input.message,
        link: input.link ?? null,
        payload: (input.payload ?? null) as any,
        dedupeKey: input.dedupeKey ?? null,
        emailStatus,
      },
    });
  } catch (err: any) {
    // Concurrent duplicate with dedupeKey → return existing row.
    if (input.dedupeKey && err?.code === 'P2002') {
      const existing = await db.notification.findFirst({
        where: { userId: input.userId, dedupeKey: input.dedupeKey },
      });
      if (existing) return existing;
    }
    throw err;
  }
};

/** Fire-and-forget wrapper for event callers: never rejects. */
export const notify = (input: NotificationInput): void => {
  createNotification(input).catch((err) => {
    logger.error(`[notifications] failed to create notification (${input.type})`, err?.message || err);
  });
};

export const listNotifications = async (
  userId: number,
  opts: { page?: number; limit?: number; unreadOnly?: boolean } = {},
  db: any = prisma
) => {
  const page = Math.max(1, opts.page ?? 1);
  const limit = Math.min(Math.max(1, opts.limit ?? 20), 100);
  const where: any = { userId };
  if (opts.unreadOnly) where.readAt = null;

  const [notifications, total, unreadCount] = await Promise.all([
    db.notification.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
    }),
    db.notification.count({ where }),
    db.notification.count({ where: { userId, readAt: null } }),
  ]);

  return {
    notifications,
    unreadCount,
    meta: { total, page, limit, totalPages: Math.max(1, Math.ceil(total / limit)) },
  };
};

export const getUnreadCount = async (userId: number, db: any = prisma): Promise<number> => {
  return db.notification.count({ where: { userId, readAt: null } });
};

export const markNotificationRead = async (userId: number, id: number, db: any = prisma) => {
  const notification = await db.notification.findFirst({ where: { id, userId } });
  if (!notification) return null;
  if (notification.readAt) return notification;
  return db.notification.update({ where: { id }, data: { readAt: new Date() } });
};

export const markAllNotificationsRead = async (userId: number, db: any = prisma) => {
  const result = await db.notification.updateMany({
    where: { userId, readAt: null },
    data: { readAt: new Date() },
  });
  return { updated: result.count };
};

export const deleteNotification = async (userId: number, id: number, db: any = prisma) => {
  const deleted = await db.notification.deleteMany({ where: { id, userId } });
  if (deleted.count === 0) return null;
  return { success: true };
};
