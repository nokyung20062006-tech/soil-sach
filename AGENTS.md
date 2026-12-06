# AGENTS.md — Quy ước làm việc dự án Soil Sách (Cloudflare Workers)

Tài liệu này là nguồn chuẩn cho toàn bộ AI agent và sub-agent khi làm việc trên workspace `d:\Claude Code Ecommerce` và repository `soil-sach` (`https://github.com/nokyung20062006-tech/soil-sach`).

> **Nguyên tắc tối thượng:** Mọi thắc mắc về nghiệp vụ, thay đổi kiến trúc, schema D1/R2, realtime, quyền hạn, chi phí hoặc phát sinh ngoài spec/ticket **phải hỏi và được người dùng duyệt trước khi thực hiện**.

---

## 1. Sub-agent Framework & Mapping Model trong Antigravity

Tuân thủ [sub-agent-framework.md](file:///d:/Claude%20Code%20Ecommerce/sub-agent-framework.md) và ánh xạ sang các role/model khả dụng của Antigravity (`invoke_subagent` / `define_subagent`):

| Cấp - Vai | Framework gốc | Antigravity Type / Tool | Model (`invoke_subagent`) | Quyền & Phạm vi |
| :--- | :--- | :--- | :--- | :--- |
| **Điều phối viên** | Phiên AI chính | Main session | Model chính (`inherit`) | Hiểu yêu cầu, chia specs/tickets, giao việc, tổng hợp, quản lý branch/commit, hỏi user. **Không** tự tìm kiếm dài hay sửa code chính thay sub-agent. |
| **1 - Kiến trúc sư** | Mạnh nhất, chỉ đọc | Custom `architect` (`EnableWriteTools: false`) hoặc `research` | `pro` (hoặc `inherit`) | Lập spec, phương án kiến trúc, đánh giá rủi ro, tiêu chí đạt (AC), chẩn đoán lỗi khó, đánh giá `SẴN SÀNG` trước phát hành. |
| **2 - Reviewer** | Mạnh, chỉ đọc | Custom `reviewer` (`EnableWriteTools: false`) | `pro` (hoặc `inherit`) | Duyệt code/diff/spec theo quy chuẩn dự án + skill `ponytail`; báo `ĐẠT` / `CHƯA ĐẠT`, phân loại lỗi `Nghiêm trọng / Lớn / Nhỏ` kèm vị trí và hướng sửa. |
| **3 - Thực thi** | Trung bình, worktree | Custom `builder` (`EnableWriteTools: true`) | `flash` (hoặc `inherit` nếu phức tạp) | Code/viết doc đúng phạm vi ticket trên `Workspace: "branch"` (hoặc `"share"`). Tuân thủ `ponytail`. Báo lại file đã đổi + kết quả tự kiểm. |
| **4 - Tìm kiếm** | Nhanh, chỉ đọc | `research` | `flash_lite` (hoặc `flash`) | Tìm code, file, tài liệu, tham chiếu; trả danh sách vị trí kèm bằng chứng. |
| **4 - Audit** | Nhanh, worktree | Custom `auditor` (`EnableWriteTools: true`, cấm sửa code nguồn) | `flash_lite` (hoặc `flash`) | Chạy `build`, `lint`, `test`, `wrangler`, đối chiếu spec/TBD/tiếng Việt; báo `ĐẠT HẾT` / `CHƯA ĐẠT`, không tự sửa code. |
| **Xem thử UI** | Kiểm tra giao diện | `browser` | Mặc định | Mở app đang chạy trên trình duyệt kiểm tra 3 breakpoint (`≥1024px`, `640–1023px`, `<640px`), luồng tương tác và dấu tiếng Việt. |

### Quy tắc giao việc & Cổng phát hành
1. **Đúng vai:** Tìm kiếm -> `Tìm kiếm`; kiểm tra/build/test -> `Audit`; sửa code/tài liệu -> `Thực thi`. Mỗi file chỉ một agent `Thực thi` sửa tại một thời điểm.
2. **Gọi Kiến trúc sư khi:** Đổi cấu trúc lớn; chạm D1 schema, R2, Auth, Realtime, CI/CD, bảo mật; lỗi sửa 2 lần chưa xong; trước khi merge vào `main` / phát hành.
3. **Vòng lặp sửa lỗi:** Lỗi do `Audit` hoặc `Reviewer` phát hiện được chuyển nguyên văn lại cho đúng agent `Thực thi` đã làm, lặp tới khi đạt. Nếu sau chẩn đoán của `Kiến trúc sư` vẫn chưa xong -> dừng và hỏi người dùng.
4. **Cổng phát hành (đúng thứ tự):**
   `Commit trên branch con` -> `Audit đạt hết` -> `Reviewer đạt` -> `Browser kiểm UI (nếu có UI)` -> `Kiến trúc sư SẴN SÀNG` -> `Merge/PR vào main` -> `CI/CD deploy & xác minh môi trường thật`
   *(Bước kiểm nào không chạy được phải ghi rõ lý do, không báo là đạt.)*

---

## 2. Quản lý Specs, Tickets & Tiến độ (Markdown)

- Mọi thay đổi chính từ nay trở đi phải được tách thành **Specs** (bài toán, kiến trúc, D1/R2 schema, API contract, acceptance criteria) và **Tickets** (mục tiêu, phạm vi file, nhánh con, checklist).
- **Trạng thái & Tiến độ:** Cập nhật liên tục bằng file Markdown (trong thư mục `docs/` theo cấu trúc đã thống nhất với người dùng).
- **Hỏi duyệt trước:** Mọi điểm mơ hồ trong spec, thay đổi nghiệp vụ, lựa chọn thư viện mới, hoặc phát sinh ngoài ticket đều phải hỏi người dùng duyệt trước khi triển khai.

---

## 3. Quy trình Git, Branch & Commit

- **Nhánh cuối cùng:** `main` (đồng bộ với `origin` tại `https://github.com/nokyung20062006-tech/soil-sach.git`).
- **Quy tắc nhánh con:** Không commit trực tiếp các thay đổi chính lên `main`. Mỗi ticket/nhóm thay đổi chính tạo một branch con từ `main` với prefix rõ ràng:
  - `feat/<ten-ticket>` — tính năng mới (backend API, D1, R2, trang mới...)
  - `fix/<ten-ticket>` — sửa lỗi
  - `ci/<ten-ticket>` — GitHub Actions, Wrangler config, CI/CD
  - `docs/<ten-ticket>` — specs, tickets, progress, tài liệu
  - `chore/<ten-ticket>` — cấu hình, dọn dẹp, dependencies
- **Chia nhỏ commit:** Trong mỗi branch con, tách các bước logic thành nhiều commit rõ ràng (ví dụ: schema/migration riêng, API riêng, frontend integration riêng).

---

## 4. Skills bắt buộc

1. **Code — `ponytail` (`full`):**
   - Tham chiếu: `C:\Users\AD\.gemini\config\skills\ponytail\SKILL.md`
   - Nguyên tắc: YAGNI, tái sử dụng helper có sẵn trong codebase, ưu tiên stdlib và tính năng nền tảng gốc (Web/Workers API, SQLite D1 constraints, HTML/CSS native) trước khi thêm thư viện mới; diff ngắn nhất nhưng đúng root-cause; đánh dấu `ponytail:` cho mọi đơn giản hóa có trần giới hạn; logic không tầm thường phải kèm 1 kiểm tra chạy được.
2. **Commit & Giao tiếp kỹ thuật gọn — `caveman-commit` & `caveman`:**
   - Tham chiếu: `C:\Users\AD\.agents\skills\caveman-commit\SKILL.md` và `C:\Users\AD\.gemini\config\skills\caveman\SKILL.md`
   - Format commit: Conventional Commits `<type>(<scope>): <imperative summary>`
   - Subject `<= 50` ký tự (tối đa `72`), không dấu chấm cuối, không filler ("This commit...", "I", "we"), không gắn chữ ký AI; thêm body ngắn giải thích **why** khi diff chưa tự nói lên hoặc khi có breaking change / migration.

---

## 5. Kiến trúc mục tiêu, Windows Dev & Cloudflare CI/CD

- **Môi trường phát triển chính:** Windows (PowerShell). Mọi npm script, đường dẫn, lệnh `wrangler` phải tương thích Windows (không phụ thuộc lệnh POSIX thuần trong `package.json`).
- **Host mục tiêu:** Cloudflare Workers (`*.workers.dev`) phục vụ cả Frontend SPA (Static Assets) và Backend API trong cùng dự án Worker.
- **Lưu trữ & Realtime:**
  - **D1 (SQLite):** Dữ liệu quan hệ thông thường (sách, tài khoản, giỏ/đơn hàng, thu mua sách, bài viết/bình luận cộng đồng, Điểm Xanh, đánh giá).
  - **R2 Object Storage:** Upload & lưu trữ ảnh (ảnh bìa sách, ảnh thu mua sách, avatar, ảnh bài đăng cộng đồng).
  - **Realtime:** Kết hợp theo thiết kế đã được user duyệt (ví dụ Durable Objects / WebSocket / SSE hoặc event sau thao tác R2/D1).
- **Mô hình Onboarding & CI/CD (Coder ≠ Chủ tài khoản Cloudflare):**
  - Chủ repo sở hữu tài khoản Cloudflare chính và chịu trách nhiệm tạo tài nguyên/cấp Secrets một lần lúc onboard; người dùng hiện tại đóng vai trò coder/collaborator trên GitHub.
  - CI/CD (GitHub Actions + Wrangler) phải hoàn chỉnh ngay từ đầu:
    - Trên **Pull Request / branch con**: chạy lint, build, test, kiểm tra config/migration.
    - Trên **merge/push `main`**: tự động apply D1 migrations (`--remote`) và deploy lên `*.workers.dev` bằng GitHub Secrets (`CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`) để coder chỉ cần fix code + merge PR mà vẫn deploy ổn định, không cần truy cập dashboard Cloudflare của chủ repo.
  - **Tài liệu Cloudflare chuẩn:** Mọi cấu hình/onboard Workers, D1, R2, DNS, CI/CD tham khảo `https://onboarding.orangecloud.vn/`.

### Kiến trúc đã được user duyệt (chi tiết tại `docs/specs/01-cloudflare-workers-architecture.md`)
- **Backend:** Single Worker + Static Assets (`wrangler.jsonc` `[assets]` + `run_worker_first: ["/api/*"]`), Hono JS (ESM), dev Windows qua `scripts/dev.mjs` (`vite` + `wrangler dev`).
- **Auth:** Chỉ dùng Google OAuth 2.0 trực tiếp trên Worker (PKCE S256 + `HttpOnly` HMAC cookie, cấp `role='admin'` qua `ADMIN_EMAILS`); mặc định production `ALLOW_DEMO_TOOLS="false"` (chỉ bật `"true"` ở dev local qua `.dev.vars` khi cần dùng Demo fallback).
- **Storage & Sync:** R2 Object Storage cho ảnh (`/api/uploads`, `/api/media/*`); D1 SQLite (`env.DB.batch`) cho toàn bộ dữ liệu + atomic 1-cuốn-1-bản; Realtime tối giản qua Conditional Polling (`GET /api/sync` + `ETag` + `sync_markers`).
- **Payments:** Giữ mã QR minh họa (VietQR/MoMo/COD, nhãn Demo) nhưng lưu đơn thật vào D1.
- **Cấu trúc tài liệu:** `docs/specs/`, `docs/tickets/`, `docs/progress.md` trong repo `soil-sach`.

---

## 6. Ràng buộc sản phẩm hiện tại (kế thừa từ `soil-sach/CLAUDE.md`)

- Toàn bộ chữ hiển thị trên UI bằng **tiếng Việt**, giữ nguyên thương hiệu **Soil Sách** ("Sách cũ, chuyện mới.").
- Một cuốn sách chỉ có một bản (không tăng/giảm số lượng, hết hàng hiện **ĐÃ BÁN**).
- Các phần chưa chốt nghiệp vụ vẫn giữ nguyên đánh dấu `[TBD: ...]` và hỏi người dùng trước khi tự quyết.
- Không tự bịa chính sách, số liệu, địa chỉ, đối tác ngoài tài liệu đặc tả trong `docs/`.
