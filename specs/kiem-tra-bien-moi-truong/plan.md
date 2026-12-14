# Kế hoạch: R1 Kiểm tra biến môi trường khi chạy production
Spec: `specs/kiem-tra-bien-moi-truong/spec.md` (Đã duyệt 2026-12-14). Nhánh: `feat/r1-kiem-tra-bien-moi-truong`.

Không migration, không frontend, không thêm thư viện (`tsx` dùng cho test khởi động thật đã có trong devDependencies).
Thứ tự: hàm thuần (không phụ thuộc gì) → factory AI → nối vào `main.ts` + test khởi động thật → Observe, `.env.example`, tài liệu.

Dùng lại:
- Mẫu "hàm nhận `env` làm tham số": `smtpOptions(env)`, `mailFrom(env)` (`src/mail/mail.module.ts`), `budgetAlertConfig(env, …)`
  (`src/ai/budget-alert.service.ts`).
- Factory hiện có trong `src/ai/ai.module.ts` (`useFactory` của `AiProvider`), `FakeAiProvider`, `AnthropicAiProvider`.
- Cách theo dõi log: `vi.spyOn(Logger.prototype, 'warn')` như test FR-23.

## Task

- [x] T1. **Hàm kiểm tra biến môi trường** (60–75 phút)
      - Mục tiêu: `backend/src/config/env-check.ts` với `REQUIRED_IN_PRODUCTION`, `JWT_SECRET_SAMPLE`,
        `checkProductionEnv(env) → { missing, invalid, warnings }`, `assertProductionEnv(env) → warnings` (ném **một** lỗi gộp
        "Thiếu: …" và "Sai: …"). Hàm thuần: không đọc `process.env`, không in gì, không import Nest.
        Ghi chú đầu file: danh sách nằm ở hai nơi (lớp thứ hai trong từng module), thêm biến mới phải cập nhật cả đây.
      - File: tạo `backend/src/config/env-check.ts`, `backend/src/config/env-check.spec.ts`.
      - Phủ tiêu chí: 1–7, 18–24.
      - Test unit: đủ biến hợp lệ → không lỗi, ba mảng rỗng; thiếu nhiều biến → một lỗi, đúng thứ tự, không nêu biến đã có; `env`
        chỉ có `NODE_ENV` → đủ 7 tên; khoảng trắng = thiếu; development/test/không có `NODE_ENV` → không lỗi; không in giá trị (kể cả
        `JWT_SECRET` chuỗi mẫu); không đọc `process.env`; chuỗi mẫu, 31/32 ký tự; `APP_URL` localhost/LOCALHOST/127.0.0.1 → lỗi,
        http thường → cảnh báo, https → không; `MAIL_FROM` `@localhost`; thiếu + sai cùng lúc → một lỗi có cả hai phần;
        `NODE_ENV` chưa đặt/rỗng → đúng một cảnh báo.

- [x] T2. **Factory AI không dùng AI giả ở production** (30–45 phút)
      - Mục tiêu: tách `createAiProvider(env, config)` (file `backend/src/ai/ai-provider.factory.ts`); khóa được trim; production thiếu
        khóa → ném lỗi có `AI_API_KEY`, không WARN, không `FakeAiProvider`; dev/test thiếu khóa → WARN + `FakeAiProvider` như cũ; có
        khóa → `AnthropicAiProvider` (không gọi mạng). `ai.module.ts` chỉ gọi `createAiProvider(process.env, config)`.
      - File: tạo `backend/src/ai/ai-provider.factory.ts`, `backend/src/ai/ai-provider.factory.spec.ts`; sửa `backend/src/ai/ai.module.ts`.
      - Phủ tiêu chí: 8–11.
      - Test unit: bốn trường hợp trên, theo dõi `Logger.prototype.warn`. E2E sẵn có vẫn xanh (vitest đặt `NODE_ENV=test`).

- [ ] T3. **Nối vào `main.ts` và test khởi động thật** (60–90 phút)
      - Mục tiêu: `main.ts` import tĩnh chỉ `NestFactory` và `env-check.js`; gọi `assertProductionEnv(process.env)` trong `try`:
        lỗi → `console.error(message)` (không stack), `process.exit(1)`; không lỗi → `console.warn` từng cảnh báo; sau đó mới
        `await import('./app.module.js')` rồi `NestFactory.create` như cũ.
      - File: sửa `backend/src/main.ts`; tạo `backend/test/khoi-dong-production.e2e-spec.ts`.
      - Phủ tiêu chí: 12–15 (15 kiểm bằng review code).
      - Test e2e: spawn `node --import tsx src/main.ts` từ `backend/`, `env` tự dựng tối thiểu (`PATH`, `NODE_ENV=production`,
        `DATABASE_URL`/`JWT_SECRET` giả), **không** kế thừa `process.env` của tiến trình cha; thời gian chờ 20 giây. Kiểm: mã thoát khác
        0; stderr đúng một dòng "Cấu hình production chưa đúng" nêu đủ 5 biến thiếu; stdout + stderr không có "AI giả", không có
        "Nest application successfully started", không có giá trị giả. Không cần DB.
      - Tự kiểm tay (ghi vào báo cáo): `pnpm dev:be` ở dev vẫn khởi động bình thường (đi qua `nest start --env-file .env`, `NODE_ENV`
        không đặt → thấy WARN "NODE_ENV chưa đặt…" nếu `.env` không đặt `NODE_ENV`).
      - Rủi ro: `tsx` + ESM + decorator khi spawn; nếu `node --import tsx` không chạy được `main.ts`, dừng và hỏi trước khi đổi cách
        (ví dụ build `dist` trong test).

- [ ] T4. **Observe mặc định rỗng, `.env.example`, tài liệu** (30–45 phút)
      - Mục tiêu: `app.module.ts` đổi mặc định `'YOUR_APP_KEY'`/`'YOUR_APP_SECRET'` thành `''`. Trước khi đổi: đọc
        `node_modules/@nestjs/observe` xem khóa rỗng được coi là "chưa liên kết" (không ném lỗi, không gửi); nếu khác, dừng và hỏi.
        `.env.example`: chú thích "Bắt buộc khi NODE_ENV=production" cho 7 biến, chú thích AI giả "chỉ ở dev/test", ghi chuỗi mẫu
        `JWT_SECRET` sẽ bị chặn ở production; chỉ stage các dòng này bằng `hash-object` + `update-index` (phần spike giọng nói để nguyên).
        Spec: đánh dấu tiêu chí; `docs/nhat-ky.md`; cập nhật `docs/lo-trinh.md` (mục trước khi ra mắt: R1 xong); `specs/canh-bao-chi-phi/plan.md`
        R1 đánh dấu xong, trỏ sang spec này.
      - File: sửa `backend/src/app.module.ts`, `.env.example`, `specs/kiem-tra-bien-moi-truong/spec.md`, `docs/nhat-ky.md`,
        `docs/lo-trinh.md`, `specs/canh-bao-chi-phi/plan.md`.
      - Phủ tiêu chí: 16, 17, 25; chạy lại toàn bộ để xác nhận 1–25.
      - Test: `grep` không còn `YOUR_APP_KEY` trong `backend/src` (ghi trong báo cáo); toàn bộ `pnpm typecheck`, `pnpm lint`,
        `pnpm test`, `pnpm --filter backend test:e2e` xanh; `backend/package.json` không đổi dependency.

## Sau T4
`/review` toàn bộ R1, rồi `/dong-goi`.
