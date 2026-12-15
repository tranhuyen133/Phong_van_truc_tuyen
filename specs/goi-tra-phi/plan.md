# Kế hoạch: Gói trả phí và thanh toán (payOS)

Spec: `specs/goi-tra-phi/spec.md` (đã duyệt 2026-12-15). Mỗi task: test trước (đỏ) → code (xanh) → chạy toàn bộ test → commit → nhật ký.

Quyết định khi lập kế hoạch (của mình, ghi lại để bạn kiểm):
- Module mới `backend/src/billing/` (controller, service, `PaymentProvider`, `PayosProvider`, `FakePaymentProvider`), giống cách
  `ai/` và `code-round/` chọn bản thật/giả theo biến môi trường.
- Hạn mức ngày: `PracticeService` hỏi `BillingService.dailyLimitFor(userId)`; miễn phí vẫn đọc `PRACTICE_DAILY_LIMIT` (FR-05),
  Pro đọc `plans.daily_limit` của `PRO_30`. Giữ nguyên câu lệnh trừ lượt nguyên tử hiện có.
- `order_code`: số nguyên dương < 2^53 (payOS yêu cầu số), sinh từ thời gian (ms) × 1000 + số ngẫu nhiên 3 chữ số, có ràng buộc
  duy nhất trong DB và thử lại khi trùng.
- Cộng ngày Pro trong một transaction: `UPDATE payment_orders SET status='PAID' WHERE order_code=? AND status <> 'PAID' RETURNING`,
  có dòng trả về mới cộng `pro_until` và ghi `pro_grants`. Webhook đồng thời → chỉ một transaction cập nhật được dòng.
- Môi trường dev chưa có khóa payOS: `FakePaymentProvider` trả `checkoutUrl` là trang giả trong frontend
  (`/goi/thanh-toan-gia?orderCode=…`), trang này gọi `POST /billing/fake/pay/:orderCode` (chỉ có khi dùng nhà cung cấp giả,
  `NODE_ENV` khác production) để mô phỏng webhook. Đi hết luồng mua trên giao diện mà không cần payOS.
- Production thiếu khóa payOS: không chặn khởi động, chỉ tắt mua (`purchasable: false`, tạo đơn 503).

- [x] T1. DB: migration mới `plans`, `payment_orders`, `pro_grants`, `users.pro_until`; seed 2 gói (e2e schema + seed).
- [x] T2. Hạn mức theo gói: Pro 10 buổi/ngày, hết hạn về 3 (e2e). `GET /me/practice-quota` giữ nguyên dạng; gói hiện tại
      trả ở `GET /billing/me` (T3) để không đổi API đang dùng.
- [ ] T3. `PaymentProvider` (ký/kiểm chữ ký payOS: unit), `GET /billing/plans`, `GET /billing/me`, `POST /billing/orders`
      (giới hạn 5 đơn/giờ), `GET /billing/orders/:orderCode`, `POST …/cancel` (e2e).
- [ ] T4. `POST /billing/payos/webhook`: chữ ký, số tiền, idempotent (cả đồng thời), đơn hủy/hết hạn vẫn bật Pro, email xác nhận;
      đường mô phỏng của nhà cung cấp giả (e2e).
- [ ] T5. Quản trị: danh sách đơn + doanh thu tháng, cấp Pro thủ công; xóa tài khoản giữ đơn (user_id null); job: đơn PENDING
      > 24 giờ → EXPIRED, email nhắc 3 ngày trước khi hết hạn (e2e).
- [ ] T6. Frontend: `billingApi`, trang `/goi`, `/goi/ket-qua`, `/goi/thanh-toan-gia`, khối "Gói và thanh toán" ở Tài khoản,
      mục "Gói" trên thanh điều hướng, nút "Xem gói Pro" khi hết lượt; unit + Playwright 1366/390.
