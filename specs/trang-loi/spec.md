# Trang 404 và trang lỗi chung (màn 47, phần dùng được cho bản đầu)
Trạng thái: Chờ duyệt (làm theo danh sách việc người dùng giao ngày 2026-12-14, mục 6; người dùng xem lại khi review PR)

Nguồn: `docs/thiet-ke/danh-sach.md` màn 47 "Các trạng thái hệ thống"; `docs/he-thong-thiet-ke.md` (47 thuộc bản đầu); SRS v2 FR-19
(xử lý lỗi trên giao diện); tài liệu Next 16.5 `node_modules/next/dist/docs/app/api-reference/file-conventions/{error,not-found}.md`.

## Mục tiêu
Người dùng mở link sai, hoặc trang gặp lỗi không lường trước, vẫn thấy một màn đúng thiết kế, bằng tiếng Việt, có đường quay về,
thay cho trang mặc định tiếng Anh của Next.

## Phạm vi
Có:
- `frontend/src/app/not-found.tsx`: mọi đường dẫn không khớp route (và `notFound()`), theo khối "1. Lỗi 404" của màn 47:
  icon `search_off`, nhãn "404", tiêu đề "Không tìm thấy trang", mô tả "Đường dẫn bạn vừa mở không tồn tại hoặc đã được di chuyển
  sang vị trí khác.", nút "Về trang chủ" (icon `home`) dẫn về `/`.
- `frontend/src/app/error.tsx` (Client Component, props `{ error, retry }` của Next 16.5): icon `error`, tiêu đề "Đã có lỗi xảy ra",
  mô tả ngắn, nút "Thử lại" gọi `retry()`, link "Về trang chủ". **Không** hiện `error.message` (ở production Next đã che, nhưng lỗi
  từ Client Component vẫn mang message gốc); nếu có `error.digest` thì hiện "Mã lỗi: <digest>" để đối chiếu log máy chủ.
- Dựng bằng component sẵn có (`Card`/`StatusIcon`/`Badge`/`Logo`/`Icon`, thẻ trạng thái giống màn xác thực email), chỉ dùng design token.

Không:
- Khối 2–6 của màn 47 (link mời hết hạn, mất kết nối phòng, quyền camera/micro, danh sách trống của doanh nghiệp, hết lượt gói Pro):
  thuộc hướng cũ hoặc ngoài phạm vi (SRS v2 mục 5). Danh sách trống, hết hạn mức, tạm ngưng đã có trong từng màn của tính năng 1.
- `global-error.tsx` (lỗi ở root layout) và `global-not-found` (cờ experimental): chưa cần, chỉ có một root layout.

## Cách test
- Unit (Vitest + Testing Library): nội dung, link `/`, nút "Thử lại" gọi `retry`, không hiện message gốc, hiện mã lỗi khi có digest.
- Playwright (backend giả): mở `/duong-dan-khong-ton-tai` → mã HTTP 404, tiêu đề, nút về trang chủ; chụp 1366px và 390px để so ảnh Stitch.

## Tiêu chí nghiệm thu
- [ ] 1. Mở đường dẫn không tồn tại → HTTP 404, tiêu đề "Không tìm thấy trang", link "Về trang chủ" tới `/`.
- [ ] 2. Lỗi khi render một trang → màn "Đã có lỗi xảy ra", "Thử lại" gọi `retry()`, không lộ `error.message`; có digest thì hiện mã lỗi.
- [ ] 3. Không cuộn ngang ở 390px; chỉ dùng design token (test `quy-uoc.spec.ts` xanh).
