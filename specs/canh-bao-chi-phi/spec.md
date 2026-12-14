# Cảnh báo chi phí AI 80% trần tháng (FR-23)
Trạng thái: **Đã duyệt** (2026-12-14, với 2 chỉnh sửa: thời gian chờ SMTP 30 giây; không làm mốc 100%). Cách làm A (kiểm ngay sau mỗi lần ghi chi phí).

## Mục tiêu
Trần chi phí AI toàn hệ thống là 20 USD/tháng (`AI_MONTHLY_BUDGET_USD`). Khi chạm trần, mọi người dùng bị chặn tạo buổi và gửi
lượt mới (503, FR-06). Quản trị cần biết **trước** khi chuyện đó xảy ra để kịp xử lý theo NFR-09a: nạp thêm tiền, nâng trần, hoặc cho
Haiku chấm thử. Khi tổng chi phí tháng chạm 80% trần, gửi **một** email cảnh báo cho quản trị, mỗi tháng tối đa một lần, và
**không được mất** cảnh báo khi gửi lỗi hoặc backend tắt giữa chừng.

Đáp ứng SRS v2 FR-23, NFR-07.

## Phạm vi
Có:
- Sau mỗi lần ghi một dòng `ai_usage` (`AiService.record`), kiểm tra tổng chi phí tháng hiện tại (giờ Việt Nam). Từ 80% trần trở lên
  và tháng này chưa gửi xong thì giành quyền gửi rồi gửi email.
- Bảng mới `budget_alerts` (migration mới) để bảo đảm mỗi tháng gửi một lần, kể cả khi nhiều lời gọi AI vượt 80% cùng lúc.
- Gửi lỗi hoặc backend tắt giữa chừng: cảnh báo vẫn ở trạng thái "chưa gửi xong", sau 5 phút lần kiểm tra kế tiếp giành lại và gửi lại.
- Gửi chạy ngầm: không bắt người dùng chờ SMTP; lỗi gửi chỉ ghi log, không làm hỏng lượt AI.
- Biến môi trường `ADMIN_ALERT_EMAIL` (người nhận), thêm vào `.env.example`.
- Email mới trong `MailService`: `sendBudgetAlert(...)`, tiếng Việt, chữ thuần + HTML đơn giản.

Không:
- Cảnh báo ở mốc khác (50%, 100%) hay nhiều lần trong tháng. Riêng mốc 100%: khi chạm trần hệ thống đã trả 503 (FR-06), và SRS chỉ
  yêu cầu 80%. Thêm sau chỉ cần một cột ngưỡng trong `budget_alerts`.
- Trang quản trị xem chi phí (FR-20), email cho nhiều người nhận.
- Chặn trần chặt hơn (giữ trước chi phí): trần tháng vẫn là giới hạn mềm (`specs/buoi-luyen-chu/spec.md`, "Hạn chế đã biết").
- Job định kỳ (`@nestjs/schedule`): không cần cho cách làm A.

## Frontend
Không đổi.

## Backend (API, WebSocket, DB)

### Dữ liệu: bảng `budget_alerts` (migration mới)
| Cột | Kiểu | Ý nghĩa |
|---|---|---|
| `month` | `DATE`, khóa chính | Ngày 1 của tháng theo giờ Việt Nam, ví dụ `2026-12-01` |
| `claimed_at` | `TIMESTAMPTZ`, bắt buộc | Lúc một tiến trình giành quyền gửi (lần gần nhất) |
| `sent_at` | `TIMESTAMPTZ`, có thể null | Lúc gửi xong; null = chưa gửi xong |
| `spent_usd_micros` | `BIGINT` | Chi phí tháng lúc giành quyền (để đối chiếu) |
| `budget_usd_micros` | `BIGINT` | Trần lúc giành quyền |

Không gắn với người dùng hay buổi nào; không chứa dữ liệu cá nhân.

### Luồng kiểm tra (`BudgetAlertService.checkAfterUsage()`, gọi sau `record()` và không chờ)
1. Tiến trình đã biết tháng này gửi xong (nhớ trong bộ nhớ) → dừng, không truy vấn gì.
2. Tính tổng `ai_usage.cost_usd_micros` từ đầu tháng (giờ Việt Nam). Dưới 80% trần → dừng.
3. **Giành quyền gửi**, theo thứ tự, mỗi bước là một câu lệnh (`$queryRaw` dạng tagged template, có tham số):
   - Chưa có dòng của tháng: `INSERT … (month, claimed_at = now(), sent_at = null, …) ON CONFLICT (month) DO NOTHING RETURNING month`.
   - Có dòng nhưng chưa gửi xong và đã giành quá 5 phút:
     `UPDATE budget_alerts SET claimed_at = now() WHERE month = $1 AND sent_at IS NULL AND claimed_at < now() - interval '5 minutes' RETURNING month`.
   - Cả hai không trả dòng nào → có tiến trình khác đang gửi (chưa quá 5 phút) hoặc đã gửi xong → dừng.
   `claimed_at` và `sent_at` luôn ghi bằng `now()` của Postgres, không truyền giờ từ Node: mọi tiến trình so cùng một đồng hồ,
   tránh trường hợp máy lệch giờ tưởng đã quá 5 phút rồi gửi trùng.
4. Gửi email tới `ADMIN_ALERT_EMAIL`, tối đa **30 giây** (xem "Thời gian chờ SMTP"). Thành công → `UPDATE … SET sent_at = now()` và nhớ trong bộ nhớ. Lỗi → ghi log
   (không có nội dung email), để `sent_at` null; không xóa dòng.

Ví dụ đời thường: như phiếu "đang xử lý" dán lên một việc. Ai dán phiếu thì làm; người khác thấy phiếu thì thôi. Phiếu dán quá 5 phút
mà việc chưa xong (người làm bỏ đi giữa chừng) thì người tới sau được dán phiếu mới và làm lại.

### Thời gian chờ SMTP
Thời gian chờ gửi phải **nhỏ hơn hẳn** ngưỡng giành lại 5 phút. Nếu một lần gửi kéo dài quá 5 phút, tiến trình khác giành lại và gửi
thêm một email (gửi trùng).
- Transport SMTP (áp dụng cho mọi email, kể cả email tài khoản): `connectionTimeout` 10 giây, `greetingTimeout` 10 giây,
  `socketTimeout` 30 giây. Mặc định của nodemailer là tới 10 phút, dài hơn ngưỡng giành lại.
- Gửi cảnh báo có thêm giới hạn tổng 30 giây (kết nối + gửi). Quá 30 giây thì coi là lỗi: ghi log, để `sent_at` null.

### Người nhận
- `ADMIN_ALERT_EMAIL` có giá trị → gửi tới đó.
- Thiếu và `NODE_ENV=production` → báo lỗi lúc khởi động (giống `SMTP_HOST`).
- Thiếu ở dev/test → cảnh báo một lần trong log; `checkAfterUsage()` dừng trước bước 3 (không giành quyền), nên khi đặt biến và khởi
  động lại thì vẫn gửi được.

### Nội dung email (không có dữ liệu người dùng)
Tiêu đề: `[<APP_NAME>] Chi phí AI tháng 12/2026 đã dùng 81% trần`, ví dụ `[Luyện phỏng vấn với AI] Chi phí AI tháng 12/2026 đã dùng 81% trần`.
Thân:
- Đã dùng 16,20 / 20,00 USD (81%) tính tới <thời điểm, giờ Việt Nam>.
- Số buổi đã tạo trong tháng (tổng `practice_daily_usage.count` của tháng; tính cả buổi đã xóa).
- Khi chạm 100%: tạo buổi và gửi lượt mới trả 503 cho mọi người dùng.
- Việc có thể làm (NFR-09a): nạp thêm tiền tài khoản Anthropic và nâng `AI_MONTHLY_BUDGET_USD`; cho Haiku chấm thử 20 buổi mẫu.
Không có: email, tên, nội dung buổi của bất kỳ người dùng nào.

### Tên ứng dụng trong email (bổ sung 2026-12-14, người dùng yêu cầu khi làm T2)
Dự án đã đổi tên thành "Luyện phỏng vấn với AI". Tên trong email lấy từ biến `APP_NAME` (mặc định "Luyện phỏng vấn với AI"),
áp dụng cho **cả ba** email: cảnh báo chi phí, xác minh email, đặt lại mật khẩu (tiêu đề và chữ ký). Người gửi: `MAIL_FROM` nếu có,
không thì `<APP_NAME> <no-reply@localhost>`. `.env.example`: thêm `APP_NAME`, để trống `MAIL_FROM` (trước ghi "InterviewHub").
Giao diện web vẫn ghi "InterviewHub" (22 file): đổi ở task riêng trước khi ra mắt (`docs/lo-trinh.md`).

### Khóa tháng (bổ sung sau review 2026-12-14)
Khóa tháng chỉ tính bằng `monthKeyVn(now)` → `'YYYY-MM-01'` theo giờ Việt Nam. `claim`/`markSent` từ chối chuỗi sai dạng (ngày giữa
tháng sẽ thành một khóa chính khác, tức có thể gửi nhiều email trong một tháng). `markSent` trả `false` khi tháng không có dòng.
Hàm giờ VN dùng chung ở `backend/src/common/vn-time.ts` (`monthKeyVn`, `monthRangeVn`, `vnDay`); `isOverBudget` cũng lọc theo khoảng
tháng có cận trên (bổ sung sau review toàn bộ, 2026-12-14).

### Kết quả giành quyền (bổ sung sau review toàn bộ, 2026-12-14)
`claim()` trả `'claimed'` (được gửi), `'sent'` (tháng đã gửi xong), `'busy'` (tiến trình khác đang gửi, chưa quá 5 phút).
`'sent'` → tiến trình ghi nhớ tháng, kể cả ngay sau khi khởi động lại: từ đó tới hết tháng không thêm truy vấn nào.
Log lỗi chỉ ghi tên/mã lỗi (`err.name`, `err.code`), không ghi `err.message` (lỗi SMTP có thể chứa địa chỉ người nhận).
`claimed_at`, `sent_at` kiểu `timestamptz` (ghi `now()` vào cột không múi giờ phụ thuộc TimeZone của phiên).

### Không đổi
API công khai, `isOverBudget()`, luồng 503 khi chạm trần.

## Giới hạn
- Ngưỡng 80% là hằng số trong code (SRS cố định); trần lấy từ `AI_MONTHLY_BUDGET_USD`. Trần ≤ 0 → không gửi.
- Mỗi lần ghi `ai_usage` thêm một truy vấn cộng tổng chi phí tháng cho tới khi tháng đó gửi xong; sau đó không thêm truy vấn nào
  (nhớ trong bộ nhớ, một máy chủ, NFR-23).
- Gửi lỗi thì thử lại sớm nhất sau 5 phút, và chỉ khi có lời gọi AI mới (không có lời gọi nào thì chi phí cũng không tăng).
- Gửi trùng chỉ còn khả năng rất nhỏ: thời gian chờ SMTP (30 giây) nhỏ hơn hẳn ngưỡng giành lại (5 phút). Nếu vẫn xảy ra thì
  chấp nhận, vì gửi trùng tốt hơn mất cảnh báo.
- Đổi trần giữa tháng sau khi đã gửi: không gửi lại trong tháng đó.
- Giới hạn tổng 30 giây (`Promise.race`) không hủy được lần gửi nodemailer đang chạy: thư có thể vẫn tới nơi sau khi đã bị coi là lỗi.
  Khi đó `sent_at` vẫn null và sau 5 phút sẽ gửi lại, thành email trùng. Chấp nhận (gửi trùng tốt hơn mất cảnh báo); `socketTimeout`
  30 giây giới hạn thời gian lần gửi bị bỏ rơi còn chạy.

## Tiêu chí nghiệm thu
- [x] Tổng chi phí tháng dưới 80% trần → không gửi email, không có dòng `budget_alerts`.
- [x] Vượt 80% → đúng 1 email tới `ADMIN_ALERT_EMAIL`; dòng tháng có `sent_at`.
- [x] Gọi tiếp trong cùng tháng → không gửi thêm.
- [x] Tháng trước đã gửi, tháng này vượt 80% → gửi cho tháng này.
- [x] 5 lần kiểm tra chạy cùng lúc đều thấy vượt 80% → chỉ 1 email.
- [x] Gửi lỗi → `sent_at` null, dòng vẫn còn; lần kiểm tra ngay sau đó (chưa quá 5 phút) → không gửi trùng.
- [x] Đã giành nhưng chưa gửi xong, `claimed_at` quá 5 phút (giả lập backend tắt giữa chừng) → lần kiểm tra sau giành lại và gửi; `sent_at` có giá trị.
- [x] Đã giành, chưa gửi xong, `claimed_at` chưa quá 5 phút → không gửi.
- [x] Email có tháng, số đã dùng, trần, phần trăm, số buổi; không chứa email, tên hay nội dung của người dùng.
- [x] Gửi email lỗi không làm lời gọi AI lỗi: lượt hỏi vẫn trả về bình thường.
- [x] Thiếu `ADMIN_ALERT_EMAIL` ở production → khởi động báo lỗi; ở dev → không gửi, không tạo dòng.
- [x] Gửi treo quá 30 giây → coi là lỗi: `sent_at` null, ghi log; kiểm tra không bị treo theo. Transport SMTP có `connectionTimeout`
  10 giây, `greetingTimeout` 10 giây, `socketTimeout` 30 giây.
- [x] Ranh giới tháng theo giờ Việt Nam: chi phí lúc 23:30 ngày 30/11 (giờ VN) không tính vào tháng 12.

Cách test: test tích hợp với Postgres thật cho `BudgetAlertService` (transport email giả ghi lại thư đã gửi; tháng kiểm thử ở xa,
ví dụ 2099, để không đụng dữ liệu thật và các file test khác; giả lập "quá 5 phút" bằng cách lùi `claimed_at` trong DB); test đơn vị
cho nội dung email; một test cho việc `AiService` gọi kiểm tra mà không chờ và không hỏng khi gửi lỗi.

## Đã chốt (2026-12-14)
1. Giữ ngưỡng giành lại 5 phút, với điều kiện thời gian chờ gửi SMTP tối đa 30 giây (xem "Thời gian chờ SMTP").
2. Chưa làm email ở mốc 100% (xem "Phạm vi › Không").
