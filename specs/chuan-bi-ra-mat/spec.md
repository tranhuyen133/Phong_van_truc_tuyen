# Chuẩn bị ra mắt: DB e2e riêng, công tắc tắt AI, smoke test khởi động, cấm `any`

Trạng thái: **Đã duyệt** (2026-12-15; người dùng: "Duyệt cả hai"; câu hỏi mở theo đề xuất)

## Mục tiêu
Làm nốt 4 việc trong mục "Việc phải xong trước khi ra mắt" của `docs/lo-trinh.md`, để khi chạy thật:
test không làm bẩn DB dev, có cách dừng AI ngay mà không phải sửa code, CI bắt được lỗi "build xong nhưng không khởi động được",
và quy ước "không dùng `any`" được máy kiểm.

## Phạm vi
Có: 4 việc R2–R5 dưới đây.
Không: deploy, sao lưu (NFR-24), DB riêng cho Playwright với backend thật (`test:e2e:that` vẫn dùng DB mà CI/máy chỉ định),
giao diện quản trị (spec `quan-tri-chi-phi`).

## R2. E2e backend chạy trên DB riêng
- `backend/vitest.config.e2e.ts` thêm `globalSetup` (file mới `backend/test/setup-db-e2e.ts`), chạy một lần trước mọi file e2e:
  1. Lấy `DATABASE_URL` hiện tại, đổi tên DB thành `<tên>_test` (`interview` → `interview_test`; trên CI `ci` → `ci_test`).
     Tên đã có đuôi `_test` thì giữ nguyên. Không đọc hay in mật khẩu trong URL.
  2. Tạo DB đó nếu chưa có (`CREATE DATABASE`, kết nối qua DB gốc). Có rồi thì giữ, không xóa.
  3. `prisma migrate deploy` rồi `prisma db seed` với `NODE_ENV=test` trên DB test.
  4. Đặt `process.env.DATABASE_URL` = URL DB test cho mọi worker.
- Chặn an toàn: URL dùng để chạy test mà tên DB không kết thúc bằng `_test` → dừng ngay, báo lỗi rõ.
- `seed.e2e-spec.ts` đang tự tạo DB tạm riêng: giữ cách đó, chỉ đổi gốc thành DB test.
- CI: bước migrate/seed trên DB `ci` giữ nguyên (Playwright với backend thật dùng), e2e tự dựng `ci_test`.
- Sửa `CLAUDE.md` mục Lệnh: e2e backend tự dựng DB test, không cần migrate + seed DB dev trước.

## R3. Công tắc tắt AI `AI_ENABLED`
- Đọc một lần khi khởi động: không đặt hoặc `true` → bật; `false` → tắt. Giá trị khác (`0`, `no`, `False`…): production
  lỗi khởi động `AI_ENABLED (chỉ nhận true hoặc false)`; dev/test cảnh báo và coi như bật. Không dùng
  `AI_MONTHLY_BUDGET_USD=0` làm công tắc.
- Khi tắt:
  - Log khởi động đúng một dòng: `AI đang tắt (AI_ENABLED=false)`.
  - Mọi chỗ đang kiểm trần tháng (tạo buổi, lượt hỏi stream, `/opening`, lời gọi AI thường, chấm khi `/end`) kiểm công tắc
    trước, trả 503 với `code: 'AI_DISABLED'` và thông báo "Hệ thống đang tạm dừng luyện tập. Bạn quay lại sau nhé."
    Không gọi nhà cung cấp, không ghi `ai_usage`, không trừ lượt ngày.
  - `/end` khi tắt: buổi giữ `IN_PROGRESS` để chấm lại khi bật (vẫn theo luật 24 giờ của FR-11).
  - Xem lịch sử, nhận xét đã có, tiến bộ, tài khoản vẫn dùng được.
- Frontend: trang tạo buổi và phòng luyện hiện thông báo của server (503 đã có chỗ hiện; thêm test cho `AI_DISABLED`).
- Thêm `AI_ENABLED=true` vào `.env.example` kèm chú thích.
- **Làm sau khi PR C của FR-07 vào main** (cùng sửa `ai.service.ts`, `practice.service.ts`).

## R4. Smoke test khởi động trong CI
- Job `e2e-backend` thêm bước sau e2e: `pnpm --filter backend build`, chạy `node dist/main.js` với `NODE_ENV=production`, đủ 7
  biến bắt buộc bằng giá trị giả hợp lệ (không secret thật; `DATABASE_URL` là Postgres của CI), cổng 4200.
- Chờ tối đa 60 giây cho `GET /health` trả 200, rồi tắt tiến trình. Quá hạn hoặc tiến trình thoát sớm → bước đỏ, in 50 dòng
  log cuối (log không chứa giá trị biến, theo R1).
- Viết thành script `backend/scripts/smoke-khoi-dong.sh` để chạy được ở máy (truyền URL DB bằng biến môi trường).

## R5. Bật lại luật cấm `any`
- `backend/.oxlintrc.json`: `typescript/no-explicit-any` từ `"off"` thành `"error"`. Lint hôm nay với luật bật ra 0 lỗi, nên
  chỉ đổi cấu hình. Frontend: kiểm `@typescript-eslint/no-explicit-any` đang bật; tắt thì bật.

## Thứ tự
R5 → R4 → R2 làm ngay (không đụng file của PR C). R3 làm sau khi PR C merge.

## Tiêu chí nghiệm thu
- [ ] R2: chạy e2e ở máy xong, số dòng các bảng trong DB dev `interview` không đổi (đếm trước/sau).
- [ ] R2: DB test chưa có → tự tạo, migrate, seed rồi chạy; có rồi → chạy tiếp, không xóa.
- [ ] R2: ép URL không có đuôi `_test` vào bước chạy test → dừng với thông báo rõ (unit cho hàm đổi tên và hàm chặn).
- [ ] R2: CI e2e xanh trên `ci_test`.
- [ ] R3: `AI_ENABLED=false` → tạo buổi, `/opening`, answers (JSON và stream), `/end` trả 503 `AI_DISABLED`; AI giả không được
      gọi; không có dòng `ai_usage` mới; lượt ngày không bị trừ (e2e).
- [ ] R3: khi tắt, `GET /practice-sessions`, nhận xét đã có, `/progress` vẫn 200 (e2e).
- [ ] R3: giá trị lạ → production lỗi khởi động, dev cảnh báo (unit env-check).
- [ ] R3: frontend hiện thông báo tạm dừng khi API trả `AI_DISABLED` (unit).
- [ ] R4: CI có bước smoke xanh; cố ý bỏ một biến bắt buộc ở máy thì script báo đỏ.
- [ ] R5: lint xanh với luật bật; một `any` cố ý thêm thử bị lint báo (kiểm tay, ghi nhật ký).

## Câu hỏi mở
1. R3 khi tắt AI: có nên vẫn cho chấm buổi đang dở (`/end`) không? Đề xuất: **không** — công tắc là để dừng mọi chi phí ngay
   (ví dụ khóa bị lộ); buổi chờ chấm khi bật lại.
