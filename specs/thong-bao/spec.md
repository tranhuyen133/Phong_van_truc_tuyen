# FR-43 Thông báo trong ứng dụng (màn 46, 50)

Trạng thái: **Đã duyệt** qua `docs/srs-v2-bo-sung.md` FR-43 (người dùng: "Duyệt theo đề xuất", 2026-12-16). Spec chỉ cụ thể
hóa. Chỗ mình tự chốt ghi **[mình chốt]**.

## Mục tiêu
Người tìm việc thấy ngay việc mới xảy ra với mình:
- nhận xét buổi đã xong;
- buổi bị bỏ dở;
- thanh toán thành công;
- Pro còn ≤ 3 ngày;
- Pro đã hết hạn.

Không realtime, không email mới.

## DB (migration mới)
- Enum `NotificationType`: `FEEDBACK_READY`, `SESSION_ABANDONED`, `PAYMENT_SUCCEEDED`, `PRO_EXPIRING`, `PRO_EXPIRED`.
- Bảng `notifications`:
  - cột: `id` uuid, `user_id` (FK `users`, ON DELETE CASCADE), `type`, `target_id` varchar(64), `read_at` null được,
    `created_at`;
  - khóa duy nhất `(user_id, type, target_id)`;
  - chỉ mục `(user_id, created_at)` và `(created_at)`.
- `target_id` là chữ, không phải khóa ngoại:
  - id buổi cho hai loại về buổi;
  - id đơn cho thanh toán;
  - mốc `pro_until` (ISO) cho hai loại về Pro. Mỗi kỳ Pro một mốc, nên gia hạn rồi sắp hết lần nữa vẫn có thông báo mới.
- Thông báo chỉ có id và loại, không chép nội dung buổi. Chữ hiển thị do frontend dựng.

## Backend
`NotificationsService.notify(userId, type, targetId, db?)` dùng `createMany({ skipDuplicates: true })`: gọi lại không nhân
đôi. Có thể truyền transaction.

Nơi tạo thông báo:

| Sự kiện | Chỗ | targetId |
|---|---|---|
| Nhận xét xong | `finish()` sau khi lưu nhận xét, trong cùng transaction | id buổi |
| Buổi bỏ dở | mọi chỗ đổi trạng thái sang `ABANDONED`, và việc quét hằng ngày (dưới) | id buổi |
| Thanh toán thành công | `applyPaid()` trong transaction, chỉ khi đơn vừa chuyển sang PAID và có người mua | id đơn |
| Pro còn ≤ 3 ngày | `housekeeping()`: cùng câu UPDATE giành quyền nhắc email (thêm `RETURNING id`) | `pro_until` ISO |
| Pro hết hạn | `housekeeping()`: người có `pro_until` trong 7 ngày qua và đã qua; trùng thì bỏ qua | `pro_until` ISO |

- **Việc quét bỏ dở [mình chốt]:**
  - Chạy cùng lịch hằng ngày của việc xóa dữ liệu quá hạn.
  - Buổi `IN_PROGRESS` bắt đầu quá 24 giờ thì chuyển `ABANDONED` (cùng luật `effectiveStatus` sẵn có) và tạo thông báo.
  - Mỗi lô tối đa 500.
  - Vì chạy mỗi ngày một lần, thông báo bỏ dở có thể đến muộn tới khoảng 1 ngày. Mở buổi đó ra thì có ngay (đường đổi trạng thái lúc
    tải buổi).
- **Xóa:**
  - thông báo quá 90 ngày bị xóa trong job xóa dữ liệu quá hạn (`PurgeResult.notifications`);
  - xóa tài khoản: FK cascade;
  - xóa một buổi hoặc "xóa dữ liệu luyện tập": xóa luôn thông báo về buổi đó.
- **API** (`@Roles('JOB_SEEKER')`):
  - `GET /notifications?filter=all|unread`: trả `{ items: [{ id, type, targetId, readAt, createdAt }], unreadCount }`.
    Mới nhất trước, tối đa 50.
  - `GET /notifications/unread-count`: trả `{ count }`. Rẻ, dùng để hỏi lại mỗi 60 giây.
  - `POST /notifications/:id/read`: 204. Thông báo của người khác hoặc không có → 404. Đọc rồi đọc lại vẫn 204.
  - `POST /notifications/read-all`: trả `{ count }`.

## Frontend
> Từ 2026-12-31, khổ từ 640px có thêm bảng nổi: xem `specs/trang-thai-va-thong-bao`.

**[mình chốt] Một nơi xem duy nhất:** chuông ở thanh trên (mọi cỡ màn, chỉ người tìm việc) là link tới trang `/thong-bao`.
Không làm bảng nổi riêng cho desktop. Trang này dựng theo màn 46/50:
- Tiêu đề "Thông báo", số chưa đọc, nút "Đánh dấu đã đọc tất cả".
- Hai tab "Tất cả" và "Chưa đọc (n)".
- Mỗi dòng có icon, câu, thời gian tương đối và chấm xanh nếu chưa đọc. Bấm dòng thì đánh dấu đã đọc rồi đi tới:

  | Loại | Câu | Đi tới |
  |---|---|---|
  | FEEDBACK_READY | "Nhận xét buổi luyện đã sẵn sàng." | `/luyen-tap/{id}/nhan-xet` |
  | SESSION_ABANDONED | "Một buổi luyện bị bỏ dở." | `/luyen-tap/{id}` |
  | PAYMENT_SUCCEEDED | "Thanh toán thành công, Pro đã được kích hoạt." | `/goi` |
  | PRO_EXPIRING | "Gói Pro sắp hết hạn (còn dưới 3 ngày)." | `/goi` |
  | PRO_EXPIRED | "Gói Pro đã hết hạn." | `/goi` |

- Không có thông báo: EmptyState "Chưa có thông báo nào.". Tab "Chưa đọc" trống: "Bạn đã đọc hết thông báo.".
- Chuông có `aria-label` "Thông báo, n chưa đọc", hiện số (quá 9 thì "9+").
  - Hỏi lại số chưa đọc mỗi 60 giây khi tab trình duyệt đang hiện (`document.visibilityState`), và ngay khi tab hiện lại.
  - Lỗi thì giữ số cũ, không báo.
- Không có "Cài đặt thông báo" (không có tùy chọn nào để cài).

## Tiêu chí nghiệm thu
- [x] Unit: `NotificationsService` không nhân đôi; câu, link và thời gian tương đối dựng đúng cho 5 loại.
- [x] e2e:
  - Chấm xong buổi → đúng 1 `FEEDBACK_READY`. Gọi `/end` lại không thêm.
  - Kết thúc buổi chưa trả lời → `SESSION_ABANDONED`.
  - Việc quét chuyển buổi quá 24 giờ và tạo thông báo; chạy lại không nhân đôi.
  - Thanh toán (fake-pay) → `PAYMENT_SUCCEEDED`. Webhook lặp lại không thêm.
  - `housekeeping` tạo `PRO_EXPIRING` và `PRO_EXPIRED`; chạy lại không nhân đôi.
  - Danh sách và `unreadCount` đúng; lọc chưa đọc đúng.
  - Đọc thông báo của người khác → 404; read-all chỉ đổi của mình.
  - Job 90 ngày xóa thông báo cũ, giữ thông báo mới; xóa dữ liệu luyện tập thì mất thông báo về buổi.
- [x] Frontend unit: chuông hiện số, hỏi lại theo chu kỳ khi tab hiện; trang có 2 tab; đánh dấu một/tất cả; trạng thái trống.
- [x] Playwright (mock): chuông → trang → tab Chưa đọc → bấm dòng → đi đúng trang; ảnh 1366 và 390.
- [x] Toàn bộ test, lint, typecheck xanh. Migration theo quy trình.

## Câu hỏi mở
Không.
