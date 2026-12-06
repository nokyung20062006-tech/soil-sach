import { Hono } from 'hono';
import { jsonError } from '../lib/http.js';
import { requireAuth } from '../lib/session.js';

const SCOPE_RULES = {
  avatars: { maxBytes: 2 * 1024 * 1024, exts: new Set(['jpg', 'png']), adminOnly: false },
  buybacks: { maxBytes: 5 * 1024 * 1024, exts: new Set(['jpg', 'png']), adminOnly: false },
  community: { maxBytes: 5 * 1024 * 1024, exts: new Set(['jpg', 'png', 'webp']), adminOnly: false },
  reviews: { maxBytes: 5 * 1024 * 1024, exts: new Set(['jpg', 'png', 'webp']), adminOnly: false },
  books: { maxBytes: 5 * 1024 * 1024, exts: new Set(['jpg', 'png', 'webp']), adminOnly: true },
};

const SKU_RE = /^[A-Z0-9-]+$/;

function detectImageType(bytes) {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return { ext: 'jpg', contentType: 'image/jpeg' };
  }
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return { ext: 'png', contentType: 'image/png' };
  }
  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return { ext: 'webp', contentType: 'image/webp' };
  }
  return null;
}

function hasControlChars(str) {
  for (let i = 0; i < str.length; i += 1) {
    const code = str.charCodeAt(i);
    if (code < 32 || code === 127) return true;
  }
  return false;
}

function extractMediaKey(c) {
  let pathname;
  try {
    pathname = new URL(c.req.url).pathname;
  } catch {
    return null;
  }
  const prefix = '/api/media/';
  if (!pathname.startsWith(prefix)) return null;
  const rawTail = pathname.slice(prefix.length);
  if (!rawTail || rawTail.includes('\\') || rawTail.includes('..') || hasControlChars(rawTail)) {
    return null;
  }
  let key;
  try {
    key = decodeURIComponent(rawTail);
  } catch {
    return null;
  }
  if (!key || key.startsWith('/') || key.includes('\\') || key.includes('..') || hasControlChars(key)) {
    return null;
  }
  const parts = key.split('/');
  if (parts.length < 2 || parts.some((p) => !p || p === '.' || p === '..')) {
    return null;
  }
  return key;
}

function etagMatches(ifNoneMatch, httpEtag) {
  if (!ifNoneMatch || !httpEtag) return false;
  const clean = (s) => s.trim().replace(/^W\//, '');
  const target = clean(httpEtag);
  return ifNoneMatch.split(',').some((tag) => clean(tag) === target || tag.trim() === '*');
}

export const uploadsRoutes = new Hono();

uploadsRoutes.post('/', requireAuth, async (c) => {
  if (!c.env?.R2) {
    return jsonError(c, 503, 'Kho lưu trữ ảnh chưa được cấu hình.');
  }

  let form;
  try {
    form = await c.req.formData();
  } catch {
    return jsonError(c, 400, 'Dữ liệu tải lên phải là multipart/form-data.');
  }

  const scope = typeof form.get('scope') === 'string' ? form.get('scope').trim() : '';
  const rule = SCOPE_RULES[scope];
  if (!rule) {
    return jsonError(c, 400, 'Phạm vi tải ảnh (scope) không hợp lệ.');
  }

  const user = c.get('user');
  if (rule.adminOnly && user.role !== 'admin') {
    return jsonError(c, 403, 'Bạn không có quyền tải ảnh cho mục này.');
  }

  const file = form.get('file');
  if (!file || typeof file === 'string' || typeof file.arrayBuffer !== 'function') {
    return jsonError(c, 400, 'Vui lòng chọn tệp ảnh hợp lệ.');
  }

  const maxMB = Math.round(rule.maxBytes / (1024 * 1024));
  if (file.size <= 0) {
    return jsonError(c, 400, 'Tệp ảnh rỗng.');
  }
  if (file.size > rule.maxBytes) {
    return jsonError(c, 400, `Ảnh vượt quá giới hạn ${maxMB}MB.`);
  }

  const bytes = new Uint8Array(await file.arrayBuffer());
  if (bytes.length === 0) {
    return jsonError(c, 400, 'Tệp ảnh rỗng.');
  }
  if (bytes.length > rule.maxBytes) {
    return jsonError(c, 400, `Ảnh vượt quá giới hạn ${maxMB}MB.`);
  }

  const detected = detectImageType(bytes);
  if (!detected || !rule.exts.has(detected.ext)) {
    const allowedText = rule.exts.has('webp') ? 'JPG, PNG hoặc WebP' : 'JPG hoặc PNG';
    return jsonError(c, 400, `Định dạng ảnh không hợp lệ. Chỉ chấp nhận ${allowedText}.`);
  }

  const rawSku = form.get('sku');
  const folder =
    scope === 'books' && typeof rawSku === 'string' && SKU_RE.test(rawSku.trim())
      ? rawSku.trim()
      : user.id;
  const key = `${scope}/${folder}/${crypto.randomUUID()}.${detected.ext}`;

  await c.env.R2.put(key, bytes, {
    httpMetadata: { contentType: detected.contentType },
    customMetadata: { ownerId: user.id, scope },
  });

  return c.json({ key, url: `/api/media/${key}` }, 201);
});

export const mediaRoutes = new Hono();

mediaRoutes.get('/', (c) => jsonError(c, 400, 'Đường dẫn ảnh không hợp lệ.'));

mediaRoutes.get('/*', async (c) => {
  if (!c.env?.R2) {
    return jsonError(c, 503, 'Kho lưu trữ ảnh chưa được cấu hình.');
  }

  const key = extractMediaKey(c);
  if (!key) {
    return jsonError(c, 400, 'Đường dẫn ảnh không hợp lệ.');
  }

  const isBuyback = key.startsWith('buybacks/');
  if (isBuyback) {
    const ownerId = key.split('/')[1];
    const user = c.get('user');
    if (!user || (user.id !== ownerId && user.role !== 'admin')) {
      return jsonError(c, 403, 'Bạn không có quyền truy cập ảnh này.');
    }
  }

  const obj = await c.env.R2.get(key);
  if (!obj) {
    return jsonError(c, 404, 'Không tìm thấy ảnh.');
  }

  const contentType = obj.httpMetadata?.contentType || 'application/octet-stream';
  const headers = new Headers({
    'Content-Type': contentType,
    'X-Content-Type-Options': 'nosniff',
  });

  if (isBuyback) {
    headers.set('Cache-Control', 'private, no-store');
    return new Response(obj.body, { status: 200, headers });
  }

  headers.set('Cache-Control', 'public, max-age=31536000, immutable');
  if (obj.httpEtag) {
    headers.set('ETag', obj.httpEtag);
    if (etagMatches(c.req.header('if-none-match'), obj.httpEtag)) {
      headers.delete('Content-Type');
      return new Response(null, { status: 304, headers });
    }
  }

  return new Response(obj.body, { status: 200, headers });
});
