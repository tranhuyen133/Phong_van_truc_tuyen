# Plan: trang quản trị đơn và doanh thu
Spec: `specs/quan-tri-don/spec.md` (đã duyệt 2026-12-16). Chỉ frontend; không thêm API, không đổi DB. Nhánh `feat/goi-tra-phi`
(API quản trị đơn nằm ở đây, chưa merge).

- [x] T1. Test trước (đỏ): `adminApi.orders`/`grantPro`; thẻ Doanh thu ở `/quan-tri` (đổi tháng, link "Xem đơn", lỗi thì ẩn thẻ);
      trang `/quan-tri/thanh-toan` (tóm tắt, bảng, lọc/tìm không gọi lại API, lệch tiền, chạm 500 đơn, `?thang=`, form cấp Pro:
      kiểm trường, hộp thoại xác nhận, thành công, 404); menu quản trị có "Thanh toán".
- [x] T2. Code: `features/quan-tri/thang.ts` (12 tháng, nhãn tháng; dùng chung), `RevenueCard`, `billing-admin-page.tsx`,
      route `src/app/(ung-dung)/quan-tri/thanh-toan/page.tsx`, mục menu.
- [x] T3. Playwright `e2e/quan-tri-thanh-toan.e2e.ts` 1366/390 (390px không cuộn ngang); chạy toàn bộ test; nhật ký; commit.

Ghi chú khi làm:
- Menu: thêm "Thanh toán" làm `/quan-tri/thanh-toan` vừa khớp "Quản trị" (trang con) vừa khớp chính nó → đổi luật sáng menu: chỉ mục
  khớp dài nhất.
- 390px: bảng đơn thành khối (ẩn hàng tiêu đề, ô ghi "Tạo"/"Trả"); không cuộn ngang.
- Next 16 giữ trang vừa rời ở dạng ẩn trong DOM: Playwright tìm ô theo vai trò (bỏ phần tử ẩn), không theo nhãn.
- Sửa test chập chờn của T6 gói trả phí (`result-page.spec`, hỏi lại mỗi 2 giây): test tua đồng hồ trước khi lần hỏi đầu có kết
  quả nên hụt một nhịp; chạy riêng luôn đỏ, chạy cả bộ thường xanh. Sửa: chờ từng lần hỏi rồi mới tua; kỳ vọng giữ nguyên.

