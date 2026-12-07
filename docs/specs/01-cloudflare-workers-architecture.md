# Spec 01 — Kiến trúc Soil Sách trên Cloudflare Workers + D1 + R2

## 1. Kiến trúc tổng thể & Nguyên tắc `ponytail`
- **Single Cloudflare Worker + Static Assets:**
  - Frontend React SPA (`vite build` -> `./dist`) phục vụ qua Workers Static Assets (`not_found_handling: "single-page-application"`).
  - Backend API (`/api/*`) chạy Hono JS ESM (`worker/index.js`) với `"run_worker_first": ["/api/*"]`. Mọi route non-`/api/*` đi thẳng Static Assets / SPA fallback không tốn CPU Worker.
  - Không dùng `@cloudflare/vite-plugin` vì dự án đang dùng `vite@^8.4.1` (tránh xung đột peerDependencies). Dev trên Windows dùng `vite` (port `5173`, proxy `/api` -> `http://localhost:8787`, `changeOrigin: false`) chạy song song `wrangler dev --port 8787` (mô phỏng D1 + R2 local trong `.wrangler/state/`) qua `scripts/dev.mjs` dùng `node:child_process` chuẩn Windows PowerShell. Kiểm tra bundle Worker thật bằng `npm run preview:worker`.
  - **Chia sẻ hằng số & luật (`shared/`):** Tách hằng số thuần (`SHIPPING_FEE`, `CATEGORIES`, `CONDITIONS`, `POINT_VALUE`, `POINTS_MAX_RATIO`, `ORDER_STEPS`, `BUYBACK_STATUS`, `LIMITS`, `isValidPhone`, `contentRuleError`, `normalize`) ra `shared/constants.js` và `shared/rules.js` để cả `src/` và `worker/` import trực tiếp (`src/lib/constants.js` và `src/lib/format.js` re-export từ `shared/`).
  - **Dependency tối thiểu:** chỉ thêm `hono` (`dependencies`), `wrangler` và `eslint` (`devDependencies`). Auth (Google OAuth 2.0 PKCE S256, `HttpOnly` HMAC cookie), test runner (`node --test`) đều dùng Web Crypto API và Node stdlib.

## 2. Cấu trúc thư mục mục tiêu
```text
soil-sach/
├── .github/workflows/
│   ├── ci.yml
│   └── deploy.yml
├── docs/
│   ├── specs/01-cloudflare-workers-architecture.md
│   ├── tickets/T01.md .. T12.md
│   ├── progress.md
│   └── onboarding-cloudflare.md
├── migrations/
│   ├── 0001_init.sql
│   ├── 0002_seed.sql
│   ├── 0003_contact_status.sql
│   └── 0004_books_real_data.sql
├── shared/
│   ├── constants.js
│   └── rules.js
├── scripts/
│   └── dev.mjs
├── worker/
│   ├── index.js
│   ├── lib/
│   │   ├── db.js
│   │   ├── http.js
│   │   ├── crypto.js
│   │   └── session.js
│   └── routes/
│       ├── auth.js
│       ├── account.js
│       ├── users.js
│       ├── books.js
│       ├── orders.js
│       ├── buybacks.js
│       ├── community.js
│       ├── reviews.js
│       ├── contact.js
│       ├── media.js
│       ├── sync.js
│       ├── admin.js
│       └── demo.js
├── test/
│   ├── rules.test.js
│   ├── health.test.js
│   ├── d1-schema.test.js
│   ├── auth.test.js
│   ├── media-books.test.js
│   ├── orders.test.js
│   ├── buybacks-reviews.test.js
│   ├── community.test.js
│   ├── sync-admin-public.test.js
│   ├── admin-ui.test.js
│   └── books-real-data.test.js
├── src/
│   ├── lib/api.js
│   ├── lib/sync.js
│   └── pages/
│       ├── Admin.jsx
│       ├── Contact.jsx
│       └── PublicProfile.jsx
├── wrangler.jsonc
├── eslint.config.js
├── .dev.vars.example
├── README.md
└── package.json
```

## 3. Biến môi trường, Bindings & `wrangler.jsonc`
- `DB`: D1 Binding (`database_name: "soil-sach-db"`, `migrations_dir: "migrations"`).
- `R2`: R2 Binding (`bucket_name: "soil-sach-media"`).
- `ALLOW_DEMO_TOOLS`: Env var đặt `"false"` trong `wrangler.jsonc` `[vars]` ngay từ bản production đầu (không bật nút Reset Demo hay Demo tools trên production). Chỉ `.dev.vars.example` ghi hướng dẫn bật `"true"` nếu dev local cần dùng Demo fallback.
- `ADMIN_EMAILS`: Env var danh sách email admin (phân tách bởi dấu phẩy) để cấp `role='admin'` khi email Google khớp.
- `SESSION_SECRET`: Secret ký HMAC-SHA256 cho `HttpOnly` session, OAuth state cookie & guest receipt cookie (bắt buộc ở prod).
- `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`: Secret Google OAuth 2.0 (tùy chọn khi dev local; thiếu -> chỉ dùng `POST /api/auth/demo` ở local khi `ALLOW_DEMO_TOOLS="true"`).
- Scripts trong `package.json` tương thích 100% Windows PowerShell: `dev`, `dev:web`, `dev:worker`, `db:migrate:local`, `lint`, `test`, `build`, `preview:worker`.

## 4. Thiết kế D1 Schema (`migrations/0001_init.sql`)
- Dùng `env.DB.batch([...])` cho transaction nguyên tử (D1 không hỗ trợ `BEGIN/COMMIT` thủ công và luôn bật FK).
- Đủ **15 bảng** với PK/FK, `CHECK` và `INDEX` đầy đủ:

```sql
-- 1. Người dùng
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  username TEXT NOT NULL UNIQUE,
  email TEXT NOT NULL UNIQUE,
  phone TEXT DEFAULT '',
  name TEXT NOT NULL,
  display_name TEXT NOT NULL,
  avatar_url TEXT DEFAULT '',
  bio TEXT DEFAULT '',
  role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')),
  google_sub TEXT UNIQUE,
  public_shelf INTEGER NOT NULL DEFAULT 0 CHECK (public_shelf IN (0, 1)),
  fav_categories_json TEXT NOT NULL DEFAULT '[]',
  addresses_json TEXT NOT NULL DEFAULT '[]',
  points_balance INTEGER NOT NULL DEFAULT 0 CHECK (points_balance >= 0),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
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
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  book_sku TEXT REFERENCES books(sku) ON DELETE SET NULL,
  images_json TEXT NOT NULL DEFAULT '[]',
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
```

- **Chống double-buy nguyên tử & phân biệt lỗi (`1 cuốn 1 bản`):**
  1. Đọc danh sách sách theo `skus` và `points_balance` hiện tại của user trước khi batch để kiểm tra sớm sách không tồn tại / đã bán hoặc điểm vượt quá số dư / mức tối đa 20%.
  2. Sinh mã đơn bằng `INSERT INTO counters ... ON CONFLICT DO UPDATE SET seq = seq + 1 RETURNING seq`.
  3. Thực thi `env.DB.batch([...])`: `INSERT INTO orders`, `INSERT INTO order_items` (FK `book_sku REFERENCES books(sku)`), `UPDATE books SET available = available - 1 WHERE sku = ?` (nếu đã bán sẽ vi phạm `CHECK (available IN (0, 1))` và rollback toàn bộ batch), trừ điểm `UPDATE users SET points_balance = points_balance - ? WHERE id = ?` (nếu không đủ điểm sẽ vi phạm `CHECK (points_balance >= 0)` và rollback), ghi `point_transactions` (nếu dùng điểm), cập nhật `sync_markers` (`books`, `orders`).
  4. Khi bắt `SQLITE_CONSTRAINT`: kiểm tra thông báo lỗi constraint hoặc truy vấn lại trạng thái `available` của các `book_sku` trong đơn để phân biệt chính xác:
     - Sách vừa có người mua (`available = 0` / constraint trên `books.available`) -> trả **`409 Conflict`** báo rõ đúng cuốn sách đã bán theo `pa.md`.
     - Điểm không đủ hoặc dữ liệu/FK không hợp lệ (`points_balance` / constraint khác) -> trả **`400 Bad Request`**.
- **Seed (`0002_seed.sql`):** Idempotent (`INSERT OR IGNORE`): 15 cuốn từ `data/books.json` (`SOIL-013` `available=0`), 4 thành viên mẫu (`soil-sach` official, `demo-minhanh` +30 Điểm Xanh, `demo-ngocdiep`, `demo-baongoc`), 5 bài cộng đồng (`p1` ghim + `p2..p5`), 12 bình luận (`c1..c12`), likes mẫu (`demo-minhanh` 0 like), 5 dòng `sync_markers` (`books`, `orders`, `buybacks`, `community`, `reviews`).

## 5. R2 Object Storage (`/api/uploads`, `/api/media/*`)
- **Quy ước key:** `<scope>/<userId>/<uuid>.<ext>` (riêng `scope === 'books'` dùng `books/<sku>/<uuid>.<ext>` và **bắt buộc `role === 'admin'`**).
- Upload trực tiếp qua Worker binding `env.R2.put` (tối đa 2MB cho `avatars/`, 5MB cho `buybacks/`, `community/`, `reviews/`, `books/`).
- Bắt buộc kiểm tra **magic bytes** (JPEG/PNG/WebP) thay vì chỉ tin `Content-Type` client. Reject path traversal. *(Ghi chú: bổ sung WebP bên cạnh JPG/PNG và sẽ đồng bộ ghi chú định dạng với `docs/page-specs.md` mục §1.5 và §4.3.)*
- `GET /api/media/buybacks/*` tách `userId` thẳng từ key prefix (`buybacks/<userId>/...`) để kiểm tra đúng chủ `userId` hoặc `role === 'admin'` (người lạ `403`).
- Các scope công khai cache `public, max-age=31536000, immutable` + `ETag` + `X-Content-Type-Options: nosniff`.
- Chưa có ảnh thật vẫn giữ placeholder `#EAE3D8` theo `product.md` §2.

## 6. API Contracts (`/api/*`)
- Health: `GET /api/health`
- Sync: `GET /api/sync` (`ETag` / `304`)
- Auth & Runtime Flags (**chỉ dùng Google OAuth 2.0**, bỏ hẳn đăng ký/đăng nhập Email+Mật khẩu, Quên mật khẩu, Đổi mật khẩu và nút Facebook):
  - `GET /api/auth/google/start` (PKCE S256) & `GET /api/auth/google/callback`: lưu `state` và `code_verifier` trong cookie `HttpOnly` ngắn hạn ký HMAC (không thêm bảng D1). Khi email Google (`email_verified = true`) khớp `ADMIN_EMAILS` -> cấp `role='admin'`; nếu trùng user đã có -> liên kết `google_sub`.
  - `GET /api/auth/me`: trả user hiện tại (hoặc `null`) kèm `{ demoToolsEnabled, googleOAuthEnabled }` để SPA ẩn/hiện nút Demo ở local (luôn ẩn khi `ALLOW_DEMO_TOOLS="false"` trên production).
  - `POST /api/auth/logout`: xóa cookie phiên.
  - `POST /api/auth/demo`: chỉ chạy khi `ALLOW_DEMO_TOOLS === 'true'` lúc dev local nếu chưa có Google Secret.
- Account & Public Profile: `PATCH /api/account/profile`, `PUT /api/account/addresses`, `POST /api/account/favorites/:sku`, `GET /api/users/:username` (ẩn email/SĐT/địa chỉ/Điểm Xanh; `shelf: null` nếu `public_shelf=0`).
- Books: `GET /api/books`, `GET /api/books/:slug`
- Cart: giữ `localStorage` ở client (YAGNI DB cart), validate live khi vào giỏ/checkout
- Orders: `POST /api/orders` (server tự tính tổng + `SHIPPING_FEE` + max 20% điểm, set cookie `soil_order_receipt` cho khách vãng lai; giữ mã QR minh họa COD/VietQR/MoMo để chạy trọn flow nhưng lưu đơn thật vào D1), `GET /api/orders`, `GET /api/orders/track?code=&phone=` (che địa chỉ), `GET /api/orders/:code`
- Buybacks & Reviews: `GET /api/buybacks`, `POST /api/buybacks`, `PATCH /api/buybacks/:id`, `POST /api/reviews` (giới hạn 1 đánh giá/cuốn/user; nhãn `"Đã mua tại Soil Sách"` kiểm đúng `sku` cuốn sách đó trong đơn hoàn tất)
- Community: `GET /api/community/posts`, `GET /api/community/posts/:id`, `POST /api/community/posts`, `PATCH /api/community/posts/:id`, `DELETE /api/community/posts/:id`, `POST /api/community/posts/:id/like`, `POST /api/community/posts/:id/comments`, `POST /api/community/comments/:id/like` (kiểm `contentRuleError` ở cả server & client)
- Contact & Media: `POST /api/contact` (form `/lien-he` dùng 1 ô `"Email hoặc SĐT"`), `POST /api/uploads`, `GET /api/media/*`
- Admin & Demo: trang `/quan-tri` + API `/api/admin/*` (`role='admin'`: `GET` danh sách đơn hàng, thu mua, đánh giá, bài viết cộng đồng, liên hệ + `POST`/`PATCH` duyệt đơn, thu mua, đánh giá, cộng đồng, liên hệ) và `/api/demo/*` (chỉ bật khi `ALLOW_DEMO_TOOLS === 'true'`, không bật trên production) dùng chung state machine.

## 7. Realtime tối giản (`ponytail`)
- Dùng Conditional Polling `GET /api/sync` (đọc 5 dòng `sync_markers`, trả `ETag` -> `304 Not Modified`), hook `usePollSync` poll 15s khi tab active (`!document.hidden`), sync lại khi quay lại tab. Dễ nâng cấp lên Durable Objects WebSocket nếu lưu lượng tăng.

## 8. CI/CD, `wrangler.jsonc` & Onboarding (`Coder != Chủ tài khoản Cloudflare`)
- Tham khảo `https://onboarding.orangecloud.vn/`.
- **`wrangler.jsonc` trước bước onboarding:** Đặt sẵn `database_id` placeholder dạng UUID hợp lệ (ví dụ `00000000-0000-0000-0000-000000000000`) ngay từ `T01` để `wrangler dev` local và `npx wrangler deploy --dry-run` trong `ci.yml` chạy thông trước khi chủ repo cập nhật `database_id` thật ở `T09`.
- Chủ repo onboard 1 lần (`T09`): tạo D1 + R2, điền `database_id` thật vào `wrangler.jsonc`, set Worker Secrets (`SESSION_SECRET`, optional `GOOGLE_CLIENT_ID`/`SECRET`), tạo Cloudflare API Token tối thiểu nạp 2 GitHub Secrets (`CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`).
- Coder hàng ngày: dev offline local trên Windows bằng `npm run dev`; mở PR chạy `ci.yml` (`lint`, `test`, `build`, local D1 migrate, `wrangler deploy --dry-run`); merge `main` chạy `deploy.yml` (`wrangler d1 migrations apply DB --remote` + `wrangler deploy` + verify `/api/health`).

## 9. Acceptance Criteria tổng thể
1. Toàn bộ 10 vertical slice (`T01`–`T10`) chạy thông trên Windows PowerShell (`npm run lint`, `npm test`, `npm run build`, `npm run preview:worker`).
2. Dữ liệu sách, đơn hàng, thu mua, tài khoản, Điểm Xanh, cộng đồng, đánh giá và liên hệ lưu bền vững trên D1; ảnh lưu trên R2 và kiểm tra magic bytes + phân quyền `buybacks/*`.
3. Cơ chế chống double-buy nguyên tử (`env.DB.batch` + `CHECK (available IN (0, 1))`) đảm bảo mỗi cuốn chỉ bán tối đa 1 lần; tranh chấp đồng thời trả `409 Conflict` và rollback sạch `points_balance`.
4. Auth chỉ dùng Google OAuth 2.0 PKCE S256 (`HttpOnly` HMAC cookie, cấp `role='admin'` qua `ADMIN_EMAILS`); `POST /api/auth/demo` chỉ bật khi dev local với `ALLOW_DEMO_TOOLS='true'` (mặc định production là `'false'`).
5. Thanh toán giữ mã QR minh họa (COD/VietQR/MoMo) để chạy trọn flow nhưng lưu đơn thật vào D1.
6. Giao diện giữ nguyên tiếng Việt, nhãn **ĐÃ BÁN**, placeholder `#EAE3D8`, các `[TBD: ...]` chưa chốt, và đạt kiểm tra trên 3 breakpoint (`>=1024px`, `640–1023px`, `<640px`).
7. CI/CD GitHub Actions kiểm tra PR tự động và deploy D1 + Worker lên `*.workers.dev` khi merge `main`.

## 10. Quyết định kiến trúc & nghiệp vụ đã được User duyệt
1. **Production ngay từ đầu:** Đặt `ALLOW_DEMO_TOOLS = "false"` trong `wrangler.jsonc` `[vars]` (chỉ `.dev.vars.example` hướng dẫn đặt `"true"` khi dev local cần Demo). Không bật nút Reset Demo hay Demo tools trên production.
2. **Chỉ đăng nhập bằng Google OAuth 2.0:** Bỏ hẳn đăng ký/đăng nhập Email+Mật khẩu, bỏ Quên mật khẩu, bỏ Đổi mật khẩu, bỏ nút Facebook (không dùng PBKDF2 / `password_hash`). Dùng `ADMIN_EMAILS` để cấp `role='admin'` khi email Google khớp; `POST /api/auth/demo` chỉ chạy khi `ALLOW_DEMO_TOOLS === 'true'` lúc dev local.
3. **Thanh toán:** Giữ mã QR minh họa (COD/VietQR/MoMo) để chạy trọn flow nhưng lưu đơn thật vào D1.
4. **Quy tắc sản phẩm đã chốt:** Trang `/quan-tri` bảo vệ theo `role='admin'` (ẩn menu với khách/user thường, dùng chung `/api/admin/*`); nhãn `"Đã mua tại Soil Sách"` trên PDP kiểm đúng `sku` cuốn đó; giới hạn 1 đánh giá/cuốn/user; form `/lien-he` dùng 1 ô `"Email hoặc SĐT"`; giữ nguyên các `[TBD: ...]` nội dung chưa chốt.
