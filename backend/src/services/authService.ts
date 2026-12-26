import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import prisma from '../lib/prisma';
import { AppError } from '../middleware/errorHandler';
import { validateAdminDeletion, validateAdminRoleChange } from '../lib/adminAccountRules';
import { getRequiredEnv } from '../lib/env';
import { sendMail, isMailConfigured, type MailOptions, type MailResult } from './emailService';
import { buildPasswordResetEmail, buildVerificationEmail } from './authEmailTemplates';
import { EMAIL_FORMAT_ERROR, isValidEmail, normalizeEmail } from '../lib/emailRules';
import { EMAIL_NOT_VERIFIED_CODE, isVerificationRequired } from '../lib/authRules';

// SECURITY (#65): fail-fast — no hardcoded fallback secret.
const JWT_SECRET = getRequiredEnv('JWT_SECRET');

const generateReferralCode = (name: string) => {
  const cleanName = name.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 6);
  const randomSuffix = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `REF-${cleanName}-${randomSuffix}`;
};

// --- Token hardening ---------------------------------------------------------
// Verification and password-reset tokens are random, short-lived, single-use
// and never persisted in plaintext. Only a SHA-256 digest is stored in the
// existing verificationToken / resetToken columns; the raw token is delivered
// only through the emailed link. A database leak never yields a usable token.
export const VERIFICATION_TOKEN_EXPIRY_MS = 24 * 60 * 60 * 1000; // 24 hours
export const VERIFICATION_RESEND_COOLDOWN_MS = 60 * 1000; // 60 seconds
const RESET_TOKEN_EXPIRY_MS = 60 * 60 * 1000; // 1 hour

const PUBLIC_SITE_URL_DEFAULT = 'https://edunexus.kibm.in';

export interface AuthDeps {
  db?: any;
  mailer?: (options: MailOptions) => Promise<MailResult>;
  now?: () => number;
  publicSiteUrl?: string;
}

const getDb = (deps: AuthDeps = {}) => deps.db || prisma;
const getMailer = (deps: AuthDeps = {}) => deps.mailer || sendMail;
const getNow = (deps: AuthDeps = {}) => (deps.now || Date.now)();
const getSiteUrl = (deps: AuthDeps = {}) =>
  (deps.publicSiteUrl || process.env.PUBLIC_SITE_URL || PUBLIC_SITE_URL_DEFAULT).replace(/\/+$/, '');
const isMailerAvailable = (deps: AuthDeps = {}) => Boolean(deps.mailer) || isMailConfigured();

const generateSecureToken = (): string => crypto.randomBytes(32).toString('hex');
const hashToken = (token: string): string =>
  crypto.createHash('sha256').update(token).digest('hex');

const findUserByEmail = async (db: any, email: string, include?: any) => {
  const normalized = normalizeEmail(email);
  return db.user.findFirst({
    where: { email: { equals: normalized, mode: 'insensitive' } },
    ...(include ? { include } : {}),
  });
};

const findUserByToken = async (db: any, field: 'verificationToken' | 'resetToken', tokenHash: string) =>
  db.user.findFirst({ where: { [field]: tokenHash } });

const mailDeliveryError = (reason: MailResult extends { sent: false; reason: infer R } ? R : string, context: 'verification' | 'reset') => {
  if (reason === 'NOT_CONFIGURED') {
    return {
      message: 'Email delivery is currently unavailable. Please try again later.',
      statusCode: 503,
      code: 'EMAIL_NOT_CONFIGURED',
    };
  }
  if (reason === 'QUOTA_EXCEEDED') {
    return {
      message: 'Email service limit reached. Please try again later after the quota resets.',
      statusCode: 503,
      code: 'EMAIL_QUOTA_EXCEEDED',
    };
  }
  return {
    message: context === 'verification'
      ? 'We could not send the verification email right now. Please try again shortly.'
      : 'We could not send the password reset email right now. Please try again shortly.',
    statusCode: 502,
    code: 'EMAIL_SEND_FAILED',
  };
};

const sendAuthEmail = async (
  mailer: (options: MailOptions) => Promise<MailResult>,
  options: MailOptions
): Promise<MailResult> => {
  try {
    return await mailer(options);
  } catch (error: any) {
    return { sent: false, reason: 'SEND_FAILED', error: error?.message || String(error) };
  }
};

export const getReferralStats = async (referralCode: string | null) => {
  if (!referralCode) {
    return {
      referralCount: 0,
      referralPaidCount: 0,
      referralSuccess: false
    };
  }

  const referredUsers = await prisma.user.findMany({
    where: {
      referredBy: {
        equals: referralCode,
        mode: 'insensitive'
      }
    },
    include: {
      payments: {
        where: {
          status: 'VERIFIED'
        }
      }
    }
  });

  const referralCount = referredUsers.length;
  const referralPaidCount = referredUsers.filter(u => u.payments.length > 0).length;
  const referralSuccess = referralCount >= 15 && referralPaidCount >= 5;

  return {
    referralCount,
    referralPaidCount,
    referralSuccess
  };
};

export const registerUser = async (userData: any, deps: AuthDeps = {}) => {
  const { password, name, fatherName, collegeName, branchName, referredBy } = userData;
  const db = getDb(deps);
  const mailer = getMailer(deps);
  const nowMs = getNow(deps);
  const siteUrl = getSiteUrl(deps);

  const email = normalizeEmail(userData.email);
  if (!isValidEmail(email)) {
    throw new AppError(EMAIL_FORMAT_ERROR, 400, 'INVALID_EMAIL');
  }

  const existingUser = await findUserByEmail(db, email);
  if (existingUser) {
    throw new AppError('An account with this email already exists. Please sign in or use a different email.', 400, 'EMAIL_ALREADY_EXISTS');
  }

  // Validate referredBy if provided
  let validReferredBy: string | null = null;
  if (referredBy) {
    const normalizedReferredBy = String(referredBy).trim().toUpperCase();
    const referrer = await db.user.findUnique({
      where: { referralCode: normalizedReferredBy }
    });
    if (referrer) {
      validReferredBy = normalizedReferredBy;
    } else {
      throw new AppError('The referral code entered does not exist. Please check the code or register without it.', 400);
    }
  }

  const referralCode = generateReferralCode(name);
  const hashedPassword = await bcrypt.hash(password, 10);
  const verificationToken = generateSecureToken();
  const verificationTokenHash = hashToken(verificationToken);
  const verificationTokenExpires = new Date(nowMs + VERIFICATION_TOKEN_EXPIRY_MS);

  const user = await db.user.create({
    data: {
      email,
      password: hashedPassword,
      name,
      fatherName,
      collegeName,
      branchName,
      referralCode,
      referredBy: validReferredBy,
      isVerified: false,
      verificationToken: verificationTokenHash,
      verificationTokenExpires,
      verificationSentAt: new Date(nowMs),
    },
  });

  const verificationUrl = `${siteUrl}/verify?token=${encodeURIComponent(verificationToken)}`;
  const mail = buildVerificationEmail({
    name: user.name || name,
    verificationUrl,
    siteUrl,
    expiryHours: Math.round(VERIFICATION_TOKEN_EXPIRY_MS / (60 * 60 * 1000)),
  });
  const mailResult = await sendAuthEmail(mailer, { to: email, ...mail });

  if (mailResult.sent) {
    return {
      requiresVerification: true,
      emailSent: true,
      email,
      message: 'Account created. We sent a verification link to your email. Please check your inbox and click the link to activate your account.',
      user: { id: user.id, email: user.email, name: user.name, isVerified: false },
    };
  }

  const failure = mailDeliveryError(mailResult.reason, 'verification');
  return {
    requiresVerification: true,
    emailSent: false,
    email,
    message: `Your account was created, but ${failure.message.charAt(0).toLowerCase()}${failure.message.slice(1)} Please use the resend option to try again.`,
    mailFailureCode: failure.code,
    user: { id: user.id, email: user.email, name: user.name, isVerified: false },
  };
};

/**
 * Verify an email-verification link token (single-use, expiry-checked).
 * The emailed raw token is never stored; lookup uses its SHA-256 digest.
 */
export const verifyEmailToken = async (token: string, deps: AuthDeps = {}) => {
  const db = getDb(deps);
  const nowMs = getNow(deps);
  const cleanToken = String(token || '').trim();
  if (!cleanToken) {
    throw new AppError('Verification link is missing a token.', 400, 'VERIFICATION_TOKEN_MISSING');
  }

  const user = await findUserByToken(db, 'verificationToken', hashToken(cleanToken));
  if (!user) {
    throw new AppError('This verification link is invalid or has already been used.', 400, 'VERIFICATION_INVALID');
  }
  if (!user.verificationTokenExpires || new Date(user.verificationTokenExpires).getTime() < nowMs) {
    throw new AppError('This verification link has expired. Please request a new verification email.', 400, 'VERIFICATION_EXPIRED');
  }

  await db.user.update({
    where: { id: user.id },
    data: {
      isVerified: true,
      verificationToken: null,
      verificationTokenExpires: null,
      verificationSentAt: null,
    },
  });

  return {
    success: true,
    message: 'Your email address has been verified. You can now sign in.',
    email: user.email,
  };
};

/**
 * Re-send a verification email for an unverified account (60s cooldown).
 * Unknown or already-verified emails get an accepted generic response without
 * sending anything (no account enumeration). Provider failures are reported.
 */
export const resendVerificationEmail = async (emailInput: string, deps: AuthDeps = {}) => {
  const db = getDb(deps);
  const mailer = getMailer(deps);
  const nowMs = getNow(deps);
  const siteUrl = getSiteUrl(deps);
  const email = normalizeEmail(emailInput);
  if (!isValidEmail(email)) {
    throw new AppError(EMAIL_FORMAT_ERROR, 400, 'INVALID_EMAIL');
  }
  if (!isMailerAvailable(deps)) {
    throw new AppError('Email delivery is currently unavailable. Please try again later.', 503, 'EMAIL_NOT_CONFIGURED');
  }

  const user = await findUserByEmail(db, email);
  if (!user || user.isVerified || String(user.role || '').toUpperCase() === 'ADMIN') {
    return {
      accepted: true,
      sent: false,
      message: 'If this email belongs to an unverified account, a new verification link has been sent.',
    };
  }

  const lastSent = user.verificationSentAt ? new Date(user.verificationSentAt).getTime() : 0;
  if (lastSent && nowMs - lastSent < VERIFICATION_RESEND_COOLDOWN_MS) {
    const retryAfterSeconds = Math.ceil((VERIFICATION_RESEND_COOLDOWN_MS - (nowMs - lastSent)) / 1000);
    throw new AppError(
      `Please wait ${retryAfterSeconds} seconds before requesting another verification email.`,
      429,
      'VERIFICATION_COOLDOWN'
    );
  }

  const verificationToken = generateSecureToken();
  await db.user.update({
    where: { id: user.id },
    data: {
      verificationToken: hashToken(verificationToken),
      verificationTokenExpires: new Date(nowMs + VERIFICATION_TOKEN_EXPIRY_MS),
      verificationSentAt: new Date(nowMs),
    },
  });

  const verificationUrl = `${siteUrl}/verify?token=${encodeURIComponent(verificationToken)}`;
  const mail = buildVerificationEmail({
    name: user.name || 'Learner',
    verificationUrl,
    siteUrl,
    expiryHours: Math.round(VERIFICATION_TOKEN_EXPIRY_MS / (60 * 60 * 1000)),
  });
  const mailResult = await sendAuthEmail(mailer, { to: user.email || email, ...mail });
  if (!mailResult.sent) {
    const failure = mailDeliveryError(mailResult.reason, 'verification');
    throw new AppError(failure.message, failure.statusCode, failure.code);
  }

  return {
    accepted: true,
    sent: true,
    message: 'A new verification link has been sent to your email. Please check your inbox.',
  };
};

// #86 + M-001: forgot-password flow. The reset token is emailed as a secure
// link. Unknown emails receive the same accepted response (anti-enumeration);
// existing accounts get an honest error if the email provider rejects/fails.
export type ForgotPasswordResult =
  | { status: 'sent' }
  | { status: 'accepted' }
  | { status: 'failed' | 'not_configured' | 'quota_exceeded'; message: string; statusCode: number; code: string };

export const forgotPassword = async (emailInput: string, deps: AuthDeps = {}): Promise<ForgotPasswordResult> => {
  const db = getDb(deps);
  const mailer = getMailer(deps);
  const nowMs = getNow(deps);
  const siteUrl = getSiteUrl(deps);
  const email = normalizeEmail(emailInput);
  if (!isValidEmail(email)) {
    throw new AppError(EMAIL_FORMAT_ERROR, 400, 'INVALID_EMAIL');
  }
  if (!isMailerAvailable(deps)) {
    throw new AppError('Email delivery is currently unavailable. Please try again later.', 503, 'EMAIL_NOT_CONFIGURED');
  }

  const user = await findUserByEmail(db, email);

  // Token work is performed on both paths so the response timing does not
  // reveal whether the account exists (rate-limit also applies).
  const resetToken = generateSecureToken();
  const resetTokenHash = hashToken(resetToken);
  const resetTokenExpires = new Date(nowMs + RESET_TOKEN_EXPIRY_MS);

  if (!user) {
    return { status: 'accepted' };
  }

  await db.user.update({
    where: { id: user.id },
    data: { resetToken: resetTokenHash, resetTokenExpires },
  });

  const resetUrl = `${siteUrl}/reset-password?token=${encodeURIComponent(resetToken)}`;
  const mail = buildPasswordResetEmail({
    name: user.name || 'Learner',
    resetUrl,
    siteUrl,
    expiryMinutes: Math.round(RESET_TOKEN_EXPIRY_MS / (60 * 1000)),
  });
  const mailResult = await sendAuthEmail(mailer, { to: user.email || email, ...mail });

  if (mailResult.sent) return { status: 'sent' };

  const failure = mailDeliveryError(mailResult.reason, 'reset');
  const status = mailResult.reason === 'NOT_CONFIGURED'
    ? 'not_configured'
    : mailResult.reason === 'QUOTA_EXCEEDED'
      ? 'quota_exceeded'
      : 'failed';
  return {
    status,
    message: failure.message,
    statusCode: failure.statusCode,
    code: failure.code,
  };
};

export const resetPassword = async (token: string, newPassword: string, deps: AuthDeps = {}) => {
  const db = getDb(deps);
  const nowMs = getNow(deps);
  if (!token) throw new AppError('Reset token is required', 400);

  // Look up by the same digest used at issuance; the plaintext token itself is
  // never stored or queried.
  const user = await findUserByToken(db, 'resetToken', hashToken(token));

  if (!user || !user.resetTokenExpires || new Date(user.resetTokenExpires).getTime() < nowMs) {
    throw new AppError('This reset link is invalid or has expired. Please request a new one.', 400);
  }

  const hashedPassword = await bcrypt.hash(newPassword, 10);

  // Single-use: clearing the stored hash makes the same token unusable again.
  await db.user.update({
    where: { id: user.id },
    data: {
      password: hashedPassword,
      resetToken: null,
      resetTokenExpires: null
    }
  });

  return { success: true };
};

// bcrypt digest of a random local password, compared against when the account
// does not exist so both login paths pay the same hashing cost. Without it the
// response time reveals whether an email is registered (user enumeration).
const ABSENT_USER_HASH = '$2b$10$gdh207ewUBP7et3MKymIUedHIGnUcgEJ.w1S1sY.SekRblN/aDNJG';

export const loginUser = async (credentials: any, deps: AuthDeps = {}) => {
  const { password } = credentials;
  const db = getDb(deps);
  const email = normalizeEmail(credentials.email);
  if (!isValidEmail(email)) {
    throw new AppError(EMAIL_FORMAT_ERROR, 400, 'INVALID_EMAIL');
  }

  const user = await findUserByEmail(db, email, {
    progresses: true,
    results: true,
  });

  if (!user) {
    await bcrypt.compare(password, ABSENT_USER_HASH);
    throw new AppError('Invalid credentials', 400);
  }

  const isMatch = await bcrypt.compare(password, user.password);
  if (!isMatch) {
    throw new AppError('Invalid credentials', 400);
  }

  // Newly registered students must verify their email first. The single ADMIN
  // account is exempt by role (its isVerified flag is left untouched), and
  // existing accounts are grandfathered by migration.
  if (isVerificationRequired(user)) {
    throw new AppError(
      'Please verify your email address before signing in. Check your inbox for the verification link or request a new one.',
      403,
      EMAIL_NOT_VERIFIED_CODE
    );
  }

  // P7-003: do NOT regenerate referralCode on login / auth refresh. Reset
  // students intentionally have referralCode = NULL; auth reads must never
  // mutate user rows (getReferralStats handles null safely).

  const token = jwt.sign({ userId: user.id }, JWT_SECRET, { expiresIn: '1d' });

  const stats = await getReferralStats(user.referralCode);

  // Omit password and auth-token columns from return
  const {
    password: _,
    verificationToken: _verificationToken,
    verificationTokenExpires: _verificationTokenExpires,
    verificationSentAt: _verificationSentAt,
    resetToken: _resetToken,
    resetTokenExpires: _resetTokenExpires,
    ...userWithoutPassword
  } = user;
  return { token, user: { ...userWithoutPassword, ...stats } };
};

export const getUserById = async (userId: number) => {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: {
      progresses: true,
      results: true
    }
  });

  if (!user) {
    throw new AppError('User not found', 404);
  }

  // P7-003: do NOT regenerate referralCode on login / auth refresh. Reset
  // students intentionally have referralCode = NULL; auth reads must never
  // mutate user rows (getReferralStats handles null safely).

  const stats = await getReferralStats(user.referralCode);

  // Auth-token columns are never part of an API response: this object is
  // returned by GET /auth/me and attached to req.user on every authenticated
  // request, so leaking them hands the caller its own reset/verification
  // credentials (and their expiry) for no product reason.
  const {
    password: _,
    resetToken: _resetToken,
    resetTokenExpires: _resetTokenExpires,
    verificationToken: _verificationToken,
    verificationTokenExpires: _verificationTokenExpires,
    verificationSentAt: _verificationSentAt,
    ...userWithoutPassword
  } = user;
  return { ...userWithoutPassword, ...stats };
};

export const getAllUsers = async () => {
  const users = await prisma.user.findMany({
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      createdAt: true,
      collegeName: true,
      branchName: true,
      referralCode: true,
      referredBy: true,
      progresses: {
        select: {
          courseId: true,
          progress: true
        }
      },
      payments: {
        select: {
          courseId: true,
          status: true
        }
      }
    },
    orderBy: {
      id: 'asc'
    }
  });

  // Calculate referral and paid counts in memory to prevent N+1 queries
  const referralCounts = new Map<string, number>();
  const referralPaidCounts = new Map<string, number>();

  // Helper mapping of userId to whether they have a verified payment
  const userHasVerifiedPayment = new Map<number, boolean>();
  users.forEach(u => {
    const hasVerified = u.payments.some(p => p.status === 'VERIFIED');
    userHasVerifiedPayment.set(u.id, hasVerified);
  });

  users.forEach(u => {
    if (u.referredBy) {
      const code = u.referredBy.trim().toUpperCase();
      referralCounts.set(code, (referralCounts.get(code) || 0) + 1);
      
      const isPaid = userHasVerifiedPayment.get(u.id) || false;
      if (isPaid) {
        referralPaidCounts.set(code, (referralPaidCounts.get(code) || 0) + 1);
      }
    }
  });

  return users.map(u => {
    const code = u.referralCode ? u.referralCode.trim().toUpperCase() : '';
    const referralCount = code ? (referralCounts.get(code) || 0) : 0;
    const referralPaidCount = code ? (referralPaidCounts.get(code) || 0) : 0;
    const referralSuccess = referralCount >= 15 && referralPaidCount >= 5;
    return {
      ...u,
      referralCount,
      referralPaidCount,
      referralSuccess
    };
  });
};

export const deleteUser = async (userId: number, actorId?: number) => {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) {
    throw new AppError('User not found', 404);
  }
  const deletionError = validateAdminDeletion(user, actorId);
  if (deletionError) throw new AppError(deletionError, 403);
  return await prisma.user.delete({ where: { id: userId } });
};

export const updateUserByAdmin = async (userId: number, updateData: {
  name?: string;
  email?: string;
  fatherName?: string;
  collegeName?: string;
  branchName?: string;
  courseType?: string;
  role?: string;
  points?: number;
  grade?: string;
  certificateStartDate?: string;
  certificateEndDate?: string;
}) => {
  const existingUser = await prisma.user.findUnique({ where: { id: userId } });
  if (!existingUser) {
    throw new AppError('User not found', 404);
  }

  // P5-004: single shared Admin account policy — no promotions/demotions.
  if (updateData.role !== undefined) {
    const roleError = validateAdminRoleChange(existingUser, updateData.role);
    if (roleError) throw new AppError(roleError, 403);
    // Normalize allowed no-op / USER assignment.
    updateData = { ...updateData, role: String(updateData.role).trim().toUpperCase() };
  }

  if (updateData.email && updateData.email.trim().toLowerCase() !== existingUser.email.toLowerCase()) {
    const emailCheck = await prisma.user.findUnique({
      where: { email: updateData.email.trim().toLowerCase() }
    });
    if (emailCheck) {
      throw new AppError('Email address is already in use by another candidate', 400);
    }
  }

  const dataToUpdate: any = {};
  if (updateData.name !== undefined) dataToUpdate.name = updateData.name.trim();
  if (updateData.email !== undefined) dataToUpdate.email = updateData.email.trim().toLowerCase();
  if (updateData.fatherName !== undefined) dataToUpdate.fatherName = updateData.fatherName.trim();
  if (updateData.collegeName !== undefined) dataToUpdate.collegeName = updateData.collegeName.trim();
  if (updateData.branchName !== undefined) dataToUpdate.branchName = updateData.branchName.trim();
  if (updateData.courseType !== undefined) dataToUpdate.courseType = updateData.courseType.trim();
  if (updateData.role !== undefined) dataToUpdate.role = updateData.role.trim();
  if (updateData.points !== undefined) dataToUpdate.points = Number(updateData.points);
  if (updateData.grade !== undefined) dataToUpdate.grade = updateData.grade.trim();
  if (updateData.certificateStartDate !== undefined) {
    dataToUpdate.certificateStartDate = updateData.certificateStartDate ? new Date(updateData.certificateStartDate) : null;
  }
  if (updateData.certificateEndDate !== undefined) {
    dataToUpdate.certificateEndDate = updateData.certificateEndDate ? new Date(updateData.certificateEndDate) : null;
  }

  const updatedUser = await prisma.user.update({
    where: { id: userId },
    data: dataToUpdate
  });

  const { password: _, ...userWithoutPassword } = updatedUser;
  return userWithoutPassword;
};

