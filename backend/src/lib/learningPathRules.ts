/** Pure validation/normalization helpers for Learning Path admin APIs. */

export const slugify = (value: string): string =>
  value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);

export interface LearningPathInput {
  slug?: string;
  title?: string;
  description?: string;
  level?: string | null;
  duration?: string | null;
  isPublished?: boolean;
  sortOrder?: number;
}

export const validateLearningPathInput = (
  input: LearningPathInput,
  opts: { requireTitle?: boolean } = {}
): string[] => {
  const errors: string[] = [];
  if (opts.requireTitle && (!input.title || !input.title.trim())) {
    errors.push('title is required');
  }
  if (input.title !== undefined && input.title.trim().length > 160) {
    errors.push('title must be at most 160 characters');
  }
  if (input.description !== undefined && input.description.length > 2000) {
    errors.push('description must be at most 2000 characters');
  }
  const slugSource = input.slug ?? input.title;
  if (opts.requireTitle && slugSource !== undefined && !slugify(slugSource)) {
    errors.push('a valid slug or title is required');
  }
  if (input.sortOrder !== undefined && (!Number.isFinite(input.sortOrder) || input.sortOrder < 0)) {
    errors.push('sortOrder must be a non-negative number');
  }
  return errors;
};

export const normalizeOrderedCourseIds = (ids: unknown): string[] => {
  if (!Array.isArray(ids)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of ids) {
    if (typeof item !== 'string') continue;
    const trimmed = item.trim();
    if (!trimmed || seen.has(trimmed)) continue;
    seen.add(trimmed);
    out.push(trimmed);
  }
  return out;
};
