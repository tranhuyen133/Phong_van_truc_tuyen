# Trạng thái hệ thống, bảng thông báo và 4 màn điện thoại (màn 46–51)

Trạng thái: **Đã duyệt** (2026-12-31, người dùng: "Duyệt, làm GĐ 1"; câu hỏi mở theo đề xuất). Giai đoạn 1 và 2 đều xong (2026-12-31). Nguồn: 3 ảnh Stitch người dùng gửi, bản lưu ở `docs/thiet-ke/chung/` và `docs/thiet-ke/mobile/`.
Nối tiếp `specs/trang-loi`, `specs/trang-thai-he-thong`, `specs/thong-bao`, `specs/khong-gian-phong-van-vien`. Chỗ mình đề xuất ghi **[đề xuất]**.

## Mục tiêu
Người dùng gặp lỗi thì biết phải làm gì; bấm chuông là thấy việc mới ngay tại chỗ; phỏng vấn viên mở điện thoại là biết hôm nay có buổi nào.

## Đối chiếu ảnh với code
| Màn | Hiện có | Việc | GĐ |
|---|---|---|---|
| 47.1 Lỗi 404 | Có (`not-found.tsx`), đủ chữ và nút như ảnh | Chỉ chỉnh "404" thành chữ xanh trên tiêu đề | 1 |
| 47.2 Link mời hết hạn | Một phần: thẻ đỏ "Không mở được lời mời", không có nút | Ô vàng, chữ theo ảnh, nút "Quay lại trang chủ" | 1 |
| 47.3 Mất kết nối | Có dải vàng ở phòng luyện và phòng code; code và câu trả lời đã được giữ | Dải đỏ, dòng "vẫn được giữ", nhãn "Đã lưu tạm" ở khung code | 1 |
| 47.4 Quyền camera/micro | Không | Không làm, xem "Không làm" | – |
| 47.5 Danh sách trống | Có `EmptyState`; chưa có chỗ hiện "Chưa có buổi phỏng vấn nào" vì chưa có trang Lịch | Dùng ở trang Lịch | 2 |
| 47.6 Hết lượt miễn phí | Có hộp thoại, thiếu biểu tượng; ghi cứng "10 buổi" | Thêm ô huy hiệu vàng, lấy số buổi từ bảng gói | 1 |
| 46 Bảng thông báo | Chuông là link sang trang `/thong-bao`, chưa có bảng nổi | Thêm bảng nổi | 1 |
| 50 Thông báo (điện thoại) | Có trang `/thong-bao`, biểu tượng một màu | Ô biểu tượng theo màu từng loại | 1 |
| 48 Mở link mời (điện thoại) | Có `/loi-moi/[token]`: xác nhận, từ chối, mở link họp, thêm vào lịch | Thêm lời khuyên dùng máy tính và nút sao chép link | 1 |
| 51 Kết quả buổi luyện (điện thoại) | Có trang nhận xét | Thêm nhãn "Hoàn thành", thanh điểm từng tiêu chí ở khổ hẹp | 1 |
| 49 Lịch hôm nay (điện thoại) | Không; mục Lịch trong menu đang khóa | Trang mới | 2 |
| 46, 50 Thông báo cho phỏng vấn viên | Không; chuông và API chỉ cho người tìm việc | Loại thông báo mới, mở API | 2 |

## Không làm, và lý do
- **Quyền camera/micro (47.4):** app không xin quyền này ở đâu cả. Buổi với người thật họp ở link ngoài, buổi với AI chưa có giọng nói. Làm
  khi `specs/giong-noi` được duyệt.
- **Phòng chờ** ("Vào phòng chờ", "đang chờ trong phòng chờ", "vào trước 10 phút"): không có phòng trong app. Nút thành "Mở link họp".
- **Phân tích giọng nói (51):** chưa ghi âm nên không có từ/phút, từ đệm, khoảng lặng. Không hiện số bịa.
- **"Cần nộp scorecard", "Trần Minh đã nộp đánh giá":** phiếu chấm là giai đoạn 4 của không gian phỏng vấn viên.
- **"3 buổi miễn phí tháng này", "không giới hạn", "xem lại bản ghi":** hạn mức thật tính theo **ngày**, Pro có giới hạn và không có bản ghi.
  Chữ giữ theo thực tế để không quảng cáo sai.
- **Đếm giây "thử lại (12s)":** app không có vòng tự kết nối lại, chỉ biết trình duyệt có mạng hay không. Giữ "đang chờ mạng trở lại".
- **"Cài đặt thông báo":** chưa có tùy chọn nào để cài. Chân bảng đổi thành "Xem tất cả thông báo".
- **"Buổi luyện tiếp theo" (51):** trang nhận xét đã có "Luyện buổi mới" cùng tác dụng, giữ nguyên.

## Giai đoạn 1: giao diện, không đổi DB, không đổi API
**Bảng thông báo** (thay quyết định "một nơi xem duy nhất" của `specs/thong-bao`)
- Từ 640px: bấm chuông mở bảng nổi dưới chuông. Dưới 640px: chuông vẫn mở trang `/thong-bao` (màn 50) **[đề xuất]**.
- Bảng có số chưa đọc, "Đánh dấu đã đọc tất cả", tab "Tất cả" / "Chưa đọc (n)", danh sách cuộn được, link "Xem tất cả thông báo".
- Danh sách dùng chung một component với trang `/thong-bao`, để hai nơi không lệch nhau.
- Bấm một dòng: đánh dấu đã đọc, đóng bảng, mở trang liên quan. Esc hoặc bấm ra ngoài thì đóng; đóng bằng Esc trả focus về chuông.
- Màu ô: nhận xét xong (xanh lá), buổi bỏ dở (vàng), thanh toán (xanh lá), Pro sắp hết (vàng), Pro đã hết (đỏ).

**Mất kết nối**
- Dải đỏ: "Mất kết nối – đang chờ mạng trở lại". Dòng hai: "Code bạn đã gõ vẫn được giữ" ở phòng code, "Chữ bạn đã gõ vẫn được giữ" ở phòng luyện.
- "Đã lưu tạm" chỉ hiện sau khi bản nháp **thực sự** ghi được vào trình duyệt. Ghi lỗi (bị chặn, hết chỗ) thì không hiện.

**Link mời**
- API trả cùng một lỗi 404 cho link sai, link cũ và link hết hạn, cố ý để không lộ link nào từng tồn tại. Câu chữ bao cả ba:
  "Link này đã hết hạn hoặc không còn dùng được, hãy liên hệ nhà tuyển dụng".
- Chỉ lỗi 404 mới hiện như vậy. Mất mạng hoặc lỗi máy chủ thì báo đúng lỗi đó và có nút "Thử lại" (hiện nay hai trường hợp hiện giống nhau).
- "Sao chép link để mở trên máy tính" chép địa chỉ trang lời mời; chỉ hiện ở khổ điện thoại, cùng dải "Nên dùng máy tính để làm bài code".
- Giữ xác nhận, từ chối, thêm vào lịch và phần "Dữ liệu của bạn" (ảnh không có, nhưng cần cho Nghị định 13).

**Hết lượt:** số buổi Pro lấy từ `GET /billing/plans`; gọi lỗi thì bỏ con số ("Nâng cấp Pro để luyện nhiều buổi hơn mỗi ngày").

**Kết quả buổi luyện:** ở khổ điện thoại, thanh ngang từng tiêu chí thay biểu đồ mạng nhện; khổ rộng giữ biểu đồ.

## Giai đoạn 2: lịch hôm nay và thông báo cho phỏng vấn viên
**Trang `/phong-van/lich`** (chỉ `INTERVIEWER`, mở khóa mục "Lịch")
- Tiêu đề "Lịch hôm nay", ngày theo giờ Việt Nam, số buổi. Mặc định chỉ các buổi **mình tham gia** **[đề xuất]**.
- Thẻ: giờ, trạng thái, tên ứng viên (chữ cái đầu thay ảnh chân dung), vị trí, tên buổi, số câu hỏi.
- Trạng thái: Đang diễn ra (viền đậm), Sắp tới (buổi kế tiếp), Sáng nay / Chiều nay / Tối nay, Đã kết thúc.
- "Vào phòng" mở link họp ở tab mới, hiện từ 10 phút trước giờ hẹn đến khi hết buổi. Ngoài khoảng đó là "Chi tiết".
- Ngày trống: "Hôm nay bạn không có buổi nào" và "+ Tạo buổi phỏng vấn". Chưa từng có buổi nào: câu chữ theo ảnh 47.5.
- Lưới tuần, đổi lịch và hủy vẫn là giai đoạn 3 của `khong-gian-phong-van-vien`, đặt cùng trang này sau.
- Menu dưới giữ các mục hiện có của phỏng vấn viên; thông báo vào từ chuông ở thanh trên, giống người tìm việc.

**API**
- `GET /interviewer/interviews`: thêm `meetingUrl` và `questionCount` vào mỗi dòng (phỏng vấn viên đã xem được cả hai ở trang chi tiết).
- `/notifications`: mở cho cả `INTERVIEWER`; vẫn chỉ đọc được thông báo của chính mình.
- Mỗi thông báo về buổi trả thêm tên ứng viên, tên buổi và giờ, đọc từ buổi lúc xem. Không chép tên ứng viên vào bảng thông báo.

**DB (một migration, chỉ thêm giá trị enum, không đụng dữ liệu)**
| Loại mới | Khi nào | Người nhận |
|---|---|---|
| `INTERVIEW_ASSIGNED` | Được thêm vào buổi | Người tham gia, trừ người tạo |
| `INVITE_ACCEPTED`, `INVITE_DECLINED` | Ứng viên trả lời, tối đa một thông báo mỗi loại cho mỗi buổi | Chủ trì |
| `INTERVIEW_SOON` | Còn 15 phút tới giờ | Mọi người tham gia |

- `INTERVIEW_SOON` cần việc nền chạy mỗi phút, viết theo `BillingScheduler` có sẵn, không thêm thư viện. Khóa duy nhất của bảng chống gửi trùng.
  Máy chủ tắt đúng lúc đó thì khi bật lại vẫn gửi nếu buổi chưa bắt đầu.
- Chuông hỏi lại mỗi 60 giây, nên thông báo có thể chậm khoảng 2 phút.
- Xóa ứng viên thì xóa luôn thông báo về các buổi của người đó.
- **[mình chốt khi làm]** Mỗi vai trò chỉ thấy loại thông báo của mình: người bị thu hồi vai trò phỏng vấn viên không còn đọc được tên ứng viên.
- **[mình chốt khi làm]** "Chưa từng có buổi nào" nhận biết bằng việc nhóm chưa có ứng viên nào, để không phải thêm API.

## Giới hạn
- Không thư viện mới, không gọi AI, không đọc hay sửa `.env`. Chỉ dùng token và component có sẵn.
- Migration theo quy trình: diff → `pg_dump` → thử trên `interview_thu` → đọc SQL không có DELETE → `migrate deploy`.

## Tiêu chí nghiệm thu
Giai đoạn 1:
- [x] Chuông mở bảng ở khổ rộng, mở trang ở khổ hẹp; dùng được bằng bàn phím; Esc trả focus về chuông.
- [x] Đánh dấu đã đọc trong bảng thì số trên chuông giảm ngay; trang `/thong-bao` cho cùng kết quả.
- [x] Mất mạng ở phòng code: dải đỏ hiện, tải lại vẫn còn code. Trình duyệt chặn lưu thì không hiện "Đã lưu tạm".
- [x] Lời mời: 404 → màn hết hạn; lỗi mạng hoặc 500 → báo lỗi và "Thử lại", không nói là hết hạn.
- [x] Hộp hết lượt hiện đúng số buổi của gói; API gói lỗi thì không hiện số.

Giai đoạn 2:
- [x] Lịch hôm nay: buổi 23:30 và 00:30 giờ Việt Nam rơi đúng ngày; buổi mình không tham gia không hiện.
- [x] "Vào phòng" không hiện ở phút thứ 11 trước giờ, hiện ở phút thứ 10.
- [x] Việc nền chạy hai lần chỉ tạo một thông báo cho mỗi người.
- [x] Không đọc hay đánh dấu được thông báo của người khác (404); ADMIN gọi `/notifications` → 403.
- [x] Xóa ứng viên thì không còn thông báo về buổi của người đó.

Cả hai:
- [x] Toàn bộ test, lint, typecheck xanh. Đổi test cũ thì ghi bảng "test cũ / test mới / điều kiểm" vào commit.
- [x] Playwright 1366 và 390px, đặt cạnh ảnh Stitch, liệt kê chỗ khác.

## Câu hỏi mở (duyệt không ghi gì thêm = lấy theo đề xuất)
1. Trên điện thoại, chuông mở trang đầy đủ hay bảng nổi? Đề xuất: trang đầy đủ, đúng màn 50.
2. Lịch hôm nay hiện buổi của mình hay của cả nhóm? Đề xuất: của mình.
