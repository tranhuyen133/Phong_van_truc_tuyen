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
- [x] T3. `PaymentProvider` (ký/kiểm chữ ký payOS: unit), `GET /billing/plans`, `GET /billing/me`, `POST /billing/orders`
      (giới hạn 5 đơn/giờ), `GET /billing/orders/:orderCode`, `POST …/cancel` (e2e).
- [x] T4. `POST /billing/payos/webhook`: chữ ký, số tiền, idempotent (cả đồng thời), đơn hủy/hết hạn vẫn bật Pro, email xác nhận;
      đường mô phỏng của nhà cung cấp giả (e2e).
- [x] T5. Quản trị: danh sách đơn + doanh thu tháng, cấp Pro thủ công; xóa tài khoản giữ đơn (user_id null); job: đơn PENDING
      > 24 giờ → EXPIRED, email nhắc 3 ngày trước khi hết hạn (e2e).
- [x] T6. Frontend: `billingApi`, trang `/goi`, `/goi/ket-qua`, `/goi/thanh-toan-gia`, khối "Gói và thanh toán" ở Tài khoản,
      mục "Gói" trên thanh điều hướng, nút "Xem gói Pro" khi hết lượt; unit + Playwright 1366/390.

Ghi chú khi làm T3 (quyết định nhỏ của mình):
- Đọc tài liệu payOS (payos.vn/docs, 2026-12-15): tạo link `POST /v2/payment-requests` (header `x-client-id`, `x-api-key`), chữ ký
  tạo link trên 5 trường theo chữ cái; chữ ký webhook trên `data` (sắp khóa, null → rỗng, mảng → JSON). Tài liệu không nói rõ
  `expiredAt` là giây hay mili giây (ghi "Int32" nên dùng giây) và mẫu webhook có hai chữ ký khác nhau cho cùng dữ liệu: **phải
  thử với payOS thật trước khi bật bán**.
- Gửi số tiền trong body tạo đơn → 400 (quy ước `forbidNonWhitelisted` của cả dự án), chặt hơn "bỏ qua" trong spec; kết quả như nhau:
  số tiền luôn lấy từ `plans`.
- `orderCode` trả về dạng số (< 1e12, an toàn với JS); route nhận mã sai dạng → 404.
- `returnUrl` = `APP_URL/goi/ket-qua?ma=<mã>`, `cancelUrl` thêm `&huy=1`; mô tả chuyển khoản `PRO` + 6 số cuối mã (≤ 9 ký tự).

Ghi chú khi làm T4:
- Webhook trả 400 chỉ khi chữ ký sai; mã đơn lạ (payload thử khi đăng ký webhook) và giao dịch `code` khác `"00"` → 200 + log.
- Cộng ngày bằng một câu `UPDATE users … GREATEST(COALESCE(pro_until, now), now) + days` trong cùng transaction với
  `UPDATE payment_orders … WHERE status <> 'PAID'`: webhook đồng thời không cộng hai lần (test 5 webhook cùng lúc).
- Email kích hoạt và email lệch tiền gửi sau khi trả lời (không chặn webhook); email không có link.

Ghi chú khi làm T5:
- Thêm migration riêng `20261215210000_nhac_het_han_pro` (`users.pro_reminded_until`) thay vì sửa migration T1 (đã chạy trên DB test).
- Nhắc hết hạn: một câu `UPDATE … SET pro_reminded_until = pro_until … RETURNING` giành quyền rồi mới gửi; gia hạn (mốc mới) → nhắc lại.
- Việc định kỳ chạy bằng `BillingScheduler` riêng (90 giây sau khởi động, rồi 3h giờ VN hằng ngày), không đụng `RetentionScheduler`.
- Quản trị cấp Pro theo email (quản trị biết email từ yêu cầu hỗ trợ); phản hồi chỉ có `proUntil`. Danh sách đơn không có email/tên.
- Giao diện quản trị cho đơn và doanh thu: chưa làm (spec chỉ ghi API); để T6 nếu còn gọn, không thì để sau.

Ghi chú khi làm T6:
- Không có màn Stitch cho gói (quyết định 7): dựng từ `Card`, `Badge`, `Button`, `Alert` và token sẵn có.
- Trang kết quả không tự bật Pro: chỉ đọc trạng thái đơn (backend đổi khi nhận webhook), hỏi lại mỗi 2 giây, tối đa 60 giây.
- Chuyển sang trang payOS qua `lib/navigate.ts` (`window.location.assign`) để unit test thay được.
- Thanh dưới trên điện thoại: 5 mục (thêm "Gói"); Playwright kiểm không tràn chữ ở 390px.
- Bảng lịch sử thanh toán ở 390px: ẩn cột mã đơn, ghi mã dưới ngày (bản đầu bị cắt cột trạng thái).
- Giao diện quản trị đơn/doanh thu: vẫn chưa làm (API đã có); để việc sau, quản trị tạm xem qua API.
