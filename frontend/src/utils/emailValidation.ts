export const EMAIL_FORMAT_ERROR = 'Please enter a valid email address (e.g. name@example.com).';

export const normalizeEmail = (value: string): string => (value || '').trim().toLowerCase();

const LOCAL_PART_RE = /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+$/i;
const DOMAIN_LABEL_RE = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i;

export const isValidEmail = (value: string): boolean => {
  const email = normalizeEmail(value);
  if (!email || email.length > 254) return false;
  const parts = email.split('@');
  if (parts.length !== 2) return false;
  const [local, domain] = parts;
  if (!local || !domain || local.length > 64) return false;
  if (!LOCAL_PART_RE.test(local)) return false;
  if (local.startsWith('.') || local.endsWith('.') || local.includes('..')) return false;
  const labels = domain.split('.');
  if (labels.length < 2) return false;
  return labels.every((label) => label.length > 0 && DOMAIN_LABEL_RE.test(label));
};
