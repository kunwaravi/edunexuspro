import test from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizeProgramSlug,
  validateProgramInput,
  validateInternshipRecordInput,
  eligibilityFlagError,
  certificateReadinessError,
  buildInternshipFromApplication,
  humanizeDomain,
  programDeleteError,
} from '../../src/lib/internshipRules';

test('validateProgramInput normalizes slug + mode and requires full fields on create', () => {
  const ok = validateProgramInput({
    title: 'Cloud & DevOps Internship',
    description: 'A hands-on internship covering cloud deployment and operations.',
    duration: '8 Weeks',
    mode: 'remote',
  });
  assert.equal(ok.ok, true);
  assert.equal(ok.value?.slug, 'cloud-devops-internship');
  assert.equal(ok.value?.mode, 'Remote');
  assert.equal(ok.value?.categorySlug, null);

  const bad = validateProgramInput({ title: 'X', description: 'too short', duration: '', mode: 'Mars' });
  assert.equal(bad.ok, false);
  assert.ok(bad.errors.some((e) => e.includes('Mode')));
  assert.ok(bad.errors.some((e) => e.includes('Description')));

  assert.equal(normalizeProgramSlug('  Full Stack -- Web!! '), 'full-stack-web');
});

test('validateProgramInput partial validates only supplied fields', () => {
  const ok = validateProgramInput({ isOpen: false }, { partial: true });
  assert.equal(ok.ok, true);
  assert.deepEqual(ok.value, { isOpen: false });

  const badSlug = validateProgramInput({ slug: '!!' }, { partial: true });
  assert.equal(badSlug.ok, false);
  assert.ok(badSlug.errors.some((e) => e.includes('Slug')));

  const badBool = validateProgramInput({ isOpen: 'yes' }, { partial: true });
  assert.equal(badBool.ok, false);
});

test('validateInternshipRecordInput enforces required fields, owner, dates and eligibility', () => {
  const ok = validateInternshipRecordInput({
    userId: 7,
    programTitle: 'Web Development Internship',
    domain: 'Web Development',
    role: 'Frontend Intern',
    startDate: '2026-01-01',
    endDate: '2026-03-01',
    institution: '',
    remarks: null,
    status: 'SELECTED',
  });
  assert.equal(ok.ok, true);
  assert.equal(ok.value?.institution, null);

  const missingOwner = validateInternshipRecordInput({
    programTitle: 'Web Development Internship',
    domain: 'Web Development',
    role: 'Intern',
  });
  assert.equal(missingOwner.ok, false);
  assert.ok(missingOwner.errors.some((e) => e.includes('userId or email')));

  const badRange = validateInternshipRecordInput({
    email: 'student@example.com',
    programTitle: 'Web Development Internship',
    domain: 'Web Development',
    role: 'Intern',
    startDate: '2026-05-01',
    endDate: '2026-01-01',
  });
  assert.equal(badRange.ok, false);
  assert.ok(badRange.errors.some((e) => e.includes('End date')));

  const badEligible = validateInternshipRecordInput({
    programTitle: 'Web Development Internship',
    domain: 'Web Development',
    role: 'Intern',
    status: 'ACTIVE',
    certificateEligible: true,
  }, { partial: true });
  assert.equal(badEligible.ok, false);

  const badStatus = validateInternshipRecordInput({ status: 'DONE' }, { partial: true });
  assert.equal(badStatus.ok, false);
});

test('eligibility + certificate readiness gates require COMPLETED and eligible', () => {
  assert.ok(eligibilityFlagError(true, 'ACTIVE'));
  assert.equal(eligibilityFlagError(true, 'COMPLETED'), null);
  assert.equal(eligibilityFlagError(false, 'APPLIED'), null);

  assert.ok(certificateReadinessError({ status: 'COMPLETED', certificateEligible: false }));
  assert.ok(certificateReadinessError({ status: 'ACTIVE', certificateEligible: true }));
  assert.equal(certificateReadinessError({ status: 'COMPLETED', certificateEligible: true }), null);
});

test('buildInternshipFromApplication maps program details into a SELECTED record', () => {
  const record = buildInternshipFromApplication(
    { id: 11, userId: 3, programId: 2 },
    { id: 2, title: 'IoT & Connected Devices Internship', categorySlug: 'iot', duration: '8 Weeks' }
  );
  assert.deepEqual(record, {
    userId: 3,
    applicationId: 11,
    programId: 2,
    programTitle: 'IoT & Connected Devices Internship',
    domain: 'IoT',
    role: 'Intern',
    duration: '8 Weeks',
    status: 'SELECTED',
    certificateEligible: false,
  });

  assert.equal(humanizeDomain('web-development'), 'Web Development');
  assert.equal(humanizeDomain(null, 'Embedded Systems Internship'), 'Embedded Systems');
  assert.equal(humanizeDomain(null, null), 'General');
});

test('programDeleteError blocks deleting programs with history', () => {
  assert.ok(programDeleteError(2, 1)?.includes('2 applications'));
  assert.ok(programDeleteError(0, 1)?.includes('1 internship record'));
  assert.equal(programDeleteError(0, 0), null);
});
