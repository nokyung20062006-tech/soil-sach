-- 0001_init.sql — Schema D1 (SQLite) cho Soil Sách (15 bảng)

-- 1. Người dùng (chỉ Google OAuth 2.0, không lưu password_hash)
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  google_sub TEXT UNIQUE,
  email TEXT NOT NULL UNIQUE,
  role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')),
  is_official INTEGER NOT NULL DEFAULT 0 CHECK (is_official IN (0, 1)),
  name TEXT NOT NULL,
  display_name TEXT NOT NULL,
  username TEXT NOT NULL UNIQUE,
  avatar_url TEXT DEFAULT '',
  bio TEXT DEFAULT '',
  fav_categories_json TEXT NOT NULL DEFAULT '[]',
  phone TEXT DEFAULT '',
  public_shelf INTEGER NOT NULL DEFAULT 0 CHECK (public_shelf IN (0, 1)),
  addresses_json TEXT NOT NULL DEFAULT '[]',
  points_balance INTEGER NOT NULL DEFAULT 0 CHECK (points_balance >= 0),
  joined_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- 2. Sách (1 cuốn = 1 bản)
CREATE TABLE IF NOT EXISTS books (
  sku TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  author TEXT NOT NULL,
  categories_json TEXT NOT NULL,
  condition TEXT NOT NULL,
  cover_price INTEGER CHECK (cover_price IS NULL OR cover_price >= 0),
  price INTEGER NOT NULL CHECK (price >= 0),
  available INTEGER NOT NULL DEFAULT 1 CHECK (available IN (0, 1)),
  original_title TEXT DEFAULT '',
  author_country TEXT DEFAULT '',
  language TEXT DEFAULT '',
  translator TEXT DEFAULT '',
  publisher TEXT DEFAULT '',
  year TEXT DEFAULT '',
  pages TEXT DEFAULT '',
  size TEXT DEFAULT '',
  binding TEXT DEFAULT '',
  isbn TEXT,
  flaw TEXT DEFAULT '',
  checklist_json TEXT NOT NULL DEFAULT '{}',
  seller_note TEXT DEFAULT '',
  price_reason TEXT DEFAULT '',
  listed_at TEXT DEFAULT '',
  cover_url TEXT DEFAULT '',
  photos_json TEXT NOT NULL DEFAULT '[]',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_books_avail ON books(available);

-- 3. Sách yêu thích
CREATE TABLE IF NOT EXISTS user_favorites (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  book_sku TEXT NOT NULL REFERENCES books(sku) ON DELETE CASCADE,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (user_id, book_sku)
);

-- 4. Lịch sử Điểm Xanh (chống cộng trùng review/buyback)
CREATE TABLE IF NOT EXISTS point_transactions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  delta INTEGER NOT NULL,
  reason TEXT NOT NULL,
  ref_type TEXT NOT NULL DEFAULT 'system',
  ref_id TEXT NOT NULL DEFAULT '',
  expires_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_points_user ON point_transactions(user_id, created_at DESC);
CREATE UNIQUE INDEX IF NOT EXISTS idx_points_unique_grant
  ON point_transactions(ref_type, ref_id)
  WHERE ref_type IN ('review', 'buyback') AND delta > 0;

-- 5. Đơn hàng
CREATE TABLE IF NOT EXISTS orders (
  code TEXT PRIMARY KEY,
  user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  guest_token_hash TEXT DEFAULT '',
  customer_name TEXT NOT NULL,
  customer_phone TEXT NOT NULL,
  customer_email TEXT DEFAULT '',
  recipient_province TEXT NOT NULL,
  recipient_district TEXT NOT NULL,
  recipient_ward TEXT NOT NULL,
  recipient_address TEXT NOT NULL,
  recipient_note TEXT DEFAULT '',
  payment_method TEXT NOT NULL,
  payment_confirmed INTEGER NOT NULL DEFAULT 0 CHECK (payment_confirmed IN (0, 1)),
  subtotal INTEGER NOT NULL CHECK (subtotal >= 0),
  shipping_fee INTEGER NOT NULL CHECK (shipping_fee >= 0),
  points_used INTEGER NOT NULL DEFAULT 0 CHECK (points_used >= 0),
  points_discount INTEGER NOT NULL DEFAULT 0 CHECK (points_discount >= 0),
  total INTEGER NOT NULL CHECK (total >= 0),
  status TEXT NOT NULL DEFAULT 'pending',
  cancel_reason TEXT DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_orders_user ON orders(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_orders_track ON orders(code, customer_phone);

-- 6. Chi tiết đơn hàng
CREATE TABLE IF NOT EXISTS order_items (
  id TEXT PRIMARY KEY,
  order_code TEXT NOT NULL REFERENCES orders(code) ON DELETE CASCADE,
  book_sku TEXT NOT NULL REFERENCES books(sku),
  title TEXT NOT NULL,
  price INTEGER NOT NULL CHECK (price >= 0)
);
CREATE INDEX IF NOT EXISTS idx_order_items_order ON order_items(order_code);

-- 7. Yêu cầu thu mua sách
CREATE TABLE IF NOT EXISTS buyback_requests (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  author TEXT NOT NULL,
  publisher TEXT DEFAULT '',
  year TEXT DEFAULT '',
  isbn TEXT DEFAULT '',
  categories_json TEXT NOT NULL,
  quantity INTEGER NOT NULL CHECK (quantity BETWEEN 1 AND 50),
  condition TEXT NOT NULL,
  yellowing TEXT DEFAULT '',
  markings TEXT DEFAULT '',
  cover_tear TEXT DEFAULT '',
  missing_pages TEXT DEFAULT '',
  note TEXT DEFAULT '',
  photos_json TEXT NOT NULL DEFAULT '[]',
  delivery TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft',
  offer_points INTEGER CHECK (offer_points IS NULL OR offer_points >= 0),
  cancel_reason TEXT DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_buybacks_user ON buyback_requests(user_id, created_at DESC);

-- 8. Bài viết cộng đồng
CREATE TABLE IF NOT EXISTS community_posts (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type TEXT NOT NULL,
  title TEXT NOT NULL DEFAULT '',
  body TEXT NOT NULL,
  book_sku TEXT REFERENCES books(sku) ON DELETE SET NULL,
  images_json TEXT NOT NULL DEFAULT '[]',
  tags_json TEXT NOT NULL DEFAULT '[]',
  status TEXT NOT NULL DEFAULT 'published' CHECK (status IN ('published', 'pending', 'hidden')),
  pinned INTEGER NOT NULL DEFAULT 0 CHECK (pinned IN (0, 1)),
  likes_count INTEGER NOT NULL DEFAULT 0 CHECK (likes_count >= 0),
  comments_count INTEGER NOT NULL DEFAULT 0 CHECK (comments_count >= 0),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_posts_feed ON community_posts(status, pinned DESC, created_at DESC);

-- 9. Bình luận cộng đồng
CREATE TABLE IF NOT EXISTS community_comments (
  id TEXT PRIMARY KEY,
  post_id TEXT NOT NULL REFERENCES community_posts(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  parent_id TEXT REFERENCES community_comments(id) ON DELETE CASCADE,
  body TEXT NOT NULL,
  likes_count INTEGER NOT NULL DEFAULT 0 CHECK (likes_count >= 0),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_comments_post ON community_comments(post_id, created_at ASC);

-- 10. Lượt thích bài viết
CREATE TABLE IF NOT EXISTS post_likes (
  post_id TEXT NOT NULL REFERENCES community_posts(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (post_id, user_id)
);

-- 11. Lượt thích bình luận
CREATE TABLE IF NOT EXISTS comment_likes (
  comment_id TEXT NOT NULL REFERENCES community_comments(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (comment_id, user_id)
);

-- 12. Đánh giá sách
CREATE TABLE IF NOT EXISTS book_reviews (
  id TEXT PRIMARY KEY,
  book_sku TEXT NOT NULL REFERENCES books(sku) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
  body TEXT NOT NULL DEFAULT '',
  images_json TEXT NOT NULL DEFAULT '[]',
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  verified_buyer INTEGER NOT NULL DEFAULT 0 CHECK (verified_buyer IN (0, 1)),
  points_awarded INTEGER NOT NULL DEFAULT 0 CHECK (points_awarded >= 0),
  reviewed_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (book_sku, user_id)
);
CREATE INDEX IF NOT EXISTS idx_reviews_book_status ON book_reviews(book_sku, status, created_at DESC);

-- 13. Tin nhắn liên hệ
CREATE TABLE IF NOT EXISTS contact_messages (
  id TEXT PRIMARY KEY,
  user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  contact TEXT NOT NULL,
  topic TEXT NOT NULL,
  order_code TEXT DEFAULT '',
  message TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- 14. Bộ đếm sinh mã tuần tự
CREATE TABLE IF NOT EXISTS counters (
  name TEXT PRIMARY KEY,
  seq INTEGER NOT NULL DEFAULT 0
);

-- 15. Mốc đồng bộ Conditional Polling (đúng 5 scope)
CREATE TABLE IF NOT EXISTS sync_markers (
  scope TEXT PRIMARY KEY CHECK (scope IN ('books', 'orders', 'buybacks', 'community', 'reviews')),
  version INTEGER NOT NULL DEFAULT 1,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
