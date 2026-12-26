import test from 'node:test';
import assert from 'node:assert/strict';
import bcrypt from 'bcryptjs';

process.env.JWT_SECRET = process.env.JWT_SECRET || 'unit-test-jwt-secret';
// eslint-disable-next-line @typescript-eslint/no-var-requires
const authService = require('../../src/services/authService');

const NOW = 1_800_000_000_000;
const SITE = 'https://edunexus.test';

const makeDb = (initial: any[] = []) => {
  const users = initial.map((u) => ({ referralCode: null, ...u }));
  const created: any[] = [];
  const updates: any[] = [];
  const db: any = {
    users,
    created,
    updates,
    user: {
      findFirst: async ({ where }: any) => {
        if (where?.email) {
          const target = String(where.email.equals || '').toLowerCase();
          return users.find((u) => String(u.email || '').toLowerCase() === target) || null;
        }
        if (where?.verificationToken) {
          return users.find((u) => u.verificationToken === where.verificationToken) || null;
        }
        if (where?.resetToken) {
          return users.find((u) => u.resetToken === where.resetToken) || null;
        }
        return null;
      },
      findUnique: async ({ where }: any) => {
        if (where?.email) return users.find((u) => u.email === where.email) || null;
        if (where?.referralCode) return users.find((u) => u.referralCode === where.referralCode) || null;
        if (where?.id) return users.find((u) => u.id === where.id) || null;
        return null;
      },
      create: async ({ data }: any) => {
        const row = { id: users.length + 1, createdAt: new Date(NOW), ...data };
        users.push(row);
        created.push(row);
        return row;
      },
      update: async ({ where, data }: any) => {
        const row = users.find((u) => u.id === where.id);
        if (!row) throw new Error('User not found in test db');
        Object.assign(row, data);
        updates.push({ where, data });
        return row;
      },
    },
  };
  return db;
};

const makeMailer = (result: any = { sent: true, messageId: 'test-msg' }) => {
  const sent: any[] = [];
  const fn = async (options: any) => {
    sent.push(options);
    return typeof result === 'function' ? result(options) : result;
  };
  return { sent, fn };
};

const extractToken = (text: string, pathFragment: string): string => {
  const line = String(text || '').split('\n').map((l) => l.trim()).find((l) => l.includes(pathFragment));
  assert.ok(line, `link containing ${pathFragment} not found in email text`);
  return new URL(line).searchParams.get('token') || '';
};

const baseRegister = {
  email: '  Student@Example.COM  ',
  password: 'StudentPass123!',
  name: 'Test Student',
  fatherName: 'Test Father',
  collegeName: 'Test College',
  branchName: 'ECE',
};

test('registration creates pending unverified account, emails verification link, and issues no JWT', async () => {
  const db = makeDb();
  const { sent, fn } = makeMailer();
  const deps = { db, mailer: fn, now: () => NOW, publicSiteUrl: SITE };

  const res = await authService.registerUser(baseRegister, deps);
  assert.equal(res.requiresVerification, true);
  assert.equal(res.emailSent, true);
  assert.equal(res.token, undefined);
  assert.equal(res.email, 'student@example.com');
  assert.equal(db.created.length, 1);
  assert.equal(db.created[0].email, 'student@example.com');
  assert.equal(db.created[0].isVerified, false);
  assert.ok(db.created[0].verificationToken);
  assert.ok(db.created[0].verificationTokenExpires instanceof Date);
  assert.equal(sent.length, 1);
  assert.equal(sent[0].to, 'student@example.com');
  assert.ok(sent[0].subject.includes('Verify your email'));
  assert.ok(sent[0].html.includes('/verify?token='));

  const token = extractToken(sent[0].text, '/verify?token=');
  assert.ok(token.length >= 32);
  assert.notEqual(token, db.created[0].verificationToken, 'raw token must never be stored');

  const verified = await authService.verifyEmailToken(token, deps);
  assert.equal(verified.success, true);
  assert.equal(db.users[0].isVerified, true);
  assert.equal(db.users[0].verificationToken, null);
  assert.equal(db.users[0].verificationTokenExpires, null);
  assert.equal(db.users[0].verificationSentAt, null);

  // Single-use: the same link fails after first use.
  await assert.rejects(
    () => authService.verifyEmailToken(token, deps),
    (err: any) => err.code === 'VERIFICATION_INVALID' && err.statusCode === 400
  );
});

test('registration rejects malformed/duplicate emails and reports email send failures truthfully', async () => {
  const db = makeDb([{ id: 1, email: 'student@example.com', role: 'USER', isVerified: true }]);
  const { fn } = makeMailer();
  await assert.rejects(
    () => authService.registerUser({ ...baseRegister, email: 'student@gmail' }, { db, mailer: fn, now: () => NOW, publicSiteUrl: SITE }),
    (err: any) => err.code === 'INVALID_EMAIL'
  );
  await assert.rejects(
    () => authService.registerUser({ ...baseRegister, email: ' STUDENT@example.com ' }, { db, mailer: fn, now: () => NOW, publicSiteUrl: SITE }),
    (err: any) => err.code === 'EMAIL_ALREADY_EXISTS'
  );

  const failDb = makeDb();
  const quotaMailer = makeMailer({ sent: false, reason: 'QUOTA_EXCEEDED' });
  const res = await authService.registerUser(baseRegister, {
    db: failDb, mailer: quotaMailer.fn, now: () => NOW, publicSiteUrl: SITE,
  });
  assert.equal(res.requiresVerification, true);
  assert.equal(res.emailSent, false);
  assert.ok(/limit reached/i.test(res.message));
  assert.equal(failDb.created.length, 1);
});

test('expired verification link is rejected and does not verify the account', async () => {
  const db = makeDb();
  const { sent, fn } = makeMailer();
  await authService.registerUser(baseRegister, { db, mailer: fn, now: () => NOW, publicSiteUrl: SITE });
  const token = extractToken(sent[0].text, '/verify?token=');
  const later = NOW + authService.VERIFICATION_TOKEN_EXPIRY_MS + 1000;
  await assert.rejects(
    () => authService.verifyEmailToken(token, { db, now: () => later }),
    (err: any) => err.code === 'VERIFICATION_EXPIRED'
  );
  assert.equal(db.users[0].isVerified, false);
});

test('resend verification enforces cooldown, rotates token, and treats admin/unknown generically', async () => {
  const db = makeDb();
  const { sent, fn } = makeMailer();
  const nowRef = { value: NOW };
  const deps = { db, mailer: fn, now: () => nowRef.value, publicSiteUrl: SITE };
  await authService.registerUser(baseRegister, deps);
  const firstToken = extractToken(sent[0].text, '/verify?token=');

  await assert.rejects(
    () => authService.resendVerificationEmail('student@example.com', deps),
    (err: any) => err.code === 'VERIFICATION_COOLDOWN' && err.statusCode === 429
  );

  nowRef.value += authService.VERIFICATION_RESEND_COOLDOWN_MS + 1000;
  const resend = await authService.resendVerificationEmail(' STUDENT@example.com ', deps);
  assert.equal(resend.accepted, true);
  assert.equal(resend.sent, true);
  assert.equal(sent.length, 2);
  const secondToken = extractToken(sent[1].text, '/verify?token=');
  assert.notEqual(firstToken, secondToken);

  // Old token is invalidated when a new one is issued.
  await assert.rejects(
    () => authService.verifyEmailToken(firstToken, deps),
    (err: any) => err.code === 'VERIFICATION_INVALID'
  );
  const ok = await authService.verifyEmailToken(secondToken, deps);
  assert.equal(ok.success, true);

  // Unknown / already-verified / ADMIN unverified get generic response, no mail/update.
  const beforeSent = sent.length;
  const unknown = await authService.resendVerificationEmail('nobody@example.com', deps);
  assert.deepEqual({ accepted: unknown.accepted, sent: unknown.sent }, { accepted: true, sent: false });
  const verified = await authService.resendVerificationEmail('student@example.com', deps);
  assert.equal(verified.sent, false);

  const adminDb = makeDb([{ id: 9, email: 'admin@example.com', role: 'ADMIN', isVerified: false, name: 'Admin' }]);
  const adminRes = await authService.resendVerificationEmail('admin@example.com', {
    db: adminDb, mailer: fn, now: () => NOW, publicSiteUrl: SITE,
  });
  assert.equal(adminRes.sent, false);
  assert.equal(adminDb.updates.length, 0);

  // Provider failure is reported honestly (never success).
  nowRef.value += authService.VERIFICATION_RESEND_COOLDOWN_MS + 1000;
  const failDb = makeDb([{ id: 2, email: 'pending@example.com', role: 'USER', isVerified: false, name: 'Pending', verificationSentAt: null }]);
  const failMailer = makeMailer({ sent: false, reason: 'SEND_FAILED' });
  await assert.rejects(
    () => authService.resendVerificationEmail('pending@example.com', { db: failDb, mailer: failMailer.fn, now: () => NOW, publicSiteUrl: SITE }),
    (err: any) => err.statusCode === 502 && err.code === 'EMAIL_SEND_FAILED'
  );
});

test('forgot password emails a single-use reset link; reset changes password and cannot be reused', async () => {
  const oldHash = await bcrypt.hash('OldPassword123!', 10);
  const db = makeDb([{ id: 5, email: 'student@example.com', password: oldHash, name: 'Test Student', role: 'USER', isVerified: true }]);
  const { sent, fn } = makeMailer();
  const nowRef = { value: NOW };
  const deps = { db, mailer: fn, now: () => nowRef.value, publicSiteUrl: SITE };

  const result = await authService.forgotPassword('  STUDENT@Example.com ', deps);
  assert.equal(result.status, 'sent');
  assert.equal(sent.length, 1);
  assert.equal(sent[0].to, 'student@example.com');
  assert.ok(sent[0].html.includes('/reset-password?token='));
  const token = extractToken(sent[0].text, '/reset-password?token=');
  assert.ok(token.length >= 32);
  assert.equal(db.updates.length, 1);
  assert.ok(db.updates[0].data.resetToken);
  assert.notEqual(db.updates[0].data.resetToken, token);

  await authService.resetPassword(token, 'NewPassword123!', deps);
  assert.equal(await bcrypt.compare('NewPassword123!', db.users[0].password), true);
  assert.equal(db.users[0].resetToken, null);
  assert.equal(db.users[0].resetTokenExpires, null);

  // Reuse rejected.
  await assert.rejects(() => authService.resetPassword(token, 'AnotherPassword123!', deps), /invalid or has expired/i);

  // Login with new password works.
  const login = await authService.loginUser({ email: 'STUDENT@example.com ', password: 'NewPassword123!' }, { db });
  assert.ok(login.token);
  assert.equal(login.user.email, 'student@example.com');

  // Expired reset token rejected.
  const db2 = makeDb([{ id: 6, email: 'expired@example.com', password: oldHash, name: 'Expired', role: 'USER', isVerified: true }]);
  const mailer2 = makeMailer();
  const now2 = { value: NOW };
  await authService.forgotPassword('expired@example.com', { db: db2, mailer: mailer2.fn, now: () => now2.value, publicSiteUrl: SITE });
  const token2 = extractToken(mailer2.sent[0].text, '/reset-password?token=');
  now2.value += 61 * 60 * 1000;
  await assert.rejects(() => authService.resetPassword(token2, 'NewPassword123!', { db: db2, now: () => now2.value }), /invalid or has expired/i);
});

test('forgot password does not reveal unknown emails and reports provider failures honestly', async () => {
  const db = makeDb();
  const { sent, fn } = makeMailer();
  const unknown = await authService.forgotPassword('unknown@example.com', { db, mailer: fn, now: () => NOW, publicSiteUrl: SITE });
  assert.equal(unknown.status, 'accepted');
  assert.equal(sent.length, 0);
  assert.equal(db.updates.length, 0);

  await assert.rejects(
    () => authService.forgotPassword('bad-email', { db, mailer: fn, now: () => NOW, publicSiteUrl: SITE }),
    (err: any) => err.code === 'INVALID_EMAIL'
  );

  const verifiedHash = await bcrypt.hash('OldPassword123!', 10);
  for (const [reason, expectedStatus] of [['NOT_CONFIGURED', 'not_configured'], ['QUOTA_EXCEEDED', 'quota_exceeded'], ['SEND_FAILED', 'failed']] as const) {
    const failDb = makeDb([{ id: 7, email: 'user@example.com', password: verifiedHash, name: 'User', role: 'USER', isVerified: true }]);
    const failMailer = makeMailer({ sent: false, reason });
    const res = await authService.forgotPassword('user@example.com', { db: failDb, mailer: failMailer.fn, now: () => NOW, publicSiteUrl: SITE });
    assert.equal(res.status, expectedStatus);
    assert.ok(res.message && res.statusCode >= 500);
  }
});

test('login blocks unverified students, allows verified students and unverified ADMIN, and validates email', async () => {
  const passHash = await bcrypt.hash('Password123!', 10);
  const db = makeDb([
    { id: 1, email: 'verified@example.com', password: passHash, name: 'Verified', role: 'USER', isVerified: true },
    { id: 2, email: 'pending@example.com', password: passHash, name: 'Pending', role: 'USER', isVerified: false },
    { id: 3, email: 'admin@example.com', password: passHash, name: 'Admin', role: 'ADMIN', isVerified: false },
  ]);

  const verified = await authService.loginUser({ email: ' VERIFIED@example.com ', password: 'Password123!' }, { db });
  assert.ok(verified.token);
  assert.equal(verified.user.isVerified, true);

  await assert.rejects(
    () => authService.loginUser({ email: 'pending@example.com', password: 'Password123!' }, { db }),
    (err: any) => err.statusCode === 403 && err.code === 'EMAIL_NOT_VERIFIED'
  );

  // ADMIN is exempt by role and its row is not mutated.
  const updatesBefore = db.updates.length;
  const admin = await authService.loginUser({ email: ' ADMIN@example.com ', password: 'Password123!' }, { db });
  assert.ok(admin.token);
  assert.equal(admin.user.role, 'ADMIN');
  assert.equal(db.users[2].isVerified, false);
  assert.equal(db.updates.length, updatesBefore);

  await assert.rejects(
    () => authService.loginUser({ email: 'student@gmail', password: 'Password123!' }, { db }),
    (err: any) => err.code === 'INVALID_EMAIL'
  );
  await assert.rejects(
    () => authService.loginUser({ email: 'verified@example.com', password: 'WrongPassword!' }, { db }),
    /Invalid credentials/
  );
});
