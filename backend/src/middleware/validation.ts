import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { AppError } from './errorHandler';
import { APPLICATION_STATUSES, INTERNSHIP_STATUSES } from '../services/internshipService';
import { EMAIL_FORMAT_ERROR, isValidEmail, normalizeEmail } from '../lib/emailRules';

const emailField = z.preprocess(
  (value) => (typeof value === 'string' ? normalizeEmail(value) : ''),
  z.string()
    .min(1, 'Email is required')
    .max(254, 'Email address is too long')
    .refine((value) => isValidEmail(value), { message: EMAIL_FORMAT_ERROR })
);

export const validate = (schema: z.ZodTypeAny) => {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      await schema.parseAsync({
        body: req.body,
        query: req.query,
        params: req.params,
      });
      return next();
    } catch (error) {
      if (error instanceof z.ZodError) {
        const message = error.issues.map((err) => `${err.path.join('.')}: ${err.message}`).join(', ');
        return next(new AppError(message, 400));
      }
      return next(error);
    }
  };
};

export const registerSchema = z.object({
  body: z.object({
    email: emailField,
    password: z.string().min(8, 'Password must be at least 8 characters long'),
    name: z.string().trim().min(2, 'Full name is required'),
    fatherName: z.string().trim().min(2, "Father's name is required"),
    collegeName: z.string().trim().min(2, 'College / institute is required'),
    branchName: z.string().trim().min(2, 'Branch / stream is required'),
    phone: z.string().min(10).max(15).optional(),
    referredBy: z.string().optional(),
  }),
});

export const loginSchema = z.object({
  body: z.object({
    email: emailField,
    password: z.string().min(1, 'Password is required'),
  }),
});

export const forgotPasswordSchema = z.object({
  body: z.object({
    email: emailField,
  }),
});

export const resendVerificationSchema = z.object({
  body: z.object({
    email: emailField,
  }),
});

export const resetPasswordSchema = z.object({
  body: z.object({
    token: z.string().min(1),
    newPassword: z.string().min(8),
  }),
});

export const courseEnrollSchema = z.object({
  body: z.object({
    courseId: z.string(),
  }),
});

// Public, unauthenticated endpoint: bound every field so a submitter cannot
// store megabyte payloads or junk addresses in the admin inbox.
export const contactMessageSchema = z.object({
  body: z.object({
    name: z.string().min(1).max(120),
    email: z.string().email().max(200),
    subject: z.string().max(200).optional(),
    message: z.string().min(1).max(5000),
    // Honeypot: real users never fill this hidden field (spam protection).
    website: z.string().max(200).optional(),
  }),
});

export const quizSubmissionSchema = z.object({
  body: z.object({
    // userId kept optional for backward-compat with old clients, but the server
    // now derives the identity from the JWT (issue #64) and ignores this field.
    userId: z.number().or(z.string()).optional(),
    courseId: z.string(),
    week: z.number().or(z.string()),
    topicId: z.number().or(z.string()).optional(),
    answers: z.record(z.string(), z.string().or(z.number())),
  }),
});

export const createCourseSchema = z.object({
  body: z.object({
    id: z.string(),
    title: z.string().min(2),
    description: z.string(),
    price: z.number().optional(),
    banner: z.string().optional().nullable(),
    thumbnail: z.string().optional().nullable(),
    comingSoon: z.boolean().optional(),
  }),
});

export const createModuleSchema = z.object({
  body: z.object({
    week: z.number().or(z.string()),
    title: z.string().min(2),
    description: z.string(),
  }),
});

export const createTopicSchema = z.object({
  body: z.object({
    title: z.string().min(2),
    text: z.string(),
    code: z.string().optional().nullable(),
    note: z.string().optional().nullable(),
    order: z.number().or(z.string()).optional(),
  }),
});

export const createQuestionSchema = z.object({
  body: z.object({
    text: z.string(),
    options: z.array(z.string()),
    correctAnswer: z.string(),
    explanation: z.string().optional().nullable(),
  }),
});

export const createOrderSchema = z.object({
  body: z.object({
    courseId: z.string(),
    amount: z.number().or(z.string()),
    couponCode: z.string().optional(),
  }),
});

export const verifyPaymentSchema = z.object({
  body: z.object({
    orderId: z.string(),
    gatewayReference: z.string().optional(),
  }),
});

// Diwali coupon preview — authenticated, does not create a Payment.
export const couponValidateSchema = z.object({
  body: z.object({
    courseId: z.string().min(1),
    couponCode: z.string().trim().min(1).max(64),
  }),
});

// --- Internship applications -------------------------------------------------
// Optional fields are the ones a form leaves blank: an empty string is accepted
// and stored as NULL rather than rejected, so a blank text input is not an error.

/** Accepts "", null, or a plausible phone number; anything else fails. */
const blankablePhone = z
  .string()
  .trim()
  .refine((v) => v === '' || (v.length >= 10 && v.length <= 15), {
    message: 'Phone must be 10 to 15 characters',
  })
  .optional()
  .nullable();

/** Accepts "", null, or an http(s) URL. */
const blankableUrl = z
  .string()
  .trim()
  .refine((v) => v === '' || /^https?:\/\/\S+$/i.test(v), {
    message: 'Must be a valid http(s) URL',
  })
  .optional()
  .nullable();

export const internshipApplySchema = z.object({
  body: z.object({
    // Coerced rather than the `z.number().or(z.string())` used elsewhere: an id
    // that reaches Prisma must be a real integer, and the looser form lets
    // "abc" through only for parseInt to turn it into NaN.
    programId: z.coerce.number().int().positive('A valid program id is required'),
    fullName: z.string().trim().min(2, 'Full name must be at least 2 characters'),
    email: z.string().trim().email(),
    phone: blankablePhone,
    qualification: z.string().trim().min(2, 'Qualification is required'),
    skills: z.string().trim().min(2, 'Skills are required'),
    introduction: z.string().trim().min(20, 'Introduction must be at least 20 characters'),
    portfolioUrl: blankableUrl,
    message: z.string().trim().max(2000).optional().nullable(),
    // userId is deliberately absent: identity comes from the verified JWT.
  }),
});

export const internshipListQuerySchema = z.object({
  query: z.object({
    status: z.enum(APPLICATION_STATUSES).optional(),
  }),
});

export const internshipStatusSchema = z.object({
  body: z.object({
    status: z.enum(APPLICATION_STATUSES),
    adminResponse: z.string().trim().max(5000).optional().nullable(),
  }),
});

export const internshipRespondSchema = z.object({
  body: z.object({
    adminResponse: z.string().trim().min(1, 'A response message is required').max(5000),
  }),
});

// --- Internship programs + records (P5-005) ---------------------------------

export const internshipProgramCreateSchema = z.object({
  body: z.object({
    slug: z.string().trim().max(100).optional().nullable(),
    title: z.string().trim().min(3, 'Title must be at least 3 characters').max(150),
    description: z.string().trim().min(20, 'Description must be at least 20 characters').max(5000),
    categorySlug: z.string().trim().max(80).optional().nullable(),
    duration: z.string().trim().min(2, 'Duration is required').max(50),
    mode: z.string().trim().min(2, 'Mode is required').max(20),
    isOpen: z.boolean().optional(),
  }),
});

export const internshipProgramUpdateSchema = z.object({
  body: z.object({
    slug: z.string().trim().max(100).optional(),
    title: z.string().trim().min(3).max(150).optional(),
    description: z.string().trim().min(20).max(5000).optional(),
    categorySlug: z.string().trim().max(80).optional().nullable(),
    duration: z.string().trim().min(2).max(50).optional(),
    mode: z.string().trim().min(2).max(20).optional(),
    isOpen: z.boolean().optional(),
  }),
});

const optionalPositiveUserId = z.preprocess((v) => {
  if (v === null || v === undefined || v === '') return undefined;
  if (typeof v === 'string') return Number(v);
  return v;
}, z.number().int().positive('userId must be a positive integer').optional());

const optionalEmail = z.preprocess((v) => {
  if (v === null || v === undefined || v === '') return undefined;
  return typeof v === 'string' ? v.trim() : v;
}, z.string().email('A valid email address is required').optional());

const blankableDate = z
  .string()
  .trim()
  .refine((v) => v === '' || !Number.isNaN(Date.parse(v)), { message: 'Invalid date' })
  .optional()
  .nullable();

const optionalRecordText = (max: number) => z.string().trim().max(max).optional().nullable();

const internshipRecordFields = {
  programTitle: z.string().trim().min(2, 'Program title is required').max(200),
  domain: z.string().trim().min(2, 'Domain is required').max(100),
  role: z.string().trim().min(2, 'Role is required').max(100),
  startDate: blankableDate,
  endDate: blankableDate,
  duration: optionalRecordText(60),
  institution: optionalRecordText(200),
  branch: optionalRecordText(120),
  session: optionalRecordText(60),
  mentorName: optionalRecordText(120),
  projectTitle: optionalRecordText(200),
  performanceGrade: optionalRecordText(40),
  completionNotes: optionalRecordText(3000),
  remarks: optionalRecordText(2000),
  status: z.enum(INTERNSHIP_STATUSES).optional(),
  certificateEligible: z.boolean().optional(),
};

export const internshipRecordCreateSchema = z.object({
  body: z.object({
    userId: optionalPositiveUserId,
    email: optionalEmail,
    ...internshipRecordFields,
  }),
});

export const internshipRecordUpdateSchema = z.object({
  body: z.object({
    ...Object.fromEntries(
      Object.entries(internshipRecordFields).map(([k, s]) => [k, (s as z.ZodTypeAny).optional()])
    ),
    confirm: z.boolean().optional(),
  }),
});
