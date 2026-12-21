import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CERTIFICATE_PAYMENT_PURPOSE,
  getCertificateFee,
  isCertificatePayment,
  legacyPaymentRejection,
} from '../../src/lib/certificatePaymentRules';

test('certificate fee prefers certificateFee then falls back to price', () => {
  assert.equal(getCertificateFee({ certificateFee: 1500, price: 2000 }), 1500);
  assert.equal(getCertificateFee({ certificateFee: null, price: 2000 }), 2000);
  assert.equal(getCertificateFee({ certificateFee: 0, price: 2000 }), 2000);
  assert.equal(getCertificateFee(null), 0);
});

test('certificate payment purpose helpers reject legacy COURSE payments', () => {
  assert.equal(isCertificatePayment({ purpose: CERTIFICATE_PAYMENT_PURPOSE }), true);
  assert.equal(isCertificatePayment({ purpose: 'COURSE' }), false);
  assert.equal(isCertificatePayment({}), false);
  assert.equal(legacyPaymentRejection(CERTIFICATE_PAYMENT_PURPOSE), null);
  assert.ok(legacyPaymentRejection('COURSE'));
  assert.ok(legacyPaymentRejection(undefined));
});
