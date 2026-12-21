import { Router, Request, Response, NextFunction } from 'express';
import prisma from '../lib/prisma';
import { authenticateToken, isAdmin } from '../middleware/auth';
import { rateLimiter } from '../middleware/rateLimiter';
import { validate, contactMessageSchema } from '../middleware/validation';
import { submitContactMessage } from '../services/contactService';

const router = Router();

// Default fallback settings in case database settings are missing
const DEFAULT_SETTINGS: Record<string, string> = {
  COMPANY_NAME: 'EduNexus Pro',
  WEBSITE_URL: 'https://edunexus.kibm.in',
  CONTACT_EMAIL: 'edunexuspro@gmail.com',
  CONTACT_PHONE: '+91 99999 99999',
  CONTACT_HOURS: 'Monday to Saturday | 10:00 AM – 6:00 PM (IST)'
};

export const PUBLIC_SETTING_KEYS = Object.keys(DEFAULT_SETTINGS);

/** Public settings endpoint must expose only allow-listed contact keys. */
export const filterPublicSettings = (rows: Array<{ key: string; value: string }>): Record<string, string> => {
  const allowed = new Set(PUBLIC_SETTING_KEYS);
  const out: Record<string, string> = { ...DEFAULT_SETTINGS };
  for (const row of rows) {
    if (allowed.has(row.key)) out[row.key] = row.value;
  }
  return out;
};

// GET /api/contact/settings - Fetch contact settings (Public)
router.get('/settings', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const settingsList = await prisma.setting.findMany({
      where: { key: { in: PUBLIC_SETTING_KEYS } }
    });
    res.json(filterPublicSettings(settingsList));
  } catch (error) {
    next(error);
  }
});

// POST /api/contact - Submit a contact message (Public)
// Public and unauthenticated: rate-limited and schema-validated so the admin
// inbox cannot be flooded with rows or oversized payloads. Email delivery to
// the official support inbox is confirmed by the backend before reporting
// success; a message is saved to the admin inbox as a fallback either way.
router.post('/', rateLimiter(5, 300_000), validate(contactMessageSchema), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const result = await submitContactMessage(req.body);

    if (result.status === 'spam') {
      return res.status(400).json({ success: false, message: 'Invalid submission.' });
    }
    if (result.status === 'duplicate') {
      return res.status(429).json({
        success: false,
        message: 'You recently sent this message. Please wait a minute before submitting again.',
      });
    }
    if (result.status === 'sent') {
      return res.status(201).json({
        success: true,
        emailDelivered: true,
        message: 'Message sent successfully! Our team will reply to your email.',
        data: result.record,
      });
    }
    const notConfigured = result.status === 'not_configured';
    return res.status(notConfigured ? 503 : 502).json({
      success: false,
      emailDelivered: false,
      message: notConfigured
        ? 'Email delivery is not configured right now, so your message could not be sent. Please try again later or contact us on WhatsApp.'
        : 'Your message could not be delivered by email right now. Please try again later or contact us on WhatsApp.',
    });
  } catch (error) {
    next(error);
  }
});

// GET /api/contact/messages - List all messages (Admin Only)
router.get('/messages', authenticateToken, isAdmin, async (req: any, res: Response, next: NextFunction) => {
  try {
    const messages = await prisma.contactMessage.findMany({
      orderBy: {
        createdAt: 'desc'
      }
    });
    res.json(messages);
  } catch (error) {
    next(error);
  }
});

// DELETE /api/contact/messages/:id - Delete a message (Admin Only)
router.delete('/messages/:id', authenticateToken, isAdmin, async (req: any, res: Response, next: NextFunction) => {
  try {
    const messageId = parseInt(req.params.id as string);

    if (isNaN(messageId)) {
      return res.status(400).json({ message: 'Invalid message ID.' });
    }

    await prisma.contactMessage.delete({
      where: { id: messageId }
    });

    res.json({ success: true, message: 'Message deleted successfully.' });
  } catch (error) {
    next(error);
  }
});

// PUT /api/contact/settings - Update contact details (Admin Only)
router.put('/settings', authenticateToken, isAdmin, async (req: any, res: Response, next: NextFunction) => {
  try {
    const settings = req.body; // Key-value object (e.g. { CONTACT_PHONE: "+91..." })

    if (typeof settings !== 'object' || settings === null) {
      return res.status(400).json({ message: 'Invalid payload format. Expected settings object.' });
    }

    const updatePromises = Object.entries(settings).map(([key, value]) => {
      return prisma.setting.upsert({
        where: { key },
        update: { value: String(value) },
        create: { key, value: String(value) }
      });
    });

    await Promise.all(updatePromises);

    res.json({ success: true, message: 'System settings updated successfully.' });
  } catch (error) {
    next(error);
  }
});

export default router;
