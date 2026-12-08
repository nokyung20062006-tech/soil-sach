import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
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
const SECRET = 'test-secret-admin-books-32-chars-min!';

function openTestDb({ onBeforeBatch } = {}) {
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
    batchCalls: 0,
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
      this.batchCalls += 1;
      if (onBeforeBatch) await onBeforeBatch(db);
      db.exec('BEGIN IMMEDIATE');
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

async function sessionCookieFor(userId) {
  const token = await signToken({ sub: userId }, SECRET, 3600);
  return `soil_session=${token}`;
}


const ADMIN = { 'Content-Type': 'application/json' };
const RECIPIENT = { name: 'Lê An', phone: '0912345678', province: 'TP.HCM', district: 'Quận 1', ward: 'Bến Nghé', address: '1 Lê Lợi' };
const VALID = {
  title: 'Cuốn Sách Thử Nghiệm', author: 'Tác Giả A', categories: ['Tình cảm'], condition: 'Tốt', price: 45000,
};

function setup(opts) {
  const db = openTestDb(opts);
  db.raw.exec("INSERT INTO users (id, email, role, name, display_name, username) VALUES ('adm', 'adm@soilsach.vn', 'admin', 'Admin', 'Admin', 'adm')");
  return { db, env: { DB: db, SESSION_SECRET: SECRET, ALLOW_DEMO_TOOLS: 'false' } };
}
async function call(env, method, url, body, who = 'adm') {
  const headers = { ...ADMIN };
  if (who) headers.Cookie = await sessionCookieFor(who);
  const res = await app.request(url, { method, headers, body: method === 'GET' || body === undefined ? undefined : JSON.stringify(body) }, env);
  return { res, json: await res.json().catch(() => ({})) };
}
const orderBody = (skus) => ({ skus, recipient: RECIPIENT, payment: 'cod', agreed: true });
const count = (db, sql) => Object.values(db.raw.prepare(sql).get())[0];

test('0007: 15 sách cũ hidden=0 và counter book=15', () => {
  const { db } = setup();
  assert.equal(count(db, 'SELECT COUNT(*) FROM books WHERE hidden = 0'), 15);
  assert.equal(count(db, "SELECT seq FROM counters WHERE name = 'book'"), 15);
});

test('/api/admin/books: 401 khách, 403 user thường, không có DELETE', async () => {
  const { env } = setup();
  for (const [m, u] of [['GET', '/api/admin/books'], ['POST', '/api/admin/books'], ['PATCH', '/api/admin/books/SOIL-001']]) {
    assert.equal((await call(env, m, u, {}, null)).res.status, 401, `${m} guest`);
    assert.equal((await call(env, m, u, {}, 'demo-minhanh')).res.status, 403, `${m} user`);
  }
  assert.notEqual((await call(env, 'DELETE', '/api/admin/books/SOIL-001')).res.status, 200);
  assert.equal(count(env.DB, 'SELECT COUNT(*) FROM books'), 15);
});

test('POST tạo sách: SKU tuần tự, slug tự sinh, mặc định, bump sync books', async () => {
  const { db, env } = setup();
  const before = count(db, "SELECT version FROM sync_markers WHERE scope = 'books'");
  const { res, json } = await call(env, 'POST', '/api/admin/books', {
    ...VALID, isbn: '978-604-1234-56-7', year: '2024 (tái bản)', coverPrice: '', photos: ['/api/media/books/adm/a.jpg', '/books/b.png'],
  });
  assert.equal(res.status, 201);
  assert.equal(json.book.sku, 'SOIL-016');
  assert.equal(json.book.slug, 'cuon-sach-thu-nghiem');
  assert.equal(json.book.hidden, false);
  assert.equal(json.book.available, true);
  assert.equal(json.book.isbn, '9786041234567');
  assert.equal(json.book.coverPrice, null);
  assert.equal(json.book.cover, '/api/media/books/adm/a.jpg');
  assert.equal(json.book.photos.length, 2);
  assert.match(json.book.listedAt, /^\d{4}-\d{2}-\d{2}$/);
  assert.equal(count(db, "SELECT version FROM sync_markers WHERE scope = 'books'"), before + 1);
  const pub = await call(env, 'GET', '/api/books/cuon-sach-thu-nghiem', undefined, null);
  assert.equal(pub.res.status, 200);
});

test('POST song song cấp SKU khác nhau, slug trùng 409', async () => {
  const { env } = setup();
  const rs = await Promise.all([1, 2, 3, 4, 5].map((n) => call(env, 'POST', '/api/admin/books', { ...VALID, title: `Sách song song ${n}` })));
  assert.ok(rs.every((r) => r.res.status === 201));
  const skus = rs.map((r) => r.json.book.sku);
  assert.equal(new Set(skus).size, 5);
  assert.deepEqual([...skus].sort(), ['SOIL-016', 'SOIL-017', 'SOIL-018', 'SOIL-019', 'SOIL-020']);
  const dup = await call(env, 'POST', '/api/admin/books', { ...VALID, title: 'Sách song song 1' });
  assert.equal(dup.res.status, 409);
  const counterAfter = count(env.DB, "SELECT seq FROM counters WHERE name = 'book'");
  assert.equal(counterAfter, 20, 'slug trùng không tiêu SKU');
  const patchDup = await call(env, 'PATCH', '/api/admin/books/SOIL-001', { slug: 'sach-song-song-1' });
  assert.equal(patchDup.res.status, 409);
});

test('validation POST/PATCH: giá, năm, ISBN, categories, condition, ảnh URL, body rỗng', async () => {
  const { env } = setup();
  const bad = [
    { price: 0 }, { price: 1.5 }, { price: '5000' }, { price: 100000001 }, { coverPrice: -1 },
    { year: '1200' }, { year: 'abc' }, { isbn: '123' }, { isbn: 'abcdefghij1' },
    { categories: [] }, { categories: ['Không có'] }, { condition: 'Hỏng' }, { title: '   ' }, { slug: 'Sai Slug' },
    { photos: ['/api/media/books/adm/../x.jpg'] }, { photos: ['/books/..jpg'] }, { photos: ['https://evil.com/a.jpg'] }, { photos: ['/books/a.jpg?x=1'] },
    { photos: Array(9).fill('/books/a.jpg') }, { checklist: { yellowing: 'Lạ' } }, { listedAt: '2026-02-31' }, { listedAt: '2026-13-01' }, { hidden: 'yes' },
  ];
  for (const patch of bad) {
    const post = await call(env, 'POST', '/api/admin/books', { ...VALID, ...patch });
    assert.equal(post.res.status, 400, `POST ${JSON.stringify(patch)}`);
    assert.ok(post.json.fieldErrors, 'có fieldErrors');
    const p = await call(env, 'PATCH', '/api/admin/books/SOIL-001', patch);
    assert.equal(p.res.status, 400, `PATCH ${JSON.stringify(patch)}`);
  }
  assert.equal((await call(env, 'POST', '/api/admin/books', { ...VALID, title: undefined })).res.status, 400);
  assert.equal((await call(env, 'PATCH', '/api/admin/books/SOIL-001', { slug: '' })).res.status, 400);
  assert.equal((await call(env, 'PATCH', '/api/admin/books/SOIL-001', { listedAt: '' })).res.status, 400);
  assert.equal((await call(env, 'PATCH', '/api/admin/books/SOIL-001', {})).res.status, 400);
  assert.equal((await call(env, 'PATCH', '/api/admin/books/SOIL-999', { price: 1000 })).res.status, 404);
  assert.equal(count(env.DB, 'SELECT COUNT(*) FROM books'), 15);
  const ok = await call(env, 'PATCH', '/api/admin/books/SOIL-001', { price: 99000, coverPrice: 150000, checklist: { yellowing: 'Nhẹ', clearPrint: 'Có' }, isbn: '' });
  assert.equal(ok.res.status, 200);
  assert.equal(ok.json.book.price, 99000);
  assert.equal(ok.json.book.isbn, null);
});

test('GET lọc status/q; status sai → 400', async () => {
  const { env } = setup();
  await call(env, 'PATCH', '/api/admin/books/SOIL-001', { hidden: true });
  await call(env, 'PATCH', '/api/admin/books/SOIL-002', { available: false });
  await call(env, 'PATCH', '/api/admin/books/SOIL-003', { available: false, hidden: true });
  const list = async (qs) => (await call(env, 'GET', `/api/admin/books${qs}`)).json.books.map((b) => b.sku);
  assert.equal((await list('')).length, 15);
  const hidden = await list('?status=hidden');
  assert.deepEqual(hidden.sort(), ['SOIL-001', 'SOIL-003']);
  const sold = await list('?status=sold');
  assert.deepEqual(sold.sort(), ['SOIL-002', 'SOIL-003', 'SOIL-013']); // SOIL-013 đã bán sẵn trong seed
  const avail = await list('?status=available');
  assert.equal(avail.length, 11);
  assert.deepEqual(await list('?q=soil-002'), ['SOIL-002']);
  assert.equal((await call(env, 'GET', '/api/admin/books?status=xyz')).res.status, 400);
  assert.equal((await call(env, 'GET', '/api/admin/books?status=toString')).res.status, 400);
  assert.equal((await call(env, 'GET', '/api/admin/books?status=constructor')).res.status, 400);
});

test('ẩn sách: public 404, biến khỏi /api/books, admin vẫn thấy; bump sync; hiện lại', async () => {
  const { db, env } = setup();
  const slug = db.raw.prepare("SELECT slug FROM books WHERE sku = 'SOIL-001'").get().slug;
  const before = count(db, "SELECT version FROM sync_markers WHERE scope = 'books'");
  assert.equal((await call(env, 'PATCH', '/api/admin/books/SOIL-001', { hidden: true })).res.status, 200);
  assert.equal(count(db, "SELECT version FROM sync_markers WHERE scope = 'books'"), before + 1);
  assert.equal((await call(env, 'GET', `/api/books/${slug}`, undefined, null)).res.status, 404);
  assert.equal((await call(env, 'GET', '/api/books/SOIL-001', undefined, null)).res.status, 404);
  const pub = await call(env, 'GET', '/api/books', undefined, null);
  assert.equal(pub.json.books.length, 14);
  assert.ok(!pub.json.books.some((b) => b.sku === 'SOIL-001'));
  const adm = await call(env, 'GET', '/api/admin/books?status=hidden');
  assert.equal(adm.json.books[0].hidden, true);
  const fav = await call(env, 'POST', '/api/account/favorites/SOIL-001', {}, 'demo-minhanh');
  assert.equal(fav.res.status, 404);
  // Sách đã thích trước khi ẩn vẫn cho phép bỏ lưu khi hidden=1
  await call(env, 'PATCH', '/api/admin/books/SOIL-001', { hidden: false });
  assert.equal((await call(env, 'POST', '/api/account/favorites/SOIL-001', {}, 'demo-minhanh')).res.status, 200);
  await call(env, 'PATCH', '/api/admin/books/SOIL-001', { hidden: true });
  const unfav = await call(env, 'POST', '/api/account/favorites/SOIL-001', {}, 'demo-minhanh');
  assert.equal(unfav.res.status, 200);
  assert.ok(!unfav.json.favorites.includes('SOIL-001'));
  assert.equal((await call(env, 'GET', `/api/books/${slug}`, undefined, null)).res.status, 404);
  await call(env, 'PATCH', '/api/admin/books/SOIL-001', { hidden: false });
  assert.equal((await call(env, 'GET', `/api/books/${slug}`, undefined, null)).res.status, 200);
});

test('POST /api/orders sách ẩn → 409; race ẩn giữa chừng rollback nguyên tử', async () => {
  const { db, env } = setup();
  await call(env, 'PATCH', '/api/admin/books/SOIL-001', { hidden: true });
  const r = await call(env, 'POST', '/api/orders', orderBody(['SOIL-001', 'SOIL-002']), null);
  assert.equal(r.res.status, 409);
  assert.equal(count(db, 'SELECT COUNT(*) FROM orders'), 0);

  const race = setup({ onBeforeBatch: (raw) => raw.exec("UPDATE books SET hidden = 1 WHERE sku = 'SOIL-001'") });
  const rr = await call(race.env, 'POST', '/api/orders', orderBody(['SOIL-002', 'SOIL-001']), null);
  assert.equal(rr.res.status, 409);
  assert.equal(count(race.db, 'SELECT COUNT(*) FROM orders'), 0);
  assert.equal(count(race.db, 'SELECT COUNT(*) FROM order_items'), 0);
  assert.equal(count(race.db, "SELECT available FROM books WHERE sku = 'SOIL-002'"), 1);
  assert.equal(count(race.db, "SELECT available FROM books WHERE sku = 'SOIL-001'"), 1);
});

test('mở bán lại sách đang trong đơn hoạt động → 409; sau khi hủy đơn → 200', async () => {
  const { db, env } = setup();
  const o = await call(env, 'POST', '/api/orders', orderBody(['SOIL-002']), null);
  assert.equal(o.res.status, 201);
  assert.equal(count(db, "SELECT available FROM books WHERE sku = 'SOIL-002'"), 0);
  const blocked = await call(env, 'PATCH', '/api/admin/books/SOIL-002', { available: true });
  assert.equal(blocked.res.status, 409);
  assert.equal(count(db, "SELECT available FROM books WHERE sku = 'SOIL-002'"), 0);
  db.raw.exec("UPDATE orders SET status = 'cancelled'");
  const ok = await call(env, 'PATCH', '/api/admin/books/SOIL-002', { available: true });
  assert.equal(ok.res.status, 200);
  assert.equal(ok.json.book.available, true);

  // Race: sách đang available=1 lúc đọc existing nhưng vừa có đơn chốt trước batch
  let raced = false;
  const race = setup({
    onBeforeBatch: (raw) => {
      if (raced) return;
      raced = true;
      raw.exec(`
        UPDATE books SET available = 0 WHERE sku = 'SOIL-002';
        INSERT INTO orders (code, customer_name, customer_phone, recipient_province, recipient_district, recipient_ward, recipient_address, payment_method, subtotal, shipping_fee, total, status)
        VALUES ('SS-RACE-01', 'An', '0912345678', 'TP.HCM', 'Q1', 'BN', '1 LL', 'cod', 68000, 20000, 88000, 'pending');
        INSERT INTO order_items (id, order_code, book_sku, title, price) VALUES ('oi-race', 'SS-RACE-01', 'SOIL-002', 'Trước ngày em đến', 68000);
      `);
    },
  });
  const rr = await call(race.env, 'PATCH', '/api/admin/books/SOIL-002', { available: true, price: 70000 });
  assert.equal(rr.res.status, 409);
  assert.equal(count(race.db, "SELECT available FROM books WHERE sku = 'SOIL-002'"), 0);
});

test('reviews, helpful, community, users lọc sách hidden=1 và /api/demo/reset nạp counter book=15', async () => {
  const { db, env } = setup();
  db.raw.exec(`
    UPDATE users SET public_shelf = 1 WHERE id = 'demo-minhanh';
    INSERT INTO user_favorites (user_id, book_sku) VALUES ('demo-minhanh', 'SOIL-001'), ('demo-minhanh', 'SOIL-002');
    INSERT INTO book_reviews (id, book_sku, user_id, rating, body, status)
    VALUES ('r-hid', 'SOIL-001', 'demo-minhanh', 5, 'Đánh giá sách sắp ẩn với đủ độ dài hợp lệ.', 'approved'),
           ('r-vis', 'SOIL-002', 'demo-minhanh', 4, 'Đánh giá sách còn hiện với đủ độ dài hợp lệ.', 'approved');
  `);
  await call(env, 'PATCH', '/api/admin/books/SOIL-001', { hidden: true });

  // Reviews: không tạo review cho sách ẩn & helpful cho sách ẩn -> 404
  const postRev = await call(env, 'POST', '/api/reviews', { bookSku: 'SOIL-001', rating: 5, body: 'Đánh giá thử nghiệm dài hơn hai mươi ký tự.' }, 'demo-ngocdiep');
  assert.equal(postRev.res.status, 404);
  const helpfulHid = await call(env, 'POST', '/api/reviews/r-hid/helpful', {}, 'demo-ngocdiep');
  assert.equal(helpfulHid.res.status, 404);

  // Community: không gắn sách ẩn, bài cũ gắn SOIL-001 không lộ book và mentionedBooks
  const postCom = await call(env, 'POST', '/api/community/posts', { type: 'cam-nhan', body: 'Bài viết thử nghiệm gắn sách bị ẩn đủ dài.', bookSku: 'SOIL-001' }, 'demo-minhanh');
  assert.equal(postCom.res.status, 400);
  const feed = await call(env, 'GET', '/api/community/posts', undefined, null);
  assert.equal(feed.json.posts.find((p) => p.id === 'p2').book, null);
  assert.ok(!feed.json.mentionedBooks.some((b) => b.sku === 'SOIL-001'));

  // Users: shelf & reviews lọc sách hidden=1 và stats.reviewCount chỉ đếm sách hiện
  const profile = await call(env, 'GET', '/api/users/minhanh', undefined, null);
  assert.equal(profile.res.status, 200);
  assert.deepEqual(profile.json.shelf.map((b) => b.sku), ['SOIL-002']);
  assert.deepEqual(profile.json.reviews.map((r) => r.bookSku), ['SOIL-002']);
  assert.equal(profile.json.user.stats.reviewCount, 1);

  // /api/demo/reset nạp lại counters('book') = 15
  await call(env, 'POST', '/api/admin/books', VALID);
  assert.equal(count(db, "SELECT seq FROM counters WHERE name = 'book'"), 16);
  const demoEnv = { ...env, ALLOW_DEMO_TOOLS: 'true' };
  const reset = await call(demoEnv, 'POST', '/api/demo/reset', {}, null);
  assert.equal(reset.res.status, 200);
  assert.equal(count(db, "SELECT seq FROM counters WHERE name = 'book'"), 15);
  assert.equal(count(db, 'SELECT COUNT(*) FROM books WHERE hidden = 0'), 15);
});