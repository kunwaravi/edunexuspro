import test from 'node:test';
import assert from 'node:assert/strict';
import { buildCertificatePdf, buildInternshipCertificatePdf } from '../../src/services/certificatePdfService';

test('buildCertificatePdf returns a valid PDF buffer', async () => {
  const pdf = await buildCertificatePdf({
    name: 'Asha Kumari',
    courseName: 'Python Programming & Scripting',
    grade: 'A',
    credentialId: 'NEX-ABCDEF1234567890-PYTHON_SYSTEMS',
    completionDate: 'December 21, 2026',
    verificationUrl: 'https://edunexus.kibm.in/verify?id=NEX-ABCDEF1234567890-PYTHON_SYSTEMS',
  });
  assert.ok(Buffer.isBuffer(pdf));
  assert.ok(pdf.length > 1000);
  assert.equal(pdf.subarray(0, 5).toString('ascii'), '%PDF-');
});

test('buildInternshipCertificatePdf returns a valid PDF buffer', async () => {
  const pdf = await buildInternshipCertificatePdf({
    name: 'Asha Kumari',
    programTitle: 'IoT & Connected Devices Internship',
    domain: 'IoT',
    role: 'Intern',
    duration: '8 Weeks',
    credentialId: 'NEX-INT-ABCDEF1234567890',
    completionDate: 'March 1, 2026',
    verificationUrl: 'https://edunexus.kibm.in/verify?id=NEX-INT-ABCDEF1234567890',
  });
  assert.ok(Buffer.isBuffer(pdf));
  assert.ok(pdf.length > 1000);
  assert.equal(pdf.subarray(0, 5).toString('ascii'), '%PDF-');
});
