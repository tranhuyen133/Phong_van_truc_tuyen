# Kế hoạch: Lịch sử và tiến bộ

Spec: `specs/tien-bo/spec.md` (đã duyệt 2026-12-12). Mỗi task: test trước (đỏ) → code (xanh) → chạy toàn bộ test → commit → nhật ký.

- [x] T1. Backend: hàm thuần tính ngày VN, chuỗi ngày, tóm tắt tiêu chí (unit); module `progress`: `GET /progress`,
      `GET /progress/activity` (e2e: 401/403/400, rỗng, thứ tự, bỏ buổi chưa chấm, limit, A/B, xóa buổi, ngày VN, chuỗi).
- [ ] T2. Frontend: `progressApi`; `LineChart` (SVG + bảng sr-only), `Heatmap`, `SegmentedControl`; trang `/tien-bo`
      (trống, 1 buổi, chuyển vị trí, xem 30 buổi, lịch sử); thẻ Tiến bộ ở trang chủ; mở khóa menu (unit).
- [ ] T3. Playwright 1366/390, so ảnh Stitch `luyen-ai/tien-bo.png`; tài liệu, `lo-trinh.md`.
