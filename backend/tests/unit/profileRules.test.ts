import test from 'node:test';
import assert from 'node:assert/strict';
import { validateProfileUpdate, validatePasswordChange } from '../../src/lib/profileRules';

test('profile update validates name and trims optional fields', () => {
  const ok = validateProfileUpdate({ name: '  Asha Kumari ', bio: '  Learner  ', collegeName: '  IIT  ', emailNotificationsEnabled: false });
  assert.equal(ok.valid, true);
  assert.equal(ok.data.name, 'Asha Kumari');
  assert.equal(ok.data.bio, 'Learner');
  assert.equal(ok.data.collegeName, 'IIT');
  assert.equal(ok.data.emailNotificationsEnabled, false);
  assert.equal(validateProfileUpdate({ name: 'A' }).valid, false);
  assert.equal(validateProfileUpdate({ bio: 'x'.repeat(1001) }).valid, false);
  assert.equal(validateProfileUpdate({ emailNotificationsEnabled: 'yes' }).valid, false);
});

test('profile update allows clearing optional fields', () => {
  const res = validateProfileUpdate({ bio: '', collegeName: null, avatarUploadId: null });
  assert.equal(res.valid, true);
  assert.equal(res.data.bio, null);
  assert.equal(res.data.collegeName, null);
  assert.equal(res.data.avatarUploadId, null);
});

test('password change enforces current/new/strength/difference', () => {
  assert.equal(validatePasswordChange({ currentPassword: 'old', newPassword: '' }), 'newPassword is required.');
  assert.ok(validatePasswordChange({ currentPassword: 'old', newPassword: 'old' }));
  assert.ok(validatePasswordChange({ currentPassword: 'old', newPassword: 'weakpass' }));
  assert.equal(validatePasswordChange({ currentPassword: 'OldPass1!', newPassword: 'NewPass1!' }), null);
});
