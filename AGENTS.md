# Interview App
Web phỏng vấn kỹ thuật: video (LiveKit), editor cộng tác (Monaco + Yjs),
chạy code trong Docker sandbox, trợ lý AI luyện phỏng vấn và chấm CV.

## Cấu trúc
frontend/  Next.js (App Router): src/app (trang), src/components, src/lib (gọi API, WebSocket)
backend/   NestJS: src/auth, src/interviews, src/questions, src/scorecards,
           src/collab (WebSocket + Yjs), src/executions (đẩy hàng đợi),
           src/runner (tiến trình chạy code riêng), src/ai, src/resumes, prisma/
Đặc tả: docs/srs.md, docs/specs/F0x-*.md

## Lệnh
pnpm dev:be | pnpm dev:fe | pnpm dev:runner | pnpm test | pnpm lint && pnpm typecheck

## Quy ước
- TypeScript strict, không dùng any.
- Frontend chỉ gọi backend qua src/lib/api.ts.
- Mọi API kiểm tra quyền bằng RolesGuard.
- Không bao giờ trả solution_md và test ẩn cho ứng viên.
- Viết test trước khi viết code cho logic mới.

## Không được
- Sửa migration đã chạy; tạo migration mới.
- Commit .env, khóa API.
- Tắt hoặc sửa test để cho qua.
