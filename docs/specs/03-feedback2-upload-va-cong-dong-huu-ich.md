# Spec 03 — Feedback lần 2: Điều khoản, Hình ảnh, Upload nhanh & Cộng đồng Hữu ích

- **Ngày lập:** 08/12/2026
- **Nguồn yêu cầu:** [Feedback-lan-2.md](../../../../Feedback-lan-2.md)
- **Ticket triển khai:** [T16](../tickets/T16.md)

## 1. Phạm vi thay đổi
1. **Điều khoản (`src/content/terms.js`, `docs/pa.md`):** Xóa câu `"Mỗi đầu sách cũ tại Soil Sách chỉ có đúng một cuốn, nên tình trạng còn hàng có thể thay đổi ngay trong lúc bạn mua sắm."` tại mục `3. Đặt hàng`; giữ nguyên các câu còn lại để hỗ trợ mở rộng số lượng sách sau này.
2. **Liên hệ (`src/pages/Contact.jsx`):** Trong FAQ `"Làm sao để bán lại sách cũ?"`, bổ sung liên kết `<Link to="/ban-lai-sach">Bấm vào đây để tìm hiểu thêm</Link>`.
3. **Trang chủ (`src/pages/Home.jsx`) & Bán lại sách cũ (`src/pages/SellBack.jsx`):**
   - `Home.jsx` mục `"Bán lại sách cũ cho Soil Sách"`: chuyển nút `Gửi sách bán lại` xuống dưới danh sách 3 lợi ích ở cột trái và thêm ảnh `public/soil-booth.jpg` (`602×451`) ở cột phải.
   - `SellBack.jsx` hero: áp dụng bố cục 2 cột `.hero__inner--split` với ảnh `public/sell-guide.jpg` (`321×428`) ở cột phải.
4. **Tối ưu Upload ảnh (`src/lib/api.js`, `src/lib/upload.js`, `SellBack.jsx`, `ReviewForm.jsx`, `Community.jsx`, `Account.jsx`):**
   - Bổ sung `AbortController` timeout vào `api()` (`25s` mặc định, `45s` cho `FormData` upload) tránh treo tới `300s` (5 phút) khi mạng nghẽn.
   - Nén/resize ảnh client-side bằng `<canvas>` (`maxDim = 1600px` cho sách/bài viết/review, `512px` cho avatar; nền trắng JPEG `0.82`), nhận file gốc tối đa `15MB` rồi kiểm ngưỡng `5MB` (`2MB` avatar) sau nén trước khi gửi Worker/R2.
   - Tải song song giới hạn (`concurrency = 3`), cập nhật UI ngay khi từng ảnh hoàn tất và hiển thị tiến độ `Đang tải ảnh (x/y)...`.
5. **Hình thức giao sách:** Giữ nguyên.
6. **Cộng đồng — Nút `Hữu ích` & cộng `+5 Điểm Xanh` cho OP:**
   - `migrations/0006_post_helpful_points.sql`: mở rộng `idx_points_unique_grant` hỗ trợ `'post_helpful'`.
   - `POST /api/community/posts/:id/like`: chuyển thành vote 1 chiều (giống `/api/reviews/:id/helpful`), chặn OP tự vote (`403`), chặn bài `pending`/`hidden` (`404`/`409`), chặn vote trùng & race (`409`), batch atomic thêm `post_likes`, cập nhật `likes_count`, cộng `+5` Điểm Xanh (hạn 12 tháng, `ref_type = 'post_helpful'`, `ref_id = '<postId>:<userId>'`) và bump `sync_markers('community')`.
   - UI bài viết đổi `"Thích"` / `"lượt thích"` → `"Hữu ích"` / `"lượt hữu ích"`, ẩn nút tự vote với OP, hiện `Đã thấy hữu ích` sau khi bấm. Bình luận giữ nguyên `Thích`.
