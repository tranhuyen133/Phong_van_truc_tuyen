# Interview App
Web phỏng vấn kỹ thuật trực tuyến tích hợp trợ lý AI (đồ án).

frontend/  Next.js  – giao diện (cổng 3000)
backend/   NestJS   – API, WebSocket, AI Service, runner chạy code (cổng 4000)

## Chạy local
cp .env.example .env
docker compose -f infra/docker-compose.yml up -d
pnpm install
pnpm dev:be   # terminal 1
pnpm dev:fe   # terminal 2
pnpm dev:runner  # terminal 3
