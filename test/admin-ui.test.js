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
const SECRET = 'test-secret-t10-admin-ui-32-chars!';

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
          if (args.length > 100) {
            throw new Error(`D1_ERROR: too many SQL variables (${args.length})`);
          }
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

test('GET /api/admin/{orders,buybacks,reviews,community/posts} chặn 401/403 và kiểm lọc + sắp xếp cho admin', async () => {
  const db = openTestDb();
  const env = { DB: db, SESSION_SECRET: SECRET, ALLOW_DEMO_TOOLS: 'false' };

  db.raw
    .prepare("INSERT INTO users (id, email, role, name, display_name, username) VALUES ('admin-1', 'admin@soilsach.vn', 'admin', 'Admin', 'Admin', 'admin')")
    .run();
  db.raw
    .prepare("UPDATE users SET phone = '0912345678' WHERE id = 'demo-minhanh'")
    .run();

  // Đơn hàng mẫu (1 pending, 1 completed)
  db.raw
    .prepare(
      `INSERT INTO orders (code, user_id, customer_name, customer_phone, customer_email, recipient_province, recipient_district, recipient_ward, recipient_address, payment_method, payment_confirmed, subtotal, shipping_fee, total, status, created_at)
       VALUES ('SS-LIST-01', 'demo-minhanh', 'Minh Anh', '0912345678', 'minhanh@demo.soilsach', 'TP.HCM', 'Q1', 'Bến Nghé', '123 Lê Lợi', 'vietqr', 0, 55000, 25000, 80000, 'pending', '2026-12-01T10:00:00Z'),
              ('SS-LIST-02', 'demo-ngocdiep', 'Ngọc Diệp', '0987654321', '', 'Hà Nội', 'Ba Đình', 'Kim Mã', '45 Kim Mã', 'cod', 1, 68000, 25000, 93000, 'completed', '2026-12-02T10:00:00Z')`
    )
    .run();
  db.raw
    .prepare(
      `INSERT INTO order_items (id, order_code, book_sku, title, price)
       VALUES ('oi-l1', 'SS-LIST-01', 'SOIL-001', 'Kiêu hãnh và định kiến', 55000),
              ('oi-l2', 'SS-LIST-02', 'SOIL-002', 'Trước ngày em đến', 68000)`
    )
    .run();

  // Thu mua mẫu
  db.raw
    .prepare(
      `INSERT INTO buyback_requests (id, code, user_id, title, author, categories_json, quantity, condition, photos_json, delivery, status, created_at)
       VALUES ('bb-l1', 'TM-0001', 'demo-minhanh', 'Nhà giả kim', 'Paulo Coelho', '["Giả tưởng"]', 1, 'Tốt', '["/api/media/buybacks/demo-minhanh/1.jpg"]', 'ship', 'Mới gửi', '2026-12-01T10:00:00Z'),
              ('bb-l2', 'TM-0002', 'demo-ngocdiep', 'Dám bị ghét', 'Kishimi Ichiro', '["Kỹ năng sống"]', 2, 'Như mới', '[]', 'meetup', 'Đang xem xét', '2026-12-02T10:00:00Z')`
    )
    .run();

  // Đánh giá mẫu: approved mới hơn pending để kiểm pending luôn xếp lên đầu
  db.raw
    .prepare(
      `INSERT INTO book_reviews (id, book_sku, user_id, rating, body, images_json, status, verified_buyer, points_awarded, created_at)
       VALUES ('rev-old-pend', 'SOIL-001', 'demo-minhanh', 5, 'Đánh giá pending cũ hơn nhưng phải nằm trên cùng.', '["/api/media/reviews/demo-minhanh/1.jpg"]', 'pending', 1, 0, '2026-12-01T09:00:00Z'),
              ('rev-new-appr', 'SOIL-002', 'demo-ngocdiep', 4, 'Đánh giá approved mới hơn nhưng xếp sau pending.', '[]', 'approved', 0, 2, '2026-12-03T09:00:00Z')`
    )
    .run();

  // Bài cộng đồng hidden & pending để kiểm admin thấy và xếp pending lên đầu
  db.raw
    .prepare(
      `INSERT INTO community_posts (id, user_id, type, title, body, status, pinned, created_at)
       VALUES ('p-hidden', 'demo-minhanh', 'cam-nhan', '', 'Bài đăng đang ở trạng thái ẩn để kiểm tra bộ lọc admin.', 'hidden', 0, '2026-12-04T09:00:00Z'),
              ('p-pending', 'demo-minhanh', 'cam-nhan', '', 'Bài đăng đang chờ duyệt cũ hơn nhưng phải xếp lên đầu hàng chờ.', 'pending', 0, '2026-11-01T09:00:00Z')`
    )
    .run();

  const userCookie = await sessionCookieFor('demo-minhanh');
  const adminCookie = await sessionCookieFor('admin-1');

  for (const path of [
    '/api/admin/orders',
    '/api/admin/buybacks',
    '/api/admin/reviews',
    '/api/admin/community/posts',
  ]) {
    assert.equal((await app.request(path, {}, env)).status, 401);
    assert.equal((await app.request(path, { headers: { Cookie: userCookie } }, env)).status, 403);
    assert.equal(
      (await app.request(`${path}?status=khong_hop_le`, { headers: { Cookie: adminCookie } }, env)).status,
      400
    );
  }

  // 1. Orders
  const ordAll = await app.request('/api/admin/orders', { headers: { Cookie: adminCookie } }, env);
  assert.equal(ordAll.status, 200);
  const ordAllJson = await ordAll.json();
  assert.equal(ordAllJson.orders.length, 2);
  assert.equal(ordAllJson.orders[0].code, 'SS-LIST-02');
  assert.equal(ordAllJson.orders[1].recipient.address, '123 Lê Lợi');
  assert.equal(ordAllJson.orders[1].items[0].sku, 'SOIL-001');

  const ordFilt = await app.request('/api/admin/orders?status=0', { headers: { Cookie: adminCookie } }, env);
  assert.equal(ordFilt.status, 200);
  const ordFiltJson = await ordFilt.json();
  assert.equal(ordFiltJson.orders.length, 1);
  assert.equal(ordFiltJson.orders[0].code, 'SS-LIST-01');

  // 2. Buybacks (kèm seller)
  const bbAll = await app.request('/api/admin/buybacks', { headers: { Cookie: adminCookie } }, env);
  assert.equal(bbAll.status, 200);
  const bbAllJson = await bbAll.json();
  assert.equal(bbAllJson.requests.length, 2);
  const bb1 = bbAllJson.requests.find((r) => r.code === 'TM-0001');
  assert.deepEqual(bb1.seller, {
    id: 'demo-minhanh',
    displayName: 'Minh Anh',
    username: 'minhanh',
    email: 'minhanh@demo.soilsach',
    phone: '0912345678',
  });

  const bbFilt = await app.request(
    `/api/admin/buybacks?status=${encodeURIComponent('Đang xem xét')}`,
    { headers: { Cookie: adminCookie } },
    env
  );
  assert.equal(bbFilt.status, 200);
  const bbFiltJson = await bbFilt.json();
  assert.equal(bbFiltJson.requests.length, 1);
  assert.equal(bbFiltJson.requests[0].code, 'TM-0002');

  // 3. Reviews (pending lên đầu)
  const revAll = await app.request('/api/admin/reviews', { headers: { Cookie: adminCookie } }, env);
  assert.equal(revAll.status, 200);
  const revAllJson = await revAll.json();
  assert.equal(revAllJson.reviews.length, 2);
  assert.equal(revAllJson.reviews[0].id, 'rev-old-pend');
  assert.equal(revAllJson.reviews[0].status, 'pending');
  assert.equal(revAllJson.reviews[0].verifiedBuyer, true);
  assert.equal(revAllJson.reviews[0].helpfulCount, 0);
  assert.equal(revAllJson.reviews[0].bookSlug, 'kieu-hanh-va-dinh-kien');
  assert.equal(revAllJson.reviews[1].id, 'rev-new-appr');

  const revFilt = await app.request('/api/admin/reviews?status=approved', { headers: { Cookie: adminCookie } }, env);
  assert.equal(revFilt.status, 200);
  assert.equal((await revFilt.json()).reviews.length, 1);

  // 4. Community posts (pending lên đầu, gồm cả hidden, lọc ?status=pending)
  const postAll = await app.request('/api/admin/community/posts', { headers: { Cookie: adminCookie } }, env);
  assert.equal(postAll.status, 200);
  const postAllJson = await postAll.json();
  assert.equal(postAllJson.posts[0].id, 'p-pending');
  assert.equal(postAllJson.posts[0].status, 'pending');
  assert.equal(postAllJson.posts[0].pointsAwarded, 0);
  assert.ok(postAllJson.posts.some((p) => p.id === 'p-hidden' && p.status === 'hidden'));
  assert.ok(postAllJson.posts.some((p) => p.status === 'published'));

  const postPending = await app.request('/api/admin/community/posts?status=pending', { headers: { Cookie: adminCookie } }, env);
  assert.equal(postPending.status, 200);
  const postPendingJson = await postPending.json();
  assert.equal(postPendingJson.posts.length, 1);
  assert.equal(postPendingJson.posts[0].id, 'p-pending');

  const postHidden = await app.request('/api/admin/community/posts?status=hidden', { headers: { Cookie: adminCookie } }, env);
  assert.equal(postHidden.status, 200);
  const postHiddenJson = await postHidden.json();
  assert.equal(postHiddenJson.posts.length, 1);
  assert.equal(postHiddenJson.posts[0].id, 'p-hidden');
});

test('POST /api/admin/community/posts/:id/moderate duyệt pending giữ updatedAt=null, không cộng Điểm Xanh, chặn 409 ghim bài chưa duyệt, ẩn tự bỏ ghim', async () => {
  const db = openTestDb();
  const env = { DB: db, SESSION_SECRET: SECRET, ALLOW_DEMO_TOOLS: 'false' };

  db.raw
    .prepare("INSERT INTO users (id, email, role, name, display_name, username) VALUES ('admin-1', 'admin@soilsach.vn', 'admin', 'Admin', 'Admin', 'admin')")
    .run();
  db.raw
    .prepare(
      `INSERT INTO community_posts (id, user_id, type, title, body, status, pinned, created_at, updated_at)
       VALUES ('p-pend-1', 'demo-minhanh', 'cam-nhan', '', 'Bài viết chờ duyệt để kiểm tra quy trình kiểm duyệt admin.', 'pending', 0, '2026-12-04T09:00:00Z', '2026-12-04T09:00:00Z'),
              ('p-pend-2', 'demo-minhanh', 'cam-nhan', '', 'Bài viết chờ duyệt thứ hai để kiểm tra từ chối sang ẩn.', 'pending', 0, '2026-12-04T09:05:00Z', '2026-12-04T09:05:00Z')`
    )
    .run();

  const adminCookie = await sessionCookieFor('admin-1');
  const pointsBefore = db.raw.prepare("SELECT points_balance FROM users WHERE id = 'demo-minhanh'").get().points_balance;
  const txCountBefore = db.raw.prepare("SELECT COUNT(*) AS n FROM point_transactions WHERE user_id = 'demo-minhanh'").get().n;

  const mod = (id, body) =>
    app.request(
      `/api/admin/community/posts/${id}/moderate`,
      {
        method: 'POST',
        headers: { Cookie: adminCookie, 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      },
      env
    );

  // Chặn 409 khi ghim bài đang pending
  assert.equal((await mod('p-pend-1', { pinned: true })).status, 409);

  // Duyệt p-pend-1 -> published, updatedAt giữ null (không hiện "· đã sửa"), bài ngắn <= 600 không ảnh -> 0 điểm
  const approveRes = await mod('p-pend-1', { status: 'published' });
  assert.equal(approveRes.status, 200);
  const approved = (await approveRes.json()).post;
  assert.equal(approved.status, 'published');
  assert.equal(approved.updatedAt, null);
  assert.equal(approved.pointsAwarded, 0);
  assert.equal(db.raw.prepare("SELECT points_balance FROM users WHERE id = 'demo-minhanh'").get().points_balance, pointsBefore);
  assert.equal(db.raw.prepare("SELECT COUNT(*) AS n FROM point_transactions WHERE user_id = 'demo-minhanh'").get().n, txCountBefore);

  // Từ chối p-pend-2 -> hidden, chặn 409 nếu ghim bài hidden
  const rejectRes = await mod('p-pend-2', { status: 'hidden' });
  assert.equal(rejectRes.status, 200);
  assert.equal((await rejectRes.json()).post.status, 'hidden');
  assert.equal((await mod('p-pend-2', { pinned: 1 })).status, 409);

  // Ghim p-pend-1 rồi ẩn (không gửi pinned) -> tự reset pinned: false
  assert.equal((await (await mod('p-pend-1', { pinned: true })).json()).post.pinned, true);
  const hidePinned = await mod('p-pend-1', { status: 'hidden' });
  assert.equal(hidePinned.status, 200);
  const hiddenPost = (await hidePinned.json()).post;
  assert.equal(hiddenPost.status, 'hidden');
  assert.equal(hiddenPost.pinned, false);
});

test('POST /api/admin/orders/:code/status hủy đơn hoàn sách + Điểm Xanh đúng 1 lần, chặn 409 sau cancelled và chống trùng điểm khi race batch', async () => {
  const db = openTestDb();
  const env = { DB: db, SESSION_SECRET: SECRET, ALLOW_DEMO_TOOLS: 'false' };

  db.raw
    .prepare("INSERT INTO users (id, email, role, name, display_name, username) VALUES ('admin-1', 'admin@soilsach.vn', 'admin', 'Admin', 'Admin', 'admin')")
    .run();
  db.raw.prepare("UPDATE users SET points_balance = 1000 WHERE id = 'demo-minhanh'").run();
  db.raw.prepare("UPDATE books SET available = 0 WHERE sku IN ('SOIL-001', 'SOIL-002')").run();

  // Đơn 1: kiểm hủy tuần tự, gọi lại status 5 và chặn 409 khi đổi trạng thái tiếp
  db.raw
    .prepare(
      `INSERT INTO orders (code, user_id, customer_name, customer_phone, customer_email, recipient_province, recipient_district, recipient_ward, recipient_address, payment_method, payment_confirmed, subtotal, shipping_fee, points_used, points_discount, total, status)
       VALUES ('SS-CANCEL-01', 'demo-minhanh', 'Minh Anh', '0912345678', '', 'TP.HCM', 'Q1', 'Bến Nghé', '123 Lê Lợi', 'vietqr', 0, 55000, 20000, 500, 5000, 70000, 'pending'),
              ('SS-RACE-01', 'demo-minhanh', 'Minh Anh', '0912345678', '', 'TP.HCM', 'Q1', 'Bến Nghé', '123 Lê Lợi', 'cod', 0, 68000, 20000, 400, 4000, 84000, 'pending')`
    )
    .run();
  db.raw
    .prepare(
      `INSERT INTO order_items (id, order_code, book_sku, title, price)
       VALUES ('oi-c1', 'SS-CANCEL-01', 'SOIL-001', 'Kiêu hãnh và định kiến', 55000),
              ('oi-r1', 'SS-RACE-01', 'SOIL-002', 'Trước ngày em đến', 68000)`
    )
    .run();

  const adminCookie = await sessionCookieFor('admin-1');
  const postStatus = (code, body) =>
    app.request(
      `/api/admin/orders/${code}/status`,
      {
        method: 'POST',
        headers: { Cookie: adminCookie, 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      },
      env
    );

  // 1. Hủy đơn SS-CANCEL-01 (status: 5)
  const cancelRes = await postStatus('SS-CANCEL-01', { status: 5, cancelReason: 'Khách yêu cầu hủy' });
  assert.equal(cancelRes.status, 200);
  const cancelJson = await cancelRes.json();
  assert.equal(cancelJson.order.status, 5);
  assert.equal(cancelJson.order.cancelReason, 'Khách yêu cầu hủy');

  assert.equal(db.raw.prepare("SELECT available FROM books WHERE sku = 'SOIL-001'").get().available, 1);
  assert.equal(db.raw.prepare("SELECT points_balance FROM users WHERE id = 'demo-minhanh'").get().points_balance, 1500);
  assert.equal(
    db.raw.prepare("SELECT COUNT(*) AS n FROM point_transactions WHERE ref_id = 'SS-CANCEL-01'").get().n,
    1
  );

  // 2. Gọi lại status: 5 không cộng trùng điểm; đổi sang trạng thái khác trả 409
  const repeatCancel = await postStatus('SS-CANCEL-01', { status: 5 });
  assert.equal(repeatCancel.status, 200);
  assert.equal(db.raw.prepare("SELECT points_balance FROM users WHERE id = 'demo-minhanh'").get().points_balance, 1500);

  const afterCancel = await postStatus('SS-CANCEL-01', { status: 1 });
  assert.equal(afterCancel.status, 409);

  // 3. Gọi 2 request hủy đồng thời trên SS-RACE-01 để kiểm tra guard trong db.batch(stmts)
  const [r1, r2] = await Promise.all([
    postStatus('SS-RACE-01', { status: 5, cancelReason: 'Hủy lần 1' }),
    postStatus('SS-RACE-01', { status: 5, cancelReason: 'Hủy lần 2' }),
  ]);
  assert.equal(r1.status, 200);
  assert.equal(r2.status, 200);
  assert.equal(db.raw.prepare("SELECT available FROM books WHERE sku = 'SOIL-002'").get().available, 1);
  assert.equal(db.raw.prepare("SELECT points_balance FROM users WHERE id = 'demo-minhanh'").get().points_balance, 1900);
  assert.equal(
    db.raw.prepare("SELECT COUNT(*) AS n FROM point_transactions WHERE ref_id = 'SS-RACE-01'").get().n,
    1
  );
});

test('GET /api/admin/orders chia chunk fetchItemsByOrderCodes khi có >100 đơn (120 đơn)', async () => {
  const db = openTestDb();
  const env = { DB: db, SESSION_SECRET: SECRET, ALLOW_DEMO_TOOLS: 'false' };

  db.raw
    .prepare("INSERT INTO users (id, email, role, name, display_name, username) VALUES ('admin-1', 'admin@soilsach.vn', 'admin', 'Admin', 'Admin', 'admin')")
    .run();

  const insertOrder = db.raw.prepare(
    `INSERT INTO orders (code, user_id, customer_name, customer_phone, recipient_province, recipient_district, recipient_ward, recipient_address, payment_method, subtotal, shipping_fee, total, status, created_at)
     VALUES (?, 'demo-minhanh', 'Minh Anh', '0912345678', 'TP.HCM', 'Q1', 'Bến Nghé', '123 Lê Lợi', 'cod', 55000, 25000, 80000, 'pending', ?)`
  );
  const insertItem = db.raw.prepare(
    `INSERT INTO order_items (id, order_code, book_sku, title, price)
     VALUES (?, ?, 'SOIL-001', 'Kiêu hãnh và định kiến', 55000)`
  );

  for (let i = 1; i <= 120; i += 1) {
    const code = `SS-CHUNK-${String(i).padStart(3, '0')}`;
    const createdAt = `2026-12-01T00:${String(Math.floor(i / 60)).padStart(2, '0')}:${String(i % 60).padStart(2, '0')}Z`;
    insertOrder.run(code, createdAt);
    insertItem.run(`oi-chunk-${i}`, code);
  }

  const adminCookie = await sessionCookieFor('admin-1');
  const res = await app.request('/api/admin/orders', { headers: { Cookie: adminCookie } }, env);
  assert.equal(res.status, 200);
  const json = await res.json();
  assert.equal(json.orders.length, 120);
  assert.ok(json.orders.every((o) => o.items.length === 1 && o.items[0].sku === 'SOIL-001'));
});

test('POST /api/admin/community/posts/:id/moderate thưởng 0/50/100/150, chống cộng trùng khi sửa/ẩn và race double-approve', async () => {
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
  const adminCookie = await sessionCookieFor('admin-1');

  const createPost = (cookie, body) =>
    app.request('/api/community/posts', {
      method: 'POST',
      headers: { Cookie: cookie, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }, env);

  const moderate = (id, body) =>
    app.request(`/api/admin/community/posts/${id}/moderate`, {
      method: 'POST',
      headers: { Cookie: adminCookie, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }, env);

  // 1. Bài ngắn không ảnh (<= 600) -> duyệt 0 điểm, không ghi point_transactions
  const p0 = (await (await createPost(ngocDiepCookie, {
    type: 'cam-nhan',
    body: 'Bài cảm nhận ngắn khoảng năm mươi ký tự để kiểm tra.',
  })).json()).post;
  const mod0 = await (await moderate(p0.id, { status: 'published' })).json();
  assert.equal(mod0.post.pointsAwarded, 0);
  assert.equal(db.raw.prepare("SELECT points_balance FROM users WHERE id = 'demo-ngocdiep'").get().points_balance, 0);
  assert.equal(
    db.raw.prepare("SELECT COUNT(*) AS n FROM point_transactions WHERE ref_type = 'community_post' AND ref_id = ?").get(p0.id).n,
    0
  );

  // 2. Bài ngắn có ảnh -> duyệt +50 điểm
  const p50 = (await (await createPost(ngocDiepCookie, {
    type: 'ke-sach',
    body: 'Góc kệ sách cuối tuần của mình bên cửa sổ rất chill.',
    images: ['/api/media/community/demo-ngocdiep/1.jpg'],
  })).json()).post;
  const mod50 = await (await moderate(p50.id, { status: 'published' })).json();
  assert.equal(mod50.post.pointsAwarded, 50);
  assert.equal(mod50.post.updatedAt, null);
  assert.equal(db.raw.prepare("SELECT points_balance FROM users WHERE id = 'demo-ngocdiep'").get().points_balance, 50);

  // Sửa bài đã thưởng (PATCH -> pending) rồi duyệt lại -> KHÔNG cộng trùng
  const patchAwarded = await app.request(`/api/community/posts/${p50.id}`, {
    method: 'PATCH',
    headers: { Cookie: ngocDiepCookie, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      type: 'ke-sach',
      body: 's'.repeat(650),
      images: ['/api/media/community/demo-ngocdiep/1.jpg'],
    }),
  }, env);
  assert.equal(patchAwarded.status, 200);
  assert.equal((await patchAwarded.json()).post.status, 'pending');
  const reMod50 = await (await moderate(p50.id, { status: 'published' })).json();
  assert.equal(reMod50.post.pointsAwarded, 50);
  assert.equal(db.raw.prepare("SELECT points_balance FROM users WHERE id = 'demo-ngocdiep'").get().points_balance, 50);

  // Ẩn rồi duyệt lại (hidden -> published) -> KHÔNG cộng điểm
  await moderate(p50.id, { status: 'hidden' });
  await moderate(p50.id, { status: 'published' });
  assert.equal(db.raw.prepare("SELECT points_balance FROM users WHERE id = 'demo-ngocdiep'").get().points_balance, 50);

  // 3. Bài ngắn duyệt 0đ (p0) được tác giả sửa dài > 600 ký tự -> duyệt lại cộng +100 đúng 1 lần
  await app.request(`/api/community/posts/${p0.id}`, {
    method: 'PATCH',
    headers: { Cookie: ngocDiepCookie, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      type: 'cam-nhan',
      body: 'k'.repeat(601),
    }),
  }, env);
  const mod100 = await (await moderate(p0.id, { status: 'published' })).json();
  assert.equal(mod100.post.pointsAwarded, 100);
  assert.equal(db.raw.prepare("SELECT points_balance FROM users WHERE id = 'demo-ngocdiep'").get().points_balance, 150);
  const tx100 = db.raw
    .prepare("SELECT delta, expires_at, created_at FROM point_transactions WHERE ref_type = 'community_post' AND ref_id = ?")
    .get(p0.id);
  assert.equal(tx100.delta, 100);
  const exp100 = new Date(tx100.created_at);
  exp100.setUTCMonth(exp100.getUTCMonth() + 12);
  assert.equal(tx100.expires_at, exp100.toISOString());

  // 4. Bài dài có ảnh (+150) + concurrent double-approve race -> chỉ cộng +150 đúng 1 lần
  const p150 = (await (await createPost(minhAnhCookie, {
    type: 'cam-nhan',
    body: 'm'.repeat(610),
    images: ['/api/media/community/demo-minhanh/1.jpg'],
  })).json()).post;
  const balMinhAnhBefore = db.raw.prepare("SELECT points_balance FROM users WHERE id = 'demo-minhanh'").get().points_balance;

  barrierEnabled = true;
  const [raceA, raceB] = await Promise.all([
    moderate(p150.id, { status: 'published' }),
    moderate(p150.id, { status: 'published' }),
  ]);
  barrierEnabled = false;
  assert.equal(raceA.status, 200);
  assert.equal(raceB.status, 200);
  assert.equal(
    db.raw.prepare("SELECT points_balance FROM users WHERE id = 'demo-minhanh'").get().points_balance,
    balMinhAnhBefore + 150
  );
  assert.equal(
    db.raw.prepare("SELECT COUNT(*) AS n FROM point_transactions WHERE ref_type = 'community_post' AND ref_id = ?").get(p150.id).n,
    1
  );
});

test('GET /api/admin/stats: chặn 401/403, clamp days và tổng hợp đúng đơn hàng, khách, kho, đánh giá, vận hành', async () => {
  const db = openTestDb();
  const env = { DB: db, SESSION_SECRET: SECRET, ALLOW_DEMO_TOOLS: 'false' };
  db.raw
    .prepare("INSERT INTO users (id, email, role, name, display_name, username) VALUES ('admin-s', 'adm-s@soilsach.vn', 'admin', 'Admin', 'Admin', 'adms')")
    .run();

  const userCookie = await sessionCookieFor('demo-minhanh');
  const adminCookie = await sessionCookieFor('admin-s');
  assert.equal((await app.request('/api/admin/stats', {}, env)).status, 401);
  assert.equal((await app.request('/api/admin/stats', { headers: { Cookie: userCookie } }, env)).status, 403);

  const nowIsoStr = new Date().toISOString();
  const oldIsoStr = new Date(Date.now() - 20 * 86400000).toISOString();

  // 4 đơn gần đây (2 completed của demo-minhanh -> returningBuyer, 1 pending của demo-ngocdiep -> newBuyer, 1 cancelled bị loại khỏi revenue/itemsSold/customers)
  // + 1 đơn cũ 20 ngày trước để kiểm lọc 7 ngày vs 30 ngày
  db.raw
    .prepare(
      `INSERT INTO orders (code, user_id, customer_name, customer_phone, recipient_province, recipient_district, recipient_ward, recipient_address, payment_method, payment_confirmed, subtotal, shipping_fee, points_discount, total, status, created_at)
       VALUES ('SS-S1', 'demo-minhanh', 'A', '0912345678', 'TP.HCM', 'Q1', 'BN', '1', 'cod', 1, 55000, 20000, 300, 74700, 'completed', ?),
              ('SS-S2', 'demo-minhanh', 'A', '0912345678', 'TP.HCM', 'Q1', 'BN', '1', 'cod', 1, 68000, 20000, 0, 88000, 'completed', ?),
              ('SS-S3', 'demo-ngocdiep', 'B', '0987654321', 'HN', 'BD', 'KM', '2', 'vietqr', 0, 60000, 20000, 0, 80000, 'pending', ?),
              ('SS-S4', 'demo-baongoc', 'C', '0900000001', 'HN', 'BD', 'KM', '3', 'cod', 0, 50000, 20000, 500, 69500, 'cancelled', ?),
              ('SS-S5', 'demo-baongoc', 'C', '0900000001', 'HN', 'BD', 'KM', '3', 'cod', 1, 48000, 20000, 0, 68000, 'completed', ?)`
    )
    .run(nowIsoStr, nowIsoStr, nowIsoStr, nowIsoStr, oldIsoStr);
  db.raw
    .prepare(
      `INSERT INTO order_items (id, order_code, book_sku, title, price)
       VALUES ('oi-s1', 'SS-S1', 'SOIL-001', 'S1', 55000),
              ('oi-s2', 'SS-S2', 'SOIL-002', 'S2', 68000),
              ('oi-s3', 'SS-S3', 'SOIL-004', 'S3', 60000),
              ('oi-s4', 'SS-S4', 'SOIL-009', 'S4', 50000),
              ('oi-s5', 'SS-S5', 'SOIL-010', 'S5', 48000)`
    )
    .run();

  db.raw.prepare("UPDATE books SET hidden = 1 WHERE sku = 'SOIL-015'").run();
  db.raw
    .prepare(
      `INSERT INTO book_reviews (id, book_sku, user_id, rating, body, status)
       VALUES ('r-s1', 'SOIL-001', 'demo-minhanh', 5, 'Hay', 'approved'),
              ('r-s2', 'SOIL-002', 'demo-ngocdiep', 4, 'Ổn', 'approved'),
              ('r-s3', 'SOIL-003', 'demo-baongoc', 1, 'Chờ', 'pending')`
    )
    .run();
  db.raw
    .prepare(
      `INSERT INTO buyback_requests (id, code, user_id, title, author, categories_json, quantity, condition, photos_json, delivery, status)
       VALUES ('bb-s1', 'TM-S1', 'demo-minhanh', 'T1', 'A1', '["Tình cảm"]', 1, 'Tốt', '[]', 'ship', 'Mới gửi'),
              ('bb-s2', 'TM-S2', 'demo-minhanh', 'T2', 'A2', '["Tình cảm"]', 1, 'Tốt', '[]', 'ship', 'Hoàn tất')`
    )
    .run();
  db.raw
    .prepare(
      `INSERT INTO community_posts (id, user_id, type, title, body, status)
       VALUES ('p-s1', 'demo-minhanh', 'cam-nhan', '', 'Bài chờ duyệt để kiểm thống kê vận hành.', 'pending')`
    )
    .run();
  db.raw
    .prepare(
      `INSERT INTO contact_messages (id, name, contact, topic, message, status)
       VALUES ('ct-s1', 'Khách', '0912345678', 'Đơn hàng', 'Cần hỗ trợ kiểm tra đơn hàng.', 'new'),
              ('ct-s2', 'Khách 2', '0912345679', 'Khác', 'Đã xử lý xong liên hệ này.', 'resolved')`
    )
    .run();

  const res7 = await app.request('/api/admin/stats?days=3', { headers: { Cookie: adminCookie } }, env);
  assert.equal(res7.status, 200);
  const s7 = await res7.json();
  assert.equal(s7.days, 7);
  assert.equal(s7.daily.length, 7);
  assert.equal(s7.orders.total, 4);
  assert.equal(s7.orders.completed, 2);
  assert.equal(s7.orders.active, 1);
  assert.equal(s7.orders.cancelled, 1);
  assert.equal(s7.orders.revenue, 242700);
  assert.equal(s7.orders.pointsDiscount, 300);
  assert.equal(s7.orders.itemsSold, 3);
  assert.equal(s7.orders.completionRate, 50);
  assert.equal(s7.orders.cancelRate, 25);
  assert.equal(s7.customers.totalBuyers, 2);
  assert.equal(s7.customers.newBuyers, 1);
  assert.equal(s7.customers.returningBuyers, 1);
  assert.equal(s7.inventory.total, 15);
  assert.equal(s7.inventory.available, 13);
  assert.equal(s7.inventory.sold, 1);
  assert.equal(s7.inventory.hidden, 1);
  assert.equal(s7.reviews.total, 2);
  assert.equal(s7.reviews.avgRating, 4.5);
  assert.equal(s7.operations.buybacksTotal, 2);
  assert.equal(s7.operations.buybacksPending, 1);
  assert.equal(s7.operations.postsPending, 1);
  assert.equal(s7.operations.contactsNew, 1);

  const res30 = await app.request('/api/admin/stats?days=abc', { headers: { Cookie: adminCookie } }, env);
  const s30 = await res30.json();
  assert.equal(s30.days, 30);
  assert.equal(s30.daily.length, 30);
  assert.equal(s30.orders.total, 5);
  assert.equal(s30.orders.revenue, 310700);
  assert.equal(s30.customers.totalBuyers, 3);

  const res90 = await app.request('/api/admin/stats?days=365', { headers: { Cookie: adminCookie } }, env);
  assert.equal((await res90.json()).days, 90);
});
