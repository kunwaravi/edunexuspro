import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildLegacySnapshotRow,
  buildLegacyVerificationResponse,
  formatLegacyCertificateDate,
} from '../../src/lib/legacyCertificateRules';

test('snapshot row captures v1 training user PII, grade and completion date before reset', () => {
  const createdAt = new Date(2026, 0, 1, 12, 0, 0);
  const endDate = new Date(2026, 1, 15, 12, 0, 0);
  const row = buildLegacySnapshotRow({
    record: {
      id: 'rec-1',
      userId: 7,
      courseId: 'Python',
      certificateType: 'TRAINING',
      version: 'v1',
      verificationCode: 'NEX-ABC-PYTHON_SYSTEMS',
      verificationStatus: 'VERIFIED',
      verifiedAt: createdAt,
      issuedAt: null,
      createdAt,
    },
    user: {
      name: 'Aarav Sharma',
      fatherName: 'Ravi Sharma',
      collegeName: 'Demo College',
      branchName: 'ECE',
      certificateEndDate: endDate,
      createdAt,
    },
    courseName: 'Python Programming & Scripting',
    grade: 'A',
    archivedAt: createdAt,
  });

  assert.equal(row.id, 'rec-1');
  assert.equal(row.candidateName, 'Aarav Sharma');
  assert.equal(row.fatherName, 'Ravi Sharma');
  assert.equal(row.collegeName, 'Demo College');
  assert.equal(row.branchName, 'ECE');
  assert.equal(row.grade, 'A');
  assert.equal(row.courseName, 'Python Programming & Scripting');
  assert.equal(row.completionDate?.getTime(), endDate.getTime());
});

test('snapshot row falls back to createdAt + 28 days when certificateEndDate is null', () => {
  const createdAt = new Date(2026, 0, 1, 12, 0, 0);
  const row = buildLegacySnapshotRow({
    record: {
      id: 'rec-2', userId: 8, courseId: 'SQL', certificateType: 'TRAINING', version: 'v1',
      verificationCode: 'NEX-DEF-SQL_SYSTEMS', verificationStatus: 'VERIFIED', createdAt,
    },
    user: { name: 'Meera', createdAt, certificateEndDate: null },
    courseName: 'Database Management & SQL',
    grade: 'B',
  });
  assert.equal(row.completionDate?.getTime(), createdAt.getTime() + 28 * 24 * 60 * 60 * 1000);
});

test('legacy v1 training verification preserves VERIFIED response and hides PII for PENDING', () => {
  const base = {
    certificateType: 'TRAINING',
    version: 'v1',
    credentialId: 'NEX-ABC-PYTHON_SYSTEMS',
    courseId: 'Python',
    courseName: 'Python Programming & Scripting',
    candidateName: 'Aarav Sharma',
    fatherName: 'Ravi Sharma',
    collegeName: 'Demo College',
    branchName: 'ECE',
    grade: 'A',
    completionDate: new Date(2026, 1, 15, 12, 0, 0),
  };

  const verified = buildLegacyVerificationResponse({ ...base, verificationStatus: 'VERIFIED' });
  assert.deepEqual(verified, {
    verified: true,
    auditStatus: 'ACTIVE / VERIFIED',
    courseId: 'Python',
    courseName: 'Python Programming & Scripting',
    completionDate: formatLegacyCertificateDate(base.completionDate),
    accreditationRegistry: 'EduNexus Pro Credential Registry',
    compliance: 'Verified by EduNexus Pro against training completion records',
    candidateName: 'Aarav Sharma',
    fatherName: 'Ravi Sharma',
    collegeName: 'Demo College',
    branchName: 'ECE',
    grade: 'A',
  });

  const pending = buildLegacyVerificationResponse({ ...base, verificationStatus: 'PENDING' });
  assert.deepEqual(pending, {
    verified: false,
    auditStatus: 'PENDING / AWAITING ADMIN VERIFICATION',
    courseId: 'Python',
    courseName: 'Python Programming & Scripting',
    accreditationRegistry: 'EduNexus Pro Credential Registry',
    message: 'This credential has been issued but is awaiting official verification.',
  });
  assert.equal((pending as any).candidateName, undefined);
});

test('legacy v2 verification keeps minimal fields for VERIFIED and PENDING', () => {
  const base = {
    certificateType: 'TRAINING',
    version: 'v2',
    credentialId: 'NEX-1234-C_SYSTEMS',
    courseId: 'C',
    courseName: 'C Programming',
    candidateName: 'Aarav Sharma',
    issuedAt: new Date(2026, 2, 10, 12, 0, 0),
    verifiedAt: null,
    originalCreatedAt: new Date(2026, 2, 9, 12, 0, 0),
  };
  const issuedText = formatLegacyCertificateDate(base.issuedAt);

  const verified = buildLegacyVerificationResponse({ ...base, verificationStatus: 'VERIFIED' });
  assert.deepEqual(verified, {
    verified: true,
    auditStatus: 'ACTIVE / VERIFIED',
    certificateType: 'TRAINING',
    credentialId: base.credentialId,
    candidateName: 'Aarav Sharma',
    courseId: 'C',
    courseName: 'C Programming',
    issuedAt: issuedText,
    completionDate: issuedText,
    accreditationRegistry: 'EduNexus Pro Credential Registry',
    compliance: 'Verified by EduNexus Pro against certificate payment and assessment records',
  });

  const pending = buildLegacyVerificationResponse({ ...base, verificationStatus: 'PENDING' });
  assert.deepEqual(pending, {
    verified: false,
    auditStatus: 'PENDING / AWAITING ADMIN VERIFICATION',
    certificateType: 'TRAINING',
    credentialId: base.credentialId,
    courseId: 'C',
    courseName: 'C Programming',
    accreditationRegistry: 'EduNexus Pro Credential Registry',
    message: 'This credential has been issued but is awaiting official verification.',
  });
});

test('legacy internship snapshot + verification preserve program and date details', () => {
  const startDate = new Date(2026, 0, 5, 12, 0, 0);
  const endDate = new Date(2026, 2, 5, 12, 0, 0);
  const createdAt = new Date(2026, 2, 6, 12, 0, 0);
  const row = buildLegacySnapshotRow({
    record: {
      id: 'int-rec-1',
      userId: 9,
      courseId: null,
      certificateType: 'INTERNSHIP',
      version: 'v1',
      verificationCode: 'NEX-INT-ABCD',
      verificationStatus: 'VERIFIED',
      verifiedAt: createdAt,
      issuedAt: null,
      createdAt,
    },
    user: { name: 'Fallback Name', createdAt },
    internship: {
      programTitle: 'Embedded Internship',
      domain: 'Embedded',
      role: 'Intern',
      duration: '2 Months',
      startDate,
      endDate,
      performanceGrade: 'A+',
      user: { name: 'Aarav Sharma' },
    },
  });

  assert.equal(row.candidateName, 'Aarav Sharma');
  assert.equal(row.programTitle, 'Embedded Internship');
  assert.equal(row.courseId, null);

  const verified = buildLegacyVerificationResponse(row);
  assert.deepEqual(verified, {
    verified: true,
    auditStatus: 'ACTIVE / VERIFIED',
    certificateType: 'INTERNSHIP',
    credentialTitle: 'Internship Completion Certificate',
    credentialId: 'NEX-INT-ABCD',
    issuedAt: formatLegacyCertificateDate(createdAt),
    candidateName: 'Aarav Sharma',
    programTitle: 'Embedded Internship',
    domain: 'Embedded',
    role: 'Intern',
    duration: '2 Months',
    startDate: formatLegacyCertificateDate(startDate),
    endDate: formatLegacyCertificateDate(endDate),
    performanceGrade: 'A+',
    issuedBy: 'EduNexus Pro',
    accreditationRegistry: 'EduNexus Pro Credential Registry',
  });

  const pending = buildLegacyVerificationResponse({ ...row, verificationStatus: 'PENDING' });
  assert.deepEqual(pending, {
    verified: false,
    auditStatus: 'PENDING / AWAITING ADMIN VERIFICATION',
    certificateType: 'INTERNSHIP',
    credentialTitle: 'Internship Completion Certificate',
    accreditationRegistry: 'EduNexus Pro Credential Registry',
    message: 'This credential has been issued but is awaiting official verification.',
  });
});
