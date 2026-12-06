# Hướng dẫn Onboard Cloudflare & Phát triển Local (Soil Sách)

Tài liệu chuẩn hóa quy trình thiết lập Cloudflare Workers + D1 + R2 (tham khảo [onboarding.orangecloud.vn](https://onboarding.orangecloud.vn/)) theo mô hình **Chủ tài khoản Cloudflare ≠ Coder**.

---

## Phần 1 — Chủ repo (Cloudflare Account Owner) làm 1 lần lúc onboard

Thực hiện tuần tự các bước dưới đây trên máy có quyền quản trị tài khoản Cloudflare và repo GitHub:

### 1. Đăng nhập Wrangler & xác nhận Account ID
```powershell
npm install
npx wrangler login
npx wrangler whoami
```
Lưu lại **Account ID** hiển thị từ `npx wrangler whoami`.

### 2. Tạo D1 Database & R2 Bucket, cập nhật `wrangler.jsonc` và push lên `main`
```powershell
npx wrangler d1 create soil-sach-db
npx wrangler r2 bucket create soil-sach-media
```
1. Lấy `database_id` (UUID thật) từ kết quả `wrangler d1 create`, thay thế giá trị placeholder `00000000-0000-0000-0000-000000000000` trong [`wrangler.jsonc`](../wrangler.jsonc) (giữ nguyên `"binding": "DB"`, `"database_name": "soil-sach-db"`, `"migrations_dir": "migrations"` và `"binding": "R2"`, `"bucket_name": "soil-sach-media"`).
2. Commit thay đổi `wrangler.jsonc` và push (hoặc merge) lên nhánh `main`.

### 3. Tạo Cloudflare API Token tối thiểu quyền & nạp GitHub Secrets
1. Vào **Cloudflare Dashboard** → *My Profile* → *API Tokens* → *Create Token* → *Create Custom Token*.
2. Cấp quyền tối thiểu (theo tài khoản mục tiêu):
   - **Account → D1 → Edit**
   - **Account → Workers R2 Storage → Edit**
   - **Account → Workers Scripts → Edit**
   - **Account → Account Settings → Read**
3. Vào repo GitHub → *Settings* → *Secrets and variables* → *Actions* → *New repository secret*, nạp đủ 2 secrets:
   - `CLOUDFLARE_API_TOKEN`: token vừa tạo ở bước trên.
   - `CLOUDFLARE_ACCOUNT_ID`: Account ID ở Bước 1.

### 4. Chạy deploy lần đầu để tạo Worker & kiểm `GET /api/health`
1. Merge lên `main` hoặc vào tab GitHub **Actions** → workflow **Deploy** ([`.github/workflows/deploy.yml`](../.github/workflows/deploy.yml)) → bấm **Run workflow** (`workflow_dispatch`).
2. Workflow sẽ chạy `lint`/`test`/`build`, áp dụng `npx wrangler d1 migrations apply DB --remote`, deploy lần đầu để tạo Worker `soil-sach` trên account và in ra URL thật `https://soil-sach.<subdomain>.workers.dev`.
3. Xác nhận `GET https://soil-sach.<subdomain>.workers.dev/api/health` trả `200 OK` chứa `"db":"ok"`.
   *(Lưu ý: `/api/health` chỉ kiểm Worker và D1 nên chạy được ngay trước khi nạp các Worker Secrets ở Bước 6.)*

### 5. Tạo Google OAuth 2.0 Client ID (Bắt buộc cho Production)
Do production mặc định đặt `"ALLOW_DEMO_TOOLS": "false"` trong [`wrangler.jsonc`](../wrangler.jsonc), người dùng đăng nhập hoàn toàn qua Google OAuth 2.0:

1. Mở **Google Cloud Console** → *APIs & Services* → *Credentials* → *Create Credentials* → *OAuth client ID* (*Web application*).
2. Cấu hình *Authorized redirect URIs* dùng đúng URL Worker vừa lấy ở Bước 4:
   - Production: `https://soil-sach.<subdomain>.workers.dev/api/auth/google/callback`
   - Dev local (nếu cần test Google OAuth trên máy): `http://localhost:8787/api/auth/google/callback` và `http://localhost:5173/api/auth/google/callback`.
3. Lưu lại **Client ID** và **Client Secret**.

### 6. Nạp 4 Worker Secrets
Chỉ chạy được sau khi Worker `soil-sach` đã được deploy lần đầu ở Bước 4. Chạy bằng Wrangler CLI hoặc nạp trực tiếp qua **Cloudflare Dashboard** → *Workers & Pages* → `soil-sach` → *Settings* → *Variables and Secrets*:
```powershell
# Gợi ý tạo SESSION_SECRET ngẫu nhiên >= 32 ký tự:
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"

npx wrangler secret put SESSION_SECRET
npx wrangler secret put GOOGLE_CLIENT_ID
npx wrangler secret put GOOGLE_CLIENT_SECRET
npx wrangler secret put ADMIN_EMAILS
```
- `ADMIN_EMAILS`: danh sách email Google được cấp `role = 'admin'`, phân tách bằng dấu phẩy (ví dụ: `owner@example.com,admin2@example.com`).

### 7. Mở web kiểm tra đăng nhập Google OAuth thật
Mở `https://soil-sach.<subdomain>.workers.dev`, bấm đăng nhập Google OAuth để xác nhận luồng đăng nhập hoạt động bình thường trên môi trường production (và kiểm tra quyền admin nếu email nằm trong `ADMIN_EMAILS`).

---

## Phần 2 — Coder / Collaborator trên Windows (PowerShell)

Coder không cần truy cập dashboard Cloudflare của chủ repo để phát triển hàng ngày:

### 1. Cài đặt & cấu hình biến môi trường local
```powershell
npm install
Copy-Item .dev.vars.example .dev.vars
```
- Không commit `.dev.vars` (đã nằm trong `.gitignore`).
- File [`.dev.vars.example`](../.dev.vars.example) đặt sẵn `ALLOW_DEMO_TOOLS=true` để dùng đăng nhập Demo fallback ở local khi chưa có Google OAuth secret.

### 2. Khởi tạo D1 local & chạy dev server
```powershell
npm run db:migrate:local
npm run dev
```
- Frontend Vite chạy tại `http://localhost:5173` (proxy `/api/*` sang `http://localhost:8787`).
- Worker + D1/R2 mô phỏng local chạy tại `http://localhost:8787` (dữ liệu lưu trong `.wrangler/`).
- Để kiểm tra bản build SPA + Worker đóng gói thật ở local:
```powershell
npm run preview:worker
```

### 3. Quy trình nhánh & kiểm tra trước khi mở PR
1. Tạo nhánh con từ `main` theo quy ước [`AGENTS.md`](../AGENTS.md) (`feat/...`, `fix/...`, `ci/...`, `docs/...`, `chore/...`).
2. Chạy đầy đủ kiểm tra local trước khi push/mở PR:
```powershell
npm run lint
npm test
npm run build
npm run db:migrate:local
npx wrangler deploy --dry-run --outdir .wrangler/dry-run
```
3. Khi mở Pull Request vào `main`, [`.github/workflows/ci.yml`](../.github/workflows/ci.yml) sẽ tự động chạy lại toàn bộ các bước kiểm tra trên (không cần secrets Cloudflare).
