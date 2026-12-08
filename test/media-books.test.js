import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import crypto from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import app from '../worker/index.js';
import { signToken } from '../worker/lib/crypto.js';

const initSql = fs.readFileSync(new URL('../migrations/0001_init.sql', import.meta.url), 'utf8');
const seedSql = fs.readFileSync(new URL('../migrations/0002_seed.sql', import.meta.url), 'utf8');
const contactStatusSql = fs.readFileSync(new URL('../migrations/0003_contact_status.sql', import.meta.url), 'utf8');
const booksRealSql = fs.readFileSync(new URL('../migrations/0004_books_real_data.sql', import.meta.url), 'utf8');
const diemXanhV2Sql = fs.readFileSync(new URL('../migrations/0005_diem_xanh_v2.sql', import.meta.url), 'utf8');
const postHelpfulSql = fs.readFileSync(new URL('../migrations/0006_post_helpful_points.sql', import.meta.url), 'utf8');
const hiddenSql = fs.readFileSync(new URL('../migrations/0007_admin_books_hidden.sql', import.meta.url), 'utf8');

const JPEG_BYTES = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46]);
const PNG_BYTES = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00]);
const WEBP_BYTES = new Uint8Array([
  0x52, 0x49, 0x46, 0x46, 0x1a, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50, 0x56, 0x50, 0x38, 0x20,
]);

function openTestDb() {
  const db = new DatabaseSync(':memory:');
  db.exec('PRAGMA foreign_keys = ON;');
  db.exec(initSql);
  db.exec(seedSql);
  db.exec(contactStatusSql);
  db.exec(booksRealSql);
  db.exec(diemXanhV2Sql);
  db.exec(postHelpfulSql);
  db.exec(hiddenSql);
  return {
    raw: db,
    prepare(sql) {
      let params = [];
      const stmt = {
        bind(...args) {
          params = args;
          return stmt;
        },
        async first() {
          return db.prepare(sql).get(...params) ?? null;
        },
        async all() {
          return { results: db.prepare(sql).all(...params) };
        },
        async run() {
          return db.prepare(sql).run(...params);
        },
        runSync() {
          return db.prepare(sql).run(...params);
        },
      };
      return stmt;
    },
    async batch(stmts) {
      db.exec('BEGIN');
      try {
        const results = stmts.map((s) => s.runSync());
        db.exec('COMMIT');
        return results;
      } catch (err) {
        db.exec('ROLLBACK');
        throw err;
      }
    },
  };
}

function createMockR2() {
  const store = new Map();
  return {
    store,
    async put(key, value, options = {}) {
      const bytes = value instanceof Uint8Array ? new Uint8Array(value) : new Uint8Array(value);
      const hash = crypto.createHash('md5').update(bytes).digest('hex');
      const entry = {
        key,
        bytes,
        httpMetadata: options.httpMetadata || {},
        customMetadata: options.customMetadata || {},
        httpEtag: `"${hash}"`,
      };
      store.set(key, entry);
      return { key, httpEtag: entry.httpEtag };
    },
    async get(key) {
      const entry = store.get(key);
      if (!entry) return null;
      return {
        key: entry.key,
        body: entry.bytes,
        httpMetadata: entry.httpMetadata,
        customMetadata: entry.customMetadata,
        httpEtag: entry.httpEtag,
      };
    },
  };
}

async function sessionCookieFor(userId, secret) {
  const token = await signToken({ sub: userId }, secret, 3600);
  return `soil_session=${token}`;
}

test('POST /api/uploads kiểm magic bytes, dung lượng, scope và quyền admin cho books', async () => {
  const db = openTestDb();
  const r2 = createMockR2();
  const secret = 'test-secret-media-32-chars-minimum!';
  const env = { DB: db, R2: r2, SESSION_SECRET: secret, ALLOW_DEMO_TOOLS: 'false' };

  db.raw.prepare(
    "INSERT INTO users (id, email, role, name, display_name, username) VALUES ('admin-1', 'admin@soilsach.vn', 'admin', 'Admin', 'Admin', 'admin1')"
  ).run();

  const userCookie = await sessionCookieFor('demo-minhanh', secret);
  const adminCookie = await sessionCookieFor('admin-1', secret);

  // 401 khi chưa đăng nhập
  const unauthForm = new FormData();
  unauthForm.append('scope', 'avatars');
  unauthForm.append('file', new File([JPEG_BYTES], 'a.jpg', { type: 'image/jpeg' }));
  const unauthRes = await app.request('/api/uploads', { method: 'POST', body: unauthForm }, env);
  assert.equal(unauthRes.status, 401);

  // Upload JPEG hợp lệ vào avatars -> 201
  const okJpg = new FormData();
  okJpg.append('scope', 'avatars');
  okJpg.append('file', new File([JPEG_BYTES], 'avatar.jpg', { type: 'image/jpeg' }));
  const jpgRes = await app.request('/api/uploads', {
    method: 'POST',
    headers: { Cookie: userCookie },
    body: okJpg,
  }, env);
  assert.equal(jpgRes.status, 201);
  const jpgBody = await jpgRes.json();
  assert.match(jpgBody.key, /^avatars\/demo-minhanh\/[0-9a-f-]+\.jpg$/);
  assert.equal(jpgBody.url, `/api/media/${jpgBody.key}`);
  assert.equal(r2.store.get(jpgBody.key).httpMetadata.contentType, 'image/jpeg');

  // Upload PNG hợp lệ vào buybacks -> 201
  const okPng = new FormData();
  okPng.append('scope', 'buybacks');
  okPng.append('file', new File([PNG_BYTES], 'buyback.png', { type: 'image/png' }));
  const pngRes = await app.request('/api/uploads', {
    method: 'POST',
    headers: { Cookie: userCookie },
    body: okPng,
  }, env);
  assert.equal(pngRes.status, 201);
  assert.match((await pngRes.json()).key, /^buybacks\/demo-minhanh\/[0-9a-f-]+\.png$/);

  // Upload WebP hợp lệ vào community -> 201
  const okWebp = new FormData();
  okWebp.append('scope', 'community');
  okWebp.append('file', new File([WEBP_BYTES], 'post.webp', { type: 'image/webp' }));
  const webpRes = await app.request('/api/uploads', {
    method: 'POST',
    headers: { Cookie: userCookie },
    body: okWebp,
  }, env);
  assert.equal(webpRes.status, 201);
  assert.match((await webpRes.json()).key, /^community\/demo-minhanh\/[0-9a-f-]+\.webp$/);

  // Từ chối WebP cho avatars (chỉ JPG/PNG) -> 400
  const avatarWebp = new FormData();
  avatarWebp.append('scope', 'avatars');
  avatarWebp.append('file', new File([WEBP_BYTES], 'avatar.webp', { type: 'image/webp' }));
  const avatarWebpRes = await app.request('/api/uploads', {
    method: 'POST',
    headers: { Cookie: userCookie },
    body: avatarWebp,
  }, env);
  assert.equal(avatarWebpRes.status, 400);

  // Từ chối file giả MIME (magic bytes sai) -> 400
  const fakeMime = new FormData();
  fakeMime.append('scope', 'avatars');
  fakeMime.append('file', new File([new TextEncoder().encode('not-an-image')], 'evil.jpg', { type: 'image/jpeg' }));
  const fakeRes = await app.request('/api/uploads', {
    method: 'POST',
    headers: { Cookie: userCookie },
    body: fakeMime,
  }, env);
  assert.equal(fakeRes.status, 400);

  // Từ chối file > 2MB cho avatars -> 400
  const over2MB = new Uint8Array(2 * 1024 * 1024 + 1);
  over2MB.set(JPEG_BYTES, 0);
  const bigAvatar = new FormData();
  bigAvatar.append('scope', 'avatars');
  bigAvatar.append('file', new File([over2MB], 'big.jpg', { type: 'image/jpeg' }));
  const bigAvatarRes = await app.request('/api/uploads', {
    method: 'POST',
    headers: { Cookie: userCookie },
    body: bigAvatar,
  }, env);
  assert.equal(bigAvatarRes.status, 400);

  // Từ chối user thường upload books -> 403
  const userBook = new FormData();
  userBook.append('scope', 'books');
  userBook.append('sku', 'SOIL-001');
  userBook.append('file', new File([WEBP_BYTES], 'cover.webp', { type: 'image/webp' }));
  const userBookRes = await app.request('/api/uploads', {
    method: 'POST',
    headers: { Cookie: userCookie },
    body: userBook,
  }, env);
  assert.equal(userBookRes.status, 403);

  // Cho phép admin upload books với sku -> 201
  const adminBook = new FormData();
  adminBook.append('scope', 'books');
  adminBook.append('sku', 'SOIL-001');
  adminBook.append('file', new File([WEBP_BYTES], 'cover.webp', { type: 'image/webp' }));
  const adminBookRes = await app.request('/api/uploads', {
    method: 'POST',
    headers: { Cookie: adminCookie },
    body: adminBook,
  }, env);
  assert.equal(adminBookRes.status, 201);
  const adminBookBody = await adminBookRes.json();
  assert.match(adminBookBody.key, /^books\/SOIL-001\/[0-9a-f-]+\.webp$/);
});

test('GET /api/media/* phân quyền buybacks, ETag/304 và chặn path traversal', async () => {
  const db = openTestDb();
  const r2 = createMockR2();
  const secret = 'test-secret-media-32-chars-minimum!';
  const env = { DB: db, R2: r2, SESSION_SECRET: secret, ALLOW_DEMO_TOOLS: 'false' };

  db.raw.prepare(
    "INSERT INTO users (id, email, role, name, display_name, username) VALUES ('admin-1', 'admin@soilsach.vn', 'admin', 'Admin', 'Admin', 'admin1')"
  ).run();

  const ownerCookie = await sessionCookieFor('demo-minhanh', secret);
  const otherCookie = await sessionCookieFor('demo-ngocdiep', secret);
  const adminCookie = await sessionCookieFor('admin-1', secret);

  await r2.put('buybacks/demo-minhanh/photo.png', PNG_BYTES, {
    httpMetadata: { contentType: 'image/png' },
    customMetadata: { ownerId: 'demo-minhanh', scope: 'buybacks' },
  });
  await r2.put('avatars/demo-minhanh/pic.jpg', JPEG_BYTES, {
    httpMetadata: { contentType: 'image/jpeg' },
    customMetadata: { ownerId: 'demo-minhanh', scope: 'avatars' },
  });

  // buybacks: 403 cho khách và user khác
  const guestBuyback = await app.request('/api/media/buybacks/demo-minhanh/photo.png', {}, env);
  assert.equal(guestBuyback.status, 403);

  const otherBuyback = await app.request('/api/media/buybacks/demo-minhanh/photo.png', {
    headers: { Cookie: otherCookie },
  }, env);
  assert.equal(otherBuyback.status, 403);

  // buybacks: 200 cho chủ và admin + private cache
  const ownerBuyback = await app.request('/api/media/buybacks/demo-minhanh/photo.png', {
    headers: { Cookie: ownerCookie },
  }, env);
  assert.equal(ownerBuyback.status, 200);
  assert.equal(ownerBuyback.headers.get('cache-control'), 'private, no-store');
  assert.equal(ownerBuyback.headers.get('x-content-type-options'), 'nosniff');

  const adminBuyback = await app.request('/api/media/buybacks/demo-minhanh/photo.png', {
    headers: { Cookie: adminCookie },
  }, env);
  assert.equal(adminBuyback.status, 200);

  // avatars: 200 + ETag + cache immutable, và 304 khi gửi If-None-Match
  const avatarRes = await app.request('/api/media/avatars/demo-minhanh/pic.jpg', {}, env);
  assert.equal(avatarRes.status, 200);
  assert.equal(avatarRes.headers.get('cache-control'), 'public, max-age=31536000, immutable');
  assert.equal(avatarRes.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(avatarRes.headers.get('content-type'), 'image/jpeg');
  const etag = avatarRes.headers.get('etag');
  assert.ok(etag);

  const notModRes = await app.request('/api/media/avatars/demo-minhanh/pic.jpg', {
    headers: { 'If-None-Match': etag },
  }, env);
  assert.equal(notModRes.status, 304);

  // 404 khi key không tồn tại
  const missingRes = await app.request('/api/media/avatars/demo-minhanh/none.jpg', {}, env);
  assert.equal(missingRes.status, 404);

  // Chặn path traversal .. và backslash
  const trav1 = await app.request('/api/media/avatars/..%2fbuybacks/demo-minhanh/photo.png', {}, env);
  assert.equal(trav1.status, 400);
  const trav2 = await app.request('/api/media/avatars%5cdemo-minhanh%5cpic.jpg', {}, env);
  assert.equal(trav2.status, 400);
});

test('GET /api/books và GET /api/books/:slug trả đúng dữ liệu D1, bộ lọc và reviews', async () => {
  const db = openTestDb();
  const secret = 'test-secret-books-32-chars-minimum!';
  const env = { DB: db, SESSION_SECRET: secret, ALLOW_DEMO_TOOLS: 'false' };

  // GET /api/books đầy đủ 15 cuốn, đúng shape data/books.json
  const allRes = await app.request('/api/books', {}, env);
  assert.equal(allRes.status, 200);
  const { books } = await allRes.json();
  assert.equal(books.length, 15);
  assert.equal(books[0].sku, 'SOIL-001');
  assert.equal(books[0].coverPrice, 110000);
  assert.equal(books[0].available, true);
  assert.equal(books[0].checklist.yellowing, 'Nhẹ');
  assert.equal(books[1].checklist, null);

  // Lọc ?q= (bỏ dấu)
  const qRes = await app.request('/api/books?q=nha%20gia%20kim', {}, env);
  assert.equal(qRes.status, 200);
  const qData = await qRes.json();
  assert.equal(qData.books.length, 1);
  assert.equal(qData.books[0].sku, 'SOIL-008');

  // Lọc ?category=
  const catRes = await app.request('/api/books?category=thieu-nhi', {}, env);
  const catData = await catRes.json();
  assert.equal(catData.books.length, 2);

  // Lọc ?available=false -> SOIL-013
  const soldRes = await app.request('/api/books?available=false', {}, env);
  const soldData = await soldRes.json();
  assert.equal(soldData.books.length, 1);
  assert.equal(soldData.books[0].sku, 'SOIL-013');
  assert.equal(soldData.books[0].available, false);

  // Chi tiết sách theo slug và SKU (SOIL-013)
  const detailSlug = await app.request('/api/books/dac-nhan-tam', {}, env);
  assert.equal(detailSlug.status, 200);
  assert.equal((await detailSlug.json()).book.available, false);

  const detailSku = await app.request('/api/books/SOIL-013', {}, env);
  assert.equal(detailSku.status, 200);
  assert.equal((await detailSku.json()).book.slug, 'dac-nhan-tam');

  // Không tồn tại -> 404
  const missingBook = await app.request('/api/books/khong-ton-tai', {}, env);
  assert.equal(missingBook.status, 404);

  // Đánh giá: approved hiện cho tất cả, pending chỉ hiện cho chính chủ
  db.raw.prepare(
    "INSERT INTO book_reviews (id, book_sku, user_id, rating, body, status) VALUES ('rev-1', 'SOIL-001', 'demo-ngocdiep', 5, 'Rất hay', 'approved')"
  ).run();
  db.raw.prepare(
    "INSERT INTO book_reviews (id, book_sku, user_id, rating, body, status) VALUES ('rev-2', 'SOIL-001', 'demo-minhanh', 4, 'Đang chờ duyệt', 'pending')"
  ).run();

  const guestDetail = await (await app.request('/api/books/kieu-hanh-va-dinh-kien', {}, env)).json();
  assert.equal(guestDetail.reviews.length, 1);
  assert.equal(guestDetail.reviews[0].displayName, 'Hồ Ngọc Diệp');
  assert.equal(guestDetail.reviews[0].helpfulCount, 0);
  assert.equal(guestDetail.reviews[0].helpfulByMe, false);
  assert.equal(guestDetail.avgRating, 5);
  assert.equal(guestDetail.reviewCount, 1);

  const authorCookie = await sessionCookieFor('demo-minhanh', secret);
  const authorDetail = await (await app.request('/api/books/kieu-hanh-va-dinh-kien', {
    headers: { Cookie: authorCookie },
  }, env)).json();
  assert.equal(authorDetail.reviews.length, 2);
  assert.equal(authorDetail.avgRating, 5);
  assert.equal(authorDetail.reviewCount, 1);
});
