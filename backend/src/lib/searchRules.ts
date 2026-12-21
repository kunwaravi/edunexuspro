/** Pure query normalization for global search (P4-006). */

export const SEARCH_LIMITS = {
  minLength: 2,
  maxLength: 100,
  perSection: 6,
} as const;

export const normalizeSearchQuery = (raw: unknown): string => {
  if (typeof raw !== 'string') return '';
  return raw.replace(/\s+/g, ' ').trim().slice(0, SEARCH_LIMITS.maxLength);
};

export const isValidSearchQuery = (query: string): boolean => {
  return query.length >= SEARCH_LIMITS.minLength;
};
