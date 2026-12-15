# FR-20 Trang quản trị: chi phí AI và số buổi

Trạng thái: **Đã duyệt** (2026-12-15; người dùng: "Duyệt cả hai"; câu hỏi mở theo đề xuất)

## Mục tiêu
Bạn (quản trị, tài khoản `ADMIN` tạo bằng seed) mở một trang là biết: tháng này đã tiêu bao nhiêu tiền AI so với trần,
và mỗi ngày có bao nhiêu buổi được tạo. Không cần mở DB, không xem nội dung buổi của ai (NFR-14).

## Phạm vi
Có: một API đọc số liệu, một trang `/quan-tri` cho `ADMIN`, chuyển hướng sau đăng nhập theo vai trò.
Không: quản lý ngành/vị trí/tiêu chí (FR-21, đã chốt chỉ dùng seed), quản lý người dùng, xem nội dung buổi, tải CSV,
các màn `quan-tri` cũ trong Stitch (hướng doanh nghiệp).

## Backend
`GET /admin/usage?month=YYYY-MM` — `@Roles('ADMIN')`; người tìm việc → 403; chưa đăng nhập → 401.
- `month` không gửi → tháng hiện tại theo giờ Việt Nam. Sai khuôn hoặc trước 2026-01 hoặc sau tháng hiện tại → 400.
- Trả về:
  ```json
  {
    "month": "2026-12",
    "budgetUsd": 20,
    "spentUsd": 3.412345,
    "percent": 17.1,
    "aiEnabled": true,
    "byPurpose": [{ "purpose": "TURN", "spentUsd": 0.41, "calls": 812 }, { "purpose": "FEEDBACK", "spentUsd": 3.0, "calls": 74 }],
    "sessionsByDay": [{ "day": "2026-12-01", "count": 4 }, { "day": "2026-12-02", "count": 0 }]
  }
  ```
- `spentUsd`, `byPurpose`: tổng `ai_usage` trong tháng (giờ VN), cùng cách tính với kiểm trần (`isOverBudget`), đổi
  micro-USD sang USD ở bước trả về. Gồm cả dòng đã ẩn danh (`user_id` null).
- `sessionsByDay`: tổng `practice_daily_usage.count` theo ngày, đủ mọi ngày trong tháng tới hôm nay (ngày không có buổi = 0).
  Nghĩa là số buổi **được tạo** (buổi đã xóa vẫn tính, như hạn mức FR-05); người dùng đã xóa tài khoản thì không còn tính.
- `aiEnabled`: theo `AI_ENABLED` nếu spec `chuan-bi-ra-mat` R3 đã làm; chưa làm thì luôn `true`.
- Không trả email, tên, id người dùng hay id buổi.

## Frontend
- Trang `/quan-tri` trong khung ứng dụng. Mục điều hướng "Quản trị" chỉ hiện cho `ADMIN`; `ADMIN` không thấy các mục luyện tập.
- Đăng nhập xong: `ADMIN` về `/quan-tri`, người tìm việc về `/trang-chu` như cũ (trừ khi có `?next=`).
- Người tìm việc mở `/quan-tri` → về `/trang-chu`.
- Nội dung (dùng component trong `ui/`, design tokens; tham khảo bố cục thẻ số liệu của màn Stitch "Báo cáo", không lấy
  nội dung doanh nghiệp):
  1. Chọn tháng (tháng hiện tại và 11 tháng trước).
  2. Thẻ "Chi phí AI tháng này": `3,41 / 20 USD`, thanh tiến độ, đổi màu cảnh báo từ 80% (khớp FR-23) và màu lỗi từ 100%
     kèm câu "Đã chạm trần: tạo buổi mới đang trả 503".
  3. Hai dòng chia theo mục đích: "Lượt hỏi" và "Chấm buổi" (tiền, số lời gọi).
  4. Biểu đồ cột số buổi theo ngày; điện thoại thì cuộn ngang trong khung biểu đồ, trang không cuộn ngang.
  5. Dòng trạng thái AI: "AI đang bật" / "AI đang tắt (AI_ENABLED=false)".
- Trạng thái tải (skeleton), lỗi (Alert + nút thử lại), tháng không có dữ liệu ("Chưa có buổi nào trong tháng này").

## Giới hạn
- Số liệu tính lúc mở trang, không tự làm mới.
- Tháng cũ hơn 12 tháng không còn `ai_usage` (FR-15 xóa), nên chỉ cho chọn 12 tháng.

## Tiêu chí nghiệm thu
- [ ] E2e: ADMIN 200 đúng tổng với dữ liệu tạo trong test (dùng một tháng riêng trong quá khứ để không lẫn dữ liệu khác);
      JOB_SEEKER 403; không token 401; `month=2026-13`, `month=abc`, tháng tương lai → 400.
- [ ] E2e: phản hồi không chứa email, tên, id người dùng/buổi (quét chuỗi).
- [ ] E2e: ngày không có buổi vẫn có trong `sessionsByDay` với `count: 0`; dòng `ai_usage` ẩn danh vẫn tính.
- [ ] Unit frontend: chỉ ADMIN thấy mục "Quản trị"; ADMIN đăng nhập về `/quan-tri`; người tìm việc mở `/quan-tri` bị chuyển đi;
      thẻ chi phí đổi màu ở 80% và 100%.
- [ ] Playwright (API giả): trang tải, đổi tháng, ảnh 1366px và 390px, không cuộn ngang, console sạch.

## Câu hỏi mở
1. Biểu đồ: trang tiến bộ tự vẽ bằng SVG, không có thư viện biểu đồ. Đề xuất: cột số buổi cũng tự vẽ (div hoặc SVG + token),
   không thêm thư viện mới.
