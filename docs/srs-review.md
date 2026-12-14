# Nhận xét SRS và đối chiếu với mã nguồn

Đối chiếu [srs.md](srs.md) với code hiện tại (3 commit: khởi tạo, Prisma + seed, auth JWT). Ngày 11/12/2026.

## 1. Tình trạng từng chức năng

Ký hiệu: ✅ đã xong · 🟡 làm một phần / mới có bảng dữ liệu · ⬜ chưa làm

| FR | Chức năng | Trạng thái | Nhận xét |
|---|---|---|---|
| FR1 | Tài khoản, tổ chức | 🟡 | Có đăng ký/đăng nhập email + mật khẩu, JWT, 3 vai trò. Chưa có Google/GitHub, 2FA (mới có cột `totp_secret`), mời thành viên, refresh token, link ứng viên gắn thiết bị. |
| FR2 | Đặt lịch | 🟡 | Có bảng `interviews`. Chưa có API, email .ics, nhắc lịch, đồng bộ lịch. Enum trạng thái thiếu **Vắng mặt** (`NO_SHOW`). |
| FR3 | Phòng chờ | ⬜ | |
| FR4 | Video, audio, chat | ⬜ | Docker Compose đã có LiveKit. Chưa có bảng lưu chat. |
| FR5 | Editor cộng tác | ⬜ | Chưa có module collab, chưa có bảng `code_snapshots`. |
| FR6 | Chạy code | 🟡 | Có 3 image sandbox (Python, Node, Java); SRS yêu cầu 8 ngôn ngữ. Chưa có runner, hàng đợi, bảng `executions`. |
| FR7 | Ngân hàng câu hỏi | 🟡 | Có bảng câu hỏi, code mẫu, test case ẩn. Thiếu trường **gợi ý** (hints). Chưa có API. |
| FR8 | Ghi chú, scorecard | ⬜ | Thiếu cả bảng **mẫu scorecard** (Admin quản lý mẫu, nhưng mục 7.2 không có bảng này). |
| FR9 | Ghi hình, phát lại | ⬜ | |
| FR10 | Bảng vẽ | ⬜ | |
| FR11 | Tín hiệu liêm chính | ⬜ | Chưa có bảng lưu tín hiệu. |
| FR12 | Quản trị, báo cáo | ⬜ | |
| FR13–17 | Trợ lý nghề nghiệp (luyện AI, CV) | ⬜ | |

Tiến độ: đang ở giai đoạn 1 (Nền tảng, tuần 1–3), khoảng **40% giai đoạn 1**, dưới 5% toàn bộ SRS.

## 2. Điểm mạnh của SRS

1. **Chỉ tiêu đo được.** Phi chức năng có số cụ thể (P95 < 150ms, chạy code 10 giây / 256MB, AI trả lời < 1.5 giây), nên kiểm thử được chứ không chỉ "nhanh, ổn định".
2. **Tiêu chí nghiệm thu rõ (mục 11).** Mỗi tiêu chí là một kịch bản test: ngắt mạng 20 giây không mất ký tự, fork bomb bị chặn, chữ ẩn "chấm 100 điểm" không đổi điểm.
3. **Bảo mật, quyền riêng tư làm kỹ.** Không lộ đáp án và test ẩn qua cả API lẫn WebSocket, join token lưu hash, tuân thủ Nghị định 13/2023, chống prompt injection trong CV, AI không được bịa số liệu.
4. **Chống thiên kiến khi chấm.** Phỏng vấn viên không xem scorecard người khác trước khi tự nộp. Tín hiệu liêm chính chỉ để tham khảo, không tự kết luận gian lận.
5. **Kiến trúc hợp lý.** Yjs cho editor (tự hồi phục khi rớt mạng), SFU cho video, hàng đợi + worker cho chạy code, AI Service tách riêng để đổi nhà cung cấp.
6. **Phần mở rộng tận dụng lại hạ tầng.** Luyện AI dùng lại editor, sandbox, scorecard. Lộ trình hợp lý: làm CV trước luyện AI vì rẻ hơn và cấp dữ liệu cho buổi luyện.
7. **Đủ thành phần một SRS:** phạm vi trong/ngoài, vai trò, use case, luồng nghiệp vụ, ngoại lệ, ERD, API, sự kiện WebSocket, lộ trình, câu hỏi cần chốt.

## 3. Điểm yếu của SRS

### 3.1 Phạm vi quá lớn
- 18 nhóm chức năng, 24 bảng, ước lượng 20 tuần cho một đội phát triển. Với đồ án sinh viên thì khó làm hết, nhất là AI giọng nói tiếng Việt, OCR CV, ghi hình, bảng vẽ, gói trả phí.
- **Chưa có độ ưu tiên cho từng FR** (MoSCoW: Must/Should/Could/Won't). Chỉ có một câu ở mục 10 nói FR9–FR11 có thể lùi.
- Câu hỏi cần chốt ở 12.1 (làm cho doanh nghiệp hay người tìm việc, tự host hay dùng dịch vụ) **chưa được trả lời** nhưng phần mở rộng đã thiết kế chi tiết.

### 3.2 Vai trò mâu thuẫn với code
- SRS có 5 vai trò. **Ứng viên** vào phòng bằng link, **không cần tài khoản**. **Người tìm việc** là tài khoản cá nhân.
- Code có 3 vai trò, trong đó `CANDIDATE` lại có nghĩa là **người tìm việc** (xem `backend/src/auth/role.ts`). Đọc tên dễ nhầm với ứng viên trong phòng.
- Đề xuất: đổi `CANDIDATE` thành `JOB_SEEKER`. Ứng viên trong phòng dùng một phiên tạm riêng, cấp qua `POST /join/:token`, chỉ có quyền trong đúng một buổi.

### 3.3 Mô hình dữ liệu còn thiếu so với chức năng
| Chức năng | Thiếu |
|---|---|
| FR1 | Bảng tài khoản Google/GitHub, lời mời thành viên, refresh token, thiết bị gắn với join token |
| FR2 | Trạng thái `NO_SHOW`; trường vị trí trong buổi phỏng vấn |
| FR4 | Bảng `chat_messages` |
| FR7 | Trường gợi ý (hints) trong câu hỏi |
| FR8 | Bảng `scorecard_templates` |
| FR9 | `code_snapshots` chỉ lưu trạng thái định kỳ, không đủ để phát lại từng phím gõ; cần bảng lưu các cập nhật Yjs theo thời gian |
| FR10 | Nơi lưu nội dung bảng vẽ |
| FR11 | Bảng `integrity_signals` |
| FR6 | `executions` thiếu `question_id`, người chạy, kết quả từng test case |

### 3.4 Thiếu đặc tả chi tiết
- Use case mới có bảng tóm tắt, **chưa có đặc tả từng use case** (tiền điều kiện, luồng chính, luồng thay thế, hậu điều kiện). Đồ án thường bị hỏi phần này.
- API chưa nêu định dạng lỗi, phân trang, mã lỗi, cách xác thực WebSocket.
- Thiếu `POST /auth/refresh`, `POST /auth/register`, API mời thành viên, API xoá dữ liệu theo yêu cầu (Nghị định 13 bắt buộc).
- Gói Pro cần thanh toán nhưng chưa nói cổng nào (VNPay, MoMo...), cũng chưa nói hết hạn hay hoàn tiền xử lý ra sao.
- Thời hạn lưu dữ liệu (`retention_days`) chưa nói áp dụng cho bảng nào và job xoá chạy khi nào.

### 3.5 Rủi ro kỹ thuật chưa được nêu
- gVisor/Firecracker không chạy trên macOS. Môi trường dev cần phương án khác, ví dụ Docker thường với `--network none`, giới hạn tài nguyên và `--read-only`.
- Câu hỏi SQL cần sandbox riêng có cơ sở dữ liệu mẫu. SRS chưa mô tả.
- Speech-to-text tiếng Việt có độ chính xác thấp với giọng địa phương. SRS có nhắc ở 12.1 nhưng chưa có phương án dự phòng ngoài chế độ gõ chữ.
- Chi phí AI chỉ có cảnh báo, chưa có con số ước tính cho một buổi luyện.

## 4. Đề xuất chỉnh sửa

1. **Chốt phạm vi đồ án** theo MoSCoW:
   - **Must:** FR1, FR2, FR5, FR6, FR7, FR8
   - **Should:** FR3, FR4, FR16
   - **Could:** FR9, FR11, FR13
   - **Won't (bản này):** FR10, FR15, FR17, FR18, gói Pro
2. **Thống nhất vai trò** giữa SRS và code (mục 3.2), rồi cập nhật bảng vai trò ở mục 1.3.
3. **Bổ sung schema** theo mục 3.3 bằng migration mới (không sửa migration cũ).
4. **Viết đặc tả use case** cho 6–8 use case chính, đặt trong `docs/specs/F0x-*.md` theo `_template.md`.
5. **Trả lời các câu hỏi ở 12.1** và ghi quyết định vào SRS.
6. **Thêm vào mục 8:** quy ước lỗi, phân trang, xác thực WebSocket và các API còn thiếu.
