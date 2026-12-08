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
const SECRET = 'test-secret-t08-sync-admin-public-32!';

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

test('POST /api/contact kiểm 1 ô Email/SĐT, message >= 20, topic và sinh mã LH-0001', async () => {
  const db = openTestDb();
  const env = { DB: db, SESSION_SECRET: SECRET, ALLOW_DEMO_TOOLS: 'false' };
  const minhAnhCookie = await sessionCookieFor('demo-minhanh');

  // Sai SĐT/Email -> 400
  const badContact = await app.request('/api/contact', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: 'Nguyễn Văn A',
      contact: 'khong-hop-le',
      topic: 'Góp ý khác',
      message: 'Nội dung góp ý dài hơn hai mươi ký tự nhé.',
    }),
  }, env);
  assert.equal(badContact.status, 400);

  // Nội dung < 20 ký tự -> 400
  const shortMsg = await app.request('/api/contact', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: 'Nguyễn Văn A',
      contact: 'docgia@example.com',
      topic: 'Góp ý khác',
      message: 'Quá ngắn',
    }),
  }, env);
  assert.equal(shortMsg.status, 400);

  // Khách vãng lai gửi email hợp lệ -> 201 LH-0001
  const okEmail = await app.request('/api/contact', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: 'Nguyễn Văn A',
      contact: 'DocGia@Example.com',
      topic: 'Góp ý khác',
      message: 'Mình muốn góp ý thêm nhiều đầu sách văn học Việt Nam hơn.',
    }),
  }, env);
  assert.equal(okEmail.status, 201);
  const body1 = await okEmail.json();
  assert.equal(body1.id, 'LH-0001');
  assert.equal(body1.demo, undefined);
  assert.equal(body1.message, 'Soil Sách đã ghi nhận yêu cầu của bạn.');

  // Thành viên gửi SĐT + chủ đề Đơn hàng + orderCode -> 201 LH-0002
  const okPhone = await app.request('/api/contact', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: minhAnhCookie },
    body: JSON.stringify({
      name: 'Minh Anh',
      contact: '+84 912.345.678',
      topic: 'Đơn hàng',
      orderCode: 'SS-20261205-001',
      message: 'Nhờ Soil Sách kiểm tra giúp mình trạng thái đơn hàng này.',
    }),
  }, env);
  assert.equal(okPhone.status, 201);
  assert.equal((await okPhone.json()).id, 'LH-0002');

  const saved = db.raw.prepare("SELECT * FROM contact_messages WHERE id = 'LH-0002'").get();
  assert.equal(saved.user_id, 'demo-minhanh');
  assert.equal(saved.contact, '0912345678');
  assert.equal(saved.order_code, 'SS-20261205-001');
  assert.equal(saved.status, 'new');
});

test('GET /api/users/:username ẩn PII, kiểm shelf công khai/riêng tư, 3 số liệu và 404', async () => {
  const db = openTestDb();
  const env = { DB: db, SESSION_SECRET: SECRET, ALLOW_DEMO_TOOLS: 'false' };

  // Đặt SĐT, địa chỉ, google_sub nhạy cảm cho demo-minhanh để kiểm chắc chắn không rò rỉ
  db.raw
    .prepare(
      `UPDATE users
       SET phone = '0912345678',
           google_sub = 'google-sub-secret-123',
           addresses_json = '[{"name":"Minh Anh","address":"99 Bí Mật"}]',
           bio = 'Thích đọc sách cũ.',
           fav_categories_json = '["Tình cảm"]'
       WHERE id = 'demo-minhanh'`
    )
    .run();

  // Lưu yêu thích SOIL-001, thêm 1 bài hidden + 1 bài pending, 1 đơn completed (2 cuốn), 1 đơn pending (1 cuốn), 1 review approved + 1 pending
  db.raw.prepare("INSERT INTO user_favorites (user_id, book_sku) VALUES ('demo-minhanh', 'SOIL-001')").run();
  db.raw
    .prepare(
      `INSERT INTO community_posts (id, user_id, type, title, body, status)
       VALUES ('p-priv', 'demo-minhanh', 'cam-nhan', '', 'Bài viết đang bị ẩn không được hiện ở hồ sơ công khai.', 'hidden'),
              ('p-pend', 'demo-minhanh', 'cam-nhan', '', 'Bài viết đang chờ duyệt không được hiện ở hồ sơ công khai.', 'pending')`
    )
    .run();
  db.raw
    .prepare(
      `INSERT INTO orders (code, user_id, customer_name, customer_phone, recipient_province, recipient_district, recipient_ward, recipient_address, payment_method, subtotal, shipping_fee, total, status)
       VALUES ('SS-DONE-U1', 'demo-minhanh', 'Minh Anh', '0912345678', 'TP.HCM', 'Q1', 'Bến Nghé', '99 Bí Mật', 'cod', 123000, 25000, 148000, 'completed'),
              ('SS-PEND-U2', 'demo-minhanh', 'Minh Anh', '0912345678', 'TP.HCM', 'Q1', 'Bến Nghé', '99 Bí Mật', 'cod', 45000, 25000, 70000, 'pending')`
    )
    .run();
  db.raw
    .prepare(
      `INSERT INTO order_items (id, order_code, book_sku, title, price)
       VALUES ('oi-u1', 'SS-DONE-U1', 'SOIL-001', 'Kiêu hãnh và định kiến', 55000),
              ('oi-u2', 'SS-DONE-U1', 'SOIL-002', 'Trước ngày em đến', 68000),
              ('oi-u3', 'SS-PEND-U2', 'SOIL-006', 'Em sẽ đến cùng cơn mưa', 45000)`
    )
    .run();
  db.raw
    .prepare(
      `INSERT INTO book_reviews (id, book_sku, user_id, rating, body, status, verified_buyer, helpful_count)
       VALUES ('rev-ok', 'SOIL-001', 'demo-minhanh', 5, 'Sách đẹp, giấy hơi ngả màu nhẹ đúng như mô tả.', 'approved', 1, 3),
              ('rev-pend', 'SOIL-002', 'demo-minhanh', 4, 'Đánh giá này đang chờ duyệt nên chưa hiện công khai.', 'pending', 1, 0)`
    )
    .run();

  // 404 cho username không tồn tại
  const notFoundRes = await app.request('/api/users/khong_ton_tai', {}, env);
  assert.equal(notFoundRes.status, 404);

  // Khi public_shelf = 0 -> shelf === null, ẩn PII
  const privRes = await app.request('/api/users/minhanh', {}, env);
  assert.equal(privRes.status, 200);
  const privBody = await privRes.json();
  assert.equal(privBody.user.username, 'minhanh');
  assert.equal(privBody.user.publicShelf, false);
  assert.equal(privBody.user.hasCompletedOrder, true);
  assert.deepEqual(privBody.user.stats, {
    reviewCount: 1,
    postCount: 1, // chỉ p2 published, không tính p-priv hidden
    purchasedBooksCount: 2, // chỉ 2 cuốn trong đơn completed
  });
  assert.equal(privBody.posts.length, 1);
  assert.equal(privBody.posts[0].id, 'p2');
  assert.equal(privBody.reviews.length, 1);
  assert.equal(privBody.reviews[0].bookSlug, 'kieu-hanh-va-dinh-kien');
  assert.equal(privBody.reviews[0].helpfulCount, 3);
  assert.equal(privBody.shelf, null);

  // Kiểm tra tuyệt đối không lộ PII
  for (const field of ['email', 'phone', 'addresses', 'pointsBalance', 'googleSub']) {
    assert.equal(privBody.user[field], undefined);
  }
  const serialized = JSON.stringify(privBody);
  assert.equal(serialized.includes('minhanh@demo.soilsach'), false);
  assert.equal(serialized.includes('0912345678'), false);
  assert.equal(serialized.includes('99 Bí Mật'), false);
  assert.equal(serialized.includes('google-sub-secret-123'), false);

  // Bật public_shelf = 1 -> shelf trả sách yêu thích
  db.raw.prepare("UPDATE users SET public_shelf = 1 WHERE id = 'demo-minhanh'").run();
  const pubRes = await app.request('/api/users/minhanh', {}, env);
  assert.equal(pubRes.status, 200);
  const pubBody = await pubRes.json();
  assert.equal(pubBody.user.publicShelf, true);
  assert.equal(pubBody.shelf.length, 1);
  assert.equal(pubBody.shelf[0].sku, 'SOIL-001');
});

test('GET /api/sync trả ETag, 304 khi If-None-Match khớp và 200 ETag mới khi marker tăng', async () => {
  const db = openTestDb();
  const env = { DB: db, SESSION_SECRET: SECRET, ALLOW_DEMO_TOOLS: 'false' };

  const res1 = await app.request('/api/sync', {}, env);
  assert.equal(res1.status, 200);
  assert.equal(res1.headers.get('cache-control'), 'no-store');
  const etag1 = res1.headers.get('etag');
  assert.ok(etag1);
  const data1 = await res1.json();
  assert.deepEqual(data1.versions, { books: 2, buybacks: 1, community: 1, orders: 1, reviews: 1 });
  assert.ok(data1.updatedAt);

  // If-None-Match khớp -> 304 Not Modified, body rỗng
  const res304 = await app.request('/api/sync', { headers: { 'If-None-Match': etag1 } }, env);
  assert.equal(res304.status, 304);
  assert.equal(res304.headers.get('cache-control'), 'no-store');
  assert.equal(await res304.text(), '');

  // Tăng version sync_markers -> 200 với ETag mới
  db.raw.prepare("UPDATE sync_markers SET version = version + 1 WHERE scope = 'books'").run();
  const res2 = await app.request('/api/sync', { headers: { 'If-None-Match': etag1 } }, env);
  assert.equal(res2.status, 200);
  const etag2 = res2.headers.get('etag');
  assert.notEqual(etag2, etag1);
  assert.equal((await res2.json()).versions.books, 3);
});

test('/api/admin/* chặn 401/403 với khách và user thường; admin duyệt đơn, thu mua, review, ẩn bài, liên hệ', async () => {
  const db = openTestDb();
  const env = { DB: db, SESSION_SECRET: SECRET, ALLOW_DEMO_TOOLS: 'false' };

  db.raw
    .prepare("INSERT INTO users (id, email, role, name, display_name, username) VALUES ('admin-1', 'admin@soilsach.vn', 'admin', 'Admin', 'Admin', 'admin')")
    .run();
  db.raw
    .prepare(
      `INSERT INTO orders (code, user_id, customer_name, customer_phone, recipient_province, recipient_district, recipient_ward, recipient_address, payment_method, payment_confirmed, subtotal, shipping_fee, total, status)
       VALUES ('SS-ADM-01', 'demo-minhanh', 'Minh Anh', '0912345678', 'TP.HCM', 'Q1', 'Bến Nghé', '123 Lê Lợi', 'vietqr', 0, 55000, 25000, 80000, 'pending')`
    )
    .run();
  db.raw
    .prepare(
      `INSERT INTO buyback_requests (id, code, user_id, title, author, categories_json, quantity, condition, delivery, status)
       VALUES ('bb-1', 'TM-0001', 'demo-minhanh', 'Nhà giả kim', 'Paulo Coelho', '["Giả tưởng"]', 1, 'Tốt', 'ship', 'Đang xem xét')`
    )
    .run();
  db.raw
    .prepare(
      `INSERT INTO book_reviews (id, book_sku, user_id, rating, body, images_json, status, verified_buyer)
       VALUES ('rev-adm-1', 'SOIL-001', 'demo-minhanh', 5, 'Đánh giá hay lắm, sách còn rất mới và đọc rất cuốn.', '["/api/media/reviews/demo-minhanh/1.jpg"]', 'pending', 1)`
    )
    .run();
  db.raw
    .prepare(
      `INSERT INTO contact_messages (id, user_id, name, contact, topic, message, status)
       VALUES ('LH-0001', 'demo-minhanh', 'Minh Anh', '0912345678', 'Đơn hàng', 'Nhờ kiểm tra giúp mình đơn hàng mới đặt nhé.', 'new')`
    )
    .run();

  const userCookie = await sessionCookieFor('demo-minhanh');
  const adminCookie = await sessionCookieFor('admin-1');

  // 401 khi chưa đăng nhập & 403 khi user thường gọi
  const endpoints = [
    ['POST', '/api/admin/orders/SS-ADM-01/status', { status: 1 }],
    ['POST', '/api/admin/buybacks/bb-1/status', { status: 'Đã báo giá', offerPoints: 2000 }],
    ['POST', '/api/admin/reviews/rev-adm-1/moderate', { decision: 'approved' }],
    ['POST', '/api/admin/community/posts/p2/moderate', { status: 'hidden' }],
    ['GET', '/api/admin/contact', null],
    ['PATCH', '/api/admin/contact/LH-0001', { status: 'resolved' }],
  ];

  for (const [method, path, body] of endpoints) {
    const init = (cookie) => ({
      method,
      headers: {
        ...(body ? { 'Content-Type': 'application/json' } : {}),
        ...(cookie ? { Cookie: cookie } : {}),
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    assert.equal((await app.request(path, init(null), env)).status, 401);
    assert.equal((await app.request(path, init(userCookie), env)).status, 403);
  }

  // Admin cập nhật đơn (status=4, paymentConfirmed=true)
  const ordRes = await app.request('/api/admin/orders/SS-ADM-01/status', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
    body: JSON.stringify({ status: 4, paymentConfirmed: true }),
  }, env);
  assert.equal(ordRes.status, 200);
  const ordJson = await ordRes.json();
  assert.equal(ordJson.order.status, 4);
  assert.equal(ordJson.order.statusKey, 'completed');
  assert.equal(ordJson.order.paymentConfirmed, true);

  // Admin báo giá thu mua (gọi chung transitionBuybackStatus)
  const bbRes = await app.request('/api/admin/buybacks/bb-1/status', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
    body: JSON.stringify({ status: 'Đã báo giá', offerPoints: 2500 }),
  }, env);
  assert.equal(bbRes.status, 200);
  assert.equal((await bbRes.json()).request.offerPoints, 2500);

  // Admin duyệt review có ảnh -> +50 Điểm Xanh (3000 -> 3050)
  const revRes = await app.request('/api/admin/reviews/rev-adm-1/moderate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
    body: JSON.stringify({ decision: 'approved' }),
  }, env);
  assert.equal(revRes.status, 200);
  assert.equal((await revRes.json()).review.pointsAwarded, 50);
  assert.equal(db.raw.prepare("SELECT points_balance FROM users WHERE id = 'demo-minhanh'").get().points_balance, 3050);

  // Admin ẩn bài p2 & ghim p3
  const postRes = await app.request('/api/admin/community/posts/p2/moderate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
    body: JSON.stringify({ status: 'hidden', pinned: 0 }),
  }, env);
  assert.equal(postRes.status, 200);
  assert.equal((await postRes.json()).post.status, 'hidden');

  // Admin xem & xử lý liên hệ
  const ctList = await app.request('/api/admin/contact', { headers: { Cookie: adminCookie } }, env);
  assert.equal(ctList.status, 200);
  assert.equal((await ctList.json()).messages.length, 1);

  const ctPatch = await app.request('/api/admin/contact/LH-0001', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
    body: JSON.stringify({ status: 'resolved' }),
  }, env);
  assert.equal(ctPatch.status, 200);
  assert.equal((await ctPatch.json()).contact.status, 'resolved');
});

test('Admin hủy đơn hoàn sách available=1, hoàn Điểm Xanh + ghi point_transactions và chặn đổi từ cancelled', async () => {
  const db = openTestDb();
  const env = { DB: db, SESSION_SECRET: SECRET, ALLOW_DEMO_TOOLS: 'false' };

  db.raw
    .prepare("INSERT INTO users (id, email, role, name, display_name, username) VALUES ('admin-1', 'admin@soilsach.vn', 'admin', 'Admin', 'Admin', 'admin')")
    .run();

  const userCookie = await sessionCookieFor('demo-minhanh');
  const adminCookie = await sessionCookieFor('admin-1');

  // Đặt đơn thật dùng 1000 Điểm Xanh cho SOIL-001 -> available=0, points_balance 3000 -> 2000
  const createRes = await app.request('/api/orders', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: userCookie },
    body: JSON.stringify({
      skus: ['SOIL-001'],
      agreed: true,
      payment: 'cod',
      pointsUsed: 1000,
      recipient: {
        name: 'Minh Anh',
        phone: '0912345678',
        province: 'TP.HCM',
        district: 'Q1',
        ward: 'Bến Nghé',
        address: '123 Lê Lợi',
      },
    }),
  }, env);
  assert.equal(createRes.status, 201);
  const orderCode = (await createRes.json()).order.code;
  assert.equal(db.raw.prepare("SELECT available FROM books WHERE sku = 'SOIL-001'").get().available, 0);
  assert.equal(db.raw.prepare("SELECT points_balance FROM users WHERE id = 'demo-minhanh'").get().points_balance, 2000);

  const booksVerBefore = db.raw.prepare("SELECT version FROM sync_markers WHERE scope = 'books'").get().version;

  // Admin hủy đơn (status = 5 / cancelled) -> hoàn sách + hoàn 1000 điểm + ghi point_transactions
  const cancelRes = await app.request(`/api/admin/orders/${orderCode}/status`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
    body: JSON.stringify({ status: 5, cancelReason: 'Khách yêu cầu hủy' }),
  }, env);
  assert.equal(cancelRes.status, 200);
  const cancelJson = await cancelRes.json();
  assert.equal(cancelJson.order.statusKey, 'cancelled');
  assert.equal(cancelJson.order.cancelReason, 'Khách yêu cầu hủy');

  assert.equal(db.raw.prepare("SELECT available FROM books WHERE sku = 'SOIL-001'").get().available, 1);
  assert.equal(db.raw.prepare("SELECT points_balance FROM users WHERE id = 'demo-minhanh'").get().points_balance, 3000);
  assert.equal(db.raw.prepare("SELECT version FROM sync_markers WHERE scope = 'books'").get().version, booksVerBefore + 1);

  const refundTx = db.raw
    .prepare("SELECT delta, ref_type, ref_id FROM point_transactions WHERE user_id = 'demo-minhanh' AND ref_type = 'admin' AND ref_id = ?")
    .get(orderCode);
  assert.deepEqual({ ...refundTx }, { delta: 1000, ref_type: 'admin', ref_id: orderCode });

  // Thử chuyển lại từ cancelled sang pending -> bị từ chối 409
  const reopenRes = await app.request(`/api/admin/orders/${orderCode}/status`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
    body: JSON.stringify({ status: 'pending' }),
  }, env);
  assert.equal(reopenRes.status, 409);

  // Gửi lại cancelled không làm hoàn điểm lần 2
  const repeatCancel = await app.request(`/api/admin/orders/${orderCode}/status`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
    body: JSON.stringify({ status: 5, cancelReason: 'Cập nhật lý do' }),
  }, env);
  assert.equal(repeatCancel.status, 200);
  assert.equal(db.raw.prepare("SELECT points_balance FROM users WHERE id = 'demo-minhanh'").get().points_balance, 3000);
});

test('/api/demo/* chặn 403 khi ALLOW_DEMO_TOOLS="false" và chạy đủ flow + reset khi "true"', async () => {
  const db = openTestDb();
  const prodEnv = { DB: db, SESSION_SECRET: SECRET, ALLOW_DEMO_TOOLS: 'false' };
  const devEnv = { DB: db, SESSION_SECRET: SECRET, ALLOW_DEMO_TOOLS: 'true' };

  db.raw
    .prepare(
      `INSERT INTO orders (code, user_id, customer_name, customer_phone, recipient_province, recipient_district, recipient_ward, recipient_address, payment_method, payment_confirmed, subtotal, shipping_fee, total, status)
       VALUES ('SS-DEMO-01', 'demo-minhanh', 'Minh Anh', '0912345678', 'TP.HCM', 'Q1', 'Bến Nghé', '123 Lê Lợi', 'vietqr', 0, 55000, 25000, 80000, 'pending')`
    )
    .run();
  db.raw
    .prepare(
      `INSERT INTO buyback_requests (id, code, user_id, title, author, categories_json, quantity, condition, delivery, status)
       VALUES ('bb-demo-1', 'TM-0001', 'demo-minhanh', 'Dám bị ghét', 'Kishimi Ichiro', '["Kỹ năng sống"]', 1, 'Tốt', 'ship', 'Mới gửi')`
    )
    .run();
  db.raw
    .prepare(
      `INSERT INTO book_reviews (id, book_sku, user_id, rating, body, images_json, status)
       VALUES ('rev-demo-1', 'SOIL-001', 'demo-minhanh', 5, 'Sách đóng gói cẩn thận, đọc rất hay và bổ ích.', '["/api/media/reviews/demo-minhanh/1.jpg"]', 'pending')`
    )
    .run();
  db.raw
    .prepare(
      `INSERT INTO book_reviews (id, book_sku, user_id, rating, body, status)
       VALUES ('rev-demo-approved', 'SOIL-002', 'demo-minhanh', 5, 'Đánh giá đã duyệt để kiểm reset xóa review_helpful.', 'approved')`
    )
    .run();
  db.raw
    .prepare("INSERT INTO review_helpful (review_id, user_id) VALUES ('rev-demo-approved', 'demo-ngocdiep')")
    .run();
  db.raw.prepare("UPDATE books SET available = 0 WHERE sku = 'SOIL-001'").run();

  // Production env -> 403 tất cả /api/demo/*
  for (const path of [
    '/api/demo/orders/SS-DEMO-01/advance',
    '/api/demo/buybacks/bb-demo-1/advance',
    '/api/demo/reviews/rev-demo-1/approve',
    '/api/demo/reset',
  ]) {
    const res = await app.request(path, { method: 'POST' }, prodEnv);
    assert.equal(res.status, 403);
  }

  // Dev env -> advance đơn (xác nhận thanh toán -> 1 -> 2 -> 3 -> 4 -> 409)
  const confirmPay = await app.request('/api/demo/orders/SS-DEMO-01/advance', { method: 'POST' }, devEnv);
  assert.equal(confirmPay.status, 200);
  assert.equal((await confirmPay.json()).order.paymentConfirmed, true);

  for (const expectedStep of [1, 2, 3, 4]) {
    const r = await app.request('/api/demo/orders/SS-DEMO-01/advance', { method: 'POST' }, devEnv);
    assert.equal(r.status, 200);
    assert.equal((await r.json()).order.status, expectedStep);
  }
  const doneOrder = await app.request('/api/demo/orders/SS-DEMO-01/advance', { method: 'POST' }, devEnv);
  assert.equal(doneOrder.status, 409);

  // Dev env -> advance buyback (Mới gửi -> Đang xem xét -> Đã báo giá mặc định 2000 điểm)
  const bbStep1 = await app.request('/api/demo/buybacks/bb-demo-1/advance', { method: 'POST' }, devEnv);
  assert.equal(bbStep1.status, 200);
  assert.equal((await bbStep1.json()).request.status, 'Đang xem xét');

  const bbStep2 = await app.request('/api/demo/buybacks/bb-demo-1/advance', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({}),
  }, devEnv);
  assert.equal(bbStep2.status, 200);
  assert.equal((await bbStep2.json()).request.offerPoints, 2000);

  // Dev env -> approve review có ảnh -> +50 điểm (3000 -> 3050)
  const revApprove = await app.request('/api/demo/reviews/rev-demo-1/approve', { method: 'POST' }, devEnv);
  assert.equal(revApprove.status, 200);
  assert.equal(db.raw.prepare("SELECT points_balance FROM users WHERE id = 'demo-minhanh'").get().points_balance, 3050);

  // Dev env -> reset dữ liệu về seed ban đầu (3000 điểm, xóa sạch review_helpful) và tăng sync_markers
  const beforeSync = db.raw.prepare("SELECT version FROM sync_markers WHERE scope = 'books'").get().version;
  const resetRes = await app.request('/api/demo/reset', { method: 'POST' }, devEnv);
  assert.equal(resetRes.status, 200);

  assert.equal(db.raw.prepare('SELECT COUNT(*) AS n FROM books').get().n, 15);
  assert.equal(db.raw.prepare("SELECT available FROM books WHERE sku = 'SOIL-001'").get().available, 1);
  assert.equal(db.raw.prepare("SELECT available FROM books WHERE sku = 'SOIL-013'").get().available, 0);
  assert.equal(db.raw.prepare('SELECT COUNT(*) AS n FROM users').get().n, 4);
  assert.equal(db.raw.prepare("SELECT points_balance FROM users WHERE id = 'demo-minhanh'").get().points_balance, 3000);
  assert.equal(db.raw.prepare("SELECT delta FROM point_transactions WHERE id = 'pt-demo-minhanh-init'").get().delta, 3000);
  assert.equal(db.raw.prepare('SELECT COUNT(*) AS n FROM orders').get().n, 0);
  assert.equal(db.raw.prepare('SELECT COUNT(*) AS n FROM buyback_requests').get().n, 0);
  assert.equal(db.raw.prepare('SELECT COUNT(*) AS n FROM review_helpful').get().n, 0);
  assert.equal(db.raw.prepare('SELECT COUNT(*) AS n FROM book_reviews').get().n, 0);
  assert.equal(db.raw.prepare('SELECT COUNT(*) AS n FROM community_posts').get().n, 5);
  assert.equal(db.raw.prepare('SELECT COUNT(*) AS n FROM community_comments').get().n, 12);
  assert.equal(db.raw.prepare('SELECT COUNT(*) AS n FROM post_likes').get().n, 7);
  assert.equal(db.raw.prepare('SELECT COUNT(*) AS n FROM comment_likes').get().n, 5);
  assert.equal(db.raw.prepare("SELECT version FROM sync_markers WHERE scope = 'books'").get().version, beforeSync + 1);
});
