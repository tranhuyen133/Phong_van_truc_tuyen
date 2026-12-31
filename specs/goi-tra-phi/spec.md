# Gói trả phí và thanh toán (payOS)
Trạng thái: **Đã duyệt** (2026-12-15, người dùng: "Duyệt theo đề xuất"; các chỗ **[cần chốt]** lấy theo đề xuất, ghi ở mục
"Quyết định đã chốt" cuối file). Câu hỏi mở 2 và 3 thành điều kiện **trước khi bật bán thật**, không chặn việc code.

## Mục tiêu
Mỗi buổi luyện tốn tiền AI thật (≈ 0,03 USD buổi chữ, ≈ 0,28 USD buổi giọng nói, SRS v2 mục 4.2). Gói miễn phí hiện cho 3 buổi/ngày
và trần 20 USD/tháng cho cả hệ thống, nên khi có nhiều người dùng, người cần luyện nhiều sẽ bị chặn. Tính năng này cho người dùng
**mua gói Pro theo tháng bằng chuyển khoản QR qua payOS** để được nhiều lượt hơn (và sau này dùng giọng nói), đồng thời có doanh thu
để nâng trần chi phí. Người không trả tiền vẫn luyện được như hiện nay.
Lộ trình tính năng 6 (`docs/lo-trinh.md`); SRS v2 mục "Ngoài phạm vi" ghi tính năng này để sau, spec này đưa nó vào.

## Phạm vi
Có:
- Hai gói, cấu hình bằng dữ liệu (bảng `plans`, seed), không viết cứng trong code:
  | Gói | Giá | Lượt/ngày | Ghi chú |
  |---|---|---|---|
  | Miễn phí | 0 | 3 (như hiện nay, `PRACTICE_DAILY_LIMIT`) | Chữ + vòng code |
  | Pro 30 ngày | 99.000 đ | 10 | Chữ + vòng code; giọng nói khi tính năng 4 xong |
- Trang **Gói** (`/goi`): bảng so sánh hai gói, gói đang dùng, ngày hết hạn, nút "Mua Pro 30 ngày" / "Gia hạn thêm 30 ngày".
- Mua bằng **link thanh toán payOS** (QR VietQR, chuyển khoản ngân hàng). Mua một lần cho 30 ngày, **không tự gia hạn**
  (payOS không trừ tiền định kỳ). Mua khi còn hạn thì cộng dồn 30 ngày vào ngày hết hạn hiện tại.
- Kích hoạt Pro **chỉ** khi backend nhận webhook payOS hợp lệ (đúng chữ ký, đúng số tiền, đúng mã đơn). Trang quay về
  (`returnUrl`) chỉ hiện "Đang xác nhận thanh toán…" và hỏi lại trạng thái đơn, không tự kích hoạt.
- Hạn mức ngày đọc theo gói đang hiệu lực lúc tạo buổi. Hết Pro → về 3 buổi/ngày, buổi cũ và nhận xét giữ nguyên.
- Lịch sử thanh toán trong trang Tài khoản: ngày, số tiền, trạng thái, mã đơn.
- Email xác nhận sau khi thanh toán thành công (dùng `MailService` hiện có) và email nhắc 3 ngày trước khi hết hạn.
- Quản trị: xem danh sách đơn, doanh thu theo tháng; cấp Pro thủ công N ngày cho một người (khi hoàn tiền tay hoặc tặng), có ghi lý do.
- Ghi doanh thu cạnh chi phí AI ở trang quản trị chi phí hiện có (để biết lãi/lỗ theo tháng).

Không:
- Thẻ quốc tế, ví điện tử khác, tự động trừ tiền hằng tháng.
- Hoàn tiền tự động (hoàn tay ngoài hệ thống, quản trị ghi lại).
- Hóa đơn điện tử (xem câu hỏi mở 3).
- Mã giảm giá, gói năm, gói cho nhóm/doanh nghiệp.
- Lưu số tài khoản, tên chủ tài khoản người chuyển (không cần; giảm dữ liệu cá nhân theo Nghị định 13).

## Luồng chính
1. Người dùng (đã đăng nhập, đã xác minh email) mở `/goi`, bấm "Mua Pro 30 ngày".
2. Frontend gọi `POST /billing/orders {planCode: 'PRO_30'}`. Backend tạo đơn `PENDING` với `order_code` số nguyên duy nhất,
   số tiền lấy từ bảng `plans` (không nhận số tiền từ trình duyệt), gọi payOS tạo link (hết hạn sau 15 phút), trả `checkoutUrl`.
3. Trình duyệt chuyển sang trang payOS; người dùng quét QR bằng app ngân hàng.
4. payOS gọi `POST /billing/payos/webhook`. Backend: kiểm chữ ký bằng checksum key → tìm đơn theo `order_code` → kiểm số tiền
   khớp → trong **một transaction**: đơn `PAID` (chỉ khi đang `PENDING`), cộng 30 ngày vào `pro_until` của người dùng. Trả 200.
   Webhook đến lần hai cho cùng đơn → không cộng lần nữa, vẫn trả 200.
5. payOS chuyển người dùng về `/goi/ket-qua?orderCode=…`. Trang hỏi `GET /billing/orders/:orderCode` mỗi 2 giây (tối đa 60 giây):
   `PAID` → "Đã kích hoạt Pro đến dd/mm/yyyy"; vẫn `PENDING` sau 60 giây → "Chưa nhận được xác nhận, tiền đã trừ thì Pro sẽ tự bật
   trong vài phút; cần hỗ trợ gửi mã đơn …".
6. Người dùng hủy ở trang payOS → về `cancelUrl` → đơn `CANCELLED`.

## Trường hợp đặc biệt
| Tình huống | Xử lý |
|---|---|
| Webhook chữ ký sai | 400, không đổi gì, ghi log cảnh báo (không ghi nội dung đơn) |
| Webhook số tiền khác giá đơn | Đơn `AMOUNT_MISMATCH`, **không** bật Pro, báo email quản trị để xử lý tay |
| Webhook cho đơn không có / đã `CANCELLED` / `EXPIRED` | Đã trả tiền thật thì vẫn phải ghi nhận: đơn `PAID` và bật Pro (tiền đã vào tài khoản); đơn không tồn tại → 200 + log để quản trị đối soát |
| Webhook trùng, đến muộn, đến trước khi người dùng quay về | Idempotent theo `order_code`; trang kết quả chỉ đọc trạng thái |
| Hai đơn `PENDING` cùng lúc của một người | Cho phép (người dùng mở 2 tab); mỗi đơn trả tiền thì cộng 30 ngày riêng |
| payOS lỗi khi tạo link | 503 "Cổng thanh toán đang bận, thử lại sau", đơn `FAILED` |
| Người dùng xóa tài khoản | Xóa dữ liệu luyện tập như hiện có; đơn thanh toán và sổ cộng ngày **giữ** 10 năm để đối soát kế toán nhưng bỏ liên kết người dùng (`user_id` = null). Đơn không lưu email hay tên |
| Đang Pro, hết hạn giữa ngày | Hạn mức tính theo gói lúc tạo buổi; buổi đã tạo không bị ảnh hưởng |
| Trần ngân sách tháng chạm | Áp dụng cho mọi người kể cả Pro, dùng chung trần `AI_MONTHLY_BUDGET_USD` (bản đầu không tăng trần theo doanh thu) |

## Frontend
- `/goi`: hai `Card` gói (dùng component `ui/`), gói hiện tại có `Badge`; nút mua là `Button`. Sửa 2026-12-16: Stitch **có** màn
  #21 "Gói dịch vụ" và #23 "Thanh toán thành công" (ghi "không có" là nhầm); đã đối chiếu, khác biệt ghi ở `docs/thiet-ke/danh-sach.md`.
  Dựng bằng component `ui/`, chụp Playwright 1366px và 390px.
- `/goi/ket-qua`: trạng thái chờ / thành công / chưa xác nhận như luồng bước 5.
- Thanh điều hướng: mục "Gói"; trên đầu trang hiện nhãn "Pro" khi đang Pro.
- Thông báo hết lượt (429) hiện thêm nút "Xem gói Pro" khi đang dùng gói miễn phí.
- Trang Tài khoản: khối "Gói và thanh toán": gói, hạn dùng, lịch sử đơn.
- Gọi backend chỉ qua `src/lib/api.ts` (`billingApi`).

## Backend (API, DB)
API (RolesGuard mặc định đóng):
| Method | Đường dẫn | Ai gọi | Ghi chú |
|---|---|---|---|
| GET | `/billing/plans` | `@Public()` | Danh sách gói đang bán |
| GET | `/billing/me` | JOB_SEEKER | Gói hiện tại, `proUntil`, lượt hôm nay, lịch sử đơn |
| POST | `/billing/orders` | JOB_SEEKER, email đã xác minh | Tạo đơn + link payOS; giới hạn 5 đơn/giờ/người |
| GET | `/billing/orders/:orderCode` | Chủ đơn | Trạng thái đơn |
| POST | `/billing/orders/:orderCode/cancel` | Chủ đơn | Đánh dấu `CANCELLED` (gọi từ `cancelUrl`) |
| POST | `/billing/payos/webhook` | `@Public()`, xác thực bằng chữ ký payOS | Không dùng JWT |
| GET | `/admin/billing/orders` | ADMIN | Lọc theo tháng, trạng thái |
| POST | `/admin/billing/grants` | ADMIN | Cấp Pro thủ công `{email, days, reason}` (sửa 2026-12-16 cho khớp T5: quản trị biết email, không biết id) |

Bảng mới (migration mới, không sửa migration cũ):
- `plans`: `code` (FREE, PRO_30), `name`, `price_vnd`, `days`, `daily_limit`, `active`.
- `payment_orders`: `id`, `order_code` (bigint, duy nhất), `user_id?` (set null khi xóa tài khoản), `plan_code`, `amount_vnd`,
  `status` (PENDING/PAID/CANCELLED/EXPIRED/FAILED/AMOUNT_MISMATCH), `payos_payment_link_id`, `paid_at?`, `created_at`.
  Không lưu dữ liệu tài khoản ngân hàng người chuyển.
- `pro_grants`: `id`, `user_id`, `days`, `source` (ORDER/ADMIN), `order_id?`, `reason?`, `admin_id?`, `created_at` — sổ ghi mọi lần
  cộng ngày, để đối soát.
- `users.pro_until` (timestamptz, null = miễn phí).

Lớp `PaymentProvider` (giống `AiProvider`): `PayosProvider` thật dùng `PAYOS_CLIENT_ID`, `PAYOS_API_KEY`, `PAYOS_CHECKSUM_KEY`;
`FakePaymentProvider` cho test và dev khi chưa có khóa. Kiểm biến môi trường lúc khởi động như R1 (thiếu khóa ở production → không
bật mua: `GET /billing/plans` trả `purchasable: false`, `POST /billing/orders` trả 503; không chặn khởi động). Không thêm thư viện:
tự gọi HTTP bằng `fetch` và tự ký/kiểm chữ ký HMAC-SHA256 bằng `node:crypto`.

Hạn mức: `PracticeService.dailyLimit` đổi thành theo người dùng: `pro_until > now()` → `daily_limit` của PRO_30, ngược lại của FREE.
Giữ cách tăng đếm nguyên tử hiện có (`practice_daily_usage`).

## Giới hạn
- Giá và số lượt là dữ liệu trong `plans`; đổi giá không ảnh hưởng đơn đã tạo (đơn lưu `amount_vnd` riêng).
- Link thanh toán hết hạn 15 phút; đơn `PENDING` quá 24 giờ được job dọn dẹp chuyển `EXPIRED`.
- Tạo đơn: tối đa 5 đơn/giờ/người (chống spam gọi payOS).
- Webhook phải trả lời < 5 giây; chỉ làm việc DB, gửi email sau (không chặn webhook).

## Tiêu chí nghiệm thu
- [ ] `GET /billing/plans` trả hai gói từ seed, giá VND đúng (Pro 99.000 đ, 10 buổi/ngày).
- [ ] Tạo đơn: số tiền lấy từ `plans`, gửi số tiền khác trong body bị bỏ qua; chưa xác minh email → 403; quá 5 đơn/giờ → 429.
- [ ] Webhook đúng chữ ký + đúng số tiền → đơn `PAID`, `pro_until` = max(now, pro_until cũ) + 30 ngày, có dòng `pro_grants`.
- [ ] Webhook gửi hai lần (kể cả đồng thời) → chỉ cộng 30 ngày một lần.
- [ ] Webhook chữ ký sai → 400, không đổi DB.
- [ ] Webhook số tiền lệch → `AMOUNT_MISMATCH`, không bật Pro.
- [ ] Đơn đã `CANCELLED`/`EXPIRED` mà webhook báo đã trả → vẫn `PAID` và bật Pro.
- [ ] Người dùng Pro tạo được tới `daily_limit` của Pro buổi/ngày; hết hạn → về 3; buổi đã xóa vẫn tính (giữ FR-05).
- [ ] Trang kết quả chỉ hiện "đã kích hoạt" khi API trả `PAID`; quay về mà chưa có webhook → trạng thái chờ.
- [ ] Người khác không xem được đơn của mình (404).
- [ ] Xóa tài khoản → đơn và sổ cộng ngày còn, `user_id` null; đơn không có email/tên.
- [ ] Quản trị cấp Pro thủ công có lý do, ghi `pro_grants`; người không phải ADMIN → 403.
- [ ] Không có khóa payOS → dev dùng nhà cung cấp giả, đi hết luồng mua trên giao diện được.
- [ ] Playwright: `/goi` và `/goi/ket-qua` ở 1366px và 390px.

## Câu hỏi mở
1. **Giá và lượt của Pro**: đề xuất 99.000 đ / 30 ngày, 15 buổi/ngày. Bạn muốn giá và số lượt bao nhiêu? (Ước tính chi phí AI tối đa
   một người Pro dùng hết 15 buổi chữ/ngày × 30 ngày ≈ 13,5 USD ≈ 340.000 đ, cao hơn giá bán; thực tế ít ai dùng hết, nhưng có thể
   chọn 10 buổi/ngày hoặc đặt thêm giới hạn tháng.)
2. **Đăng ký payOS**: payOS yêu cầu tài khoản doanh nghiệp/hộ kinh doanh hay chấp nhận cá nhân? Bạn kiểm tra giúp với payOS, vì
   điều này quyết định có ra mắt thanh toán được hay không. Khóa payOS do bạn tạo và tự dán vào `.env`.
3. **Hóa đơn và thuế**: thu tiền thật có thể phát sinh nghĩa vụ hóa đơn điện tử và thuế. Bản đầu không xuất hóa đơn; bạn xác nhận
   với kế toán hoặc cơ quan thuế trước khi bật bán.
4. **Giữ đơn khi xóa tài khoản**: đề xuất giữ đơn đã ẩn danh trong 10 năm (theo yêu cầu lưu chứng từ kế toán) — bạn đồng ý?
5. **Trần chi phí cho người Pro**: dùng chung trần 20 USD/tháng, hay trần tăng theo doanh thu (đề xuất: + 50% doanh thu tháng)?
6. **Email nhắc hết hạn** 3 ngày trước: có làm ở bản đầu không?
7. **Giao diện**: vẽ trang Gói trên Stitch trước, hay dựng theo hệ thống thiết kế rồi chụp đối chiếu?
8. **Thư viện**: dùng SDK `@payos/node` hay tự gọi HTTP + kiểm chữ ký HMAC-SHA256 (không thêm thư viện)? Đề xuất tự gọi: chỉ 2 lời gọi
   và một hàm ký, dễ viết test, không thêm phụ thuộc.

## Quyết định đã chốt (2026-12-15, theo đề xuất)
1. Pro 30 ngày giá 99.000 đ, **10 buổi/ngày** (chi phí AI tối đa một người dùng hết ≈ 9 USD ≈ 230.000 đ/tháng; trung bình thấp hơn nhiều).
   Gói miễn phí giữ `PRACTICE_DAILY_LIMIT` (FR-05, mặc định 3); lượt Pro lấy từ `plans.daily_limit` của `PRO_30`.
2. payOS có nhận tài khoản cá nhân không: **người dùng tự kiểm tra trước khi bật bán**. Code và test bằng nhà cung cấp giả.
3. Hóa đơn, thuế: **người dùng xác nhận trước khi bật bán**; bản đầu không xuất hóa đơn.
4. Giữ đơn và sổ cộng ngày 10 năm sau khi xóa tài khoản, đã bỏ liên kết người dùng; đơn không chứa email/tên.
5. Dùng chung trần chi phí tháng, không tăng theo doanh thu.
6. Có email nhắc 3 ngày trước khi hết hạn (mỗi lần hết hạn nhắc một lần).
7. Trang Gói dựng theo hệ thống thiết kế, chụp đối chiếu; không vẽ thêm trên Stitch.
8. Không thêm thư viện: `fetch` + `node:crypto`.
