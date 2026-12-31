# Trang Gói, Thanh toán, Thanh toán thành công theo thiết kế
Trạng thái: **Đã duyệt** (2026-12-31; người dùng: "Duyệt, làm GĐ 1", lấy theo ba đề xuất ở mục Câu hỏi mở). Bổ sung cho `specs/goi-tra-phi` (mua Pro qua payOS, đã chạy).
Ảnh: Stitch màn 21, 22, 23 (`docs/thiet-ke/thanh-toan/`).

## Mục tiêu
Người mua Pro thấy rõ mình mua gì, bao nhiêu tiền, trả bằng cách nào **trước khi** rời trang sang payOS. Hiện nút "Mua Pro" nhảy thẳng
sang trang QR.

## Hiện có và còn thiếu
| Màn | Hiện có | Còn thiếu so với ảnh |
|---|---|---|
| Gói dịch vụ `/goi` | hai thẻ, bảng so sánh, câu hỏi, số buổi còn lại | câu giới thiệu từng gói, nhãn "Phổ biến", viền xanh thẻ Pro, nút "Đang dùng"; chưa nhắc lượt chấm CV, thư xin việc |
| Thanh toán | chưa có | cả trang |
| Thành công `/goi/ket-qua` | trạng thái thật từ backend, chi tiết đơn, hai nút | tiêu đề "Thanh toán thành công", khung trang không có thanh bên |

## Phạm vi
### Giai đoạn 1: ba màn (không đổi DB, không thêm thư viện)
**Gói dịch vụ**
1. Dựng lại hai thẻ theo ảnh. Nút Pro: "Nâng cấp Pro" hoặc "Gia hạn thêm 30 ngày", dẫn tới `/goi/thanh-toan`.
2. Quyền lợi ghi **đúng hạn mức đang chạy**: buổi luyện 3 và 10 mỗi ngày, chấm CV và tạo thư 2 và 10 mỗi ngày, viết lại đoạn thư 10 và 50
   mỗi ngày. `GET /billing/plans` trả thêm hai con số CV để trang không viết cứng.
3. Bảng so sánh thêm các dòng CV. Chỉ ghi tính năng đã có; chưa ghi xuất PDF/DOCX, giọng nói.

**Thanh toán** `/goi/thanh-toan` (mới)
4. Khung riêng: "Quay lại gói dịch vụ", logo, không có thanh bên.
5. Trái: phương thức "Chuyển khoản QR" kèm 3 bước sẽ diễn ra. Phải: tóm tắt đơn (gói, giá, "Pro dùng đến ngày…", tổng tiền), nút "Thanh toán".
6. Chỉ khi bấm "Thanh toán" mới tạo đơn rồi sang payOS. Khóa nút khi đang tạo để không ra hai đơn. Số tiền do backend lấy từ bảng `plans`.
7. Lỗi hiện ngay trên trang: email chưa xác minh, quá 5 đơn mỗi giờ, payOS bận, chưa mở bán.

**Thanh toán thành công** `/goi/ket-qua`
8. Dựng theo ảnh khi đơn đã `PAID`. Giữ nguyên các trạng thái chờ, hủy, hết hạn, lệch tiền. Vẫn chỉ bật Pro khi payOS báo về.

### Giai đoạn 2 (nếu chọn ở câu hỏi 3): mã ưu đãi (có migration)
9. Bảng mã: mã, giảm theo số tiền hoặc phần trăm, hạn dùng, số lượt; mỗi người dùng một mã một lần. Quản trị tạo và tắt mã.
10. Backend tính lại tiền lúc tạo đơn; lượt mã chỉ tính khi đơn đã trả. Tiền sau giảm không dưới 2.000 đ (không có đơn 0 đ).

## Khác ảnh, có chủ ý
| Trong ảnh | Làm | Vì sao |
|---|---|---|
| Ô số thẻ, ngày hết hạn, CVV | Không có | Nhận số thẻ trên trang mình thì phải đạt chuẩn bảo mật thẻ PCI DSS; payOS chỉ nhận chuyển khoản |
| Ví điện tử | Không hiện | Chưa có cổng; không đặt nút bấm không chạy |
| "Không giới hạn" buổi, chấm CV | Ghi đúng số lượt | Mỗi lượt tốn tiền AI, trần 20 USD/tháng |
| "3 buổi/tháng" | 3 buổi/ngày | Hạn mức đang chạy, rộng hơn ảnh |
| "Hủy bất cứ lúc nào", "Ngày gia hạn tiếp theo" | "Không tự gia hạn", "Pro đến ngày" | payOS không trừ tiền định kỳ |
| Thuế GTGT (đã bao gồm) | Không ghi | Chưa có xác nhận về thuế, hóa đơn |
| Ô tìm kiếm | Không có | Đã bỏ ở các màn trước |

## Tiêu chí nghiệm thu
- [x] `/goi`: số lượt trên thẻ và trong bảng khớp `GET /billing/plans`; đang Pro thì nút là "Gia hạn thêm 30 ngày".
- [x] `/goi/thanh-toan`: mở trang không tạo đơn; bấm hai lần nhanh chỉ tạo một đơn; không có ô nhập số thẻ.
- [x] Ngày "Pro dùng đến" đúng cả khi mua mới và khi cộng dồn; hiển thị theo giờ Việt Nam.
- [x] Bốn lỗi ở mục 7 hiện đúng câu, bấm lại được.
- [x] `/goi/ket-qua`: chỉ hiện "Thanh toán thành công" khi API trả `PAID`.
- [x] Playwright 1366 và 390px, so với ảnh Stitch; đi hết luồng mua bằng cổng giả.

## Câu hỏi mở
1. **Giá Pro**: ảnh ghi 199.000 đ, đang chốt 99.000 đ. Đề xuất giữ 99.000 đ.
2. **Phương thức**: đề xuất chỉ chuyển khoản QR qua payOS, không có thẻ và ví.
3. **Mã ưu đãi**: đề xuất chưa làm, bỏ ô này khỏi trang; khi nào cần thì làm giai đoạn 2.

## Trước khi bán thật (việc của bạn, không chặn việc code)
Hỏi payOS có nhận tài khoản cá nhân không, xác nhận thuế và hóa đơn, tự dán khóa payOS vào `.env`, thử một giao dịch thật nhỏ.
