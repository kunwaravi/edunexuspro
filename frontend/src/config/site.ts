/**
 * Site-level configuration — the single place for outbound links and brand
 * constants that would otherwise be scattered (and drift) across components.
 *
 * Nothing here is a statistic or a claim: these are just destinations. Anything
 * left empty is treated as "not configured" by consumers, which must hide the
 * corresponding UI rather than render a dead link.
 */

/**
 * EduNexus Pro's public Google Business / Maps review destination.
 * Short link issued by the Business profile — survives place-ID changes.
 */
export const GOOGLE_REVIEW_URL = 'https://maps.app.goo.gl/jMoKmvDUtxK4QsQP9';

/** Official support email shown on the Contact page and used for form delivery. */
export const SUPPORT_EMAIL = 'edunexuspro@gmail.com';

/** Existing official social / support destinations (as used by the app). */
export const TELEGRAM_URL = 'https://t.me/+tCapxtLwxNNlZjY1';
export const LINKEDIN_URL = 'https://www.linkedin.com/company/edunexus-pro/';
export const WHATSAPP_CONTACT_URL = 'https://wa.me/919625584195';
export const WHATSAPP_CONTACT_DISPLAY = '+91 96255 84195';

/** True when a real review destination is configured. */
export const hasGoogleReviewUrl = GOOGLE_REVIEW_URL.trim().length > 0;

/** True when an official Telegram destination is configured. */
export const hasTelegramUrl = TELEGRAM_URL.trim().length > 0;

/** True when an official LinkedIn page is configured. */
export const hasLinkedInUrl = LINKEDIN_URL.trim().length > 0;
