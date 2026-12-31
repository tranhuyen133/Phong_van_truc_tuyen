# Sản phẩm
Luyện phỏng vấn với AI cho mọi người đang tìm việc, mọi ngành, mọi cấp độ.
Bản đầu: dân IT (Intern/Fresher/Junior, Backend và Frontend); ngành khác thêm sau bằng dữ liệu cấu hình.
AI đóng vai người phỏng vấn thật: hỏi bằng giọng nói, hỏi tiếp dựa trên câu
trả lời, hỏi vặn. Hai loại buổi: hỏi đáp bằng lời (chính) và vòng code (cho IT).
Nhận xét thang 1–4 có lý do, chấm cả cách nói. Tiếng Việt và tiếng Anh.
Dự án cá nhân, làm một mình, ra mắt nhỏ cho người dùng thật.
Phần phụ (từ 2026-12-29): không gian cho phỏng vấn viên thật (lịch, ứng viên, phiếu chấm, báo cáo), một nhóm dùng chung;
xem `specs/khong-gian-phong-van-vien/spec.md`.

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
- Test: `pnpm test`; e2e backend: `pnpm --filter backend test:e2e` (tự dựng DB `<tên>_test`: tạo, migrate, seed;
  không chạy trên DB dev)
- Lint / typecheck: `pnpm lint && pnpm typecheck`
- DB: `pnpm --filter backend db:migrate`, `pnpm --filter backend db:seed`
  - Không dùng `prisma migrate dev` trên DB có dữ liệu (`db:migrate` chính là lệnh này; nó có thể đòi reset DB). Sinh SQL bằng
    `prisma migrate diff`, chạy thử trên bản sao, rồi áp bằng `prisma migrate deploy`.
- Runner chạy code (vòng code): `bash backend/scripts/dung-sandbox.sh` (dựng image, một lần), rồi `pnpm dev:runner`
  (cần `RUNNER_SECRET`, cổng 4300); test sandbox thật trên Docker: `pnpm --filter backend test:sandbox`.

# Quy trình bắt buộc
1. Không code khi chưa có specs/<tinh-nang>/spec.md được mình duyệt.
2. TDD: viết test trước, chạy cho thấy fail, rồi mới code. Không sửa test để pass.
3. Mỗi task xong: chạy toàn bộ test, commit, ghi docs/nhat-ky.md.
4. Hỏi mình trước khi: xóa file, git push, deploy, thêm thư viện lớn.

Lệnh tắt (`.claude/commands/`), mỗi lệnh một bước:
`/spec` -> `/plan` -> `/tdd` -> `/refactor` -> `/review` -> `/dong-goi`; `/fix` khi có lỗi.
(Không dùng `/ship`: đó là lệnh có sẵn của Claude Code, sẽ push và mở PR.)
Hook sau mỗi lần sửa file .ts tự chạy typecheck + test liên quan (`.claude/hooks/`).

# Quy ước kỹ thuật
- TypeScript strict, không dùng `any`.
- Mọi API kiểm tra quyền bằng RolesGuard (mặc định đóng, `@Public()` để mở).
- Không sửa migration đã chạy; tạo migration mới.
- Không commit `.env`, khóa API.
- Không sửa file trong repo bằng script Python/shell ghi đè (dễ xóa trắng file khi đọc và ghi cùng một file).
  Dùng công cụ Edit, hoặc ghi ra file tạm rồi đổi tên đè lên file gốc.

# Giao diện
- Giao diện tham khảo nằm ở `docs/thiet-ke/`, danh sách màn ở `docs/thiet-ke/danh-sach.md`.
  Khi xuất lại từ Stitch thì chỉ cập nhật `docs/thiet-ke/`.
- Thiết kế gốc: Stitch project "InterviewHub Vietnam Web Platform"; ảnh tham chiếu ở `docs/thiet-ke/`;
  hệ thống thiết kế (token, component, quy tắc đã chốt) ở `docs/he-thong-thiet-ke.md`.
  Màn hình Stitch khác quy tắc đã chốt hoặc khác SRS v2 thì theo quy tắc/SRS.
- Làm giao diện: đọc màn hình tương ứng qua Stitch MCP, nhưng code bằng component trong
  `frontend/src/components/ui/`. Không dán HTML của Stitch vào dự án.
- Chỉ dùng design tokens, không tự đặt màu hay cỡ chữ riêng.
- Làm xong: dùng Playwright chụp màn hình ở 1366px và 390px, đặt cạnh ảnh Stitch, liệt kê chỗ khác biệt.

# Cách làm việc với mình
Mình muốn hiểu dự án. Trước khi code: nói sẽ làm gì và vì sao.
Sau khi code: liệt kê file đã sửa, giải thích luồng dữ liệu, cách tự kiểm tra.
Khái niệm mới thì giải thích bằng ví dụ đời thường. Cuối mỗi bước hỏi mình
2 câu để kiểm tra hiểu biết.

# Tài liệu chi tiết
- `docs/srs-v2.md`: đặc tả hiện hành (luyện phỏng vấn với AI cho người tìm việc).
- `docs/he-thong-thiet-ke.md`: hệ thống thiết kế rút từ Stitch.
- `docs/srs.md`: đặc tả cũ (hướng doanh nghiệp), còn giá trị tham khảo.
- `docs/srs-review.md`: nhận xét SRS cũ, đối chiếu với code.
- `specs/<tinh-nang>/spec.md`: đặc tả từng tính năng (mẫu: `specs/_template.md`).
- `docs/nhat-ky.md`: nhật ký công việc.
