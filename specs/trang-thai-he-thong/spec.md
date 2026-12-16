# FR-44 Các trạng thái hệ thống còn thiếu (màn 47, khối 3, 5, 6)

Trạng thái: **Đã duyệt** qua `docs/srs-v2-bo-sung.md` FR-44 (người dùng: "Duyệt theo đề xuất", 2026-12-16). Spec này chỉ cụ thể hóa
FR-44, không thêm quyết định mới. Chỗ nào cần quyết thêm sẽ dừng và hỏi.

## Mục tiêu
Người dùng không mất chữ hay code đã gõ khi rớt mạng, thấy màn trống dễ hiểu, và biết phải làm gì khi hết lượt trong ngày.

## Phạm vi
Có:
- (a) Dải báo "Mất kết nối" ở phòng luyện (`/luyen-tap/[id]`) và phòng vòng code; giữ chữ đang gõ ở phòng luyện qua tải lại
  trang (phòng code đã giữ code từ trước).
- (b) Component `EmptyState` dùng chung, thay các khối "chưa có gì" đang viết tay: danh sách buổi, trang chủ (buổi gần đây),
  lịch sử thanh toán, trang quản trị (tháng chưa có buổi).
- (c) Hộp thoại "Hết lượt hôm nay" khi tạo buổi bị 429.

Không:
- Khối 2 "link mời hết hạn" (hướng cũ), khối 4 "quyền micro" (vào spec `giong-noi`).
- Tự gửi lại khi có mạng: người dùng tự bấm gửi, như hiện tại.
- Thay đổi backend: không có (gói Pro lấy từ `GET /billing/me` có sẵn).

## Frontend
- `src/lib/use-online.ts`: hook `useOnline()` đọc `navigator.onLine` và nghe sự kiện `online` / `offline`.
- `src/features/he-thong/offline-banner.tsx`: `OfflineBanner` chỉ hiện khi mất mạng.
  - Dùng `Alert` loại `warning` có sẵn (`role="status"`, biểu tượng cảnh báo) với chữ "Mất kết nối – đang chờ mạng trở lại. Chữ
    bạn đã gõ vẫn được giữ." Đặt ở khung `PracticeRoom`, nên phòng code (render bên trong) cũng có.
- Phòng luyện:
  - Ô trả lời lưu vào `sessionStorage` theo khóa `nhap:<id buổi>` mỗi khi đổi, và đọc lại khi mở phòng.
  - Xóa khóa khi lượt gửi đi có `done`.
  - Trình duyệt chặn `sessionStorage` thì bỏ qua, không lỗi.
- `src/components/ui/empty-state.tsx`: `EmptyState({ icon, title?, children, action?, inline? })` trong một `Card` canh giữa;
  `inline` dùng khi đã nằm trong một thẻ khác (lịch sử thanh toán, trang quản trị). Giữ nguyên câu
  chữ hiện có ở từng nơi dùng.
- Trang thiết lập: tạo buổi trả 429 thì mở `Dialog` "Bạn đã dùng hết N buổi hôm nay". N lấy từ `GET /me/practice-quota` gọi
  lại ngay lúc đó.
  - Gói miễn phí (`proUntil` rỗng hoặc đã qua): câu "Nâng cấp Pro để luyện tới 10 buổi mỗi ngày.", link "Xem gói Pro" (`/goi`)
    và nút "Để sau".
  - Đang Pro: câu "Lượt mới mở lúc 0 giờ (giờ Việt Nam). Bạn quay lại sau nhé." và nút "Đóng".
  - Gọi lại hạn mức hoặc gói bị lỗi: vẫn mở hộp, dùng câu của server, không có link gói.

## Backend (API, WebSocket, DB)
Không đổi.

## Giới hạn
- Không thêm thư viện.
- Chỉ dùng design token và component trong `components/ui/`.

## Tiêu chí nghiệm thu
- [x] Unit: `useOnline` đổi giá trị theo sự kiện `offline` / `online`.
- [x] Unit: phòng luyện hiện dải báo khi `offline`, ẩn khi `online`; phòng code cũng vậy.
- [x] Unit: phòng luyện mở lại (render lại cùng id) thì ô trả lời có chữ đã gõ; gửi xong (`done`) thì khóa nháp bị xóa.
- [x] Unit: `EmptyState` hiện tiêu đề, nội dung, nút; các trang đang dùng vẫn hiện đúng câu cũ (test cũ không đổi).
- [x] Unit: tạo buổi 429 khi miễn phí → hộp thoại có "Xem gói Pro" trỏ `/goi`; khi Pro → không có link, có câu 0 giờ.
- [x] Playwright (mock): tắt mạng ở phòng luyện (`context.setOffline(true)`) → dải báo hiện; bật lại → ẩn; chữ đã gõ còn sau
      khi tải lại trang.
- [x] Toàn bộ test, lint, typecheck xanh.

## Câu hỏi mở
Không.
