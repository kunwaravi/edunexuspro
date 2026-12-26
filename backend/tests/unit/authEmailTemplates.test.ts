import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildEmailVerifiedEmail,
  buildPasswordResetEmail,
  buildVerificationEmail,
} from '../../src/services/authEmailTemplates';

test('verification email template includes branded action link, expiry and security copy', () => {
  const mail = buildVerificationEmail({
    name: 'Aarav <Test>',
    verificationUrl: 'https://edunexus.kibm.in/verify?token=abc123',
    siteUrl: 'https://edunexus.kibm.in',
    expiryHours: 24,
  });
  assert.equal(mail.subject, 'Verify your email — EduNexus Pro');
  assert.ok(mail.html.includes('EduNexus'));
  assert.ok(mail.html.includes('Verify Email Address'));
  assert.ok(mail.html.includes('https://edunexus.kibm.in/verify?token=abc123'));
  assert.ok(mail.html.includes('24 hours'));
  assert.ok(mail.html.includes('only once'));
  assert.ok(mail.html.includes('Never share this link'));
  assert.ok(mail.html.includes('Aarav &lt;Test&gt;'));
  assert.ok(!mail.html.includes('<Test>'));
  assert.ok(mail.text.includes('https://edunexus.kibm.in/verify?token=abc123'));
});

test('password reset template includes secure reset link, expiry and ignore-if-not-requested copy', () => {
  const mail = buildPasswordResetEmail({
    name: 'Meera',
    resetUrl: 'https://edunexus.kibm.in/reset-password?token=xyz789',
    siteUrl: 'https://edunexus.kibm.in',
    expiryMinutes: 60,
  });
  assert.equal(mail.subject, 'Reset your EduNexus Pro password');
  assert.ok(mail.html.includes('Reset Password'));
  assert.ok(mail.html.includes('https://edunexus.kibm.in/reset-password?token=xyz789'));
  assert.ok(mail.html.includes('60 minutes'));
  assert.ok(mail.html.includes('password will not change'));
  assert.ok(mail.text.includes('https://edunexus.kibm.in/reset-password?token=xyz789'));
});

test('verification-success template points to login and is branded', () => {
  const mail = buildEmailVerifiedEmail({
    name: 'Aarav',
    loginUrl: 'https://edunexus.kibm.in/login',
    siteUrl: 'https://edunexus.kibm.in',
  });
  assert.equal(mail.subject, 'Your EduNexus Pro email is verified');
  assert.ok(mail.html.includes('https://edunexus.kibm.in/login'));
  assert.ok(mail.text.includes('verified successfully'));
});
