# Soil Sách — Sách cũ, chuyện mới.

Ứng dụng web thương mại điện tử sách cũ **Soil Sách**, triển khai trên **Cloudflare Workers + Static Assets + D1 (SQLite) + R2 Object Storage** (Single Worker phục vụ cả React SPA và Hono API `/api/*`).

## Chạy nhanh trên Windows (PowerShell)

Yêu cầu: **Node.js 22+** và **npm**.

```powershell
# 1. Cài dependencies
npm install

# 2. Tạo biến môi trường local (bật ALLOW_DEMO_TOOLS=true khi chưa có Google OAuth)
Copy-Item .dev.vars.example .dev.vars

# 3. Áp dụng D1 migrations & seed dữ liệu vào DB local
npm run db:migrate:local

# 4. Chạy dev song song: Vite (http://localhost:5173) + Worker (http://localhost:8787)
npm run dev
```

## Lệnh kiểm tra & build

```powershell
npm run lint                                            # ESLint (src, worker, shared, test, scripts)
npm test                                                # Unit & integration tests (node --test)
npm run build                                           # Build React SPA ra ./dist
npm run preview:worker                                  # Build SPA + chạy Wrangler local port 8787
npx wrangler deploy --dry-run --outdir .wrangler/dry-run # Kiểm tra bundle Worker không cần secrets
```

## Cấu trúc thư mục

```text
soil-sach/
├── .github/workflows/   # CI (ci.yml) và Deploy (deploy.yml)
├── docs/                # Đặc tả, tickets (T01–T09), tiến độ & hướng dẫn onboard
├── migrations/          # SQL migrations & seed cho Cloudflare D1
├── scripts/             # Script dev song song tương thích Windows (dev.mjs)
├── shared/              # Hằng số & quy tắc nghiệp vụ dùng chung (src + worker)
├── src/                 # Frontend React SPA (Vite)
├── test/                # Bộ kiểm thử node --test
├── worker/              # Backend API Hono chạy trên Cloudflare Workers
└── wrangler.jsonc       # Cấu hình Worker, Static Assets, D1 & R2
```

## Tài liệu dự án

- Quy ước làm việc & Sub-agent: [AGENTS.md](AGENTS.md)
- Kiến trúc Cloudflare Workers: [docs/specs/01-cloudflare-workers-architecture.md](docs/specs/01-cloudflare-workers-architecture.md)
- Danh sách Tickets (`T01`–`T09`): [docs/tickets/](docs/tickets/)
- Bảng tiến độ & Cổng phát hành: [docs/progress.md](docs/progress.md)
- Hướng dẫn Onboard Cloudflare & GitHub Secrets: [docs/onboarding-cloudflare.md](docs/onboarding-cloudflare.md)
