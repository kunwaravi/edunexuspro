/** Pure validation helpers for assignment/project evaluation workflow (P4-002). */

export const sanitizeSubmissionNote = (note: unknown, maxLength = 2000): string | null => {
  if (note === undefined || note === null) return null;
  if (typeof note !== 'string') return null;
  const trimmed = note.trim();
  if (!trimmed) return null;
  return trimmed.slice(0, maxLength);
};

export interface MarksValidation {
  valid: boolean;
  error?: string;
  value: number | null;
}

export const validateMarks = (marks: unknown, maxMarks = 100): MarksValidation => {
  if (marks === undefined || marks === null || marks === '') return { valid: true, value: null };
  const num = typeof marks === 'number' ? marks : Number(marks);
  if (!Number.isFinite(num) || !Number.isInteger(num)) {
    return { valid: false, error: 'marks must be an integer.', value: null };
  }
  if (num < 0) return { valid: false, error: 'marks cannot be negative.', value: null };
  if (num > maxMarks) return { valid: false, error: `marks cannot exceed maxMarks (${maxMarks}).`, value: null };
  return { valid: true, value: num };
};

export const sanitizeBriefInput = (input: any) => {
  const title = typeof input?.title === 'string' ? input.title.trim() : '';
  const instructions = typeof input?.instructions === 'string' ? input.instructions.trim() : '';
  const rubric = input?.rubric === undefined || input?.rubric === null ? null : String(input.rubric).trim() || null;
  const maxMarksRaw = input?.maxMarks === undefined ? 100 : Number(input.maxMarks);
  const maxMarks = Number.isFinite(maxMarksRaw) && maxMarksRaw > 0 && Number.isInteger(maxMarksRaw) ? maxMarksRaw : 100;
  return { title, instructions, rubric, maxMarks, isPublished: input?.isPublished !== undefined ? Boolean(input.isPublished) : true };
};
