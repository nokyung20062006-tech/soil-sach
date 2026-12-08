import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { bumpSyncStmts, nextCounter, nowIso, parseJson } from '../worker/lib/db.js';

const initSql = fs.readFileSync(new URL('../migrations/0001_init.sql', import.meta.url), 'utf8');
const seedSql = fs.readFileSync(new URL('../migrations/0002_seed.sql', import.meta.url), 'utf8');
const contactStatusSql = fs.readFileSync(new URL('../migrations/0003_contact_status.sql', import.meta.url), 'utf8');
const booksRealSql = fs.readFileSync(new URL('../migrations/0004_books_real_data.sql', import.meta.url), 'utf8');
const diemXanhV2Sql = fs.readFileSync(new URL('../migrations/0005_diem_xanh_v2.sql', import.meta.url), 'utf8');
const postHelpfulSql = fs.readFileSync(new URL('../migrations/0006_post_helpful_points.sql', import.meta.url), 'utf8');
const hiddenSql = fs.readFileSync(new URL('../migrations/0007_admin_books_hidden.sql', import.meta.url), 'utf8');

function openDb() {
  const db = new DatabaseSync(':memory:');
  db.exec('PRAGMA foreign_keys = ON;');
  db.exec(initSql);
  return db;
}

// Adapter D1 tối thiểu để kiểm trực tiếp helper trong worker/lib/db.js trên SQLite thật.
function makeD1Adapter(db) {
  return {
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

test('0001_init.sql tạo đủ 15 bảng và users không chứa password_hash', () => {
  const db = openDb();
  const tables = db
    .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name")
    .all()
    .map((r) => r.name);

  assert.deepEqual(tables, [
    'book_reviews',
    'books',
    'buyback_requests',
    'comment_likes',
    'community_comments',
    'community_posts',
    'contact_messages',
    'counters',
    'order_items',
    'orders',
    'point_transactions',
    'post_likes',
    'sync_markers',
    'user_favorites',
    'users',
  ]);

  const userCols = db.prepare('PRAGMA table_info(users)').all().map((c) => c.name);
  assert.equal(userCols.includes('password_hash'), false);
  assert.equal(userCols.includes('google_sub'), true);
  assert.equal(userCols.includes('is_official'), true);
  assert.equal(userCols.includes('joined_at'), true);
});

test('0002_seed.sql chạy 2 lần idempotent và nạp đúng dữ liệu mẫu', () => {
  const db = openDb();
  db.exec(seedSql);
  db.exec(seedSql);

  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM books').get().n, 15);
  assert.equal(db.prepare("SELECT available FROM books WHERE sku = 'SOIL-013'").get().available, 0);
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM books WHERE available = 1').get().n, 14);

  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM users').get().n, 4);
  assert.equal(db.prepare("SELECT points_balance FROM users WHERE id = 'demo-minhanh'").get().points_balance, 30);
  assert.equal(db.prepare("SELECT is_official FROM users WHERE id = 'soil-sach'").get().is_official, 1);

  const pt = db.prepare("SELECT delta, reason, expires_at FROM point_transactions WHERE user_id = 'demo-minhanh'").get();
  assert.equal(pt.delta, 30);
  assert.equal(pt.reason, 'Điểm demo ban đầu');
  assert.ok(pt.expires_at);

  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM community_posts').get().n, 5);
  assert.equal(db.prepare("SELECT pinned FROM community_posts WHERE id = 'p1'").get().pinned, 1);
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM community_comments').get().n, 12);
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM sync_markers').get().n, 5);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM post_likes WHERE user_id = 'demo-minhanh'").get().n, 0);
});

test('CHECK constraint chặn available < 0, points_balance < 0 và rollback transaction', () => {
  const db = openDb();
  db.exec(seedSql);

  assert.throws(
    () => db.prepare("UPDATE books SET available = available - 1 WHERE sku = 'SOIL-013'").run(),
    /CHECK constraint failed/
  );
  assert.throws(
    () => db.prepare("UPDATE users SET points_balance = points_balance - 31 WHERE id = 'demo-minhanh'").run(),
    /CHECK constraint failed/
  );

  // Mô phỏng rollback nguyên tử khi đặt trùng sách đã bán trong cùng batch/transaction
  db.exec('BEGIN');
  try {
    db.prepare(
      "INSERT INTO orders (code, user_id, customer_name, customer_phone, recipient_province, recipient_district, recipient_ward, recipient_address, payment_method, subtotal, shipping_fee, total) VALUES ('SS-TEST-1', 'demo-minhanh', 'Minh Anh', '0912345678', 'TP.HCM', 'Q1', 'P1', '123 Lê Lợi', 'cod', 52000, 25000, 77000)"
    ).run();
    db.prepare("UPDATE books SET available = available - 1 WHERE sku = 'SOIL-013'").run();
    db.exec('COMMIT');
    assert.fail('Phải ném lỗi CHECK constraint');
  } catch (err) {
    db.exec('ROLLBACK');
    assert.match(err.message, /CHECK constraint failed/);
  }
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM orders WHERE code = 'SS-TEST-1'").get().n, 0);
});

test('idx_points_unique_grant chặn cộng trùng Điểm Xanh cho review/buyback', () => {
  const db = openDb();
  db.exec(seedSql);

  const insertGrant = db.prepare(
    "INSERT INTO point_transactions (id, user_id, delta, reason, ref_type, ref_id) VALUES (?, 'demo-minhanh', 10, 'Thưởng đánh giá', 'review', 'rev-1')"
  );
  insertGrant.run('pt-1');
  assert.throws(() => insertGrant.run('pt-2'), /UNIQUE constraint failed/);
});

test('worker/lib/db.js helpers hoạt động đúng với SQLite/D1', async () => {
  assert.deepEqual(parseJson('["a"]', []), ['a']);
  assert.deepEqual(parseJson('invalid-json', []), []);
  assert.equal(parseJson('null', null), null);
  assert.match(nowIso(), /^\d{4}-\d{2}-\d{2}T/);

  const rawDb = openDb();
  rawDb.exec(seedSql);
  const d1 = makeD1Adapter(rawDb);

  assert.equal(await nextCounter(d1, 'order'), 1);
  assert.equal(await nextCounter(d1, 'order'), 2);

  await d1.batch(bumpSyncStmts(d1, ['books', 'orders', 'books'], '2026-12-06T00:00:00.000Z'));
  assert.equal(rawDb.prepare("SELECT version FROM sync_markers WHERE scope = 'books'").get().version, 2);
  assert.equal(rawDb.prepare("SELECT version FROM sync_markers WHERE scope = 'orders'").get().version, 2);
  assert.equal(rawDb.prepare("SELECT version FROM sync_markers WHERE scope = 'community'").get().version, 1);
});

test('0005_diem_xanh_v2.sql tạo review_helpful, thêm cột, quy đổi x100 đúng 5 bảng và giữ nguyên points_discount', () => {
  const db = openDb();
  db.exec(seedSql);
  db.exec(contactStatusSql);
  db.exec(booksRealSql);

  // Seed thêm dữ liệu trước khi chạy 0005 để kiểm tra quy đổi x100
  db.prepare(
    "INSERT INTO point_transactions (id, user_id, delta, reason, ref_type, ref_id) VALUES ('pt-spend', 'demo-minhanh', -5, 'Dùng điểm', 'order', 'SS-OLD-1')"
  ).run();
  db.prepare(
    `INSERT INTO orders (code, user_id, customer_name, customer_phone, recipient_province, recipient_district, recipient_ward, recipient_address, payment_method, subtotal, shipping_fee, points_used, points_discount, total)
     VALUES ('SS-OLD-1', 'demo-minhanh', 'Minh Anh', '0912345678', 'TP.HCM', 'Q1', 'P1', '123 Lê Lợi', 'cod', 55000, 20000, 10, 10000, 65000)`
  ).run();
  db.prepare(
    `INSERT INTO buyback_requests (id, code, user_id, title, author, categories_json, quantity, condition, delivery, status, offer_points)
     VALUES ('bb-old-1', 'TM-0001', 'demo-minhanh', 'Nhà giả kim', 'Paulo Coelho', '["Giả tưởng"]', 1, 'Tốt', 'ship', 'Đã báo giá', 25),
            ('bb-old-2', 'TM-0002', 'demo-minhanh', 'Mắt biếc', 'Nguyễn Nhật Ánh', '["Tình cảm"]', 1, 'Tốt', 'ship', 'Mới gửi', NULL)`
  ).run();
  db.prepare(
    `INSERT INTO book_reviews (id, book_sku, user_id, rating, body, status, points_awarded)
     VALUES ('rev-old-1', 'SOIL-001', 'demo-minhanh', 5, 'Sách rất hay và đáng đọc lại nhiều lần.', 'approved', 3),
            ('rev-old-2', 'SOIL-002', 'demo-ngocdiep', 4, 'Đang chờ duyệt nên chưa có điểm thưởng.', 'pending', 0)`
  ).run();

  db.exec(diemXanhV2Sql);

  // Kiểm bảng & cột mới
  const hasHelpfulTable = db
    .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'review_helpful'")
    .get();
  assert.ok(hasHelpfulTable);
  assert.equal(db.prepare("SELECT helpful_count FROM book_reviews WHERE id = 'rev-old-1'").get().helpful_count, 0);
  assert.equal(db.prepare("SELECT points_awarded FROM community_posts WHERE id = 'p1'").get().points_awarded, 0);

  // Kiểm quy đổi x100 trên 5 bảng điểm + giữ nguyên points_discount
  assert.equal(db.prepare("SELECT points_balance FROM users WHERE id = 'demo-minhanh'").get().points_balance, 3000);
  assert.equal(db.prepare("SELECT delta FROM point_transactions WHERE id = 'pt-demo-minhanh-init'").get().delta, 3000);
  assert.equal(db.prepare("SELECT delta FROM point_transactions WHERE id = 'pt-spend'").get().delta, -500);
  const ord = db.prepare("SELECT points_used, points_discount FROM orders WHERE code = 'SS-OLD-1'").get();
  assert.equal(ord.points_used, 1000);
  assert.equal(ord.points_discount, 10000);
  assert.equal(db.prepare("SELECT offer_points FROM buyback_requests WHERE id = 'bb-old-1'").get().offer_points, 2500);
  assert.equal(db.prepare("SELECT offer_points FROM buyback_requests WHERE id = 'bb-old-2'").get().offer_points, null);
  assert.equal(db.prepare("SELECT points_awarded FROM book_reviews WHERE id = 'rev-old-1'").get().points_awarded, 300);
  assert.equal(db.prepare("SELECT points_awarded FROM book_reviews WHERE id = 'rev-old-2'").get().points_awarded, 0);

  // Unique index chặn trùng cả community_post & review_helpful
  for (const [refType, refId] of [
    ['community_post', 'p1'],
    ['review_helpful', 'rev-old-1:demo-ngocdiep'],
  ]) {
    const stmt = db.prepare(
      `INSERT INTO point_transactions (id, user_id, delta, reason, ref_type, ref_id) VALUES (?, 'demo-minhanh', 50, 'Thưởng', ?, ?)`
    );
    stmt.run(`pt-${refType}-1`, refType, refId);
    assert.throws(() => stmt.run(`pt-${refType}-2`, refType, refId), /UNIQUE constraint failed/);
  }
});

test('0006_post_helpful_points.sql tạo idx_points_unique_grant chặn trùng ref_type = post_helpful', () => {
  const db = openDb();
  db.exec(seedSql);
  db.exec(contactStatusSql);
  db.exec(booksRealSql);
  db.exec(diemXanhV2Sql);
  db.exec(postHelpfulSql);
  db.exec(hiddenSql);

  const stmt = db.prepare(
    `INSERT INTO point_transactions (id, user_id, delta, reason, ref_type, ref_id) VALUES (?, 'demo-minhanh', 5, 'Bài viết cộng đồng nhận lượt hữu ích', 'post_helpful', ?)`
  );
  stmt.run('pt-post-helpful-1', 'p2:demo-ngocdiep');
  assert.throws(() => stmt.run('pt-post-helpful-2', 'p2:demo-ngocdiep'), /UNIQUE constraint failed/);

  // Giao dịch âm (hoàn/trừ) không bị chặn bởi partial unique index WHERE delta > 0
  db.prepare(
    `INSERT INTO point_transactions (id, user_id, delta, reason, ref_type, ref_id) VALUES ('pt-post-helpful-neg', 'demo-minhanh', -5, 'Điều chỉnh', 'post_helpful', 'p2:demo-ngocdiep')`
  ).run();
});

test('0007_admin_books_hidden.sql thêm cột hidden (CHECK 0/1), index và đồng bộ counter book', () => {
  const db = openDb();
  db.exec(seedSql);
  db.exec(contactStatusSql);
  db.exec(booksRealSql);
  db.exec(diemXanhV2Sql);
  db.exec(postHelpfulSql);
  db.exec(hiddenSql);

  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM books WHERE hidden = 0').get().n, 15);
  assert.equal(db.prepare("SELECT seq FROM counters WHERE name = 'book'").get().seq, 15);
  assert.ok(db.prepare("SELECT 1 FROM sqlite_master WHERE name = 'idx_books_public'").get());
  assert.throws(() => db.prepare("UPDATE books SET hidden = 2 WHERE sku = 'SOIL-001'").run(), /CHECK constraint failed/);
});