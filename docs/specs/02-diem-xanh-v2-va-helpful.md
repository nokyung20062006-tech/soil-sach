# Spec 02 — Điểm Xanh v2 (`100 điểm = 1.000đ`), Thưởng bài viết & Hữu ích (Helpful)

- **Ngày lập:** 07/12/2026
- **Trạng thái:** Đã chốt nghiệp vụ với chủ dự án
- **Ticket triển khai:** [T14](../tickets/T14.md)

## 1. Bối cảnh & Mục tiêu
Cập nhật đơn vị và cơ chế tích lũy **Điểm Xanh** theo bảng quy đổi mới của Soil Sách:
- **Tỉ lệ quy đổi mới:** `100 Điểm Xanh = 1.000đ` (`POINT_VALUE = 10`, tức `1 điểm = 10đ`, thay cho `1.000đ/điểm` trước đây). Toàn bộ số dư và lịch sử điểm hiện có trong D1 được quy đổi `x100` để bảo toàn nguyên giá trị VNĐ.
- **Quy tắc thưởng duyệt Đánh giá sách (`book_reviews`) & Bài viết Cộng đồng (`community_posts`):**
  - Nội dung **trên 600 ký tự** (`body.trim().length > 600`): **`+100` Điểm Xanh**.
  - Có **ảnh thực tế đính kèm** (`images.length > 0`): **`+50` Điểm Xanh**.
  - Cộng dồn tối đa **`150` Điểm Xanh**; nội dung từ `20–600` ký tự vẫn được đăng và duyệt (`+0` điểm chữ, vẫn `+50` điểm nếu có ảnh).
  - Mỗi bài viết Cộng đồng (`post.id`) chỉ nhận thưởng tối đa **1 lần** trong suốt vòng đời (chống trùng khi tác giả sửa bài hoặc Admin ẩn rồi duyệt lại).
- **Bình chọn Hữu ích (`Helpful`) trên Đánh giá sách:**
  - Người dùng đã đăng nhập bấm **Hữu ích** trên đánh giá đã duyệt (`status = 'approved'`), một chiều (không bỏ/toggle), mỗi người tối đa 1 lượt/review, không tự bấm đánh giá của chính mình (`403`).
  - Mỗi lượt Hữu ích cộng **`+5` Điểm Xanh** (hạn `12` tháng) cho tác giả đánh giá.

## 2. Thiết kế D1 Schema (`migrations/0005_diem_xanh_v2.sql`)
- Tạo bảng `review_helpful (review_id, user_id, created_at, PRIMARY KEY (review_id, user_id))` + index `idx_review_helpful_user`.
- Thêm cột `helpful_count INTEGER NOT NULL DEFAULT 0 CHECK (helpful_count >= 0)` vào `book_reviews`.
- Thêm cột `points_awarded INTEGER NOT NULL DEFAULT 0 CHECK (points_awarded >= 0)` vào `community_posts`.
- Mở rộng unique index `idx_points_unique_grant ON point_transactions(ref_type, ref_id) WHERE ref_type IN ('review', 'buyback', 'community_post', 'review_helpful') AND delta > 0`.
- Quy đổi `x100` một lần cho `users.points_balance`, `point_transactions.delta`, `orders.points_used`, `buyback_requests.offer_points`, `book_reviews.points_awarded` (giữ nguyên `orders.points_discount` vì đã lưu theo VNĐ).

## 3. Shared Constants & Rules
- `shared/constants.js`: `POINT_VALUE = 10`, `POINT_LIFETIME_MONTHS = 12`, `REVIEW_LONG_CHARS = 600`, `POINTS_LONG_CONTENT = 100`, `POINTS_WITH_IMAGE = 50`, `POINTS_HELPFUL_VOTE = 5`.
- `shared/rules.js`:
  - `calcContentPoints(body, images)`: trả `0 | 50 | 100 | 150`.
  - `formatPoints(n)`: định dạng phân tách hàng nghìn kiểu Việt Nam (`3.000`).

## 4. API Contracts
- `POST /api/reviews/:id/helpful` (auth): kiểm tra `404` (không tồn tại / chưa duyệt với người ngoài), `409` (chưa duyệt với tác giả/admin hoặc đã vote rồi), `403` (tự bấm bài mình), batch atomic thêm `review_helpful` + cập nhật `helpful_count` + cộng `+5` Điểm Xanh (`expires_at = +12 tháng`, `ref_type = 'review_helpful'`, `ref_id = '<reviewId>:<userId>'`) + bump sync `reviews` -> trả `{ helpful: true, helpfulCount }`.
- `GET /api/books/:slug`, `GET /api/admin/reviews`, `GET /api/users/:username`: bổ sung `helpfulCount` (và `helpfulByMe` trên `GET /api/books/:slug`).
- `moderateReview` (`worker/routes/reviews.js`): tính `calcContentPoints(row.body, images)`; khi `0` điểm chỉ cập nhật `status = 'approved'`, không chèn `point_transactions` `delta = 0`.
- `POST /api/admin/community/posts/:id/moderate`: xét thưởng khi `nextStatus === 'published' && row.status === 'pending' && Number(row.points_awarded || 0) === 0`; batch atomic kèm guard `WHERE EXISTS (... status = 'pending' AND points_awarded = 0)` + `idx_points_unique_grant`; giữ nguyên `updated_at`.
- `POST /api/demo/reset` & demo advance (`worker/routes/demo.js`): xóa `review_helpful` khi reset, `points_balance = 3000`, `offerPoints = 2000`.

> **Mở rộng ở `T16` ([Spec 03](03-feedback2-upload-va-cong-dong-huu-ich.md)):** Áp dụng cơ chế bình chọn **Hữu ích** 1 chiều (`+5` Điểm Xanh, hạn `12` tháng) cho cả bài viết Cộng đồng đã `published` qua `POST /api/community/posts/:id/like` (`ref_type = 'post_helpful'`, `migrations/0006_post_helpful_points.sql`).
