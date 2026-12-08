import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import app from '../worker/index.js';
import { signToken } from '../worker/lib/crypto.js';
import { SHIPPING_FEE } from '../shared/constants.js';

const initSql = fs.readFileSync(new URL('../migrations/0001_init.sql', import.meta.url), 'utf8');
const seedSql = fs.readFileSync(new URL('../migrations/0002_seed.sql', import.meta.url), 'utf8');
const contactStatusSql = fs.readFileSync(new URL('../migrations/0003_contact_status.sql', import.meta.url), 'utf8');
const booksRealSql = fs.readFileSync(new URL('../migrations/0004_books_real_data.sql', import.meta.url), 'utf8');
const diemXanhV2Sql = fs.readFileSync(new URL('../migrations/0005_diem_xanh_v2.sql', import.meta.url), 'utf8');
const postHelpfulSql = fs.readFileSync(new URL('../migrations/0006_post_helpful_points.sql', import.meta.url), 'utf8');
const hiddenSql = fs.readFileSync(new URL('../migrations/0007_admin_books_hidden.sql', import.meta.url), 'utf8');
const SECRET = 'test-secret-orders-32-chars-minimum!';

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

function extractCookie(res, name) {
  const setCookies = typeof res.headers.getSetCookie === 'function'
    ? res.headers.getSetCookie()
    : [res.headers.get('set-cookie')].filter(Boolean);
  for (const header of setCookies) {
    const match = header.match(new RegExp(`^${name}=([^;]+)`));
    if (match) return `${name}=${match[1]}`;
  }
  return '';
}

const VALID_RECIPIENT = {
  name: 'Nguyễn Minh Anh',
  phone: '0912345678',
  email: 'minhanh@example.com',
  province: 'TP.HCM',
  district: 'Quận 1',
  ward: 'Phường Bến Nghé',
  address: '123 Lê Lợi',
  note: 'Giao giờ hành chính',
};

test('POST /api/orders tính tiền server-side, chặn guest dùng điểm và chặn vượt hạn mức 20%', async () => {
  const db = openTestDb();
  const env = { DB: db, SESSION_SECRET: SECRET, ALLOW_DEMO_TOOLS: 'false' };
  const userCookie = await sessionCookieFor('demo-minhanh'); // points_balance = 3000

  // Guest dùng Điểm Xanh -> 400
  const guestPtsRes = await app.request('/api/orders', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      skus: ['SOIL-001'],
      recipient: VALID_RECIPIENT,
      payment: 'cod',
      pointsUsed: 500,
      agreed: true,
    }),
  }, env);
  assert.equal(guestPtsRes.status, 400);

  // SOIL-001 giá 55.000đ -> tối đa 20% = 11.000đ = 1.100 điểm. Gửi 1.101 điểm -> 400
  const overMaxRes = await app.request('/api/orders', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: userCookie },
    body: JSON.stringify({
      skus: ['SOIL-001'],
      recipient: VALID_RECIPIENT,
      payment: 'cod',
      pointsUsed: 1101,
      agreed: true,
    }),
  }, env);
  assert.equal(overMaxRes.status, 400);

  // Sách giá 251.000đ cho phép tối đa 5.020 điểm, nhưng user chỉ có 3.000 điểm -> gửi 3.500 trả 400
  const overBalRes = await app.request('/api/orders', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: userCookie },
    body: JSON.stringify({
      skus: ['SOIL-001', 'SOIL-002', 'SOIL-003', 'SOIL-004'],
      recipient: VALID_RECIPIENT,
      payment: 'cod',
      pointsUsed: 3500,
      agreed: true,
    }),
  }, env);
  assert.equal(overBalRes.status, 400);

  // Sách đã bán sẵn (SOIL-013) -> 409 Conflict
  const soldRes = await app.request('/api/orders', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: userCookie },
    body: JSON.stringify({
      skus: ['SOIL-013'],
      recipient: VALID_RECIPIENT,
      payment: 'cod',
      pointsUsed: 0,
      agreed: true,
    }),
  }, env);
  assert.equal(soldRes.status, 409);

  // Đặt hợp lệ với SKU trùng lặp + tối đa 1.100 điểm (11.000đ) + vietqr: ALLOW_DEMO_TOOLS='false' phải ép paymentConfirmed=false dù body gửi true
  const okRes = await app.request('/api/orders', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: userCookie },
    body: JSON.stringify({
      skus: ['SOIL-001', 'SOIL-001'],
      recipient: { ...VALID_RECIPIENT, phone: '+84 912.345.678' },
      payment: 'vietqr',
      paymentConfirmed: true,
      pointsUsed: 1100,
      agreed: true,
    }),
  }, env);
  assert.equal(okRes.status, 201);
  const { order } = await okRes.json();
  assert.match(order.code, /^SS-\d{8}-001$/);
  assert.equal(order.items.length, 1);
  assert.equal(order.subtotal, 55000);
  assert.equal(order.shippingFee, SHIPPING_FEE);
  assert.equal(order.pointsUsed, 1100);
  assert.equal(order.pointsDiscount, 11000);
  assert.equal(order.total, 55000 + SHIPPING_FEE - 11000);
  assert.equal(order.paymentConfirmed, false);
  assert.equal(order.recipient.phone, '0912345678');

  // Kiểm tra D1 đã trừ available, points_balance (3000 - 1100 = 1900) và tăng sync_markers
  assert.equal(db.raw.prepare("SELECT available FROM books WHERE sku = 'SOIL-001'").get().available, 0);
  assert.equal(db.raw.prepare("SELECT points_balance FROM users WHERE id = 'demo-minhanh'").get().points_balance, 1900);
  assert.equal(db.raw.prepare("SELECT version FROM sync_markers WHERE scope = 'books'").get().version, 3);
  assert.equal(db.raw.prepare("SELECT version FROM sync_markers WHERE scope = 'orders'").get().version, 2);

  // Khi ALLOW_DEMO_TOOLS='true', vietqr với paymentConfirmed: true được ghi nhận true
  const demoRes = await app.request('/api/orders', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      skus: ['SOIL-002'],
      recipient: VALID_RECIPIENT,
      payment: 'vietqr',
      paymentConfirmed: true,
      agreed: true,
    }),
  }, { DB: db, SESSION_SECRET: SECRET, ALLOW_DEMO_TOOLS: 'true' });
  assert.equal(demoRes.status, 201);
  assert.equal((await demoRes.json()).order.paymentConfirmed, true);

  // Thiếu SESSION_SECRET khi ALLOW_DEMO_TOOLS='false' -> fail-fast 500 trước khi chạm counters/batch
  const noSecretRes = await app.request('/api/orders', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      skus: ['SOIL-003'],
      recipient: VALID_RECIPIENT,
      payment: 'cod',
      agreed: true,
    }),
  }, { DB: db, ALLOW_DEMO_TOOLS: 'false' });
  assert.equal(noSecretRes.status, 500);
  assert.equal(db.raw.prepare("SELECT available FROM books WHERE sku = 'SOIL-003'").get().available, 1);
  assert.equal(db.raw.prepare('SELECT COUNT(*) AS n FROM orders').get().n, 2);
});

test('Concurrent double-buy cùng 1 sách: 1 thành công (201), 1 trả 409 Conflict và rollback points_balance', async () => {
  let arrived = 0;
  let release;
  const bothReady = new Promise((resolve) => {
    release = resolve;
  });
  const db = openTestDb({
    async onBeforeBatch() {
      arrived += 1;
      if (arrived === 2) release();
      await bothReady;
    },
  });
  const env = { DB: db, SESSION_SECRET: SECRET, ALLOW_DEMO_TOOLS: 'false' };
  const minhanhCookie = await sessionCookieFor('demo-minhanh');

  const reqGuest = app.request('/api/orders', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      skus: ['SOIL-002'],
      recipient: VALID_RECIPIENT,
      payment: 'cod',
      agreed: true,
    }),
  }, env);

  const reqUser = app.request('/api/orders', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: minhanhCookie },
    body: JSON.stringify({
      skus: ['SOIL-002'],
      recipient: VALID_RECIPIENT,
      payment: 'cod',
      pointsUsed: 500,
      agreed: true,
    }),
  }, env);

  const [res1, res2] = await Promise.all([reqGuest, reqUser]);
  assert.equal(db.batchCalls, 2);
  assert.equal(res1.status, 201);
  assert.equal(res2.status, 409);

  const errBody = await res2.json();
  assert.match(errBody.error, /Trước ngày em đến/);

  // Điểm Xanh của demo-minhanh (người thua race) phải được rollback nguyên vẹn = 3000
  assert.equal(db.raw.prepare("SELECT points_balance FROM users WHERE id = 'demo-minhanh'").get().points_balance, 3000);
  assert.equal(db.raw.prepare('SELECT COUNT(*) AS n FROM orders').get().n, 1);
  assert.equal(db.raw.prepare("SELECT available FROM books WHERE sku = 'SOIL-002'").get().available, 0);
});

test('SQLITE_CONSTRAINT trên points_balance trả 400 Bad Request thay vì 409', async () => {
  let tripped = false;
  const db = openTestDb({
    onBeforeBatch(raw) {
      if (!tripped) {
        tripped = true;
        // Giả lập user vừa tiêu hết điểm ở request song song trước khi batch chạy
        raw.prepare("UPDATE users SET points_balance = 0 WHERE id = 'demo-minhanh'").run();
      }
    },
  });
  const env = { DB: db, SESSION_SECRET: SECRET, ALLOW_DEMO_TOOLS: 'false' };
  const minhanhCookie = await sessionCookieFor('demo-minhanh');

  const res = await app.request('/api/orders', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: minhanhCookie },
    body: JSON.stringify({
      skus: ['SOIL-001'],
      recipient: VALID_RECIPIENT,
      payment: 'cod',
      pointsUsed: 1000,
      agreed: true,
    }),
  }, env);

  assert.equal(res.status, 400);
  // Sách phải được rollback về available = 1
  assert.equal(db.raw.prepare("SELECT available FROM books WHERE sku = 'SOIL-001'").get().available, 1);
});

test('Cookie soil_order_receipt, GET /api/orders, GET /api/orders/:code và che địa chỉ ở /api/orders/track', async () => {
  const db = openTestDb();
  const env = { DB: db, SESSION_SECRET: SECRET, ALLOW_DEMO_TOOLS: 'false' };
  db.raw.prepare(
    "INSERT INTO users (id, email, role, name, display_name, username) VALUES ('admin-1', 'admin@soilsach.vn', 'admin', 'Admin', 'Admin', 'admin1')"
  ).run();

  const otherCookie = await sessionCookieFor('demo-ngocdiep');
  const adminCookie = await sessionCookieFor('admin-1');

  // Guest đặt hàng -> nhận cookie soil_order_receipt
  const createRes = await app.request('/api/orders', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      skus: ['SOIL-003'],
      recipient: VALID_RECIPIENT,
      payment: 'cod',
      agreed: true,
    }),
  }, env);
  assert.equal(createRes.status, 201);
  const receiptCookie = extractCookie(createRes, 'soil_order_receipt');
  assert.ok(receiptCookie);
  const { order } = await createRes.json();

  // Guest có cookie xem được GET /api/orders/:code
  const withReceipt = await app.request(`/api/orders/${order.code}`, {
    headers: { Cookie: receiptCookie },
  }, env);
  assert.equal(withReceipt.status, 200);
  assert.equal((await withReceipt.json()).order.recipient.address, '123 Lê Lợi');

  // Không có cookie & chưa đăng nhập -> 401
  const noAuth = await app.request(`/api/orders/${order.code}`, {}, env);
  assert.equal(noAuth.status, 401);

  // User khác đăng nhập không có cookie -> 403
  const wrongUser = await app.request(`/api/orders/${order.code}`, {
    headers: { Cookie: otherCookie },
  }, env);
  assert.equal(wrongUser.status, 403);

  // Admin xem được -> 200
  const asAdmin = await app.request(`/api/orders/${order.code}`, {
    headers: { Cookie: adminCookie },
  }, env);
  assert.equal(asAdmin.status, 200);

  // GET /api/orders/track: sai SĐT -> 404; đúng SĐT -> 200 và che địa chỉ + ẩn email/note/phone
  const badPhone = await app.request(`/api/orders/track?code=${order.code}&phone=0999999999`, {}, env);
  assert.equal(badPhone.status, 404);

  const trackRes = await app.request(`/api/orders/track?code=${order.code}&phone=%2B84%20912.345.678`, {}, env);
  assert.equal(trackRes.status, 200);
  const trackBody = await trackRes.json();
  assert.equal(trackBody.order.maskedAddress, '***, Phường Bến Nghé, Quận 1, TP.HCM');
  assert.equal(trackBody.order.recipient.address, undefined);
  assert.equal(trackBody.order.recipient.email, undefined);
  assert.equal(trackBody.order.recipient.note, undefined);
  assert.equal(trackBody.order.recipient.phone, undefined);
  const serialized = JSON.stringify(trackBody);
  assert.equal(serialized.includes('123 Lê Lợi'), false);
  assert.equal(serialized.includes('minhanh@example.com'), false);
  assert.equal(serialized.includes('Giao giờ hành chính'), false);

  // GET /api/orders cho user sở hữu đơn
  const minhanhCookie = await sessionCookieFor('demo-minhanh');
  await app.request('/api/orders', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: minhanhCookie },
    body: JSON.stringify({
      skus: ['SOIL-004'],
      recipient: VALID_RECIPIENT,
      payment: 'cod',
      agreed: true,
    }),
  }, env);
  const listRes = await app.request('/api/orders', {
    headers: { Cookie: minhanhCookie },
  }, env);
  assert.equal(listRes.status, 200);
  const listBody = await listRes.json();
  assert.equal(listBody.orders.length, 1);
  assert.equal(listBody.orders[0].items[0].sku, 'SOIL-004');
});
