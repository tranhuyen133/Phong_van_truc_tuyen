# Phân loại 35 màn Stitch chưa dựng

Trạng thái: **Đã duyệt** (2026-12-16, "Duyệt theo đề xuất"). Số màn theo `docs/thiet-ke/danh-sach.md`.

Ba loại:
- **A**: hợp với người tìm việc tự luyện với AI, chuyển sang được.
- **A (nửa)**: lấy một phần, phần còn lại bỏ; ghi rõ ở cột lý do.
- **B**: chỉ dùng cho hướng doanh nghiệp cũ (người phỏng vấn người, nhà tuyển dụng, lịch, scorecard, thành viên, phòng chờ). **Không làm.**

Cột "FR" trỏ tới yêu cầu mới trong `docs/srs-v2-bo-sung.md`.

## Bảng phân loại

| # | Tên màn | Loại | Lý do / phần lấy, phần bỏ | FR |
|---|---|---|---|---|
| 6 | Bật xác thực 2 lớp (2FA) | A | Bảo vệ tài khoản người tìm việc và admin. Lấy: quét QR, nhập mã 6 số, mã dự phòng. Bỏ: chữ "dữ liệu ứng viên". | FR-37 |
| 7 | Nhập mã 2FA khi đăng nhập | A | Bước 2 của đăng nhập khi đã bật 2FA; có "Dùng mã dự phòng". | FR-37 |
| 9 | Tham gia tổ chức | B | Mời thành viên vào công ty làm phỏng vấn viên. | — |
| 16 | CV của tôi | A (nửa) | Lấy: tải CV (PDF/DOCX), danh sách CV, chọn CV để AI hỏi theo. Bỏ: nhập từ GitHub/LinkedIn, ảnh chụp CV (cần OCR), "điểm ATS". | FR-38, FR-39 |
| 17 | Soạn CV | A (nửa) | Người tìm việc dùng được, nhưng là sản phẩm riêng (trình soạn, mẫu, xuất PDF/DOCX, lịch sử phiên bản). Đề xuất **hoãn**. | FR-42 |
| 18 | Chấm CV | A (nửa) | Lấy: AI góp ý từng câu trong CV (câu mơ hồ, lỗi chính tả, thiếu số liệu), trích đúng câu. Bỏ: "điểm ATS /100" (không có chuẩn thật để chấm). | FR-40 |
| 19 | Kiểm tra thông tin AI tách từ CV | A | Bước người dùng xem và sửa phần AI tách (kinh nghiệm, kỹ năng, dự án) trước khi dùng để hỏi. | FR-38 |
| 20 | Tạo thư xin việc | A | Từ CV + JD, AI viết nháp thư ứng tuyển. | FR-41 |
| 22 | Thanh toán | A (nửa) | Đã xử lý: thay bằng trang QR của payOS (spec `goi-tra-phi`). Bỏ: thẻ, ví, mã giảm giá. Không làm thêm. | — |
| 24 | Bảng điều khiển phỏng vấn viên | B | Lịch, hàng đợi scorecard, kết quả tuyển. | — |
| 25 | Lịch phỏng vấn tuần | B | Lịch người–người. | — |
| 26 | Chi tiết buổi phỏng vấn | B | Buổi có ứng viên, lời mời, bản ghi. | — |
| 27 | Tạo buổi phỏng vấn | B | Hẹn lịch với ứng viên, chọn đồng nghiệp. | — |
| 28 | Ứng viên | B | Danh sách ứng viên của nhà tuyển dụng. | — |
| 29 | Hồ sơ ứng viên | B | Hồ sơ ứng viên, kết luận Hire/No Hire. | — |
| 30 | Ngân hàng câu hỏi | A (nửa) | Lấy: danh sách đề vòng code cho ADMIN (lọc loại, độ khó; thêm, sửa, tắt). Hiện 12 đề nằm trong seed. Bỏ: "số lần dùng, tỷ lệ đúng" theo tổ chức, nhập từ file. | FR-45 |
| 31 | Soạn câu hỏi | A (nửa) | Lấy: ADMIN soạn đề (Markdown), test case, chạy thử đáp án mẫu bằng runner có sẵn. Bỏ: thẻ theo tổ chức. | FR-45 |
| 32 | Trang mở link mời phỏng vấn | B | Ứng viên vào bằng link mời. | — |
| 33 | Phòng chờ ứng viên | A (nửa) | Lấy: kiểm tra micro và loa trước buổi giọng nói. Bỏ: camera, chờ người phỏng vấn duyệt. Gộp vào spec `giong-noi` (FR-30, FR-31), không thêm FR. | (FR-30/31) |
| 34 | Góc nhìn phỏng vấn viên — Phòng chờ | B | Người phỏng vấn duyệt ứng viên vào phòng. | — |
| 35 | Phòng phỏng vấn trực tiếp | B | Video người–người, tín hiệu liêm chính. Vòng code với AI đã có màn riêng (`/vong-code`). | — |
| 36 | Phòng phỏng vấn (Thiết kế hệ thống) | A (nửa) | Lấy: loại buổi "Thiết kế hệ thống" với AI, hỏi đáp bằng chữ, tiêu chí riêng. Bỏ: bảng vẽ cộng tác (cần thư viện lớn), ghi hình, tín hiệu liêm chính. | FR-48 |
| 37 | Kết thúc buổi phỏng vấn | B | Lời cảm ơn ứng viên của công ty. | — |
| 38 | Chấm đánh giá ứng viên | B | Scorecard người chấm. | — |
| 39 | Bảng so sánh điểm sau khi nộp | B | So điểm nhiều người phỏng vấn. | — |
| 40 | Xem lại buổi phỏng vấn | A (nửa) | Lấy: xem lại lượt hỏi đáp của buổi; **đã có** (FR-12: `/luyen-tap/[id]`). Bỏ: phát lại video, ghi chú theo mốc thời gian. Không thêm FR. | (FR-12) |
| 41 | Báo cáo | A (nửa) | Lấy cho ADMIN: chọn khoảng ngày, số buổi, tỷ lệ hoàn thành, chi phí AI theo ngày, xuất CSV. Bỏ: tỷ lệ Hire, scorecard. | FR-47 |
| 42 | Cài đặt | B | Thông tin tổ chức, tên miền email, tích hợp lịch. Thời hạn giữ dữ liệu đã cố định 180 ngày (FR-15). | — |
| 43 | Cài đặt › Thành viên | B | Mời, phân quyền thành viên tổ chức. | — |
| 44 | Cài đặt › Mẫu scorecard | A (nửa) | Lấy: giao diện sửa tiêu chí chấm (tên, mô tả mức 1–4, thứ tự, bật/tắt). Đã có spec duyệt `quan-tri-cau-hinh` (FR-21), không thêm FR. Bỏ: nhiều mẫu theo tổ chức. | (FR-21) |
| 45 | Cài đặt › Nhật ký thao tác | A (nửa) | Lấy: nhật ký thao tác của ADMIN (cấp Pro thủ công, sửa cấu hình, sửa đề), lọc theo loại, ngày. Bỏ: "xem bản ghi", nhiều người dùng tổ chức. | FR-46 |
| 46 | Bảng thông báo | A | Đổi nội dung cho người tìm việc: nhận xét đã xong, Pro sắp hết hạn, thanh toán thành công, buổi bị bỏ dở. | FR-43 |
| 48 | Mở link mời (Mobile) | B | Ứng viên mở link mời trên điện thoại. | — |
| 49 | Lịch hôm nay (Mobile) | B | Lịch phỏng vấn của phỏng vấn viên. | — |
| 50 | Thông báo (Mobile) | A | Bản 390px của màn 46. | FR-43 |

Tổng: A 6 màn, A (nửa) 12 màn, B 17 màn (cộng 35).
- Màn A (nửa) không thêm FR mới (đã có hoặc thuộc spec khác): 22, 33, 40, 44.
- Màn tạo FR mới: 6, 7, 16–20, 30, 31, 36, 41, 45, 46, 50.

## Hai màn đang làm một phần (trong 16 màn đã dựng)

| # | Tên màn | Còn thiếu | Cách xử lý |
|---|---|---|---|
| 13 | Luyện phỏng vấn với AI | Phần giọng nói (micro, sóng âm, AI đọc câu hỏi). | Chặn bởi bài đo `spikes/voice` (cần khóa ElevenLabs/Google và bản ghi âm của bạn). Không làm được nếu chưa có hai thứ đó. |
| 47 | Các trạng thái hệ thống | Có 404 và lỗi chung (khối 1). Khối 2 "link mời hết hạn": B, bỏ. Khối 3 "mất kết nối, giữ code đã gõ", khối 5 "danh sách trống", khối 6 "hết lượt miễn phí": A. Khối 4 "quyền micro": đi cùng giọng nói. | FR-44 (khối 3, 5, 6); khối 4 vào spec `giong-noi`. |
