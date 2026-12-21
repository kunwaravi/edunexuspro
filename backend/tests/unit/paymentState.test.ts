import test from 'node:test';
import assert from 'node:assert/strict';
import {
  canSubmitPaymentProof,
  getProofSubmissionRejection,
  canAdminVerifyPayment,
  getAdminVerifyRejection,
} from '../../src/lib/paymentState';

test('only INITIATED payments accept student proof', () => {
  assert.equal(canSubmitPaymentProof('INITIATED'), true);
  for (const status of ['PENDING', 'PENDING_VERIFICATION', 'VERIFIED', 'SUCCESS', 'FAILED']) {
    assert.equal(canSubmitPaymentProof(status), false, status);
    assert.ok(getProofSubmissionRejection(status), status);
  }
});

test('admin verification rejects VERIFIED and FAILED but allows pending states', () => {
  for (const status of ['INITIATED', 'PENDING', 'PENDING_VERIFICATION']) {
    assert.equal(canAdminVerifyPayment(status), true, status);
    assert.equal(getAdminVerifyRejection(status), null, status);
  }
  for (const status of ['VERIFIED', 'SUCCESS', 'FAILED', 'UNKNOWN']) {
    assert.equal(canAdminVerifyPayment(status), false, status);
    assert.ok(getAdminVerifyRejection(status), status);
  }
});
