/**
 * Branded transactional email templates for authentication flows.
 * Pure builders (no Prisma/network) so they can be unit-tested.
 */

export interface AuthEmailContent {
  subject: string;
  html: string;
  text: string;
}

const escapeHtml = (value: string): string =>
  value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const DEFAULT_SITE_URL = 'https://edunexus.kibm.in';

const safeUrl = (value: string): string => {
  const trimmed = String(value || '').trim();
  return /^https?:\/\//i.test(trimmed) ? trimmed : DEFAULT_SITE_URL;
};

interface LayoutInput {
  preheader: string;
  heading: string;
  bodyHtml: string;
  actionLabel: string;
  actionUrl: string;
  expiryLine: string;
  securityLine: string;
  siteUrl: string;
}

const renderLayout = (input: LayoutInput): string => {
  const siteUrl = safeUrl(input.siteUrl);
  const safeHref = escapeHtml(input.actionUrl);
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width,initial-scale=1" />
    <title>${escapeHtml(input.heading)} — EduNexus Pro</title>
  </head>
  <body style="margin:0;padding:0;background:#f4f6fb;font-family:Arial,Helvetica,sans-serif;color:#1f2937;">
    <div style="display:none;max-height:0;overflow:hidden;opacity:0;">${escapeHtml(input.preheader)}</div>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f6fb;padding:24px 12px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:#ffffff;border:1px solid #e5eaf2;border-radius:12px;overflow:hidden;">
            <tr>
              <td style="background:#0f2742;padding:24px 32px;">
                <div style="font-size:22px;font-weight:800;letter-spacing:0.02em;color:#ffffff;">EduNexus <span style="color:#e0a82e;">PRO</span></div>
                <div style="margin-top:4px;font-size:12px;color:#c6d2e3;letter-spacing:0.06em;text-transform:uppercase;">Free engineering learning platform</div>
              </td>
            </tr>
            <tr>
              <td style="padding:32px;">
                <h1 style="margin:0 0 16px;font-size:22px;line-height:1.3;color:#0f2742;">${escapeHtml(input.heading)}</h1>
                ${input.bodyHtml}
                <table role="presentation" cellpadding="0" cellspacing="0" style="margin:26px 0 22px;">
                  <tr>
                    <td style="border-radius:8px;background:#e0a82e;">
                      <a href="${safeHref}" style="display:inline-block;padding:14px 24px;font-size:15px;font-weight:700;color:#10233b;text-decoration:none;border-radius:8px;">${escapeHtml(input.actionLabel)}</a>
                    </td>
                  </tr>
                </table>
                <p style="margin:0 0 8px;font-size:12px;color:#64748b;">If the button does not work, copy and paste this link into your browser:</p>
                <p style="margin:0 0 20px;font-size:12px;line-height:1.5;word-break:break-all;"><a href="${safeHref}" style="color:#1d4ed8;">${safeHref}</a></p>
                <p style="margin:0 0 10px;font-size:13px;color:#334155;">${escapeHtml(input.expiryLine)}</p>
                <div style="margin:20px 0 0;padding:14px 16px;background:#f8fafc;border-left:4px solid #0f2742;border-radius:4px;">
                  <p style="margin:0;font-size:13px;line-height:1.55;color:#475569;">${escapeHtml(input.securityLine)}</p>
                </div>
              </td>
            </tr>
            <tr>
              <td style="padding:18px 32px;background:#f8fafc;border-top:1px solid #e5eaf2;font-size:12px;line-height:1.6;color:#64748b;">
                <p style="margin:0;">Need help? Contact us at <a href="mailto:edunexuspro@gmail.com" style="color:#1d4ed8;">edunexuspro@gmail.com</a></p>
                <p style="margin:3px 0 0;">© ${new Date().getFullYear()} EduNexus Pro · <a href="${escapeHtml(siteUrl)}" style="color:#64748b;">${escapeHtml(siteUrl.replace(/^https?:\/\//i, ''))}</a></p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;
};

export const buildVerificationEmail = (input: {
  name: string;
  verificationUrl: string;
  siteUrl?: string;
  expiryHours?: number;
}): AuthEmailContent => {
  const siteUrl = safeUrl(input.siteUrl || DEFAULT_SITE_URL);
  const expiryHours = input.expiryHours ?? 24;
  const name = escapeHtml(input.name || 'Learner');
  const subject = 'Verify your email — EduNexus Pro';
  const bodyHtml = `
    <p style="margin:0 0 14px;font-size:15px;line-height:1.6;">Hi ${name},</p>
    <p style="margin:0 0 14px;font-size:15px;line-height:1.6;">Welcome to EduNexus Pro! Please verify your email address to activate your free learning account and start exploring courses, lessons, quizzes and labs.</p>
    <p style="margin:0;font-size:15px;line-height:1.6;">Click the button below to confirm this email address:</p>`;
  const html = renderLayout({
    preheader: 'Confirm your email address to activate your EduNexus Pro account.',
    heading: 'Verify your email address',
    bodyHtml,
    actionLabel: 'Verify Email Address',
    actionUrl: input.verificationUrl,
    expiryLine: `This verification link expires in ${expiryHours} hours and can be used only once.`,
    securityLine: "If you didn't create an EduNexus Pro account, you can safely ignore this email. Never share this link with anyone.",
    siteUrl,
  });
  const text = [
    `Hi ${input.name || 'Learner'},`,
    '',
    'Welcome to EduNexus Pro! Please verify your email address to activate your free learning account:',
    input.verificationUrl,
    '',
    `This verification link expires in ${expiryHours} hours and can be used only once.`,
    "If you didn't create an EduNexus Pro account, you can safely ignore this email. Never share this link with anyone.",
    '',
    'EduNexus Pro',
    siteUrl,
  ].join('\n');
  return { subject, html, text };
};

export const buildPasswordResetEmail = (input: {
  name: string;
  resetUrl: string;
  siteUrl?: string;
  expiryMinutes?: number;
}): AuthEmailContent => {
  const siteUrl = safeUrl(input.siteUrl || DEFAULT_SITE_URL);
  const expiryMinutes = input.expiryMinutes ?? 60;
  const name = escapeHtml(input.name || 'Learner');
  const subject = 'Reset your EduNexus Pro password';
  const bodyHtml = `
    <p style="margin:0 0 14px;font-size:15px;line-height:1.6;">Hi ${name},</p>
    <p style="margin:0 0 14px;font-size:15px;line-height:1.6;">We received a request to reset the password for your EduNexus Pro account.</p>
    <p style="margin:0;font-size:15px;line-height:1.6;">Click the button below to choose a new password:</p>`;
  const html = renderLayout({
    preheader: 'Reset your EduNexus Pro password using the secure link in this email.',
    heading: 'Reset your password',
    bodyHtml,
    actionLabel: 'Reset Password',
    actionUrl: input.resetUrl,
    expiryLine: `This password reset link expires in ${expiryMinutes} minutes and can be used only once.`,
    securityLine: "If you didn't request a password reset, you can safely ignore this email — your password will not change. Never share this link with anyone.",
    siteUrl,
  });
  const text = [
    `Hi ${input.name || 'Learner'},`,
    '',
    'We received a request to reset the password for your EduNexus Pro account.',
    'Open this link to choose a new password:',
    input.resetUrl,
    '',
    `This password reset link expires in ${expiryMinutes} minutes and can be used only once.`,
    "If you didn't request a password reset, you can safely ignore this email — your password will not change. Never share this link with anyone.",
    '',
    'EduNexus Pro',
    siteUrl,
  ].join('\n');
  return { subject, html, text };
};

export const buildEmailVerifiedEmail = (input: {
  name: string;
  loginUrl: string;
  siteUrl?: string;
}): AuthEmailContent => {
  const siteUrl = safeUrl(input.siteUrl || DEFAULT_SITE_URL);
  const name = escapeHtml(input.name || 'Learner');
  const subject = 'Your EduNexus Pro email is verified';
  const bodyHtml = `
    <p style="margin:0 0 14px;font-size:15px;line-height:1.6;">Hi ${name},</p>
    <p style="margin:0 0 14px;font-size:15px;line-height:1.6;">Your email address has been verified successfully. Your EduNexus Pro account is now active.</p>
    <p style="margin:0;font-size:15px;line-height:1.6;">Sign in to start learning — all lessons, quizzes, labs and final exams are free.</p>`;
  const html = renderLayout({
    preheader: 'Your EduNexus Pro email address is verified.',
    heading: 'Email verified successfully',
    bodyHtml,
    actionLabel: 'Sign In to EduNexus Pro',
    actionUrl: input.loginUrl,
    expiryLine: 'You can now sign in with your registered email and password.',
    securityLine: "If you didn't create this account, please contact us at edunexuspro@gmail.com immediately.",
    siteUrl,
  });
  const text = [
    `Hi ${input.name || 'Learner'},`,
    '',
    'Your email address has been verified successfully. Your EduNexus Pro account is now active.',
    `Sign in: ${input.loginUrl}`,
    '',
    'EduNexus Pro',
    siteUrl,
  ].join('\n');
  return { subject, html, text };
};
