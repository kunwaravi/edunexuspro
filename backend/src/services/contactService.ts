import prisma from '../lib/prisma';
import { sendMail, type MailOptions, type MailResult } from './emailService';

/** Official support inbox for Contact Us submissions. */
export const SUPPORT_EMAIL = 'edunexuspro@gmail.com';
/** Duplicate-submission guard window (same sender + message within this period). */
export const DUPLICATE_WINDOW_MS = 60_000;

export interface ContactInput {
  name: string;
  email: string;
  subject?: string | null;
  message: string;
  website?: string | null;
}

export interface ContactDeps {
  db?: any;
  mailer?: (options: MailOptions) => Promise<MailResult>;
  now?: () => number;
}

export type ContactSubmitResult =
  | { status: 'sent'; record: any; mailResult: MailResult }
  | { status: 'not_configured'; record: any; mailResult: MailResult }
  | { status: 'failed'; record: any; mailResult: MailResult }
  | { status: 'duplicate' }
  | { status: 'spam' };

const escapeHtml = (value: string): string =>
  value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

/**
 * Persist a Contact Us message and deliver it to the official support inbox
 * via the existing SMTP service. The caller must only report success when the
 * returned status is `sent` (backend-confirmed delivery).
 */
export const submitContactMessage = async (
  input: ContactInput,
  deps: ContactDeps = {}
): Promise<ContactSubmitResult> => {
  const db = deps.db || prisma;
  const mailer = deps.mailer || sendMail;
  const now = deps.now || Date.now;

  // Honeypot — silently reject bots.
  if (input.website && input.website.trim().length > 0) {
    return { status: 'spam' };
  }

  const name = String(input.name || '').trim();
  const email = String(input.email || '').trim().toLowerCase();
  const subject = String(input.subject || '').trim();
  const message = String(input.message || '').trim();

  // Duplicate submission prevention: same email + message within 60 seconds.
  try {
    const recent = await db.contactMessage.findFirst({
      where: {
        email,
        message,
        createdAt: { gte: new Date(now() - DUPLICATE_WINDOW_MS) },
      },
      orderBy: { createdAt: 'desc' },
    });
    if (recent) return { status: 'duplicate' };
  } catch {
    /* findFirst failure should not block a legitimate submission */
  }

  const record = await db.contactMessage.create({
    data: { name, email, subject: subject || null, message },
  });

  let supportEmail = SUPPORT_EMAIL;
  try {
    const setting = await db.setting.findUnique({ where: { key: 'CONTACT_EMAIL' } });
    if (setting?.value && String(setting.value).includes('@')) {
      supportEmail = String(setting.value).trim();
    }
  } catch {
    /* fallback to the official constant */
  }

  const mailSubject = `[Contact Us] ${subject || 'New message'} — ${name}`;
  const text = [
    'New message from the EduNexus Pro Contact Us form',
    '',
    `Name: ${name}`,
    `Email: ${email}`,
    `Subject: ${subject || '(none)'}`,
    '',
    message,
  ].join('\n');

  const html = `<!doctype html><html><body style="font-family:Arial,Helvetica,sans-serif;color:#1f2937;padding:24px;">
    <h2 style="margin:0 0 12px;color:#111827;">New Contact Us message</h2>
    <p style="margin:0 0 6px;"><strong>Name:</strong> ${escapeHtml(name)}</p>
    <p style="margin:0 0 6px;"><strong>Email:</strong> ${escapeHtml(email)}</p>
    <p style="margin:0 0 16px;"><strong>Subject:</strong> ${escapeHtml(subject || '(none)')}</p>
    <div style="padding:16px;background:#f9fafb;border-left:4px solid #4f46e5;border-radius:4px;white-space:pre-wrap;">${escapeHtml(message)}</div>
  </body></html>`;

  let mailResult: MailResult;
  try {
    mailResult = await mailer({ to: supportEmail, subject: mailSubject, text, html, replyTo: email });
  } catch (err: any) {
    mailResult = { sent: false, reason: 'SEND_FAILED', error: err?.message || String(err) };
  }

  if (mailResult.sent) {
    return { status: 'sent', record, mailResult };
  }
  if (mailResult.reason === 'NOT_CONFIGURED') {
    return { status: 'not_configured', record, mailResult };
  }
  return { status: 'failed', record, mailResult };
};
