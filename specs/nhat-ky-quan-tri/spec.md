# FR-46 Nhật ký thao tác của ADMIN (màn 45)

Trạng thái: **Đã duyệt** qua `docs/srs-v2-bo-sung.md` FR-46 (người dùng: "Duyệt theo đề xuất", 2026-12-16).
Spec chỉ cụ thể hóa. Chỗ mình tự chốt ghi **[mình chốt]**.

## Mục tiêu
Biết ai trong ban quản trị đã làm gì, với đối tượng nào, lúc nào. Nhật ký chỉ thêm, không sửa, không xóa bằng API.
Nó **không** phải nơi lưu nội dung: không email, không lý do tự do, không nội dung buổi.

## Khái niệm
- **Ghi trong cùng giao dịch**: dòng nhật ký được ghi cùng một transaction với thao tác. Thao tác lỗi thì không có dòng;
  có thao tác thì chắc chắn có dòng. Giống sổ kho: xuất hàng và ghi sổ là một động tác, không làm cái này quên cái kia.

## DB (migration mới `..._nhat_ky_quan_tri`)
- Enum `AdminAction` **[mình chốt: khai báo sẵn cả loại của FR-21, FR-45 để hai FR đó không cần migration enum]**:
  `PRO_GRANT`, `TRACK_CREATE`, `TRACK_UPDATE`, `CRITERION_CREATE`, `CRITERION_UPDATE`, `CRITERIA_REORDER`,
  `QUESTION_CREATE`, `QUESTION_UPDATE`.
- Enum `AdminTargetType`: `USER`, `TRACK`, `CRITERION`, `QUESTION`.
- Bảng `admin_audit_logs`: `id` uuid, `actor_id` uuid NULL (FK users, **ON DELETE SET NULL** **[mình chốt]**: xóa tài khoản
  quản trị viên thì dòng còn, chỉ mất người làm), `action`, `target_type`, `target_id` uuid, `created_at`.
  Chỉ mục `(created_at)` và `(action, created_at)`.

## Backend
- `AuditLogService.record(tx, { actorId, action, targetType, targetId })`: luôn gọi với transaction của thao tác.
- Cấp Pro thủ công (`POST /admin/billing/grants`): ghi `PRO_GRANT`, đối tượng `USER` = id người được cấp, trong cùng
  transaction với cập nhật `pro_until` và `pro_grants`. Lý do vẫn chỉ ở `pro_grants`.
- `GET /admin/audit-logs?action=&from=&to=&cursor=` (chỉ ADMIN):
  - `from`, `to`: ngày `YYYY-MM-DD` theo giờ VN, tính cả hai đầu. Mặc định 30 ngày gần nhất **[mình chốt]**.
    `from` > `to` hoặc khoảng quá 366 ngày → 400. `action` lạ → 400.
  - Mới nhất trước, 50 dòng một trang. `nextCursor` để lấy trang sau (null khi hết).
  - Mỗi dòng: `{ id, action, targetType, targetId, createdAt, actor: { id, name } | null }`. Không có email.
- Không có route sửa hay xóa (PATCH/DELETE → 404).
- Job xóa dữ liệu quá hạn: xóa dòng quá **365 ngày** (12 tháng, như `ai_usage`), thêm số `auditLogs` vào kết quả và dòng log.

## Frontend
- Trang `/quan-tri/nhat-ky` (ADMIN, đã bắt bật 2FA từ FR-37), thêm mục "Nhật ký" vào menu quản trị.
- Bộ lọc: "Loại thao tác" (Tất cả + 8 loại), "Từ ngày", "Đến ngày" (mặc định 30 ngày qua). Đổi bộ lọc thì tải lại.
- Bảng: Thời gian (giờ VN), Người thực hiện, Thao tác (nhãn màu), Đối tượng (loại + 8 ký tự đầu của id, có nút chép id đầy đủ).
  Điện thoại: mỗi dòng là một thẻ.
- Nút "Xem thêm" khi còn trang sau. Trống → "Chưa có thao tác nào trong khoảng này."
- Bỏ so với Stitch: "Xuất CSV", cột "Địa chỉ IP" (dữ liệu cá nhân, SRS không yêu cầu), lọc theo người (một quản trị viên),
  menu "Cài đặt" của hướng cũ.

## Tiêu chí nghiệm thu
- [x] Cấp Pro thủ công ghi đúng 1 dòng `PRO_GRANT` (người làm, id người được cấp); dòng không chứa email hay lý do.
- [x] Cấp Pro lỗi (email không có) → không có dòng nào.
- [x] `GET` lọc theo loại và khoảng ngày (giờ VN, tính cả hai đầu), mới nhất trước, phân trang bằng con trỏ.
- [x] Người không phải ADMIN → 403. Khoảng ngày sai → 400. Không có route sửa/xóa.
- [x] Job xóa dòng quá 365 ngày, giữ dòng mới hơn.
- [x] Xóa tài khoản quản trị viên: dòng còn, `actor` = null.
- [x] Giao diện: lọc, xem thêm, trống, lỗi. Playwright chụp 1366px và 390px.

## Ngoài phạm vi
- Ghi nhật ký khi xem (đọc) dữ liệu. Xuất CSV. Ghi thao tác của FR-21/FR-45 (hai FR đó tự gọi `record`).
