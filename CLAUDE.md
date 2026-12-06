# Soil Sách – luật chung cho Claude Code

Website bán sách cũ **Soil Sách**, slogan **Sách cũ, chuyện mới.** Bản demo làm bằng **React thuần** (không dùng Wix).

## Chạy dự án

- `npm install` rồi `npm run dev` → http://localhost:5173. Build: `npm run build`.
- Vite + React + react-router-dom. Hằng số chung ở `src/lib/constants.js`, dữ liệu sách ở `data/books.json`, giỏ hàng ở `src/lib/cart.jsx`.
- Trang chưa làm dùng `src/pages/ComingSoon.jsx` (danh sách ở `src/App.jsx`, kèm mục đặc tả tương ứng).

## Tài liệu đặc tả (đọc trước khi làm một trang)

| File | Nội dung | Trong tài liệu gọi là |
| :---- | :---- | :---- |
| `docs/product.md` | Quy tắc chung (mục 2), Đăng nhập/Đăng ký, Trang chủ, Danh mục, Tìm kiếm, Chi tiết sách, bản đồ điều hướng, dữ liệu 15 cuốn (mục 8), danh sách TBD (mục 10) | "file Product" |
| `docs/pa.md` | Giỏ hàng, Thanh toán, Đặt hàng thành công, Theo dõi đơn hàng, Điều khoản, Về chúng tôi, luồng mua hàng (mục 7), yêu cầu triển khai (mục 8) | "file PA" |
| `docs/page-specs.md` | Thu mua sách, Liên hệ, Cộng đồng, Hồ sơ người dùng | "file Page Specs" |

- `docs/product.md` mục 2 là nguồn chuẩn cho màu, font, breakpoint, cách ghi tiền/ngày, product card. Nếu các file mâu thuẫn, theo mục 2 file Product và báo lại cho nhóm.
- Chỉ đọc phần liên quan tới việc đang làm, không cần đọc hết cả ba file mỗi lần.

## Luật bắt buộc

- **Toàn bộ chữ hiển thị bằng tiếng Việt.** Tên thương hiệu luôn viết **Soil Sách**; không đổi tên hay slogan.
- **Không tự bịa** chính sách, số liệu, địa chỉ, đối tác, tính năng chưa có trong `docs/`. Chỗ chưa chốt ghi `[TBD: ...]` và giữ nguyên marker.
- **Mọi thứ là demo:** thanh toán (COD, VietQR, MoMo), đăng nhập Google/Facebook, gửi email, vận chuyển chỉ mô phỏng và phải có nhãn **"Demo"**. Không thẻ tín dụng.
- **Dữ liệu:** sách lấy từ `data/books.json` (SKU `SOIL-001`…`SOIL-015`, trường `cover`, `photos`). Giỏ hàng, đơn hàng, Điểm Xanh, tài khoản lưu bằng `localStorage`.
- **Một cuốn, một bản:** không có nút tăng/giảm số lượng. Sách hết hiện nhãn **"ĐÃ BÁN"**.
- **Phí ship** là một hằng số duy nhất `SHIPPING_FEE` (hiện 25.000đ, TBD). Không viết cứng con số ở chỗ khác.
- **Ảnh:** chưa có ảnh thật thì dùng một component placeholder chung (nền `#EAE3D8`, tỷ lệ 2:3, bo 4px). Không dùng ảnh bìa có bản quyền hay ảnh từ trang khác.
- **Tham khảo** Bá Tân, PangoBooks chỉ lấy cấu trúc và luồng, không sao chép nội dung, logo, hình ảnh.

## Thiết kế (tóm tắt, chi tiết ở `docs/product.md` mục 2)

- Màu: nền `#F5F1E9`, card `#EAE3D8`, viền `#D9D1C5`, chữ `#24231F`, chữ phụ `#68645E`, CTA/giá/link Burgundy `#762F3D`, badge Olive đậm `#5F6249`.
- Font: tiêu đề Fraunces 500–600, nội dung và nút Open Sans (có subset tiếng Việt).
- Breakpoint: desktop ≥1024px, tablet 640–1023px, điện thoại <640px. Lưới sách 4/3/2 cột.
- Tiền: `55.000đ`. Ngày: `DD/MM/YYYY`, giờ 24h.
- Tình trạng 4 mức, luôn chữ + icon: Như mới ●●●● · Tốt ●●●○ · Khá ●●○○ · Cũ ●○○○.
- Menu: Trang chủ · Tất cả sách · Danh mục · Bán lại sách cũ · Cộng đồng · Về chúng tôi (footer thêm Liên hệ). Không dùng "Cửa hàng", "Giới thiệu".
- Các thao tác quan trọng (thêm/xóa sách, áp điểm, đặt hàng, tra đơn) phải có phản hồi. Form có nhãn và thông báo lỗi cụ thể.

## Trước khi demo

- Tìm chuỗi `TBD` trong code và nội dung để chắc không còn sót.
- Kiểm tra ba breakpoint và dấu tiếng Việt (ă â ê ô ơ ư đ).
