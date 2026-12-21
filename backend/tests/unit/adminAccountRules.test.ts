import test from 'node:test';
import assert from 'node:assert/strict';
import { validateAdminRoleChange, validateAdminDeletion } from '../../src/lib/adminAccountRules';

test('cannot promote a USER to ADMIN, but ADMIN no-op is allowed', () => {
  assert.ok(validateAdminRoleChange({ id: 2, role: 'USER' }, 'ADMIN'));
  assert.equal(validateAdminRoleChange({ id: 1, role: 'ADMIN' }, 'ADMIN'), null);
  assert.equal(validateAdminRoleChange({ id: 2, role: 'USER' }, 'user'), null);
});

test('cannot demote the shared ADMIN and cannot assign arbitrary roles', () => {
  assert.ok(validateAdminRoleChange({ id: 1, role: 'ADMIN' }, 'USER', 1));
  assert.ok(validateAdminRoleChange({ id: 1, role: 'ADMIN' }, 'USER', 5));
  assert.ok(validateAdminRoleChange({ id: 2, role: 'USER' }, 'SUPERADMIN'));
  assert.equal(validateAdminRoleChange({ id: 2, role: 'USER' }, undefined), null);
});

test('shared admin and self deletion are blocked', () => {
  assert.ok(validateAdminDeletion({ id: 1, role: 'ADMIN' }, 1));
  assert.ok(validateAdminDeletion({ id: 1, role: 'ADMIN' }, 5));
  assert.equal(validateAdminDeletion({ id: 2, role: 'USER' }, 1), null);
});
