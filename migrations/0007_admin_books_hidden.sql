-- T18: ẩn/hiện sách khỏi cửa hàng + đồng bộ counter SKU.
ALTER TABLE books ADD COLUMN hidden INTEGER NOT NULL DEFAULT 0 CHECK (hidden IN (0, 1));
CREATE INDEX IF NOT EXISTS idx_books_public ON books(hidden, available);
INSERT INTO counters (name, seq)
SELECT 'book', COALESCE(MAX(CAST(SUBSTR(sku, 6) AS INTEGER)), 0) FROM books
WHERE sku LIKE 'SOIL-%' AND SUBSTR(sku, 6) != '' AND SUBSTR(sku, 6) NOT GLOB '*[^0-9]*'
ON CONFLICT(name) DO UPDATE SET seq = MAX(counters.seq, excluded.seq);
