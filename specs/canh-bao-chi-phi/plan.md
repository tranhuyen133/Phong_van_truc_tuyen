# Kế hoạch: Cảnh báo chi phí AI 80% trần tháng (FR-23)

Spec: `specs/canh-bao-chi-phi/spec.md` (đã duyệt 2026-12-14). Mỗi task: test trước (đỏ) → code (xanh) → chạy toàn bộ test → commit → nhật ký.
Không thêm thư viện nào (dùng lại `MailService`/nodemailer, Prisma, Vitest). Không có phần frontend.

Tiêu chí nghiệm thu của spec, đánh số theo thứ tự trong spec:
1 dưới 80% không gửi · 2 vượt 80% gửi đúng 1 email · 3 gọi tiếp không gửi thêm · 4 tháng mới gửi lại · 5 đồng thời chỉ 1 email ·
6 gửi lỗi để `sent_at` null, không gửi trùng ngay · 7 giành lại sau 5 phút · 8 chưa quá 5 phút không gửi · 9 nội dung email ·
10 gửi lỗi không làm lời gọi AI lỗi · 11 thiếu `ADMIN_ALERT_EMAIL` · 12 thời gian chờ 30 giây và timeout transport · 13 ranh giới tháng giờ VN.

Dùng lại: hàm giờ VN (sau review toàn bộ: gộp vào `src/common/vn-time.ts`, thay `startOfMonthVn()`), `MailService.compose`/`escapeHtml` (`src/mail/mail.service.ts`),
`MailTransport` giả (như `tai-khoan.e2e-spec.ts`), mẫu upsert có điều kiện của FR-05 (`practice.service.ts`).

- [x] T1. **Bảng `budget_alerts` và giành quyền gửi** (60–90 phút)
      - Mục tiêu: dữ liệu + hai thao tác nguyên tử, chưa gửi email.
      - File: `backend/prisma/schema.prisma` (model `BudgetAlert`), migration mới `…_canh_bao_chi_phi`,
        mới `backend/src/ai/budget-alert.service.ts` với `claim(month, spentMicros, budgetMicros)` (ban đầu `Promise<boolean>`; sau review toàn bộ trả `'claimed' | 'sent' | 'busy'`)
        (INSERT … ON CONFLICT DO NOTHING RETURNING, rồi UPDATE giành lại khi `sent_at IS NULL AND claimed_at < now() - 5 phút`)
        và `markSent(month)`. `claimed_at`/`sent_at` ghi bằng `now()` của Postgres; `$queryRaw` dạng tagged template.
      - Phủ tiêu chí: 5, 7, 8 (ở mức giành quyền), nền cho 3, 6.
      - Test tích hợp (Postgres thật) `backend/test/canh-bao-chi-phi.e2e-spec.ts`, tháng 2099 để không đụng dữ liệu thật:
        giành lần đầu được; lần hai không; đã `sent_at` thì không giành lại được; lùi `claimed_at` 6 phút → giành lại được;
        lùi 4 phút → không; 5 lần giành cùng lúc → đúng 1 lần được.

- [x] T2. **Nội dung email và thời gian chờ SMTP** (30–60 phút)
      - Mục tiêu: `MailService.sendBudgetAlert(to, { month, spentMicros, budgetMicros, sessionCount, at })`; transport SMTP có timeout.
      - File: `backend/src/mail/mail.service.ts`, `backend/src/mail/mail.module.ts` (tách hàm `smtpOptions()` để test được:
        `connectionTimeout` 10 000, `greetingTimeout` 10 000, `socketTimeout` 30 000).
      - Phủ tiêu chí: 9, 12 (phần transport).
      - Unit test `mail.service.spec.ts`: tiêu đề "[Luyện phỏng vấn với AI] Chi phí AI tháng 12/2026 đã dùng 81% trần" (tên từ `APP_NAME`); thân có "16,20 / 20,00 USD",
        "81%", số buổi, việc nên làm; HTML được escape; chỉ chứa dữ liệu truyền vào (không có tham số người dùng nào).
        Unit test mới `mail.module.spec.ts` cho `smtpOptions()`.

- [x] T3. **Luồng kiểm tra khi mọi thứ bình thường** (60–90 phút)
      - Thêm từ review T1+T2: khóa tháng lấy bằng `monthKeyVn(now)` (đã có); dựng HTML email bằng hai mảng `summary`/`actions` riêng
        thay vì cắt mảng theo vị trí (vấn đề 7); test thêm (vấn đề 6): HTML email cảnh báo được thoát ký tự, đúng 80%, trần = 0,
        bản HTML không có lời chào theo tên.
      - Mục tiêu: `checkAfterUsage(now = new Date())`: nhớ "đã gửi" trong bộ nhớ → tổng chi phí tháng giờ VN → dưới 80% thì dừng →
        `claim` → đếm số buổi tháng (tổng `practice_daily_usage.count`) → gửi → `markSent`.
      - File: `backend/src/ai/budget-alert.service.ts`, `backend/src/ai/ai.module.ts` (đăng ký provider, đọc `AI_MONTHLY_BUDGET_USD`,
        `ADMIN_ALERT_EMAIL`).
      - Phủ tiêu chí: 1, 2, 3, 4, 13.
      - Test tích hợp (cùng file với T1, transport giả ghi lại thư): chèn `ai_usage` có `created_at` trong tháng 2099 →
        79% không gửi, không có dòng; 81% gửi 1 thư đúng người nhận, dòng có `sent_at`; gọi thêm không gửi (kể cả service mới tạo lại,
        mô phỏng khởi động lại); tháng 2099-01 đã gửi, 2099-02 vượt → gửi; chi phí 23:30 ngày 31/01 giờ VN không tính vào tháng 2.

- [x] T4. **Lỗi khi gửi và thiếu người nhận** (45–60 phút)
      - Mục tiêu: gửi lỗi hoặc quá 30 giây → ghi log (không có nội dung thư), `sent_at` null, không ném lỗi ra ngoài;
        thiếu `ADMIN_ALERT_EMAIL`: production báo lỗi lúc khởi động, dev chỉ cảnh báo và không giành quyền.
      - File: `backend/src/ai/budget-alert.service.ts` (giới hạn tổng 30 giây bằng `Promise.race`, số giây truyền qua cấu hình để test
        chạy nhanh), `backend/src/ai/ai.module.ts`.
      - Phủ tiêu chí: 6, 11, 12 (phần 30 giây), 7 (gửi lại thật sau khi lỗi).
      - Test tích hợp: transport ném lỗi → `sent_at` null; gọi lại ngay → không gửi; lùi `claimed_at` 6 phút → gửi lại thành công;
        transport không bao giờ trả về + giới hạn 50 ms → coi là lỗi, `checkAfterUsage` kết thúc; thiếu người nhận ở dev → không thư,
        không dòng. Unit test factory: `NODE_ENV=production` thiếu `ADMIN_ALERT_EMAIL` → ném lỗi.

- [x] T5. **Nối vào AiService, tài liệu** (30–45 phút)
      - Mục tiêu: sau `record()` gọi `void this.alerts.checkAfterUsage()` (không chờ, đã tự bắt lỗi). Lượt AI không chậm hơn, không hỏng.
      - File: `backend/src/ai/ai.service.ts`, `backend/src/ai/ai.service.spec.ts` (thêm tham số `alerts` giả vào chỗ tạo `AiService`:
        đây là đổi cách dựng đối tượng trong test, không đổi điều test kiểm tra), `.env.example` (thêm `ADMIN_ALERT_EMAIL=`; chỉ stage
        dòng này, phần spike giọng nói để nguyên), spec (đánh dấu tiêu chí), `docs/nhat-ky.md`.
      - Phủ tiêu chí: 10; chạy lại toàn bộ để xác nhận 1–13.
      - Unit test `ai.service.spec.ts`: ghi chi phí xong thì `checkAfterUsage` được gọi đúng 1 lần mỗi lời gọi; `checkAfterUsage` trả
        promise không bao giờ xong → `nextTurn` vẫn trả kết quả; `checkAfterUsage` bị từ chối → `nextTurn` vẫn trả kết quả.
        E2E sẵn có (luyện tập) vẫn xanh.
      - Bổ sung (người dùng, 2026-12-14, sau T4): `try/catch` của T4 chỉ bọc phần gửi email; cộng chi phí, `claim()`, đếm buổi ném lỗi
        (ví dụ DB mất kết nối) vẫn lan ra, mà `void checkAfterUsage()` thì thành unhandled rejection. Bọc toàn bộ `checkAfterUsage`, chỉ
        ghi log. Test: `claim()` hoặc truy vấn chi phí ném lỗi → lời gọi AI vẫn thành công, không có unhandled rejection (lắng nghe
        `process` 'unhandledRejection' trong test).

Ước lượng tổng: 4–6 giờ (dài hơn 2–3 giờ ước lượng ban đầu vì thêm giành lại sau 5 phút, thời gian chờ 30 giây và các test tương ứng).

## Task riêng (ngoài FR-23, chưa làm; xếp lịch sau)
- [x] R1. **Kiểm tra biến môi trường khi chạy production** (xong 2026-12-14: `specs/kiem-tra-bien-moi-truong/`) (45–60 phút). Một hàm kiểm tra lúc khởi động: `NODE_ENV=production` thiếu
      biến bắt buộc thì dừng, liệt kê **tất cả** biến thiếu: `AI_API_KEY` (hiện thiếu thì âm thầm dùng AI giả), `APP_URL` (link email
      trỏ về localhost), `MAIL_FROM` (người gửi `@localhost` dễ bị từ chối, vấn đề 8 của review), `SMTP_HOST`, `JWT_SECRET`,
      `ADMIN_ALERT_EMAIL`. `AiModule` không bao giờ trả AI giả ở production. Không thêm thư viện. Cần spec riêng.
      - Bổ sung (người dùng, 2026-12-14, sau khi tự chạy `NODE_ENV=production pnpm dev:be`): backend dừng đúng vì thiếu `SMTP_HOST`,
        nhưng trước đó đã in WARN "Chưa có AI_API_KEY: đang dùng AI giả (FakeAiProvider)", tức là ở production vẫn chọn AI giả. Yêu cầu:
        1. Production thiếu `AI_API_KEY` thì báo lỗi lúc khởi động, không dùng AI giả. Dev và test giữ nguyên: thiếu khóa thì dùng AI giả.
        2. Kiểm tra **một lần duy nhất, ngay khi khởi động** (trước khi Nest dựng module, để không module nào kịp chọn AI giả hay in
           WARN), mọi biến bắt buộc ở production: `AI_API_KEY`, `SMTP_HOST`, `MAIL_FROM`, `ADMIN_ALERT_EMAIL`, `APP_URL`, `JWT_SECRET`,
           `DATABASE_URL`… (danh sách chốt trong spec). Báo **tất cả** biến thiếu trong **một** thông báo, không báo lần lượt từng biến.
           Biến chỉ có khoảng trắng tính là thiếu. Các chỗ tự kiểm riêng lẻ (`mail.module.ts` với `SMTP_HOST`, `auth.module.ts` với
           `JWT_SECRET`) giữ làm lớp phòng thủ thứ hai hoặc bỏ: quyết trong spec.
        3. Test cho cả hai: (a) unit: hàm kiểm tra nhận `env` làm tham số; production thiếu nhiều biến → một lỗi nêu đủ tên các biến
           thiếu; đủ biến → không lỗi; dev/test thiếu hết → không lỗi. (b) unit `AiModule`/factory: production không có khóa → ném lỗi,
           không trả `FakeAiProvider`; dev không có khóa → `FakeAiProvider` như cũ. (c) khởi động thật: chạy `main` (hoặc tiến trình
           con) với `NODE_ENV=production` thiếu vài biến → thoát mã khác 0, stderr có một thông báo liệt kê đủ, không có dòng
           "AI giả".
        - Cần quyết trong spec: `OBSERVE_APP_KEY`/`OBSERVE_APP_SECRET` (`app.module.ts` đang mặc định `'YOUR_APP_KEY'`) có bắt buộc ở
          production không; biến của LiveKit/Redis để spec dọn dẹp quyết vì có thể bỏ hẳn.
