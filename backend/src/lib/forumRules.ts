/** Pure validation helpers for forum posts/comments/reports (P4-003). */

export const FORUM_LIMITS = {
  titleMax: 200,
  contentMax: 10000,
  commentMax: 5000,
  reasonMax: 500,
} as const;

export const validateForumPostInput = (input: { title?: unknown; content?: unknown }): string | null => {
  const title = typeof input.title === 'string' ? input.title.trim() : '';
  const content = typeof input.content === 'string' ? input.content.trim() : '';
  if (!title) return 'title is required.';
  if (title.length > FORUM_LIMITS.titleMax) return `title must be at most ${FORUM_LIMITS.titleMax} characters.`;
  if (!content) return 'content is required.';
  if (content.length > FORUM_LIMITS.contentMax) return `content must be at most ${FORUM_LIMITS.contentMax} characters.`;
  return null;
};

export const validateForumCommentInput = (content: unknown): string | null => {
  const text = typeof content === 'string' ? content.trim() : '';
  if (!text) return 'content is required.';
  if (text.length > FORUM_LIMITS.commentMax) return `content must be at most ${FORUM_LIMITS.commentMax} characters.`;
  return null;
};

export const validateReportInput = (input: { reason?: unknown }): string | null => {
  const reason = typeof input.reason === 'string' ? input.reason.trim() : '';
  if (!reason) return 'reason is required.';
  if (reason.length > FORUM_LIMITS.reasonMax) return `reason must be at most ${FORUM_LIMITS.reasonMax} characters.`;
  return null;
};

export const REPORT_STATUSES = ['OPEN', 'RESOLVED', 'DISMISSED'] as const;
export const normalizeReportStatus = (value: unknown): string | null => {
  const status = typeof value === 'string' ? value.toUpperCase() : '';
  return (REPORT_STATUSES as readonly string[]).includes(status) ? status : null;
};
