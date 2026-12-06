import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { bumpSyncStmts, nextCounter, nowIso, parseJson } from '../worker/lib/db.js';

const initSql = fs.readFileSync(new URL('../migrations/0001_init.sql', import.meta.url), 'utf8');
const seedSql = fs.readFileSync(new URL('../migrations/0002_seed.sql', import.meta.url), 'utf8');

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
