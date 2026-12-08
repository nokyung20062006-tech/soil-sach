# Spec 04 — Quản trị Kho sách (`/quan-tri?tab=kho-sach`)

- **Ticket:** `T18` (`feat/t18-admin-kho-sach`). **Trạng thái:** Đã duyệt (user duyệt 5 mặc định ở §9).
- **Nguyên tắc:** `ponytail`, tái dùng hạ tầng sẵn có (Hono, D1, R2, `upload.js`), không thêm thư viện.

## 1. Quyết định đã duyệt
1. **Không có Xóa sách** (UI lẫn API). Chỉ: Thêm, Xem (cả ẩn/đã bán), Sửa toàn bộ, Ẩn/Hiện khỏi cửa hàng (`hidden`), Đánh dấu ĐÃ BÁN/Còn hàng (`available`).
2. **Ảnh:** admin upload nhiều ảnh (tối đa 8) lên R2 qua `src/lib/upload.js` + `POST /api/uploads` `scope=books` (đã có sẵn trong `media.js`, `adminOnly`). `cover_url = photos[0] || ''`.
3. **SKU** tự sinh `SOIL-NNN` (counter `book`), **slug** sinh từ tên (`slugify`), admin sửa được, unique.

## 2. D1 — `migrations/0007_admin_books_hidden.sql`
Bảng `books` đã có `photos_json`, `cover_url`, `updated_at`, `flaw`, `checklist_json`, `seller_note`, `price_reason`... nên chỉ thêm:
```sql
ALTER TABLE books ADD COLUMN hidden INTEGER NOT NULL DEFAULT 0 CHECK (hidden IN (0, 1));
CREATE INDEX IF NOT EXISTS idx_books_public ON books(hidden, available);
INSERT INTO counters (name, seq)
SELECT 'book', COALESCE(MAX(CAST(SUBSTR(sku, 6) AS INTEGER)), 0) FROM books
WHERE sku LIKE 'SOIL-%' AND SUBSTR(sku, 6) != '' AND SUBSTR(sku, 6) NOT GLOB '*[^0-9]*'
ON CONFLICT(name) DO UPDATE SET seq = MAX(counters.seq, excluded.seq);
```
- An toàn `--remote` (ADD COLUMN default hằng số, không rebuild). Mọi `openTestDb()` trong `test/*.test.js` phải chạy thêm `0007`.
- SKU: `nextCounter(db, 'book')` (xem `worker/lib/db.js`), validate + kiểm trùng slug **trước** khi gọi counter. `padStart(3, '0')`.
- `worker/routes/demo.js` `/api/demo/reset`: nạp lại counter `('book', seedBooks.length)`.

## 3. API (`worker/routes/admin.js`, đã có `requireAdmin`; KHÔNG có DELETE)
- `GET /api/admin/books?status=&q=` — `status` ∈ `''|available|sold|hidden` (sai → 400); `available` = `!hidden && available`, `sold` = `!available`, `hidden` = `hidden` (sách vừa đã bán vừa ẩn hiện ở cả hai). `q` không dấu theo title/author/sku/slug/isbn/translator/publisher. `ORDER BY rowid DESC LIMIT 500` (`ponytail:` phân trang sau). Trả `{ books: AdminBook[] }` = `mapBookRow` + `hidden`, `createdAt`, `updatedAt`.
- `POST /api/admin/books` → `201 { book }`.
- `PATCH /api/admin/books/:sku` → `200 { book }`; sửa field và/hoặc bật/tắt `hidden`/`available`; cần ít nhất 1 field hợp lệ (400), sku không có (404).
- Thêm `slugify` vào `shared/rules.js`: `normalize(s).replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,120)`.
- Mọi ghi: `db.batch` kèm `bumpSyncStmts(db, ['books'], now)`.

### Validation (`validateBookPayload(body, existing)`; PATCH chỉ kiểm field `!== undefined`)
| Trường | Quy tắc |
| :--- | :--- |
| `title` * | 1..160 |
| `slug` | rỗng khi POST → `slugify(title)`; `/^[a-z0-9]+(?:-[a-z0-9]+)*$/`, 1..120; unique (PATCH loại trừ chính sku) |
| `author` * | 1..120 |
| `categories` * | mảng ≥1, mỗi phần tử thuộc `CATEGORIES`, bỏ trùng |
| `condition` * | thuộc `CONDITIONS` |
| `price` * | số nguyên 1..100000000 |
| `coverPrice` | rỗng/null → NULL; không bắt buộc; số nguyên 0..100000000 |
| `available`, `hidden` | boolean hoặc 0/1; mặc định true/false |
| `translator`, `publisher` | ≤120 |
| `year` | ≤80, không ép 4 số (dữ liệu có dạng "2024 (tái bản)"); nếu có thì chứa năm 4 số 1450..năm hiện tại+1 |
| `isbn` | rỗng→NULL; bỏ `-`/khoảng trắng, khớp `^(\d{9}[\dXx]\|\d{13})$` |
| `originalTitle` ≤160, `authorCountry` ≤80, `language` ≤60, `pages` ≤20, `size` ≤80, `binding` ≤60, `flaw` ≤160, `sellerNote` ≤1000, `priceReason` ≤300 | trim |
| `checklist` | null hoặc object key `yellowing`(Không/Nhẹ/Nhiều), `markings`, `coverTear`, `missingPages`(Không/Có), `clearPrint`(Có/Không) |
| `listedAt` | rỗng khi POST → hôm nay giờ VN `YYYY-MM-DD`; nếu nhập: ngày hợp lệ; sửa tay được |
| `photos` | 0..8; mỗi URL khớp `^/api/media/books/[A-Za-z0-9-]+/[A-Za-z0-9._-]+\.(jpg\|png\|webp)$` hoặc `^/books/[A-Za-z0-9._-]+\.(jpe?g\|png\|webp)$`; cấm `..`, `?`, `#`, `\` |

Lỗi: 400 (kèm `{ error, fieldErrors }`), 401/403, 404, 409 (slug trùng; mở bán lại cuốn đang nằm trong đơn chưa `cancelled`/`returned`), 503.

## 4. Cửa hàng công khai & đơn hàng
- `GET /api/books`: `WHERE hidden = 0`. `GET /api/books/:slug`: `WHERE (slug = ? OR sku = ?) AND hidden = 0` (ẩn → 404).
- Thêm lọc `hidden = 0` khi **thêm mới** favorite (`account.js`, cho phép bỏ lưu), `shelf` ở `users.js`, `POST /api/reviews` (`reviews.js`), gắn `bookSku` ở POST/PATCH bài `community.js` + `LEFT JOIN books b ON b.sku = p.book_sku AND b.hidden = 0`. KHÔNG lọc ở `orders.js fetchItemsByOrderCodes` và `GET /api/admin/reviews`.
- `POST /api/orders`: pre-check đọc `hidden`; sách ẩn → 409; atomic `UPDATE books SET available = CASE WHEN hidden = 0 THEN available - 1 ELSE -1 END, updated_at = ? WHERE sku = ?` (vi phạm CHECK → rollback batch); trong `catch SQLITE_CONSTRAINT` truy vấn lại để trả 409 đúng thông điệp.
- Mở bán lại (`available 0→1`): `UPDATE ... AND NOT EXISTS (SELECT 1 FROM order_items oi JOIN orders o ON o.code = oi.order_code WHERE oi.book_sku = books.sku AND o.status NOT IN ('cancelled','returned'))`; `meta.changes === 0` → 409 (kèm mã đơn). Kiểm tra tên cột/giá trị status thực tế trong schema trước khi viết.
- Frontend: `BookDetail.jsx` `reloadBook` bắt `err?.status === 404` → `notFound`; sách mới chưa có trong seed hiển thị trạng thái tải thay vì nháy "Không tìm thấy"; `BookCard.jsx`, `BookDetail.jsx`, `Cart.jsx` chỉ hiện giá gạch/% giảm khi `coverPrice > price`.

## 5. Sync & R2
- `Admin.jsx` thêm `'books'` vào `usePollSync`; sau lưu gọi `refreshBooks()`.
- `src/lib/upload.js` thêm tùy chọn `sku` (gắn `fd.append('sku', sku)`); thêm sách mới không truyền `sku` (key `books/<adminId>/...`). Ảnh mồ côi trên R2 chấp nhận (`ponytail:`).

## 6. UI tab "Kho sách" (`src/pages/Admin.jsx`, `src/styles.css`)
- `TABS` + `['kho-sach','Kho sách']`; `TAB_ENDPOINTS['kho-sach'] = ['/api/admin/books','books']`; `FILTERS['kho-sach']`: Tất cả / Còn hàng / Đã bán / Đang ẩn; ô tìm kiếm không dấu; nút `+ Thêm sách mới`; KHÔNG có nút Xóa.
- Desktop/tablet: bảng (Ảnh, Mã & Slug, Tên/Tác giả/Thể loại/Tình trạng, Giá bán/Giá bìa, Trạng thái, Thao tác: Sửa, ĐÃ BÁN↔Còn hàng, Ẩn↔Hiện, Xem). Mobile `<640px`: thẻ dọc.
- Modal Thêm/Sửa (full-screen trên mobile): SKU chỉ đọc; Tên/Slug (tự sinh slug đến khi admin sửa tay, preview `/book/<slug>`); Tác giả; Thể loại (chip); Tình trạng; Trạng thái bán; Hiển thị; Giá bán/Giá bìa/Lý do giá; Ảnh (upload nhiều, ảnh #1 là bìa, đặt làm bìa, ←/→, ×); Lỗi nổi bật/Mô tả/Bảng kiểm; Thông tin xuất bản; Ngày lên kệ. Disable Lưu khi đang upload; Escape đóng (confirm nếu có thay đổi).
- Toàn bộ chữ tiếng Việt có dấu.

## 7. Acceptance Criteria
1. `0007` áp dụng sạch, 15 sách cũ `hidden=0`, counter `book=15`.
2. 401/403 trên `/api/admin/books*` và upload `books`; không có API xóa.
3. POST sinh `SOIL-016`, `SOIL-017` an toàn khi song song; slug trùng 409; lưu đủ ảnh; bump `books`.
4. PATCH sửa đủ trường, bật/tắt hidden/available, chặn 409 mở bán lại sách đang trong đơn hoạt động.
5. Public lọc ẩn; `/api/books/<ẩn>` 404; trang đang mở tự thành 404.
6. `POST /api/orders` từ chối sách ẩn nguyên tử (409, rollback), kể cả race.
7. UI đủ 3 breakpoint, lọc, tìm kiếm, upload, tiếng Việt.
8. `lint`, `test`, `build`, `d1 migrations apply --local`, `wrangler deploy --dry-run` đạt.

## 8. Kế hoạch
- **Stage 1 (DB, API, tests):** `0007`, `test/admin-books.test.js`, `shared/rules.js`, `books.js`, `admin.js`, `orders.js`, `account.js`, `users.js`, `reviews.js`, `community.js`, `demo.js`, `d1-schema.test.js`, `openTestDb()` ở các test cũ.
- **Stage 2 (UI, docs):** `upload.js`, `Admin.jsx`, `BookDetail.jsx`, `BookCard.jsx`, `Cart.jsx`, `styles.css`, `docs/tickets/T18.md`, `docs/progress.md`.

## 9. Điểm đã duyệt
1. Giá bìa không bắt buộc, ẩn giá gạch/% khi không > giá bán. 2. Mở bán lại sách trong đơn hoạt động → 409. 3. Vừa đã bán vừa ẩn hiện ở cả hai bộ lọc. 4. Cho phép 0 ảnh (tối đa 8). 5. `listedAt` tự điền hôm nay, sửa tay được.
