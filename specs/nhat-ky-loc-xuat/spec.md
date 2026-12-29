# Nhật ký thao tác: lọc theo người, khoảng ngày nhanh, xuất CSV (bổ sung FR-46)

Trạng thái: **Nháp, chờ duyệt** (2026-12-29). Theo ảnh "Cài đặt › Nhật ký thao tác".
Phần trình bày (nằm trong khung Cài đặt, có menu con) đã làm, không đổi dữ liệu.

## Vì sao cần spec riêng
`specs/nhat-ky-quan-tri/spec.md` đã duyệt bỏ "Xuất CSV", cột "Địa chỉ IP", lọc theo người. Lý do cũ của việc bỏ lọc
theo người là chỉ có một quản trị viên; nay mời được nhiều người nên lý do đó không còn.

## Làm
1. **Lọc "Người thực hiện"**: danh sách những người có dòng nhật ký, lấy từ `GET /admin/audit-logs/actors` (chỉ `id`, `name`).
   `GET /admin/audit-logs` nhận thêm `actorId`.
2. **Khoảng ngày nhanh**: 7 ngày, 30 ngày (mặc định, như hiện tại), 90 ngày, Tùy chọn (hiện hai ô ngày như bây giờ).
3. **Xuất CSV**: `GET /admin/audit-logs/export` theo đúng bộ lọc đang chọn. Cột: thời gian (giờ VN), người thực hiện,
   thao tác, loại đối tượng, mã đối tượng. Không có email. Tối đa 5.000 dòng, quá thì báo thu hẹp khoảng ngày.
   Ô bắt đầu bằng `=`, `+`, `-`, `@` được thêm dấu nháy để Excel không chạy như công thức.
   Mỗi lần xuất ghi một dòng nhật ký "Xuất dữ liệu" (cần thêm giá trị enum, một migration chỉ thêm).

## Đề xuất không làm
- **Địa chỉ IP**: là dữ liệu cá nhân (Nghị định 13), hiện chưa thu thập. Muốn có thì phải thêm cột, sửa trang chính sách dữ liệu
  và đặt thời hạn xóa; dòng cũ sẽ để trống.
- **Tên người ở cột Đối tượng** (ví dụ "Phạm Thu Hà"): nhật ký giữ 12 tháng, ghi tên thì xóa tài khoản rồi tên vẫn còn. Giữ mã.
- **"Xem bản ghi", "Xóa dữ liệu ứng viên"**: chưa có buổi phỏng vấn và ứng viên; thêm loại thao tác này ở giai đoạn 2 và 4.

## Tiêu chí nghiệm thu
- [ ] Lọc theo người kết hợp được với loại và ngày; người đã xóa tài khoản không có trong danh sách lọc.
- [ ] CSV đúng bộ lọc, đúng giờ VN, mở bằng Excel không lỗi dấu, không có email; quá 5.000 dòng thì 400.
- [ ] Xuất CSV ghi đúng một dòng nhật ký.
- [ ] Không phải ADMIN thì 403 ở cả ba đường dẫn.
- [ ] Playwright 1366 và 390.
