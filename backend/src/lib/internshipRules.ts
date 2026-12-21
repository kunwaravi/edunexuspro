/**
 * Pure validation / mapping rules for the internship subsystem (P5-005).
 *
 * Two related records exist:
 *  - InternshipProgram / InternshipApplication — the public catalog and the
 *    student application workflow.
 *  - Internship — the admin-managed internship record that drives completion
 *    and certificate issuance (legacy tab "Internship Records").
 *
 * Approving an application links the two by creating one Internship record per
 * application (idempotent, enforced by Internship.applicationId UNIQUE).
 */

export const PROGRAM_MODES = ['Remote', 'Onsite', 'Hybrid'] as const;
export type ProgramMode = (typeof PROGRAM_MODES)[number];

export const RECORD_STATUSES = ['APPLIED', 'SELECTED', 'ACTIVE', 'COMPLETED'] as const;
export type RecordStatus = (typeof RECORD_STATUSES)[number];

export interface ValidationResult<T> {
  ok: boolean;
  errors: string[];
  value?: T;
}

const isProvided = (v: unknown): boolean => v !== undefined;
const isBlank = (v: unknown): boolean => v === null || v === undefined || (typeof v === 'string' && v.trim() === '');

/** URL-safe slug: lowercase, non-alphanumerics collapsed to single hyphens. */
export const normalizeProgramSlug = (raw: string): string =>
  raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 100);

const normalizeMode = (raw: string): ProgramMode | null => {
  const lower = raw.trim().toLowerCase();
  return PROGRAM_MODES.find((m) => m.toLowerCase() === lower) ?? null;
};

export interface ProgramInput {
  slug?: unknown;
  title?: unknown;
  description?: unknown;
  categorySlug?: unknown;
  duration?: unknown;
  mode?: unknown;
  isOpen?: unknown;
}

export interface ValidatedProgram {
  slug: string;
  title: string;
  description: string;
  categorySlug: string | null;
  duration: string;
  mode: ProgramMode;
  isOpen?: boolean;
}

/**
 * Validate and normalize an internship program payload.
 * `partial: true` validates only the fields that are present (for updates);
 * `partial: false` requires the full set and derives the slug from the title
 * when no slug is supplied.
 */
export const validateProgramInput = (
  input: ProgramInput,
  opts: { partial?: boolean } = {}
): ValidationResult<ValidatedProgram> => {
  const partial = Boolean(opts.partial);
  const errors: string[] = [];
  const value: Partial<ValidatedProgram> = {};

  // --- title ---
  if (!partial || isProvided(input.title)) {
    const title = typeof input.title === 'string' ? input.title.trim() : '';
    if (title.length < 3 || title.length > 150) {
      errors.push('Title must be between 3 and 150 characters.');
    } else {
      value.title = title;
    }
  }

  // --- slug ---
  const rawSlug = typeof input.slug === 'string' ? input.slug.trim() : '';
  if (!partial && !rawSlug) {
    const derived = value.title ? normalizeProgramSlug(value.title) : '';
    if (derived.length < 2) {
      errors.push('Slug is required (or a title that produces a valid slug).');
    } else {
      value.slug = derived;
    }
  } else if (isProvided(input.slug)) {
    if (typeof input.slug !== 'string') {
      errors.push('Slug must be text.');
    } else {
      const normalized = normalizeProgramSlug(input.slug);
      if (normalized.length < 2) {
        errors.push('Slug must contain at least 2 letters or digits.');
      } else {
        value.slug = normalized;
      }
    }
  }

  // --- description ---
  if (!partial || isProvided(input.description)) {
    const description = typeof input.description === 'string' ? input.description.trim() : '';
    if (description.length < 20 || description.length > 5000) {
      errors.push('Description must be between 20 and 5000 characters.');
    } else {
      value.description = description;
    }
  }

  // --- categorySlug (optional, nullable) ---
  if (!partial || isProvided(input.categorySlug)) {
    if (isBlank(input.categorySlug)) {
      value.categorySlug = null;
    } else if (typeof input.categorySlug !== 'string') {
      errors.push('Category slug must be text.');
    } else {
      const categorySlug = input.categorySlug.trim();
      if (categorySlug.length > 80) {
        errors.push('Category slug must be at most 80 characters.');
      } else {
        value.categorySlug = categorySlug;
      }
    }
  }

  // --- duration ---
  if (!partial || isProvided(input.duration)) {
    const duration = typeof input.duration === 'string' ? input.duration.trim() : '';
    if (duration.length < 2 || duration.length > 50) {
      errors.push('Duration must be between 2 and 50 characters (for example "12 Weeks").');
    } else {
      value.duration = duration;
    }
  }

  // --- mode ---
  if (!partial || isProvided(input.mode)) {
    const raw = typeof input.mode === 'string' ? input.mode : '';
    const mode = normalizeMode(raw);
    if (!mode) {
      errors.push(`Mode must be one of: ${PROGRAM_MODES.join(', ')}.`);
    } else {
      value.mode = mode;
    }
  }

  // --- isOpen ---
  if (isProvided(input.isOpen)) {
    if (typeof input.isOpen !== 'boolean') {
      errors.push('isOpen must be true or false.');
    } else {
      value.isOpen = input.isOpen;
    }
  }

  return errors.length > 0
    ? { ok: false, errors }
    : { ok: true, errors: [], value: value as ValidatedProgram };
};

export interface RecordInput {
  userId?: unknown;
  email?: unknown;
  programTitle?: unknown;
  domain?: unknown;
  role?: unknown;
  startDate?: unknown;
  endDate?: unknown;
  duration?: unknown;
  institution?: unknown;
  branch?: unknown;
  session?: unknown;
  mentorName?: unknown;
  projectTitle?: unknown;
  performanceGrade?: unknown;
  completionNotes?: unknown;
  remarks?: unknown;
  status?: unknown;
  certificateEligible?: unknown;
}

const OPTIONAL_TEXT_LIMITS: Array<[keyof RecordInput, string, number]> = [
  ['duration', 'Duration', 60],
  ['institution', 'Institution', 200],
  ['branch', 'Branch', 120],
  ['session', 'Session', 60],
  ['mentorName', 'Mentor name', 120],
  ['projectTitle', 'Project title', 200],
  ['performanceGrade', 'Performance grade', 40],
  ['completionNotes', 'Completion notes', 3000],
  ['remarks', 'Remarks', 2000],
];

/** Parse a date-ish value; returns undefined when invalid, null when blank. */
export const parseDateInput = (v: unknown): Date | null | undefined => {
  if (v === null || v === undefined) return null;
  if (typeof v !== 'string') return undefined;
  const trimmed = v.trim();
  if (trimmed === '') return null;
  const d = new Date(trimmed);
  return Number.isNaN(d.getTime()) ? undefined : d;
};

/** Returns an error message when endDate precedes startDate, else null. */
export const validateDateRange = (start: Date | null | undefined, end: Date | null | undefined): string | null => {
  if (start instanceof Date && end instanceof Date && end.getTime() < start.getTime()) {
    return 'End date cannot be earlier than start date.';
  }
  return null;
};

/**
 * A record can only be marked certificate-eligible once it is COMPLETED.
 * Returns an error message or null.
 */
export const eligibilityFlagError = (certificateEligible: boolean, status: string): string | null => {
  if (certificateEligible && status !== 'COMPLETED') {
    return 'Internship must be COMPLETED before it can be marked certificate-eligible.';
  }
  return null;
};

/** Gate for issuing an internship certificate. Returns an error message or null. */
export const certificateReadinessError = (record: {
  status?: string | null;
  certificateEligible?: boolean | null;
}): string | null => {
  if (record.status !== 'COMPLETED' || !record.certificateEligible) {
    return 'Certificate can be issued only after the internship is COMPLETED and marked eligible.';
  }
  return null;
};

/** Validate an admin-created/updated internship record payload. */
export const validateInternshipRecordInput = (
  input: RecordInput,
  opts: { partial?: boolean } = {}
): ValidationResult<Record<string, unknown>> => {
  const partial = Boolean(opts.partial);
  const errors: string[] = [];
  const value: Record<string, unknown> = {};

  // --- owner (create requires userId or email; partial ignores) ---
  if (!partial) {
    const hasUserId = !isBlank(input.userId);
    const hasEmail = !isBlank(input.email);
    if (!hasUserId && !hasEmail) {
      errors.push('userId or email is required.');
    }
  }
  if (isProvided(input.userId) && !isBlank(input.userId)) {
    const n = typeof input.userId === 'string' ? Number(input.userId) : input.userId;
    if (typeof n !== 'number' || !Number.isInteger(n) || n <= 0) {
      errors.push('userId must be a positive integer.');
    } else {
      value.userId = n;
    }
  }
  if (isProvided(input.email) && !isBlank(input.email)) {
    const email = typeof input.email === 'string' ? input.email.trim() : '';
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      errors.push('A valid email address is required.');
    } else if (email) {
      value.email = email;
    }
  }

  // --- required core text ---
  const requiredText: Array<[keyof RecordInput, string, number, number]> = [
    ['programTitle', 'Program title', 2, 200],
    ['domain', 'Domain', 2, 100],
    ['role', 'Role', 2, 100],
  ];
  for (const [key, label, min, max] of requiredText) {
    if (!partial || isProvided(input[key])) {
      const raw = input[key];
      const text = typeof raw === 'string' ? raw.trim() : '';
      if (text.length < min || text.length > max) {
        errors.push(`${label} must be between ${min} and ${max} characters.`);
      } else {
        value[key] = text;
      }
    }
  }

  // --- dates ---
  const startProvided = isProvided(input.startDate);
  const endProvided = isProvided(input.endDate);
  let parsedStart: Date | null | undefined;
  let parsedEnd: Date | null | undefined;
  if (startProvided || !partial) {
    parsedStart = parseDateInput(input.startDate);
    if (parsedStart === undefined) errors.push('Start date is not a valid date.');
  }
  if (endProvided || !partial) {
    parsedEnd = parseDateInput(input.endDate);
    if (parsedEnd === undefined) errors.push('End date is not a valid date.');
  }
  if (parsedStart !== undefined && parsedEnd !== undefined && (startProvided || !partial) && (endProvided || !partial)) {
    const rangeErr = validateDateRange(parsedStart, parsedEnd);
    if (rangeErr) errors.push(rangeErr);
  }

  // --- optional text fields (blank -> null) ---
  for (const [key, label, max] of OPTIONAL_TEXT_LIMITS) {
    if (!partial || isProvided(input[key])) {
      const raw = input[key];
      if (isBlank(raw)) {
        value[key] = null;
      } else if (typeof raw !== 'string') {
        errors.push(`${label} must be text.`);
      } else if (raw.trim().length > max) {
        errors.push(`${label} must be at most ${max} characters.`);
      } else {
        value[key] = raw.trim();
      }
    }
  }

  // --- status ---
  if (!partial || isProvided(input.status)) {
    if (isProvided(input.status) && !isBlank(input.status)) {
      if (typeof input.status !== 'string' || !(RECORD_STATUSES as readonly string[]).includes(input.status)) {
        errors.push(`Status must be one of: ${RECORD_STATUSES.join(', ')}.`);
      } else {
        value.status = input.status;
      }
    } else {
      value.status = 'APPLIED';
    }
  }

  // --- certificateEligible ---
  if (!partial || isProvided(input.certificateEligible)) {
    if (isProvided(input.certificateEligible)) {
      if (typeof input.certificateEligible !== 'boolean') {
        errors.push('certificateEligible must be true or false.');
      } else {
        const status = typeof value.status === 'string' ? value.status : typeof input.status === 'string' ? input.status : undefined;
        if (status) {
          const err = eligibilityFlagError(input.certificateEligible, status);
          if (err) errors.push(err);
        }
        value.certificateEligible = input.certificateEligible;
      }
    }
  }

  return errors.length > 0 ? { ok: false, errors } : { ok: true, errors: [], value };
};

/** Turn a category slug like "web-development" into "Web Development". */
export const humanizeDomain = (categorySlug?: string | null, fallbackTitle?: string | null): string => {
  if (categorySlug && categorySlug.trim()) {
    const words = categorySlug.trim().split(/[-_\s]+/).filter(Boolean);
    const acronyms: Record<string, string> = {
      iot: 'IoT', sql: 'SQL', cad: 'CAD', cpp: 'C++', ai: 'AI', ml: 'ML', api: 'API',
    };
    if (words.length > 0) {
      return words
        .map((w) => acronyms[w.toLowerCase()] ?? (w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()))
        .join(' ');
    }
  }
  const fallback = (fallbackTitle || '').trim().replace(/\s+Internship$/i, '').trim();
  return fallback || 'General';
};

export interface ApplicationForRecord {
  id: number;
  userId: number;
  programId: number;
}

export interface ProgramForRecord {
  id: number;
  title: string;
  categorySlug: string | null;
  duration: string;
}

/** Mapping used when an application is APPROVED to open its internship record. */
export const buildInternshipFromApplication = (
  application: ApplicationForRecord,
  program: ProgramForRecord
) => ({
  userId: application.userId,
  applicationId: application.id,
  programId: program.id,
  programTitle: program.title,
  domain: humanizeDomain(program.categorySlug, program.title),
  role: 'Intern',
  duration: program.duration,
  status: 'SELECTED' as const,
  certificateEligible: false,
});

/** Deleting a program would orphan or erase its application history. */
export const programDeleteError = (applicationCount: number, internshipCount: number): string | null => {
  const parts: string[] = [];
  if (applicationCount > 0) parts.push(`${applicationCount} application${applicationCount === 1 ? '' : 's'}`);
  if (internshipCount > 0) parts.push(`${internshipCount} internship record${internshipCount === 1 ? '' : 's'}`);
  if (parts.length === 0) return null;
  return `This program has ${parts.join(' and ')}. Close it instead of deleting so existing records stay linked.`;
};
