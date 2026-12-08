import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import app from '../worker/index.js';
import { signToken } from '../worker/lib/crypto.js';
import { transitionBuybackStatus } from '../worker/routes/buybacks.js';
import { moderateReview } from '../worker/routes/reviews.js';

const initSql = fs.readFileSync(new URL('../migrations/0001_init.sql', import.meta.url), 'utf8');
const seedSql = fs.readFileSync(new URL('../migrations/0002_seed.sql', import.meta.url), 'utf8');
const contactStatusSql = fs.readFileSync(new URL('../migrations/0003_contact_status.sql', import.meta.url), 'utf8');
const booksRealSql = fs.readFileSync(new URL('../migrations/0004_books_real_data.sql', import.meta.url), 'utf8');
const diemXanhV2Sql = fs.readFileSync(new URL('../migrations/0005_diem_xanh_v2.sql', import.meta.url), 'utf8');
const postHelpfulSql = fs.readFileSync(new URL('../migrations/0006_post_helpful_points.sql', import.meta.url), 'utf8');
const hiddenSql = fs.readFileSync(new URL('../migrations/0007_admin_books_hidden.sql', import.meta.url), 'utf8');
const SECRET = 'test-secret-buybacks-reviews-32-chars!';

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

const VALID_BUYBACK = (photos) => ({
  title: 'Tuổi thơ dữ dội',
  author: 'Phùng Quán',
  publisher: 'NXB Kim Đồng',
  year: '2018',
  isbn: '9786042100001',
  categories: ['Văn học Việt Nam'],
  quantity: 1,
  condition: 'Tốt',
  yellowing: 'Nhẹ',
  markings: 'Không',
  coverTear: 'Không',
  missingPages: 'Không',
  note: 'Gáy còn chắc',
  delivery: 'ship',
  photos,
});

const OWNER_PHOTOS = [
  '/api/media/buybacks/demo-minhanh/p1.jpg',
  '/api/media/buybacks/demo-minhanh/p2.jpg',
  '/api/media/buybacks/demo-minhanh/p3.png',
];

test('POST & GET /api/buybacks kiểm owner ảnh R2, chặn demo: khi ALLOW_DEMO_TOOLS=false, sinh mã TM-NNNN', async () => {
  const db = openTestDb();
  const prodEnv = { DB: db, SESSION_SECRET: SECRET, ALLOW_DEMO_TOOLS: 'false' };
  const devEnv = { DB: db, SESSION_SECRET: SECRET, ALLOW_DEMO_TOOLS: 'true' };
  const minhAnhCookie = await sessionCookieFor('demo-minhanh');
  const ngocDiepCookie = await sessionCookieFor('demo-ngocdiep');

  // 401 khi chưa đăng nhập
  const unauthRes = await app.request('/api/buybacks', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(VALID_BUYBACK(OWNER_PHOTOS)),
  }, prodEnv);
  assert.equal(unauthRes.status, 401);

  // Chặn ảnh của user khác
  const otherOwnerRes = await app.request('/api/buybacks', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: minhAnhCookie },
    body: JSON.stringify(VALID_BUYBACK([
      '/api/media/buybacks/demo-ngocdiep/p1.jpg',
      OWNER_PHOTOS[1],
      OWNER_PHOTOS[2],
    ])),
  }, prodEnv);
  assert.equal(otherOwnerRes.status, 400);

  // Chặn path traversal & demo: khi ALLOW_DEMO_TOOLS='false'
  const demoBlockedRes = await app.request('/api/buybacks', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: minhAnhCookie },
    body: JSON.stringify(VALID_BUYBACK(['demo:1', 'demo:2', 'demo:3'])),
  }, prodEnv);
  assert.equal(demoBlockedRes.status, 400);

  const traversalRes = await app.request('/api/buybacks', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: minhAnhCookie },
    body: JSON.stringify(VALID_BUYBACK([
      '/api/media/buybacks/demo-minhanh/../demo-ngocdiep/p1.jpg',
      OWNER_PHOTOS[1],
      OWNER_PHOTOS[2],
    ])),
  }, prodEnv);
  assert.equal(traversalRes.status, 400);

  // Tạo thành công với ảnh R2 đúng owner
  const okRes = await app.request('/api/buybacks', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: minhAnhCookie },
    body: JSON.stringify(VALID_BUYBACK(OWNER_PHOTOS)),
  }, prodEnv);
  assert.equal(okRes.status, 201);
  const okBody = await okRes.json();
  assert.equal(okBody.request.code, 'TM-0001');
  assert.equal(okBody.request.status, 'Mới gửi');
  assert.deepEqual(okBody.request.photos, OWNER_PHOTOS);

  // Tạo với demo: được phép khi ALLOW_DEMO_TOOLS='true' -> mã TM-0002
  const devRes = await app.request('/api/buybacks', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: minhAnhCookie },
    body: JSON.stringify(VALID_BUYBACK(['demo:a', 'demo:b', 'demo:c'])),
  }, devEnv);
  assert.equal(devRes.status, 201);
  assert.equal((await devRes.json()).request.code, 'TM-0002');

  // GET /api/buybacks chỉ trả yêu cầu của chính user (ORDER BY created_at DESC)
  const listRes = await app.request('/api/buybacks', { headers: { Cookie: minhAnhCookie } }, prodEnv);
  assert.equal(listRes.status, 200);
  const listBody = await listRes.json();
  assert.equal(listBody.requests.length, 2);
  assert.equal(listBody.requests[0].code, 'TM-0002');
  assert.equal(listBody.requests[1].code, 'TM-0001');

  const otherListRes = await app.request('/api/buybacks', { headers: { Cookie: ngocDiepCookie } }, prodEnv);
  assert.equal((await otherListRes.json()).requests.length, 0);
});

test('PATCH /api/buybacks/:id (403 user khác, accept/reject/cancel) & transitionBuybackStatus cộng Điểm Xanh đúng 1 lần', async () => {
  const db = openTestDb();
  const env = { DB: db, SESSION_SECRET: SECRET, ALLOW_DEMO_TOOLS: 'false' };
  const minhAnhCookie = await sessionCookieFor('demo-minhanh'); // 3000 điểm ban đầu
  const ngocDiepCookie = await sessionCookieFor('demo-ngocdiep');

  const createRes = await app.request('/api/buybacks', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: minhAnhCookie },
    body: JSON.stringify(VALID_BUYBACK(OWNER_PHOTOS)),
  }, env);
  const { request: created } = await createRes.json();

  // User khác PATCH -> 403
  const forbiddenRes = await app.request(`/api/buybacks/${created.id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Cookie: ngocDiepCookie },
    body: JSON.stringify({ action: 'cancel' }),
  }, env);
  assert.equal(forbiddenRes.status, 403);

  // Chưa báo giá không thể accept -> 400
  const earlyAccept = await app.request(`/api/buybacks/${created.id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Cookie: minhAnhCookie },
    body: JSON.stringify({ action: 'accept' }),
  }, env);
  assert.equal(earlyAccept.status, 400);

  // Chuyển sang Đang xem xét -> Đã báo giá (2500 điểm)
  await transitionBuybackStatus(db, created.id, 'Đang xem xét');
  await transitionBuybackStatus(db, created.id, 'Đã báo giá', { offerPoints: 2500 });

  // Chủ yêu cầu accept -> Đã chấp nhận
  const acceptRes = await app.request(`/api/buybacks/${created.id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Cookie: minhAnhCookie },
    body: JSON.stringify({ action: 'accept' }),
  }, env);
  assert.equal(acceptRes.status, 200);
  assert.equal((await acceptRes.json()).request.status, 'Đã chấp nhận');

  // Chuyển sang Đã nhận sách -> Hoàn tất (cộng 2500 điểm vào 3000 = 5500)
  await transitionBuybackStatus(db, created.id, 'Đã nhận sách');
  const doneReq = await transitionBuybackStatus(db, created.id, 'Hoàn tất', {}, '2026-12-06T00:00:00.000Z');
  assert.equal(doneReq.status, 'Hoàn tất');

  const userAfter = db.raw.prepare('SELECT points_balance FROM users WHERE id = ?').get('demo-minhanh');
  assert.equal(userAfter.points_balance, 5500);

  const tx = db.raw
    .prepare("SELECT delta, expires_at FROM point_transactions WHERE ref_type = 'buyback' AND ref_id = ?")
    .get(created.id);
  assert.equal(tx.delta, 2500);
  assert.equal(tx.expires_at, '2027-12-06T00:00:00.000Z');

  // Gọi lại Hoàn tất hoặc cancel sau Hoàn tất đều bị chặn
  await assert.rejects(() => transitionBuybackStatus(db, created.id, 'Hoàn tất'), { status: 409 });

  const cancelDone = await app.request(`/api/buybacks/${created.id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Cookie: minhAnhCookie },
    body: JSON.stringify({ action: 'cancel' }),
  }, env);
  assert.equal(cancelDone.status, 400);

  // Kể cả giả lập race/reset status về 'Đã nhận sách', idx_points_unique_grant vẫn chặn cộng trùng & rollback
  db.raw.prepare("UPDATE buyback_requests SET status = 'Đã nhận sách' WHERE id = ?").run(created.id);
  await assert.rejects(() => transitionBuybackStatus(db, created.id, 'Hoàn tất'), { status: 409 });
  const userStill = db.raw.prepare('SELECT points_balance FROM users WHERE id = ?').get('demo-minhanh');
  assert.equal(userStill.points_balance, 5500);

  // Yêu cầu thứ 2: kiểm reject và cancel
  const req2Res = await app.request('/api/buybacks', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: minhAnhCookie },
    body: JSON.stringify(VALID_BUYBACK(OWNER_PHOTOS)),
  }, env);
  const { request: req2 } = await req2Res.json();
  await transitionBuybackStatus(db, req2.id, 'Đang xem xét');
  await transitionBuybackStatus(db, req2.id, 'Đã báo giá', { offerPoints: 1500 });

  const rejectRes = await app.request(`/api/buybacks/${req2.id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Cookie: minhAnhCookie },
    body: JSON.stringify({ action: 'reject' }),
  }, env);
  assert.equal(rejectRes.status, 200);
  assert.equal((await rejectRes.json()).request.status, 'Từ chối');

  const req3Res = await app.request('/api/buybacks', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: minhAnhCookie },
    body: JSON.stringify(VALID_BUYBACK(OWNER_PHOTOS)),
  }, env);
  const { request: req3 } = await req3Res.json();
  const cancelRes = await app.request(`/api/buybacks/${req3.id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Cookie: minhAnhCookie },
    body: JSON.stringify({ action: 'cancel', cancelReason: 'Đổi ý' }),
  }, env);
  assert.equal(cancelRes.status, 200);
  const cancelled = (await cancelRes.json()).request;
  assert.equal(cancelled.status, 'Đã hủy');
  assert.equal(cancelled.cancelReason, 'Đổi ý');
});

test('POST /api/reviews kiểm độ dài, <=3 ảnh R2 đúng owner, verified_buyer theo sku đơn status=4, trùng 409, và moderateReview cộng 0/50/100/150 đúng 1 lần', async () => {
  const db = openTestDb();
  const env = { DB: db, SESSION_SECRET: SECRET, ALLOW_DEMO_TOOLS: 'false' };
  const minhAnhCookie = await sessionCookieFor('demo-minhanh'); // 3000 điểm
  const ngocDiepCookie = await sessionCookieFor('demo-ngocdiep'); // 0 điểm
  const baoNgocCookie = await sessionCookieFor('demo-baongoc'); // 0 điểm

  // Seed đơn hoàn tất (status=4 / 'completed') của demo-minhanh cho SOIL-001, và đơn pending cho SOIL-002
  db.raw.prepare(
    `INSERT INTO orders (code, user_id, customer_name, customer_phone, recipient_province, recipient_district, recipient_ward, recipient_address, payment_method, subtotal, shipping_fee, total, status)
     VALUES ('SS-DONE-01', 'demo-minhanh', 'Minh Anh', '0912345678', 'TP.HCM', 'Q1', 'Bến Nghé', '123 Lê Lợi', 'cod', 55000, 20000, 75000, '4'),
            ('SS-PEND-02', 'demo-minhanh', 'Minh Anh', '0912345678', 'TP.HCM', 'Q1', 'Bến Nghé', '123 Lê Lợi', 'cod', 60000, 20000, 80000, 'pending')`
  ).run();
  db.raw.prepare(
    `INSERT INTO order_items (id, order_code, book_sku, title, price)
     VALUES ('oi-1', 'SS-DONE-01', 'SOIL-001', 'Sách 1', 55000),
            ('oi-2', 'SS-PEND-02', 'SOIL-002', 'Sách 2', 60000)`
  ).run();

  // Nội dung < 20 ký tự -> 400
  const shortRes = await app.request('/api/reviews', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: minhAnhCookie },
    body: JSON.stringify({ bookSku: 'SOIL-001', rating: 5, body: 'Quá ngắn' }),
  }, env);
  assert.equal(shortRes.status, 400);

  // > 3 ảnh -> 400
  const tooManyImgRes = await app.request('/api/reviews', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: minhAnhCookie },
    body: JSON.stringify({
      bookSku: 'SOIL-001',
      rating: 5,
      body: 'Cuốn sách rất hay, giấy đẹp và nội dung sâu sắc.',
      images: [
        '/api/media/reviews/demo-minhanh/1.jpg',
        '/api/media/reviews/demo-minhanh/2.jpg',
        '/api/media/reviews/demo-minhanh/3.jpg',
        '/api/media/reviews/demo-minhanh/4.jpg',
      ],
    }),
  }, env);
  assert.equal(tooManyImgRes.status, 400);

  // Ảnh của user khác hoặc URL ngoài -> 400
  const foreignImgRes = await app.request('/api/reviews', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: minhAnhCookie },
    body: JSON.stringify({
      bookSku: 'SOIL-001',
      rating: 5,
      body: 'Cuốn sách rất hay, giấy đẹp và nội dung sâu sắc.',
      images: ['/api/media/reviews/demo-ngocdiep/1.jpg'],
    }),
  }, env);
  assert.equal(foreignImgRes.status, 400);

  // Sách không tồn tại -> 404
  const missingBookRes = await app.request('/api/reviews', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: minhAnhCookie },
    body: JSON.stringify({
      bookSku: 'SOIL-999',
      rating: 5,
      body: 'Cuốn sách rất hay, giấy đẹp và nội dung sâu sắc.',
    }),
  }, env);
  assert.equal(missingBookRes.status, 404);

  // 1. Review ngắn có ảnh từ verified buyer -> 201, helpfulCount=0, helpfulByMe=false -> duyệt +50 điểm
  const revWithImgRes = await app.request('/api/reviews', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: minhAnhCookie },
    body: JSON.stringify({
      bookSku: 'SOIL-001',
      rating: 5,
      body: 'Bản in sắc nét, đọc rất cuốn từ chương đầu tiên.',
      images: ['/api/media/reviews/demo-minhanh/r1.webp'],
    }),
  }, env);
  assert.equal(revWithImgRes.status, 201);
  const revWithImg = (await revWithImgRes.json()).review;
  assert.equal(revWithImg.status, 'pending');
  assert.equal(revWithImg.verifiedBuyer, true);
  assert.equal(revWithImg.helpfulCount, 0);
  assert.equal(revWithImg.helpfulByMe, false);

  // Đánh giá trùng (cùng book_sku + user_id) -> 409
  const dupRes = await app.request('/api/reviews', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: minhAnhCookie },
    body: JSON.stringify({
      bookSku: 'SOIL-001',
      rating: 4,
      body: 'Gửi lại đánh giá lần hai cho cùng cuốn sách này.',
    }),
  }, env);
  assert.equal(dupRes.status, 409);
  assert.equal((await dupRes.json()).error, 'Bạn đã đánh giá cuốn sách này rồi.');

  // 2. Review đúng mốc 600 ký tự không ảnh -> duyệt 0 điểm, KHÔNG ghi point_transactions
  const body600 = 'a'.repeat(600);
  const rev600Res = await app.request('/api/reviews', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: minhAnhCookie },
    body: JSON.stringify({ bookSku: 'SOIL-002', rating: 4, body: body600 }),
  }, env);
  assert.equal(rev600Res.status, 201);
  const rev600 = (await rev600Res.json()).review;
  assert.equal(rev600.verifiedBuyer, false);

  // 3. Review 601 ký tự không ảnh -> duyệt +100 điểm
  const body601 = 'b'.repeat(601);
  const rev601Res = await app.request('/api/reviews', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: ngocDiepCookie },
    body: JSON.stringify({ bookSku: 'SOIL-001', rating: 4, body: body601 }),
  }, env);
  assert.equal(rev601Res.status, 201);
  const rev601 = (await rev601Res.json()).review;

  // 4. Review 601 ký tự có ảnh -> duyệt +150 điểm
  const rev150Res = await app.request('/api/reviews', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: baoNgocCookie },
    body: JSON.stringify({
      bookSku: 'SOIL-003',
      rating: 5,
      body: body601,
      images: ['/api/media/reviews/demo-baongoc/r1.jpg'],
    }),
  }, env);
  assert.equal(rev150Res.status, 201);
  const rev150 = (await rev150Res.json()).review;

  // Duyệt cả 4 mức: 50 / 0 / 100 / 150
  const approved50 = await moderateReview(db, revWithImg.id, 'approved', '2026-12-06T00:00:00.000Z');
  assert.equal(approved50.status, 'approved');
  assert.equal(approved50.pointsAwarded, 50);
  assert.equal(approved50.helpfulCount, 0);
  assert.equal(db.raw.prepare('SELECT points_balance FROM users WHERE id = ?').get('demo-minhanh').points_balance, 3050);

  const txCountBeforeZero = db.raw.prepare('SELECT COUNT(*) AS n FROM point_transactions').get().n;
  const approved0 = await moderateReview(db, rev600.id, 'approved', '2026-12-06T00:00:00.000Z');
  assert.equal(approved0.pointsAwarded, 0);
  assert.equal(db.raw.prepare('SELECT points_balance FROM users WHERE id = ?').get('demo-minhanh').points_balance, 3050);
  assert.equal(db.raw.prepare('SELECT COUNT(*) AS n FROM point_transactions').get().n, txCountBeforeZero);

  const approved100 = await moderateReview(db, rev601.id, 'approved', '2026-12-06T00:00:00.000Z');
  assert.equal(approved100.pointsAwarded, 100);
  assert.equal(db.raw.prepare('SELECT points_balance FROM users WHERE id = ?').get('demo-ngocdiep').points_balance, 100);

  const approved150 = await moderateReview(db, rev150.id, 'approved', '2026-12-06T00:00:00.000Z');
  assert.equal(approved150.pointsAwarded, 150);
  assert.equal(db.raw.prepare('SELECT points_balance FROM users WHERE id = ?').get('demo-baongoc').points_balance, 150);

  // Chạy lại moderateReview bị chặn trùng (409), và kể cả ép status='pending' thì idx_points_unique_grant vẫn chặn
  await assert.rejects(() => moderateReview(db, revWithImg.id, 'approved'), { status: 409 });
  db.raw.prepare("UPDATE book_reviews SET status = 'pending' WHERE id = ?").run(revWithImg.id);
  await assert.rejects(() => moderateReview(db, revWithImg.id, 'approved'), { status: 409 });
  assert.equal(db.raw.prepare('SELECT points_balance FROM users WHERE id = ?').get('demo-minhanh').points_balance, 3050);
});

test('POST /api/reviews/:id/helpful kiểm 401, 404/409 chưa duyệt, 403 tự bấm, +5 điểm +12m, 409 trùng/race và GET /api/books/:slug', async () => {
  let barrierEnabled = false;
  let arrived = 0;
  let release;
  const bothReady = new Promise((resolve) => {
    release = resolve;
  });

  const db = openTestDb({
    async onBeforeBatch() {
      if (!barrierEnabled) return;
      arrived += 1;
      if (arrived === 2) release();
      await bothReady;
    },
  });
  const env = { DB: db, SESSION_SECRET: SECRET, ALLOW_DEMO_TOOLS: 'false' };
  db.raw
    .prepare("INSERT INTO users (id, email, role, name, display_name, username) VALUES ('admin-1', 'admin@soilsach.vn', 'admin', 'Admin', 'Admin', 'admin')")
    .run();

  const minhAnhCookie = await sessionCookieFor('demo-minhanh');
  const ngocDiepCookie = await sessionCookieFor('demo-ngocdiep');
  const baoNgocCookie = await sessionCookieFor('demo-baongoc');
  const adminCookie = await sessionCookieFor('admin-1');

  // Tạo 1 review pending của demo-minhanh
  const createRes = await app.request('/api/reviews', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: minhAnhCookie },
    body: JSON.stringify({
      bookSku: 'SOIL-001',
      rating: 5,
      body: 'Bản in sạch đẹp, giấy còn tốt và đóng gói kỹ càng.',
    }),
  }, env);
  assert.equal(createRes.status, 201);
  const revId = (await createRes.json()).review.id;

  // 401 khi chưa đăng nhập
  assert.equal((await app.request(`/api/reviews/${revId}/helpful`, { method: 'POST' }, env)).status, 401);

  // 404 khi review không tồn tại
  assert.equal(
    (await app.request('/api/reviews/non-existent/helpful', { method: 'POST', headers: { Cookie: ngocDiepCookie } }, env)).status,
    404
  );

  // Review đang pending: người ngoài -> 404; tác giả & admin -> 409
  assert.equal(
    (await app.request(`/api/reviews/${revId}/helpful`, { method: 'POST', headers: { Cookie: ngocDiepCookie } }, env)).status,
    404
  );
  assert.equal(
    (await app.request(`/api/reviews/${revId}/helpful`, { method: 'POST', headers: { Cookie: minhAnhCookie } }, env)).status,
    409
  );
  assert.equal(
    (await app.request(`/api/reviews/${revId}/helpful`, { method: 'POST', headers: { Cookie: adminCookie } }, env)).status,
    409
  );

  // Duyệt review -> status = 'approved'
  await moderateReview(db, revId, 'approved', '2026-12-06T00:00:00.000Z');

  // 403 khi tác giả tự bấm hữu ích cho bài của mình
  const selfVote = await app.request(`/api/reviews/${revId}/helpful`, {
    method: 'POST',
    headers: { Cookie: minhAnhCookie },
  }, env);
  assert.equal(selfVote.status, 403);

  // 200 khi ngocdiep bấm hữu ích -> +5 điểm, hạn +12 tháng, sync_markers('reviews') tăng
  const revVerBefore = db.raw.prepare("SELECT version FROM sync_markers WHERE scope = 'reviews'").get().version;
  const balBefore = db.raw.prepare("SELECT points_balance FROM users WHERE id = 'demo-minhanh'").get().points_balance;
  const vote1 = await app.request(`/api/reviews/${revId}/helpful`, {
    method: 'POST',
    headers: { Cookie: ngocDiepCookie },
  }, env);
  assert.equal(vote1.status, 200);
  assert.deepEqual(await vote1.json(), { helpful: true, helpfulCount: 1 });
  assert.equal(
    db.raw.prepare("SELECT points_balance FROM users WHERE id = 'demo-minhanh'").get().points_balance,
    balBefore + 5
  );
  assert.equal(
    db.raw.prepare("SELECT version FROM sync_markers WHERE scope = 'reviews'").get().version,
    revVerBefore + 1
  );

  const tx = db.raw
    .prepare("SELECT delta, expires_at, created_at FROM point_transactions WHERE ref_type = 'review_helpful' AND ref_id = ?")
    .get(`${revId}:demo-ngocdiep`);
  assert.equal(tx.delta, 5);
  const expectedExp = new Date(tx.created_at);
  expectedExp.setUTCMonth(expectedExp.getUTCMonth() + 12);
  assert.equal(tx.expires_at, expectedExp.toISOString());

  // 409 khi ngocdiep bấm lại lần 2
  const voteDup = await app.request(`/api/reviews/${revId}/helpful`, {
    method: 'POST',
    headers: { Cookie: ngocDiepCookie },
  }, env);
  assert.equal(voteDup.status, 409);

  // Concurrent double-click race từ baongoc -> 1 thắng (200), 1 thua (409), chỉ cộng +5 đúng 1 lần
  barrierEnabled = true;
  const [race1, race2] = await Promise.all([
    app.request(`/api/reviews/${revId}/helpful`, { method: 'POST', headers: { Cookie: baoNgocCookie } }, env),
    app.request(`/api/reviews/${revId}/helpful`, { method: 'POST', headers: { Cookie: baoNgocCookie } }, env),
  ]);
  barrierEnabled = false;
  const statuses = [race1.status, race2.status].sort((a, b) => a - b);
  assert.deepEqual(statuses, [200, 409]);
  assert.equal(
    db.raw.prepare("SELECT points_balance FROM users WHERE id = 'demo-minhanh'").get().points_balance,
    balBefore + 10
  );
  assert.equal(db.raw.prepare('SELECT helpful_count FROM book_reviews WHERE id = ?').get(revId).helpful_count, 2);

  // GET /api/books/:slug trả helpfulCount và helpfulByMe đúng theo từng người xem
  const anonBook = await (await app.request('/api/books/kieu-hanh-va-dinh-kien', {}, env)).json();
  assert.equal(anonBook.reviews[0].helpfulCount, 2);
  assert.equal(anonBook.reviews[0].helpfulByMe, false);

  const voterBook = await (
    await app.request('/api/books/kieu-hanh-va-dinh-kien', { headers: { Cookie: ngocDiepCookie } }, env)
  ).json();
  assert.equal(voterBook.reviews[0].helpfulCount, 2);
  assert.equal(voterBook.reviews[0].helpfulByMe, true);

  const authorBook = await (
    await app.request('/api/books/kieu-hanh-va-dinh-kien', { headers: { Cookie: minhAnhCookie } }, env)
  ).json();
  assert.equal(authorBook.reviews[0].helpfulCount, 2);
  assert.equal(authorBook.reviews[0].helpfulByMe, false);
});
