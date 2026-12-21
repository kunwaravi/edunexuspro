import path from 'path';

/** Secure-upload rules (P4-001). Pure helpers, unit-testable. */

export const DEFAULT_UPLOAD_MAX_BYTES = 10 * 1024 * 1024; // 10 MB

export const getUploadMaxBytes = (): number => {
  const raw = parseInt(process.env.UPLOAD_MAX_BYTES || '', 10);
  return Number.isFinite(raw) && raw > 0 ? raw : DEFAULT_UPLOAD_MAX_BYTES;
};

/** Extensions permitted for uploads (lowercase, without dot). */
export const SAFE_UPLOAD_EXTENSIONS = new Set([
  'pdf', 'png', 'jpg', 'jpeg', 'webp', 'gif',
  'txt', 'md', 'csv', 'json', 'zip',
  'doc', 'docx', 'ppt', 'pptx',
  'c', 'h', 'cpp', 'hpp', 'py', 'js', 'ts', 'java', 'sql',
]);

/** Explicit MIME allow-list plus text/* (extension still enforced). */
export const SAFE_UPLOAD_MIMES = new Set([
  'application/pdf',
  'image/png', 'image/jpeg', 'image/webp', 'image/gif',
  'text/plain', 'text/markdown', 'text/csv',
  'application/json',
  'application/zip', 'application/x-zip-compressed',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-powerpoint',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
]);

export const isAllowedUploadMime = (mime: string): boolean => {
  const m = (mime || '').toLowerCase().split(';')[0].trim();
  return SAFE_UPLOAD_MIMES.has(m) || m.startsWith('text/');
};

export const getFileExtension = (filename: string): string => {
  const ext = path.extname(filename || '').toLowerCase().replace(/^\./, '');
  return ext;
};

export const isAllowedUpload = (mime: string, originalName: string): boolean => {
  return isAllowedUploadMime(mime) && SAFE_UPLOAD_EXTENSIONS.has(getFileExtension(originalName));
};

/** Strip path segments/control characters; keep a readable base name. */
export const sanitizeUploadName = (name: string, maxLength = 180): string => {
  const base = path.basename(String(name || 'file')).replace(/[\x00-\x1f\x7f]/g, '');
  const cleaned = base.replace(/[^A-Za-z0-9._ -]/g, '_').replace(/^\.+/, '').slice(0, maxLength);
  return cleaned || 'file';
};

/** Defense-in-depth path containment check (storedName is server-generated). */
export const isPathInside = (baseDir: string, candidatePath: string): boolean => {
  const base = path.resolve(baseDir);
  const candidate = path.resolve(candidatePath);
  return candidate === base || candidate.startsWith(base + path.sep);
};
