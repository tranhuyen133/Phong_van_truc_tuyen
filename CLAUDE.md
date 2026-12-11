# Sản phẩm
Luyện phỏng vấn với AI cho mọi người đang tìm việc, mọi ngành, mọi cấp độ.
AI đóng vai người phỏng vấn thật: hỏi bằng giọng nói, hỏi tiếp dựa trên câu
trả lời, hỏi vặn. Hai loại buổi: hỏi đáp bằng lời (chính) và vòng code (cho IT).
Nhận xét thang 1–4 có lý do, chấm cả cách nói. Tiếng Việt và tiếng Anh.
Dự án cá nhân, làm một mình, ra mắt nhỏ cho người dùng thật.

# Ràng buộc
- Một máy chủ nhỏ; sandbox chạy code tách riêng.
- Ghi chi phí AI từng buổi, hạn mức mỗi người mỗi ngày, trần ngân sách tháng.
- Nghị định 13: xin đồng ý, nút xóa dữ liệu, không lưu audio lâu dài.
- Gọi AI qua lớp AI Service riêng. Ngành và tiêu chí chấm là dữ liệu cấu hình.

# Cấu trúc hiện có
- `frontend/`: Next.js (App Router). Chỉ gọi backend qua `src/lib/api.ts`.
- `backend/`: NestJS + Prisma (PostgreSQL). Quy tắc NestJS riêng: `backend/AGENTS.md`.
- `infra/`: docker-compose (Postgres, Redis, LiveKit) và image sandbox.
- Hạ tầng còn từ hướng cũ (phỏng vấn cho doanh nghiệp); xem `docs/srs-review.md`.

# Lệnh
Chạy từ thư mục gốc, sau khi `cp .env.example .env`:
- Hạ tầng: `docker compose -f infra/docker-compose.yml up -d`
- Cài đặt: `pnpm install`
- Chạy: `pnpm dev:be` (cổng 4000), `pnpm dev:fe` (cổng 3000)
- Test: `pnpm test`; e2e backend: `pnpm --filter backend test:e2e` (cần DB đã migrate + seed)
- Lint / typecheck: `pnpm lint && pnpm typecheck`
- DB: `pnpm --filter backend db:migrate`, `pnpm --filter backend db:seed`
- Chưa có: `pnpm dev:runner` (script `runner:dev` chưa tồn tại trong backend).

# Quy trình bắt buộc
1. Không code khi chưa có specs/<tinh-nang>/spec.md được mình duyệt.
2. TDD: viết test trước, chạy cho thấy fail, rồi mới code. Không sửa test để pass.
3. Mỗi task xong: chạy toàn bộ test, commit, ghi docs/nhat-ky.md.
4. Hỏi mình trước khi: xóa file, git push, deploy, thêm thư viện lớn.

Lệnh tắt (`.claude/commands/`), mỗi lệnh một bước:
`/spec` -> `/plan` -> `/tdd` -> `/refactor` -> `/review` -> `/ship`; `/fix` khi có lỗi.
Hook sau mỗi lần sửa file .ts tự chạy typecheck + test liên quan (`.claude/hooks/`).

# Quy ước kỹ thuật
- TypeScript strict, không dùng `any`.
- Mọi API kiểm tra quyền bằng RolesGuard (mặc định đóng, `@Public()` để mở).
- Không sửa migration đã chạy; tạo migration mới.
- Không commit `.env`, khóa API.

# Cách làm việc với mình
Mình muốn hiểu dự án. Trước khi code: nói sẽ làm gì và vì sao.
Sau khi code: liệt kê file đã sửa, giải thích luồng dữ liệu, cách tự kiểm tra.
Khái niệm mới thì giải thích bằng ví dụ đời thường. Cuối mỗi bước hỏi mình
2 câu để kiểm tra hiểu biết.

# Tài liệu chi tiết
- `docs/srs.md`: đặc tả cũ (hướng doanh nghiệp), còn giá trị tham khảo.
- `docs/srs-review.md`: nhận xét SRS cũ, đối chiếu với code.
- `specs/<tinh-nang>/spec.md`: đặc tả từng tính năng (mẫu: `docs/specs/_template.md`).
- `docs/nhat-ky.md`: nhật ký công việc.
