import test from 'node:test';
import assert from 'node:assert/strict';
import { EMAIL_FORMAT_ERROR, isValidEmail, normalizeEmail } from '../../src/lib/emailRules';
import { isVerificationRequired } from '../../src/lib/authRules';

test('email normalization trims whitespace and lowercases', () => {
  assert.equal(normalizeEmail('  Student@Gmail.COM  '), 'student@gmail.com');
  assert.equal(normalizeEmail(null), '');
});

test('email syntax accepts standard addresses and rejects malformed ones', () => {
  for (const valid of ['student@gmail.com', ' Student@Example.CO.IN ', 'a.b+tag@sub.example.org']) {
    assert.equal(isValidEmail(valid), true, `expected valid: ${valid}`);
  }
  for (const invalid of ['student@gmail', 'student@', 'student.com', 'student@@gmail.com', 'a..b@gmail.com', '.a@gmail.com', 'a@-bad.com', '', 'a b@gmail.com']) {
    assert.equal(isValidEmail(invalid), false, `expected invalid: ${invalid}`);
  }
  assert.ok(EMAIL_FORMAT_ERROR.includes('valid email'));
});

test('verification gating exempts ADMIN and applies only to unverified non-admin users', () => {
  assert.equal(isVerificationRequired({ isVerified: false, role: 'ADMIN' }), false);
  assert.equal(isVerificationRequired({ isVerified: true, role: 'ADMIN' }), false);
  assert.equal(isVerificationRequired({ isVerified: true, role: 'USER' }), false);
  assert.equal(isVerificationRequired({ isVerified: false, role: 'USER' }), true);
});
