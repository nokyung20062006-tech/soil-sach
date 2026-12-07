import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { DatabaseSync } from 'node:sqlite';

const readText = (rel) => fs.readFileSync(new URL(`../${rel}`, import.meta.url), 'utf8');
const books = JSON.parse(readText('data/books.json'));
const publicDir = new URL('../public/', import.meta.url);

const PUB_FIELDS = ['author', 'translator', 'publisher', 'year', 'pages', 'size', 'binding'];

test('data/books.json đủ 15 sách với thông tin xuất bản và ảnh thật trên đĩa', () => {
  assert.equal(books.length, 15);
  assert.equal(fs.readdirSync(publicDir).some((name) => name.startsWith('Imgs')), false);

  for (const book of books) {
    for (const field of PUB_FIELDS) {
      const val = book[field];
      if (val !== null) {
        assert.equal(typeof val, 'string', `${book.sku}.${field}`);
        assert.equal(val.includes('[TBD'), false, `${book.sku}.${field} còn [TBD`);
        assert.ok(val.trim().length > 0, `${book.sku}.${field} rỗng`);
      }
    }

    if (book.sku === 'SOIL-007') {
      assert.equal(book.cover, '');
      assert.deepEqual(book.photos, []);
    } else {
      assert.ok(book.cover.startsWith('/books/'), `${book.sku} cover`);
      assert.ok(book.photos.length > 0, `${book.sku} photos`);
      assert.equal(book.cover, book.photos[0], `${book.sku} cover khớp photos[0]`);
      for (const rel of book.photos) {
        const fileUrl = new URL(`../public${rel}`, import.meta.url);
        assert.equal(fs.existsSync(fileUrl), true, `Thiếu ảnh ${rel}`);
      }
    }
  }
});

test('0004_books_real_data.sql chạy idempotent và khớp data/books.json trên SQLite/D1', () => {
  const db = new DatabaseSync(':memory:');
  db.exec('PRAGMA foreign_keys = ON;');
  db.exec(readText('migrations/0001_init.sql'));
  db.exec(readText('migrations/0002_seed.sql'));
  db.exec(readText('migrations/0003_contact_status.sql'));

  const m0004 = readText('migrations/0004_books_real_data.sql');
  db.exec(m0004);
  db.exec(m0004);

  const rows = db.prepare('SELECT * FROM books ORDER BY sku').all();
  assert.equal(rows.length, 15);

  const bySku = new Map(rows.map((r) => [r.sku, r]));
  for (const book of books) {
    const row = bySku.get(book.sku);
    assert.ok(row, `Thiếu ${book.sku} trong DB`);
    assert.equal(row.author, book.author);
    assert.equal(row.translator, book.translator);
    assert.equal(row.publisher, book.publisher);
    assert.equal(row.year, book.year);
    assert.equal(row.pages, book.pages);
    assert.equal(row.size, book.size);
    assert.equal(row.binding, book.binding);
    assert.equal(row.cover_url, book.cover);
    assert.deepEqual(JSON.parse(row.photos_json), book.photos);
  }

  assert.equal(bySku.get('SOIL-001').publisher, 'Văn học');
  assert.equal(bySku.get('SOIL-003').cover_url, '/books/rung-na-uy-1.webp');
  assert.equal(bySku.get('SOIL-007').cover_url, '');
  assert.equal(bySku.get('SOIL-013').available, 0);
  assert.equal(db.prepare("SELECT version FROM sync_markers WHERE scope = 'books'").get().version, 3);
});
