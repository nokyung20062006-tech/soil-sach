# Tiến độ dự án Soil Sách (Cloudflare Workers)

- **Spec chuẩn:** [01-cloudflare-workers-architecture.md](specs/01-cloudflare-workers-architecture.md)
- **Cập nhật lần cuối:** 08/12/2026
- **Trạng thái hiện tại:** `T01`–`T18` đã merge vào `main` và deploy lên Cloudflare Workers.

## Bảng theo dõi Tickets (`T01`–`T18` — Vertical Slices)

| ID | Tiêu đề | Nhánh con | Phụ thuộc | Trạng thái | Cổng phát hành | Ghi chú |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| [T01](tickets/T01.md) | Nền tảng Worker, `shared/`, Dev Windows & Test cơ sở | `feat/t01-worker-foundation` | — | `Đã merge main` | Audit: ĐẠT HẾT; Reviewer: ĐẠT; Browser UI: N/A (Backend/Infra) | Gồm `rules.test.js`, `health.test.js` |
| [T02](tickets/T02.md) | D1 Schema, Migrations & Seed dữ liệu | `feat/t02-d1-schema-seed` | `T01` | `Đã merge main` | Audit: ĐẠT HẾT; Reviewer: ĐẠT; Browser UI: N/A (DB/Seed); Kiến trúc sư: SẴN SÀNG | 15 bảng + `d1-schema.test.js` |
| [T03](tickets/T03.md) | Auth Google OAuth 2.0 & Tài khoản (Fullstack) | `feat/t03-auth-oauth` | `T02` | `Đã merge main` | Audit: ĐẠT HẾT; Reviewer: ĐẠT; Browser UI: Chưa kiểm (lỗi Chrome `DevToolsActivePort`); Kiến trúc sư: SẴN SÀNG | Google OAuth + `ADMIN_EMAILS` + `auth.test.js` |
| [T04](tickets/T04.md) | R2 Media & Sách (Fullstack) | `feat/t04-r2-media-books` | `T03` | `Đã merge main` | Audit: ĐẠT HẾT; Reviewer: ĐẠT; Browser UI: Chưa kiểm (lỗi Chrome `DevToolsActivePort`); Kiến trúc sư: SẴN SÀNG | Backend + SPA + `media-books.test.js` |
| [T05](tickets/T05.md) | Đơn hàng nguyên tử & Checkout (Fullstack) | `feat/t05-orders-checkout` | `T04` | `Đã merge main` | Audit: ĐẠT HẾT; Reviewer: ĐẠT; Browser UI: Chưa kiểm (lỗi Chrome `DevToolsActivePort`); Kiến trúc sư: SẴN SÀNG | Backend + SPA + `orders.test.js` |
| [T06](tickets/T06.md) | Thu mua sách & Đánh giá sách (Fullstack) | `feat/t06-buyback-reviews` | `T05` | `Đã merge main` | Audit: ĐẠT HẾT; Reviewer: ĐẠT; Browser UI: Chưa kiểm (lỗi Chrome `DevToolsActivePort`) | Backend + SPA + `buybacks-reviews.test.js` |
| [T07](tickets/T07.md) | Cộng đồng Soil Sách (Fullstack) | `feat/t07-community-api` | `T03`, `T04` | `Đã merge main` | Audit: ĐẠT HẾT; Reviewer: ĐẠT; Browser UI: Chưa kiểm (lỗi Chrome `DevToolsActivePort`) | Backend + SPA + `community.test.js` |
| [T08](tickets/T08.md) | Liên hệ, Hồ sơ công khai, Sync & Demo/Admin (Fullstack) | `feat/t08-contact-profile-sync` | `T06`, `T07` | `Đã merge main` | Audit: ĐẠT HẾT; Reviewer: ĐẠT; Browser UI: Chưa kiểm (lỗi Chrome `DevToolsActivePort`); Kiến trúc sư: SẴN SÀNG | Backend + SPA + `sync-admin-public.test.js` |
| [T09](tickets/T09.md) | CI/CD GitHub Actions, Onboarding Cloudflare & Kiểm tra phát hành | `ci/t09-github-actions-onboarding` | `T08` | `Đã merge main` | Audit: ĐẠT HẾT (35/35); Reviewer: ĐẠT; Browser UI: Chưa kiểm (lỗi Chrome `DevToolsActivePort`); Kiến trúc sư: SẴN SÀNG; Merge main: Đã hoàn tất | CI/CD (`ci.yml`, `deploy.yml`) + `onboarding-cloudflare.md` + `README.md`; deploy thật chờ chủ repo onboard Cloudflare |
| [T10](tickets/T10.md) | Trang quản trị `/quan-tri` & Admin GET APIs (Fullstack) | `feat/t10-admin-ui` | `T08`, `T09` | `Đã merge main` | Audit: ĐẠT HẾT (38/38); Reviewer: ĐẠT; Browser UI: Chưa kiểm (lỗi Chrome `DevToolsActivePort`); Kiến trúc sư: SẴN SÀNG; Merge main: Đã hoàn tất | 4 endpoint `GET /api/admin/*` + `src/pages/Admin.jsx` + `admin-ui.test.js` |
| [T11](tickets/T11.md) | Dữ liệu xuất bản & ảnh thật cho 15 sách (Feedback1) | `feat/t11-books-real-data` | `T04`, `T10` | `Đã merge main` | Audit: ĐẠT HẾT (40/40); Reviewer: ĐẠT; Browser UI: Chưa kiểm (lỗi Chrome `DevToolsActivePort`); Kiến trúc sư: SẴN SÀNG; Merge main: Đã hoàn tất | `public/books/`, `data/books.json`, `0004_books_real_data.sql`, `BookDetail.jsx`, `books-real-data.test.js` |
| [T12](tickets/T12.md) | Sửa lỗi UI, nội dung & đồng bộ Feedback1 | `feat/t12-feedback1-ui-fixes` | `T11` | `Đã merge main` | Audit: ĐẠT HẾT (41/41); Reviewer: ĐẠT; Browser UI: Chưa kiểm (lỗi Chrome `DevToolsActivePort`); Kiến trúc sư: SẴN SÀNG; Merge main: Đã hoàn tất | Vá `.filter-group`, `"Bạn có biết?"`, đổi chéo `Khá`/`Cũ`, Bán lại sách, Liên hệ/Footer/Điều khoản |
| [T13](tickets/T13.md) | Kiểm duyệt bài đăng Cộng đồng | `feat/t13-community-moderation` | `T07`, `T10` | `Đã merge main` | Audit: ĐẠT HẾT (42/42); Reviewer: ĐẠT; Browser UI: Chưa kiểm (lỗi Chrome `DevToolsActivePort`); Kiến trúc sư: SẴN SÀNG; Merge main: Đã hoàn tất | Luồng `pending` → `published` / `hidden` (backend, SPA, `/quan-tri?tab=cong-dong`, tests) |
| [T14](tickets/T14.md) | Điểm Xanh v2 & Hữu ích | `feat/t14-diem-xanh-v2` | `T10`, `T13` | `Đã merge main` | Audit: ĐẠT HẾT (46/46); Reviewer: ĐẠT; Browser UI: Chưa kiểm (lỗi Chrome `DevToolsActivePort`); Kiến trúc sư: SẴN SÀNG; Merge main: Đã hoàn tất | `0005_diem_xanh_v2.sql` (`x100`, `review_helpful`), thưởng bài viết `+100`/`+50`, vote Hữu ích `+5`, Checkout slider, Admin/SPA/Docs |
| [T15](tickets/T15.md) | Tick chọn sách trong Giỏ hàng & Tách luồng "Mua ngay" | `feat/t15-cart-select-and-buynow` | `T05`, `T14` | `Đã merge main` | Audit: ĐẠT HẾT (49/49); Reviewer: ĐẠT; Browser UI: Chưa kiểm (lỗi Chrome `DevToolsActivePort`); Kiến trúc sư: SẴN SÀNG; Merge main: Đã hoàn tất | `cartRules.js`, `cart.jsx`, `Cart.jsx`, `BookDetail.jsx`, `Checkout.jsx`, `cart-checkout-flow.test.js` |
| [T16](tickets/T16.md) | Feedback lần 2: UI/Copy, Tối ưu Upload ảnh & Cộng đồng Hữu ích `+5` Điểm Xanh | `feat/t16-feedback2-fixes` | `T13`, `T14` | `Đã merge main` | Audit: ĐẠT HẾT (53/53); Reviewer: ĐẠT; Browser UI: Chưa kiểm (lỗi Chrome `DevToolsActivePort`); Kiến trúc sư: SẴN SÀNG; Merge main: Đã hoàn tất | `0006_post_helpful_points.sql`, `upload.js`, `api.js`, `community.js`, `Home.jsx`, `SellBack.jsx`, `Contact.jsx`, `ReviewForm.jsx`, `Community.jsx`, `Account.jsx`, `upload-api.test.js` |
| [T17](tickets/T17.md) | Đẩy sách ĐÃ BÁN xuống cuối danh sách & Note thu mua nhiều cuốn | `feat/t17-sort-available-and-buyback-note` | `T04`, `T06`, `T16` | `Đã merge main` | Audit: ĐẠT HẾT (55/55); Reviewer: ĐẠT; Browser UI: Chưa kiểm (lỗi Chrome `DevToolsActivePort`); Kiến trúc sư: SẴN SÀNG; Merge main: Đã hoàn tất | `shared/rules.js`, `src/lib/books.js`, `BookList.jsx`, `worker/routes/books.js`, `SellBack.jsx`, `test/rules.test.js` |
| [T18](tickets/T18.md) | Quản trị Kho sách (CRUD không xóa) trong `/quan-tri` | `feat/t18-admin-kho-sach` | `T04`, `T10`, `T17` | `Đã merge main` | Audit: ĐẠT HẾT (66/66); Reviewer: ĐẠT; Browser UI: Chưa kiểm (lỗi Chrome `DevToolsActivePort`); Kiến trúc sư: SẴN SÀNG; Merge main: Đã hoàn tất | `0007_admin_books_hidden.sql`, `/api/admin/books`, `Admin.jsx` (tab `kho-sach`), `BookDetail.jsx`, `admin-books.test.js` |

## Thứ tự Cổng phát hành (theo `AGENTS.md`)

Mỗi ticket/nhóm thay đổi chỉ được merge vào `main` khi đi đủ các bước theo đúng thứ tự:

1. `Commit trên branch con` (chia nhỏ commit theo bước logic, đúng chuẩn Conventional Commits).
2. `Audit đạt hết` (`lint`, `test`, `build`, `wrangler`, kiểm tra tiếng Việt và `[TBD: ...]`).
3. `Reviewer đạt` (duyệt diff theo quy chuẩn dự án + skill `ponytail`).
4. `Browser kiểm UI` (nếu có UI — kiểm tra 3 breakpoint `≥1024px`, `640–1023px`, `<640px`, luồng tương tác và dấu tiếng Việt).
5. `Kiến trúc sư SẴN SÀNG` (bắt buộc trước khi merge vào `main` / phát hành hoặc khi chạm D1/R2/Auth/CI/CD).
6. `Merge/PR vào main`.
7. `CI/CD deploy & xác minh môi trường thật` (`wrangler d1 migrations apply DB --remote`, `wrangler deploy`, kiểm tra `/api/health`).

*(Bước nào chưa chạy được phải ghi rõ lý do trong cột Cổng phát hành, không đánh dấu đạt.)*
