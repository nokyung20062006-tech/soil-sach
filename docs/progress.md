# Tiến độ dự án Soil Sách (Cloudflare Workers)

- **Spec chuẩn:** [01-cloudflare-workers-architecture.md](specs/01-cloudflare-workers-architecture.md)
- **Trạng thái hiện tại:** Spec 01 & 9 vertical slice (`T01`–`T09`) đã được user duyệt (production `ALLOW_DEMO_TOOLS="false"`, chỉ Google OAuth 2.0 + `ADMIN_EMAILS`, giữ QR minh họa lưu đơn thật D1); sẵn sàng triển khai `T01`.

## Bảng theo dõi Tickets (`T01`–`T09` — Vertical Slices)

| ID | Tiêu đề | Nhánh con | Phụ thuộc | Trạng thái | Cổng phát hành | Ghi chú |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| [T01](tickets/T01.md) | Nền tảng Worker, `shared/`, Dev Windows & Test cơ sở | `feat/t01-worker-foundation` | — | `Chưa bắt đầu` | Chưa kiểm | Gồm `rules.test.js`, `health.test.js` |
| [T02](tickets/T02.md) | D1 Schema, Migrations & Seed dữ liệu | `feat/t02-d1-schema-seed` | `T01` | `Chưa bắt đầu` | Chưa kiểm | 15 bảng + `d1-schema.test.js` |
| [T03](tickets/T03.md) | Auth Google OAuth 2.0 & Tài khoản (Fullstack) | `feat/t03-auth-oauth` | `T02` | `Chưa bắt đầu` | Chưa kiểm | Google OAuth + `ADMIN_EMAILS` + `auth.test.js` |
| [T04](tickets/T04.md) | R2 Media & Sách (Fullstack) | `feat/t04-r2-media-books` | `T03` | `Chưa bắt đầu` | Chưa kiểm | Backend + SPA + `media-books.test.js` |
| [T05](tickets/T05.md) | Đơn hàng nguyên tử & Checkout (Fullstack) | `feat/t05-orders-checkout` | `T04` | `Chưa bắt đầu` | Chưa kiểm | Backend + SPA + `orders.test.js` |
| [T06](tickets/T06.md) | Thu mua sách & Đánh giá sách (Fullstack) | `feat/t06-buyback-reviews` | `T05` | `Chưa bắt đầu` | Chưa kiểm | Backend + SPA + `buybacks-reviews.test.js` |
| [T07](tickets/T07.md) | Cộng đồng Soil Sách (Fullstack) | `feat/t07-community-api` | `T03`, `T04` | `Chưa bắt đầu` | Chưa kiểm | Backend + SPA + `community.test.js` |
| [T08](tickets/T08.md) | Liên hệ, Hồ sơ công khai, Sync & Demo/Admin (Fullstack) | `feat/t08-contact-profile-sync` | `T06`, `T07` | `Chưa bắt đầu` | Chưa kiểm | Backend + SPA + `sync-admin-public.test.js` |
| [T09](tickets/T09.md) | CI/CD GitHub Actions, Onboarding Cloudflare & Kiểm tra phát hành | `ci/t09-github-actions-onboarding` | `T08` | `Chưa bắt đầu` | Chưa kiểm | CI/CD + `onboarding-cloudflare.md` + 3 breakpoint |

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
