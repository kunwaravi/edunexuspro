/**
 * SD-015 — legacy certificate verification preservation.
 *
 * The old-student reset archives and removes live CertificateRecord /
 * Internship rows and clears User profile fields. Before that runs, the reset
 * snapshots every credential into LegacyCertificateRecord. Public verification
 * falls back to that snapshot so already-issued certificates remain verifiable
 * for colleges/employers, while never granting any new-platform entitlement.
 *
 * These helpers are pure (no Prisma import) so they can be unit-tested and
 * shared by both the certificate service and migration scripts.
 */

const MONTH_DATE: Intl.DateTimeFormatOptions = { year: 'numeric', month: 'long', day: 'numeric' };

export const formatLegacyCertificateDate = (d?: Date | string | null): string => {
  if (!d) return '—';
  const date = d instanceof Date ? d : new Date(d);
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleDateString('en-US', MONTH_DATE);
};

export interface LegacySnapshotInput {
  record: any;
  user: any;
  internship?: any;
  courseName?: string | null;
  grade?: string | null;
  archivedAt?: Date;
}

/**
 * Build the row persisted into LegacyCertificateRecord at reset time.
 * Captures the exact user/internship/course display data the live verify path
 * would have read after the live tables are cleared.
 */
export function buildLegacySnapshotRow(input: LegacySnapshotInput) {
  const { record, user, internship, courseName, grade, archivedAt } = input;
  const certificateType = record.certificateType || 'TRAINING';
  const version = record.version || 'v1';
  const isInternship = certificateType === 'INTERNSHIP';
  const createdAt = record.createdAt instanceof Date ? record.createdAt : new Date(record.createdAt);

  let completionDate: Date | null = null;
  if (!isInternship && version !== 'v2' && user) {
    const end = user.certificateEndDate
      ? new Date(user.certificateEndDate)
      : new Date(new Date(user.createdAt).getTime() + 28 * 24 * 60 * 60 * 1000);
    completionDate = Number.isNaN(end.getTime()) ? null : end;
  }

  const internshipUser = internship?.user;
  const candidateName = isInternship
    ? internshipUser?.name ?? user?.name ?? null
    : user?.name ?? null;

  return {
    id: record.id,
    credentialId: record.verificationCode,
    userId: record.userId,
    certificateType,
    version,
    verificationStatus: record.verificationStatus || 'PENDING',
    verifiedAt: record.verifiedAt ?? null,
    issuedAt: record.issuedAt ?? null,
    originalCreatedAt: createdAt,
    courseId: isInternship ? null : record.courseId ?? null,
    courseName: isInternship ? null : courseName ?? null,
    candidateName,
    fatherName: isInternship ? null : user?.fatherName ?? null,
    collegeName: isInternship ? null : user?.collegeName ?? null,
    branchName: isInternship ? null : user?.branchName ?? null,
    grade: isInternship ? null : grade ?? null,
    completionDate,
    programTitle: isInternship ? internship?.programTitle ?? null : null,
    domain: isInternship ? internship?.domain ?? null : null,
    role: isInternship ? internship?.role ?? null : null,
    duration: isInternship ? internship?.duration ?? null : null,
    startDate: isInternship ? internship?.startDate ?? null : null,
    endDate: isInternship ? internship?.endDate ?? null : null,
    performanceGrade: isInternship ? internship?.performanceGrade ?? null : null,
    archivedAt: archivedAt ?? new Date(),
  };
}

/**
 * Build the public verify response from a LegacyCertificateRecord snapshot.
 * Shapes match the pre-reset verifyCertificate outputs:
 *  - v1 training PENDING / VERIFIED (including legacy PII fields on VERIFIED)
 *  - v2 training PENDING / VERIFIED (minimal fields only)
 *  - INTERNSHIP PENDING / VERIFIED
 */
export function buildLegacyVerificationResponse(legacy: any) {
  const format = formatLegacyCertificateDate;

  if (legacy.certificateType === 'INTERNSHIP') {
    if (legacy.verificationStatus !== 'VERIFIED') {
      return {
        verified: false,
        auditStatus: 'PENDING / AWAITING ADMIN VERIFICATION',
        certificateType: 'INTERNSHIP',
        credentialTitle: 'Internship Completion Certificate',
        accreditationRegistry: 'EduNexus Pro Credential Registry',
        message: 'This credential has been issued but is awaiting official verification.',
      };
    }
    const issued = legacy.issuedAt || legacy.verifiedAt || legacy.originalCreatedAt;
    return {
      verified: true,
      auditStatus: 'ACTIVE / VERIFIED',
      certificateType: 'INTERNSHIP',
      credentialTitle: 'Internship Completion Certificate',
      credentialId: legacy.credentialId,
      issuedAt: format(issued),
      candidateName: legacy.candidateName,
      programTitle: legacy.programTitle,
      domain: legacy.domain,
      role: legacy.role,
      duration: legacy.duration || null,
      startDate: format(legacy.startDate),
      endDate: format(legacy.endDate),
      performanceGrade: legacy.performanceGrade || null,
      issuedBy: 'EduNexus Pro',
      accreditationRegistry: 'EduNexus Pro Credential Registry',
    };
  }

  if (legacy.version === 'v2') {
    if (legacy.verificationStatus !== 'VERIFIED') {
      return {
        verified: false,
        auditStatus: 'PENDING / AWAITING ADMIN VERIFICATION',
        certificateType: 'TRAINING',
        credentialId: legacy.credentialId,
        courseId: legacy.courseId,
        courseName: legacy.courseName || '',
        accreditationRegistry: 'EduNexus Pro Credential Registry',
        message: 'This credential has been issued but is awaiting official verification.',
      };
    }
    const issued = legacy.issuedAt || legacy.verifiedAt || legacy.originalCreatedAt;
    const issuedDate = format(issued);
    return {
      verified: true,
      auditStatus: 'ACTIVE / VERIFIED',
      certificateType: 'TRAINING',
      credentialId: legacy.credentialId,
      candidateName: legacy.candidateName,
      courseId: legacy.courseId,
      courseName: legacy.courseName || '',
      issuedAt: issuedDate,
      completionDate: issuedDate,
      accreditationRegistry: 'EduNexus Pro Credential Registry',
      compliance: 'Verified by EduNexus Pro against certificate payment and assessment records',
    };
  }

  // Legacy v1 training certificate.
  if (legacy.verificationStatus !== 'VERIFIED') {
    return {
      verified: false,
      auditStatus: 'PENDING / AWAITING ADMIN VERIFICATION',
      courseId: legacy.courseId,
      courseName: legacy.courseName || '',
      accreditationRegistry: 'EduNexus Pro Credential Registry',
      message: 'This credential has been issued but is awaiting official verification.',
    };
  }

  return {
    verified: true,
    auditStatus: 'ACTIVE / VERIFIED',
    courseId: legacy.courseId,
    courseName: legacy.courseName || '',
    completionDate: format(legacy.completionDate),
    accreditationRegistry: 'EduNexus Pro Credential Registry',
    compliance: 'Verified by EduNexus Pro against training completion records',
    candidateName: legacy.candidateName,
    fatherName: legacy.fatherName,
    collegeName: legacy.collegeName,
    branchName: legacy.branchName,
    grade: legacy.grade,
  };
}
