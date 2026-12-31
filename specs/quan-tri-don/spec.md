# Trang quản trị đơn và doanh thu
Trạng thái: **Đã duyệt** (2026-12-16, người dùng: "Duyệt theo đề xuất"). Câu hỏi mở chốt theo đề xuất: không quy đổi tỷ giá
(doanh thu VND và chi phí USD đặt cạnh nhau), chưa làm sổ cấp Pro, trang riêng `/quan-tri/thanh-toan` + thẻ tóm tắt ở `/quan-tri`.

## Mục tiêu
Spec `goi-tra-phi` (đã duyệt) có hai việc cho quản trị: "xem danh sách đơn, doanh thu theo tháng; cấp Pro thủ công" và "ghi doanh thu
cạnh chi phí AI ở trang quản trị chi phí hiện có". T5 đã làm API (`GET /admin/billing/orders`, `POST /admin/billing/grants`) nhưng chưa
có giao diện, nên hiện quản trị phải gọi API bằng tay. Spec này thêm giao diện cho hai việc đó, để quản trị:
- biết tháng này thu bao nhiêu so với chi phí AI (có nên nâng trần chi phí không);
- xử lý yêu cầu hỗ trợ: người dùng gửi mã đơn → tìm đơn, xem trạng thái; đơn lệch tiền hoặc đã trả mà chưa có Pro → cấp Pro tay.

## Phạm vi
Có:
1. Thẻ **"Doanh thu"** trên trang `/quan-tri` hiện có, theo cùng ô chọn tháng: doanh thu tháng (VND), số đơn đã trả, cạnh thẻ
   chi phí AI; link "Xem đơn" sang trang đơn của tháng đó.
2. Trang mới **`/quan-tri/thanh-toan`** (mục menu quản trị "Thanh toán", icon `payments`):
   - Chọn tháng (12 tháng gần nhất, như trang Quản trị; không trước `2026-01`).
   - Tóm tắt: doanh thu, số đơn đã trả, số đơn theo từng trạng thái.
   - Bảng đơn của tháng: mã đơn, ngày tạo, ngày trả, gói, số tiền, trạng thái (nhãn như trang Tài khoản).
   - Lọc theo trạng thái (ô chọn "Tất cả / Đã thanh toán / Chờ / Đã hủy / Hết hạn / Lỗi / Lệch số tiền") và ô tìm theo mã đơn.
   - Đơn **Lệch số tiền** nổi bật (nhãn đỏ) và có dòng nhắc "Cần xử lý tay" ở phần tóm tắt nếu tháng có đơn như vậy.
   - Khối **"Cấp Pro thủ công"**: email, số ngày (1–365, mặc định 30), lý do (3–300 ký tự). Bấm "Cấp Pro" → hộp thoại xác nhận
     ("Cấp N ngày Pro cho <email>?") → gọi API → báo "Đã cấp. Pro đến dd/mm/yyyy". Lỗi (không có email, dữ liệu sai) hiện ngay dưới form.
3. Chỉ ADMIN vào được (`ProtectedPage role="ADMIN"`; người tìm việc vào thì về `/trang-chu`, như trang Quản trị).

Không:
- Sửa trạng thái đơn bằng tay, hoàn tiền, xuất file CSV/Excel (để sau nếu cần đối soát với kế toán).
- Hiện email, tên người mua trong bảng đơn (spec gói trả phí, quyết định 4: đơn không chứa email/tên; giữ nguyên).
- Danh sách các lần cấp Pro tay (sổ `pro_grants`): xem câu hỏi mở 2.
- Biểu đồ doanh thu theo ngày.

## Frontend
- `adminApi` thêm `orders(token, month?)` và `grantPro(token, {email, days, reason})` trong `src/lib/api.ts`.
- `features/quan-tri/`: `RevenueCard` (gắn vào `admin-page.tsx`), `billing-admin-page.tsx` (trang mới), dùng lại `vnd`, `vnDate`,
  `PAYMENT_STATUS` của `features/goi/format.ts`.
- Tải đơn **một lần cho cả tháng** (không gửi `status`), lọc và tìm ở trình duyệt, để số đơn theo trạng thái luôn đúng khi đổi bộ lọc.
  API trả tối đa 500 đơn/tháng; chạm 500 thì hiện cảnh báo "Chỉ hiện 500 đơn mới nhất".
- Điện thoại (390px): bảng thành danh sách thẻ (mỗi đơn một thẻ: mã, số tiền, trạng thái, ngày), không cuộn ngang.
- Component có sẵn trong `components/ui/` và token; không có màn Stitch cho trang này (như trang Gói).

## Backend (API, DB)
Không thêm API, không đổi DB. Dùng:
| Phương thức | Đường dẫn | Quyền | Ghi chú |
|---|---|---|---|
| GET | `/admin/billing/orders?month=YYYY-MM` | ADMIN | `{month, revenueVnd, paidCount, orders[]}`, đơn mới trước, tối đa 500 |
| POST | `/admin/billing/grants` | ADMIN | `{email, days, reason}` → `{proUntil}`; không có email → 404 |

Sửa một chỗ trong spec `goi-tra-phi` cho khớp code: bảng API ghi `{userId, days, reason}`, code (T5) nhận **email** (quản trị biết email
từ yêu cầu hỗ trợ, không biết id).

## Giới hạn
- Doanh thu tính theo **ngày trả** (`paid_at`), danh sách đơn theo **ngày tạo**: một đơn tạo 23h59 ngày 31 và trả sau 0h ngày 1 nằm trong
  danh sách tháng trước nhưng tính doanh thu tháng sau. Trang ghi chú dòng này dưới số doanh thu.
- Chi phí AI tính bằng USD, doanh thu bằng VND: **[cần chốt]** có quy đổi để ra lãi/lỗ không (câu hỏi mở 1).

## Tiêu chí nghiệm thu
- [ ] `/quan-tri` có thẻ Doanh thu theo tháng đang chọn; đổi tháng → số liệu đổi; link "Xem đơn" mở `/quan-tri/thanh-toan?thang=YYYY-MM`.
- [ ] `/quan-tri/thanh-toan`: tóm tắt đúng doanh thu, số đơn đã trả, số đơn theo trạng thái; bảng đủ cột; đổi tháng tải lại.
- [ ] Lọc trạng thái và tìm theo mã đơn chỉ lọc trên trình duyệt (không gọi lại API); không có đơn khớp → "Không có đơn nào khớp".
- [ ] Tháng có đơn lệch tiền → nhãn đỏ và dòng "Cần xử lý tay".
- [ ] Cấp Pro: thiếu hoặc sai trường → lỗi tại trường, không gọi API; có hộp thoại xác nhận; thành công → báo hạn Pro mới và xóa form;
      404 → "Không tìm thấy tài khoản có email này."
- [ ] Người tìm việc mở `/quan-tri/thanh-toan` → về `/trang-chu`; menu quản trị có mục "Thanh toán", menu người tìm việc thì không.
- [ ] Không có email/tên người mua ở bất kỳ đâu trên trang (trừ email quản trị tự gõ vào form cấp Pro).
- [ ] Unit test cho các mục trên; Playwright 1366px và 390px (không cuộn ngang ở 390px).

## Câu hỏi mở
1. **Lãi/lỗ:** đề xuất **không quy đổi** ở bản này: hiện doanh thu (VND) và chi phí AI (USD) cạnh nhau. Quy đổi cần tỷ giá; muốn có thì
   thêm biến `USD_VND_RATE` (ví dụ 26.000) và dòng "Lãi/lỗ ước tính". Bạn chọn: không quy đổi (đề xuất), hay thêm tỷ giá cố định?
2. **Sổ cấp Pro tay:** đề xuất **chưa làm** danh sách các lần cấp (cần thêm API `GET /admin/billing/grants`). Lý do: hiện chỉ một quản
   trị là bạn, log backend đã ghi mỗi lần cấp. Làm ngay thì thêm khoảng nửa ngày.
3. **Vị trí:** đề xuất trang riêng `/quan-tri/thanh-toan` + thẻ tóm tắt ở `/quan-tri` (trang Quản trị không dài thêm, bảng đơn có chỗ
   rộng). Cách khác: gộp tất cả vào `/quan-tri` (một trang, nhưng dài).
