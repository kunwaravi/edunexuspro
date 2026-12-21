import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getUploadMaxBytes,
  isAllowedUpload,
  isAllowedUploadMime,
  isPathInside,
  sanitizeUploadName,
} from '../../src/lib/uploadRules';

test('allows safe file types and rejects dangerous ones', () => {
  assert.equal(isAllowedUpload('application/pdf', 'report.pdf'), true);
  assert.equal(isAllowedUpload('image/png', 'screenshot.png'), true);
  assert.equal(isAllowedUpload('text/plain', 'main.c'), true);
  assert.equal(isAllowedUpload('text/html', 'evil.html'), false);
  assert.equal(isAllowedUpload('image/svg+xml', 'x.svg'), false);
  assert.equal(isAllowedUpload('application/x-msdownload', 'malware.exe'), false);
  assert.equal(isAllowedUpload('application/pdf', 'report.pdf.exe'), false);
  assert.equal(isAllowedUploadMime('text/plain; charset=utf-8'), true);
});

test('sanitizeUploadName strips paths and control characters', () => {
  assert.equal(sanitizeUploadName('../../etc/passwd'), 'passwd');
  assert.equal(sanitizeUploadName('my file (1).pdf'), 'my file _1_.pdf');
  assert.equal(sanitizeUploadName('...'), 'file');
  assert.equal(sanitizeUploadName('x'.repeat(300)).length, 180);
});

test('isPathInside blocks traversal', () => {
  assert.equal(isPathInside('/app/uploads', '/app/uploads/abc.pdf'), true);
  assert.equal(isPathInside('/app/uploads', '/app/uploads/../secrets.env'), false);
  assert.equal(isPathInside('/app/uploads', '/etc/passwd'), false);
});

test('upload size defaults to 10MB and honors env override', () => {
  const prev = process.env.UPLOAD_MAX_BYTES;
  delete process.env.UPLOAD_MAX_BYTES;
  assert.equal(getUploadMaxBytes(), 10 * 1024 * 1024);
  process.env.UPLOAD_MAX_BYTES = '2048';
  assert.equal(getUploadMaxBytes(), 2048);
  if (prev === undefined) delete process.env.UPLOAD_MAX_BYTES; else process.env.UPLOAD_MAX_BYTES = prev;
});
