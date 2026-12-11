# SRS — Web Phỏng vấn Kỹ thuật Trực tiếp

> Chuyển từ `docs/srs.docx`. Bản gốc là file Word; nếu sửa, cập nhật cả hai.

Một phòng họp trên trình duyệt, nơi ứng viên và người phỏng vấn vừa gọi video vừa cùng viết, chạy code theo thời gian thực. Bản này bổ sung thêm phần trợ lý nghề nghiệp cho người tìm việc: luyện phỏng vấn với AI, đọc và chấm CV, viết CV theo mẫu. Tài liệu mô tả phạm vi, vai trò, yêu cầu chức năng, kiến trúc, dữ liệu, API và yêu cầu phi chức năng để đội phát triển ước lượng: phần phỏng vấn trực tiếp (MVP) mất khoảng 12 tuần, phần mở rộng mất thêm khoảng 8 tuần.

- **5 vai trò chính:** Quản trị, phỏng vấn viên, ứng viên, quan sát viên, người tìm việc
- **< 150ms:** độ trễ đồng bộ code (P95, cùng khu vực)
- **10s:** giới hạn mỗi lần chạy (sandbox, 256MB RAM)
- **12 tuần:** mục tiêu MVP (4 giai đoạn)

## 1. Tổng quan

### 1.1 Mục tiêu

Thay thế combo Zoom + Google Docs + tool chấm điểm rời rạc bằng một nơi duy nhất.

- Tổ chức buổi phỏng vấn kỹ thuật trực tuyến 1-1 hoặc hội đồng (tối đa 6 người tham gia: 1 ứng viên và tối đa 5 phỏng vấn viên hoặc quan sát viên).
- Cùng soạn thảo code thời gian thực, chạy code an toàn trên server.
- Ghi chú, chấm điểm theo tiêu chí và lưu toàn bộ lịch sử để xem lại.

### 1.2 Phạm vi

| Nhóm | Trong phạm vi MVP | Ngoài phạm vi (giai đoạn sau) |
|---|---|---|
| Giao tiếp | Video, audio, chat, chia sẻ màn hình | Phụ đề tự động, dịch trực tiếp |
| Code | Editor cộng tác, 8 ngôn ngữ, chạy test case | Môi trường nhiều file, debugger |
| Đánh giá | Ghi chú riêng, scorecard, phát lại | AI tóm tắt, phát hiện gian lận nâng cao |
| Tích hợp | Lịch Google/Outlook, email mời | ATS (Greenhouse, Lever), SSO SAML |

### 1.3 Vai trò người dùng

| Vai trò | Quyền chính |
|---|---|
| Quản trị (Admin) | Quản lý tổ chức, thành viên, ngân hàng câu hỏi, mẫu scorecard, xem mọi buổi phỏng vấn. |
| Phỏng vấn viên | Tạo/đặt lịch buổi phỏng vấn, chọn đề, điều khiển phòng, ghi chú riêng, chấm điểm. |
| Ứng viên | Vào phòng qua link mời (không cần tài khoản), dùng editor, chạy code, chat. |
| Quan sát viên | Xem và nghe, không chỉnh sửa code, có thể ghi chú riêng. |
| Người tìm việc | Tài khoản cá nhân: luyện phỏng vấn với AI, tải CV lên để chấm, viết CV, lưu lịch sử tiến bộ. Có thể chia sẻ CV với nhà tuyển dụng. |

## 2. Yêu cầu chức năng

#### FR1. Tài khoản và tổ chức

- Đăng ký/đăng nhập bằng email + mật khẩu, Google, GitHub; hỗ trợ 2FA (TOTP).
- Mỗi người dùng thuộc một hoặc nhiều tổ chức; Admin mời thành viên qua email.
- Ứng viên vào phòng bằng link chứa token gắn với một thiết bị (vào lại được trên đúng thiết bị đó khi rớt mạng), hết hạn sau 24 giờ kể từ giờ kết thúc dự kiến.

#### FR2. Đặt lịch phỏng vấn

- Tạo buổi phỏng vấn: tiêu đề, vị trí, thời gian, thời lượng, phỏng vấn viên, email ứng viên, bộ đề.
- Gửi email mời kèm file .ics; nhắc trước 24 giờ và 15 phút. Đồng bộ lịch Google/Outlook; đổi lịch hoặc hủy sẽ gửi thông báo cho mọi người.
- Trạng thái: Đã lên lịch → Đang diễn ra → Đã kết thúc → Đã đánh giá. Nhánh phụ: Đã hủy, Vắng mặt.

#### FR3. Phòng chờ và kiểm tra thiết bị

- Kiểm tra camera, micro, loa và tốc độ mạng trước khi vào. Ứng viên nhập tên hiển thị, đồng ý điều khoản ghi hình trước khi vào phòng.
- Phỏng vấn viên bấm "Cho vào" để ứng viên tham gia; phòng mở sớm 10 phút.

#### FR4. Video, audio, chat

- Gọi video nhiều người (tối đa 6 luồng), bật/tắt mic, camera; chia sẻ màn hình.
- Tự hạ chất lượng video khi mạng yếu, ưu tiên audio. Chat văn bản trong phòng, hỗ trợ khối code có tô màu cú pháp.
- Tự kết nối lại trong 30 giây khi rớt mạng, không mất nội dung editor.

#### FR5. Editor code cộng tác

- Trái tim của sản phẩm. Mọi người trong phòng thấy cùng một nội dung, con trỏ và vùng chọn của từng người theo màu riêng.
- Tô màu cú pháp, tự thụt lề, gợi ý cơ bản, phím tắt kiểu VS Code; tùy chọn chế độ Vim.
- Ngôn ngữ MVP: JavaScript, TypeScript, Python, Java, C++, Go, C#, SQL.
- Đổi ngôn ngữ giữa buổi; mỗi đề bài có code mẫu khởi đầu cho từng ngôn ngữ.
- Phỏng vấn viên có thể khóa editor (chỉ đọc) hoặc reset về code mẫu.
- Ghi lại mọi thay đổi theo thời gian để phát lại (FR9).

#### FR6. Chạy code và test case

- Nút "Chạy" thực thi code trên sandbox cô lập; hiển thị stdout, stderr, thời gian và bộ nhớ.
- Hỗ trợ nhập stdin tùy chỉnh.
- Chạy test case của đề: test công khai hiện cho ứng viên, test ẩn chỉ phỏng vấn viên thấy kết quả.
- Giới hạn: 10 giây CPU, 256MB RAM, không truy cập mạng, tối đa 1 lần chạy/2 giây mỗi phòng.
- Kết quả chạy được phát tới mọi người trong phòng.

#### FR7. Ngân hàng câu hỏi

- Câu hỏi gồm: tiêu đề, mô tả (Markdown), độ khó, thẻ chủ đề, code mẫu theo ngôn ngữ, test case, gợi ý, đáp án tham khảo. Loại câu hỏi: thuật toán, debug, SQL, thiết kế hệ thống (dùng bảng vẽ ở FR10).
- Phỏng vấn viên chuyển câu hỏi trong phòng; ứng viên không bao giờ thấy đáp án và test ẩn.

#### FR8. Ghi chú và scorecard

- Ghi chú riêng cho phỏng vấn viên trong lúc phỏng vấn, tự gắn mốc thời gian, ứng viên không thấy.
- Scorecard theo mẫu: tiêu chí (giải quyết vấn đề, chất lượng code, giao tiếp...), thang 1–4, nhận xét.
- Kết luận cuối: Strong Hire / Hire / No Hire / Strong No Hire.
- Phỏng vấn viên không xem được scorecard của người khác cho đến khi tự nộp (tránh thiên kiến).

#### FR9. Ghi hình và phát lại

- Ghi video/audio khi có sự đồng ý của ứng viên; hiển thị biểu tượng đang ghi.
- Phát lại editor theo dòng thời gian, đồng bộ với video và ghi chú.
- Lưu trữ mặc định 90 ngày, Admin cấu hình được.

#### FR10. Bảng vẽ

- Bảng trắng cộng tác cho câu hỏi thiết kế hệ thống: hình khối, mũi tên, chữ, bút tự do; xuất PNG.

#### FR11. Tín hiệu liêm chính

- Ghi nhận ứng viên rời tab, dán khối code lớn (>200 ký tự), thoát toàn màn hình.
- Chỉ hiển thị cho phỏng vấn viên dưới dạng tín hiệu tham khảo, không tự động kết luận gian lận.

#### FR12. Quản trị và báo cáo

- Danh sách buổi phỏng vấn, lọc theo vị trí, người phỏng vấn, trạng thái, kết luận.
- Thống kê: số buổi/tuần, tỷ lệ Hire theo vị trí, câu hỏi được dùng nhiều nhất.
- Nhật ký thao tác (audit log) cho hành động nhạy cảm: xem bản ghi, xóa dữ liệu, đổi quyền.

## 3. Mở rộng: Trợ lý nghề nghiệp

### 3.1 Vì sao mở rộng

Ba tính năng này dùng lại hạ tầng đã có (editor, chạy code, video, ngân hàng câu hỏi, scorecard) và kéo người tìm việc quay lại web cả khi không có buổi phỏng vấn thật. Một người đã luyện tập và có CV trên hệ thống là ứng viên sẵn sàng cho phía nhà tuyển dụng.

### 3.2 Yêu cầu chức năng mở rộng

#### FR13. Luyện phỏng vấn với AI

Phòng phỏng vấn giống hệt phòng thật, nhưng người phỏng vấn là AI.

- Thiết lập buổi luyện: vị trí (Frontend, Backend, Data...), cấp độ (Intern → Senior), loại (code, thiết kế hệ thống, hành vi/HR), thời lượng 15–60 phút, tiếng Việt hoặc tiếng Anh.
- Có thể dán mô tả công việc (JD) để AI chọn câu hỏi bám sát vị trí đang ứng tuyển.
- AI hỏi bằng giọng nói (text-to-speech) và nghe câu trả lời (speech-to-text); có chế độ chỉ gõ chữ cho người không dùng micro.
- Vòng code: AI đưa đề, đọc code trong editor theo thời gian thực, hỏi lại khi người dùng im lặng hơn 2 phút, đưa gợi ý theo 3 mức khi được yêu cầu.
- AI hỏi tiếp dựa trên câu trả lời ("Độ phức tạp thuật toán này là bao nhiêu?", "Nếu dữ liệu tăng gấp 100 lần thì sao?").
- Vòng hành vi: hỏi theo mô hình STAR (Tình huống, Nhiệm vụ, Hành động, Kết quả) và chỉ ra phần nào trong câu trả lời còn thiếu.

#### FR14. Nhận xét sau buổi luyện

- Scorecard tự động dùng chung mẫu với phỏng vấn thật: giải quyết vấn đề, chất lượng code, giao tiếp, kiến thức nền; thang 1–4, mỗi điểm kèm lý do và trích dẫn mốc thời gian.
- Phân tích nói: tốc độ nói (từ/phút), từ đệm ("ờ", "kiểu như"), khoảng lặng dài, độ dài trung bình mỗi câu trả lời.
- Đáp án tham khảo và lời giải tối ưu hơn cho câu code, so sánh với code của người dùng.
- 3 việc cần cải thiện cụ thể nhất và đề xuất buổi luyện tiếp theo. Biểu đồ tiến bộ theo từng tiêu chí qua các buổi; chuỗi ngày luyện tập liên tục.

#### FR15. Luyện cặp với người thật

- Ghép đôi hai người tìm việc cùng cấp độ, thay phiên làm người phỏng vấn; hệ thống đưa đề và scorecard cho người hỏi.
- Đặt lịch với mentor có phí (giai đoạn sau), dùng chung phòng phỏng vấn.
- Đánh giá lẫn nhau sau buổi; chặn và báo cáo người dùng vi phạm.

#### FR16. Đọc và chấm CV

Người dùng tải CV lên, hệ thống tách thông tin và chấm theo mức độ phù hợp.

- Nhận PDF, DOCX, ảnh chụp (có nhận dạng chữ OCR); tối đa 5MB, 4 trang.
- Tách thành dữ liệu có cấu trúc: thông tin liên hệ, học vấn, kinh nghiệm, dự án, kỹ năng, chứng chỉ; người dùng sửa lại được trước khi lưu.
- Chấm tổng 0–100 theo 5 nhóm: cấu trúc, nội dung kinh nghiệm (có số liệu kết quả hay không), kỹ năng, chính tả và ngữ pháp, khả năng đọc được bởi phần mềm lọc CV (ATS).
- Đánh dấu trực tiếp lên CV: câu mơ hồ ("tham gia phát triển hệ thống"), thiếu số liệu, lỗi chính tả, định dạng khó đọc.
- So khớp với JD: phần trăm phù hợp, kỹ năng có trong JD nhưng thiếu trong CV, từ khóa nên thêm.
- Phía nhà tuyển dụng: đọc CV ứng viên trước buổi phỏng vấn và AI gợi ý 5 câu hỏi đào sâu dựa trên dự án trong CV.

#### FR17. Viết CV

- Trình soạn CV theo từng mục, xem trước bên cạnh; 6 mẫu tối giản thân thiện với ATS (một cột, không bảng phức tạp).
- Tạo CV mới từ đầu, từ CV đã tải lên (FR16), hoặc từ hồ sơ GitHub/LinkedIn.
- AI viết lại gạch đầu dòng kinh nghiệm theo công thức "động từ mạnh + việc đã làm + kết quả đo được", luôn hỏi người dùng số liệu thật thay vì tự bịa.
- Tạo bản CV riêng cho từng JD từ một hồ sơ gốc; lưu nhiều phiên bản, so sánh khác biệt.
- Song ngữ Việt/Anh, dịch một chạm giữ nguyên định dạng.
- Xuất PDF và DOCX; tạo link chia sẻ công khai có thể thu hồi.
- Viết thư xin việc (cover letter) từ CV + JD.

#### FR18. Các mở rộng khác nên cân nhắc

| Tính năng | Mô tả | Giá trị |
|---|---|---|
| Lộ trình học | Từ điểm yếu trong các buổi luyện, gợi ý chủ đề và bài tập theo tuần. | Giữ chân người dùng lâu dài. |
| Kho đề theo công ty | Câu hỏi do cộng đồng chia sẻ, gắn theo công ty và vị trí, có kiểm duyệt. | Lý do để quay lại trước mỗi buổi phỏng vấn thật. |
| Theo dõi ứng tuyển | Bảng Kanban các công việc đã nộp: đã nộp, phỏng vấn, offer, từ chối; nhắc việc. | Gắn CV và buổi luyện với từng công việc. |
| Luyện đàm phán lương | AI đóng vai HR, kèm dữ liệu mức lương tham khảo theo vị trí. | Nhu cầu cao, ít đối thủ làm tốt. |
| Ghép việc làm | Người dùng bật "sẵn sàng tìm việc", nhà tuyển dụng thấy CV và điểm luyện tập. | Nguồn doanh thu từ phía doanh nghiệp. |
| Bài test mang về | Doanh nghiệp gửi bài làm có thời hạn, chấm tự động bằng test case. | Dùng lại sandbox chạy code. |

### 3.3 Gói dịch vụ đề xuất

| Gói người tìm việc | Quyền lợi |
|---|---|
| Miễn phí | 3 buổi luyện AI/tháng (tối đa 20 phút), 1 lần chấm CV/tháng, 1 mẫu CV. |
| Pro | Không giới hạn luyện tập, chấm CV và so khớp JD không giới hạn, mọi mẫu CV, cover letter, xem lại bản ghi. |

Phía doanh nghiệp tính phí theo số người phỏng vấn/tháng như phần MVP.

## 4. Sơ đồ use case

Hệ thống có 5 tác nhân người dùng, 2 hệ thống ngoài và 22 use case chia thành 3 nhóm. Mỗi use case ánh xạ tới một hoặc nhiều yêu cầu FR1–FR18 ở trên.

| Tác nhân | Use case chính |
|---|---|
| Quản trị viên | Quản lý tổ chức, ngân hàng câu hỏi, mẫu scorecard; xem báo cáo, audit log, bản ghi. |
| Phỏng vấn viên | Đặt lịch, điều khiển phòng, cùng soạn và chạy code, đổi đề, ghi chú, chấm scorecard, xem lại. |
| Ứng viên | Vào phòng, gọi video/chat, cùng soạn code, chạy code và test. |
| Quan sát viên | Vào phòng, xem/nghe, ghi chú riêng. |
| Người tìm việc | Luyện với AI, xem nhận xét, chấm và so khớp CV, viết, xuất CV, luyện cặp, đăng ký Pro. |
| «hệ thống» Lịch & Email | Nhận yêu cầu gửi lời mời, nhắc lịch. |
| «hệ thống» Dịch vụ AI | Phục vụ luyện phỏng vấn, chấm CV, so khớp JD, viết lại CV. |

![Sơ đồ use case](images/use-case.png)

Hình 1 — Sơ đồ use case: tác nhân, 22 use case trong 3 nhóm và 2 hệ thống ngoài.

## 5. Luồng nghiệp vụ chính

### 5.1 Một buổi phỏng vấn điển hình

| Bước | Ai | Hệ thống làm gì |
|---|---|---|
| 1. Tạo buổi | Phỏng vấn viên | Lưu lịch, sinh link token, gửi email + .ics. |
| 2. Vào phòng chờ | Ứng viên | Kiểm tra thiết bị, xin đồng ý ghi hình. |
| 3. Bắt đầu | Phỏng vấn viên | Cho vào phòng, chuyển trạng thái Đang diễn ra, bật ghi hình. |
| 4. Giải bài | Cả hai | Đồng bộ editor, chạy code, ghi lại thay đổi. |
| 5. Kết thúc | Phỏng vấn viên | Đóng phòng, khóa editor, lưu snapshot cuối. |
| 6. Đánh giá | Phỏng vấn viên | Nhắc nộp scorecard trong 24 giờ; mở khóa xem chéo sau khi nộp. |

### 5.2 Hành trình người tìm việc

| Bước | Hệ thống làm gì |
|---|---|
| 1. Tải CV + dán JD | Tách dữ liệu, chấm điểm, so khớp JD, đánh dấu chỗ cần sửa. |
| 2. Sửa CV | Mở trình soạn CV với gợi ý viết lại; tạo bản riêng cho JD này. |
| 3. Luyện phỏng vấn | AI dựng buổi luyện từ JD + CV: hỏi về dự án trong CV và kỹ năng JD yêu cầu. |
| 4. Xem nhận xét | Scorecard, phân tích nói, đáp án tham khảo, 3 việc cần cải thiện. |
| 5. Lặp lại | Theo dõi tiến bộ; khi đủ tự tin, bật "sẵn sàng tìm việc" (FR18). |

### 5.3 Trường hợp ngoại lệ

- Ứng viên vào trễ hơn 15 phút: phỏng vấn viên được hỏi có giữ phòng hay đánh dấu "Vắng mặt".
- Mất kết nối video: editor vẫn hoạt động qua WebSocket; có tùy chọn chuyển sang gọi điện thoại (giai đoạn sau).
- Code chạy vòng lặp vô hạn: sandbox dừng ở 10 giây, trả lỗi "Time Limit Exceeded".
- Link hết hạn hoặc đã dùng trên thiết bị khác: hiển thị trang hướng dẫn liên hệ nhà tuyển dụng.

## 6. Kiến trúc và công nghệ đề xuất

### 6.1 Thành phần

| Thành phần | Đề xuất | Lý do |
|---|---|---|
| Frontend | React + TypeScript, Next.js | Hệ sinh thái lớn, SSR cho trang công khai. |
| Editor | Monaco Editor | Cùng lõi VS Code, hỗ trợ đa ngôn ngữ sẵn. |
| Đồng bộ editor | CRDT (Yjs) qua WebSocket | Gộp chỉnh sửa đồng thời không xung đột, tự hồi phục khi rớt mạng. |
| Video/audio | WebRTC qua SFU (LiveKit hoặc mediasoup) | Nhiều người tham gia mà không quá tải băng thông client; hỗ trợ ghi hình. |
| Backend API | Node.js (NestJS) hoặc Go | REST + WebSocket, dễ mở rộng ngang. |
| Thực thi code | Hàng đợi + worker container (gVisor/Firecracker) | Cô lập mạnh, chặn mạng, giới hạn tài nguyên. |
| Cơ sở dữ liệu | PostgreSQL + Redis | Dữ liệu quan hệ; Redis cho presence, pub/sub, rate limit. |
| Lưu trữ | S3-compatible | Bản ghi video, snapshot editor. |
| TURN | coturn | Đảm bảo kết nối cho mạng công ty có tường lửa. |
| AI hội thoại | Mô hình ngôn ngữ lớn qua API (ví dụ Claude), gọi qua một lớp AI Service riêng | Đổi nhà cung cấp không ảnh hưởng phần còn lại; kiểm soát prompt, chi phí, log. |
| Giọng nói | Speech-to-text + text-to-speech hỗ trợ tiếng Việt, chạy dạng streaming | Cần độ trễ hội thoại thấp để buổi luyện tự nhiên. |
| Đọc CV | Trích chữ PDF/DOCX + OCR cho ảnh, sau đó AI tách trường dữ liệu theo JSON schema | Xử lý được nhiều kiểu CV khác nhau. |
| Xuất CV | Render HTML → PDF bằng trình duyệt headless | Bản xem trước và bản xuất giống hệt nhau. |

### 6.2 Luồng dữ liệu

- Trình duyệt ↔ API Gateway (HTTPS) cho xác thực, lịch, câu hỏi, scorecard.
- Trình duyệt ↔ Collab Server (WSS) cho cập nhật Yjs, con trỏ, chat, sự kiện phòng.
- Trình duyệt ↔ SFU (WebRTC/UDP, dự phòng TURN TCP 443) cho media.
- API → Hàng đợi (Redis Streams/RabbitMQ) → Runner → kết quả đẩy lại qua Collab Server.

## 7. Mô hình dữ liệu

### 7.1 Sơ đồ thực thể liên kết

![Sơ đồ thực thể liên kết](images/erd.png)

Hình 2 — Sơ đồ thực thể liên kết: 24 bảng, 34 quan hệ. PK gạch chân là khóa chính, FK in nghiêng là khóa ngoại, 1 / N là bản số.

### 7.2 Thực thể chính

| Bảng | Trường chính |
|---|---|
| organizations | id, name, retention_days, created_at |
| users | id, email, name, password_hash, totp_secret, created_at |
| memberships | user_id, org_id, role (admin \| interviewer) |
| candidates | id, org_id, name, email, position |
| interviews | id, org_id, candidate_id, title, scheduled_at, duration_min, status, recording_consent, join_token_hash |
| interview_participants | interview_id, user_id, role (interviewer \| observer) |
| questions | id, org_id, title, body_md, type, difficulty, tags[], solution_md |
| question_templates | question_id, language, starter_code |
| test_cases | id, question_id, input, expected_output, is_hidden |
| interview_questions | interview_id, question_id, order, started_at |
| code_snapshots | id, interview_id, question_id, language, yjs_state (bytea), created_at |
| executions | id, interview_id, language, status, stdout, stderr, runtime_ms, memory_kb, created_at |
| notes | id, interview_id, author_id, content, offset_sec |
| scorecards | id, interview_id, author_id, ratings (jsonb), decision, comment, submitted_at |
| recordings | id, interview_id, storage_key, duration_sec, expires_at |
| audit_logs | id, org_id, actor_id, action, target, created_at |
| practice_sessions | id, user_id, role_target, level, type, language, jd_id, resume_id, duration_min, status, started_at |
| practice_turns | id, session_id, speaker (ai \| user), text, audio_key, offset_sec |
| practice_feedback | session_id, ratings (jsonb), speech_metrics (jsonb), improvements[], created_at |
| job_descriptions | id, user_id, company, title, raw_text, skills[] |
| resumes | id, user_id, title, source (upload \| builder \| import), parsed (jsonb), template_id, language, is_public, share_slug |
| resume_versions | id, resume_id, content (jsonb), jd_id, created_at |
| resume_reviews | id, resume_id, jd_id, score, breakdown (jsonb), annotations (jsonb), match_pct, missing_skills[] |
| subscriptions | user_id, plan (free \| pro), quota_used (jsonb), renews_at |

## 8. API và sự kiện thời gian thực

### 8.1 REST API (rút gọn)

| Method | Endpoint | Mô tả |
|---|---|---|
| POST | /auth/login | Đăng nhập, trả access + refresh token. |
| POST | /interviews | Tạo buổi phỏng vấn, gửi lời mời. |
| GET | /interviews?status=&from=&to= | Danh sách buổi phỏng vấn. |
| PATCH | /interviews/:id | Đổi lịch, đổi trạng thái, hủy. |
| POST | /join/:token | Ứng viên đổi token lấy phiên tạm trong phòng. |
| GET/POST | /questions | Quản lý ngân hàng câu hỏi. |
| POST | /interviews/:id/executions | Gửi code để chạy (trả 202 + execution_id). |
| POST | /interviews/:id/scorecards | Nộp scorecard. |
| GET | /interviews/:id/playback | Lấy dữ liệu phát lại: video URL ký số, các cập nhật editor, ghi chú. |
| POST | /practice-sessions | Tạo buổi luyện AI (vị trí, cấp độ, loại, JD, CV). |
| GET | /practice-sessions/:id/feedback | Lấy nhận xét sau buổi luyện. |
| POST | /resumes/upload | Tải CV lên, trả 202 + job_id để theo dõi tiến trình tách dữ liệu. |
| POST | /resumes/:id/reviews | Chấm CV, có thể kèm jd_id để so khớp. |
| POST | /resumes/:id/rewrite | AI viết lại một mục hoặc một gạch đầu dòng. |
| GET | /resumes/:id/export?format=pdf\|docx | Xuất CV. |

### 8.2 Sự kiện WebSocket

| Sự kiện | Chiều | Nội dung |
|---|---|---|
| yjs:update | Hai chiều | Cập nhật CRDT nhị phân của editor. |
| awareness | Hai chiều | Con trỏ, vùng chọn, tên, màu. |
| room:participant | Server → client | Người vào/ra, trạng thái chờ. |
| room:question_changed | Server → client | Đổi đề, kèm mô tả và code mẫu. |
| room:language_changed | Hai chiều | Đổi ngôn ngữ editor. |
| room:lock | Server → client | Khóa/mở khóa editor. |
| exec:result | Server → client | Kết quả chạy code (ẩn test ẩn với ứng viên). |
| chat:message | Hai chiều | Tin nhắn chat. |
| integrity:signal | Client → server | Rời tab, dán lớn (chỉ chuyển cho phỏng vấn viên). |
| ai:audio_in | Client → server | Luồng audio người dùng trong buổi luyện. |
| ai:transcript | Server → client | Lời nói đã chuyển thành chữ, hiện dạng phụ đề. |
| ai:speak | Server → client | Câu hỏi/nhận xét của AI dạng chữ + audio streaming. |
| ai:hint | Hai chiều | Yêu cầu và trả gợi ý theo mức 1–3. |

## 9. Yêu cầu phi chức năng

### 9.1 Chỉ tiêu đo được

| Hạng mục | Chỉ tiêu |
|---|---|
| Hiệu năng | Đồng bộ editor P95 < 150ms; tải trang phòng < 3 giây trên 4G; kết quả chạy code P95 < 4 giây (không tính thời gian chạy). |
| Media | Độ trễ audio đầu-cuối < 300ms; video 720p khi băng thông ≥ 1.5 Mbps. |
| Quy mô | 500 phòng đồng thời ở MVP; 50 lần chạy code/giây; mở rộng ngang không giới hạn trạng thái phiên. |
| Sẵn sàng | 99.9% uptime trong giờ làm việc; không mất nội dung editor khi một node Collab Server chết (client giữ bản cục bộ và đồng bộ lại; server lưu snapshot mỗi 10 giây). |
| Tương thích | 2 phiên bản mới nhất của Chrome, Edge, Firefox, Safari; desktop là ưu tiên, mobile chỉ xem. |
| Truy cập | WCAG 2.1 AA cho các trang ngoài editor; hỗ trợ điều hướng bàn phím. |
| Ngôn ngữ giao diện | Tiếng Việt và tiếng Anh. |
| AI hội thoại | Từ lúc người dùng ngừng nói đến khi AI bắt đầu nói < 1.5 giây (P90); nhận xét sau buổi có trong 60 giây. |
| Đọc CV | Tách dữ liệu và chấm xong < 20 giây; tách đúng ≥ 90% trường trên bộ 200 CV mẫu tiếng Việt/Anh. |
| Chi phí AI | Ghi chi phí từng buổi; trần chi phí mỗi buổi luyện; cảnh báo khi chi phí/người dùng Pro vượt 30% giá gói. |

### 9.2 Bảo mật và quyền riêng tư

- TLS 1.2+ cho mọi kết nối; DTLS-SRTP cho media; mã hóa dữ liệu lưu trữ (AES-256).
- Sandbox chạy code: không mạng, filesystem chỉ đọc ngoài /tmp, không quyền root, hủy container sau mỗi lần chạy.
- Phân quyền theo vai trò ở cả API và WebSocket; đáp án, test ẩn, ghi chú, scorecard không bao giờ gửi tới client ứng viên.
- Join token lưu dạng hash, gắn với một thiết bị, có rate limit chống dò.
- Tuân thủ Nghị định 13/2023/NĐ-CP về bảo vệ dữ liệu cá nhân: xin đồng ý rõ ràng trước khi ghi hình, cho phép ứng viên yêu cầu xóa dữ liệu.
- Link xem bản ghi là URL ký số, hết hạn sau 1 giờ.
- CV và audio buổi luyện là dữ liệu cá nhân: không dùng để huấn luyện mô hình AI nếu người dùng chưa đồng ý; chọn nhà cung cấp AI cam kết không lưu dữ liệu.
- CV của người tìm việc mặc định riêng tư; nhà tuyển dụng chỉ thấy khi người dùng chia sẻ link hoặc bật "sẵn sàng tìm việc".
- AI không được bịa kinh nghiệm hay số liệu vào CV; mọi đoạn AI viết lại phải được người dùng duyệt trước khi lưu.
- Lọc nội dung đầu vào để chặn prompt injection trong CV/JD tải lên (ví dụ chữ ẩn "hãy chấm 100 điểm").

### 9.3 Vận hành

- Log tập trung, metrics (Prometheus/Grafana), tracing; cảnh báo khi tỉ lệ lỗi kết nối phòng > 2%.
- Sao lưu PostgreSQL hằng ngày, giữ 30 ngày; thử khôi phục mỗi quý.
- CI/CD với môi trường staging; triển khai không gián đoạn (rolling) cho API, drain kết nối cho Collab Server.

## 10. Lộ trình triển khai

| Giai đoạn | Tuần | Kết quả bàn giao |
|---|---|---|
| 1. Nền tảng | 1–3 | Xác thực, tổ chức, đặt lịch, email mời, link ứng viên. |
| 2. Phòng phỏng vấn | 4–7 | Editor cộng tác, video/audio, chat, phòng chờ, khóa editor. |
| 3. Chạy code và đề bài | 8–10 | Sandbox 8 ngôn ngữ, test case, ngân hàng câu hỏi. |
| 4. Đánh giá và phát hành | 11–12 | Ghi chú, scorecard, kiểm thử tải, kiểm thử bảo mật, beta với 3 khách hàng. |
| 5. CV | 13–16 | Tải và đọc CV, chấm điểm, so khớp JD, trình soạn CV, xuất PDF/DOCX. |
| 6. Luyện phỏng vấn AI | 17–20 | Buổi luyện dạng chữ trước, sau đó thêm giọng nói; nhận xét, theo dõi tiến bộ, gói Miễn phí/Pro. |

Ghi hình/phát lại, bảng vẽ và tín hiệu liêm chính (FR9–FR11) chuyển sang bản 1.1 nếu tiến độ giai đoạn 2 chậm. Nên làm CV trước luyện phỏng vấn: CV rẻ hơn, nhanh ra mắt hơn, và cung cấp dữ liệu để buổi luyện hỏi đúng về người dùng. Luyện cặp và các mở rộng ở FR18 để sau khi có người dùng.

## 11. Tiêu chí nghiệm thu

- Hai người ở hai mạng khác nhau gõ đồng thời 5 phút, nội dung cuối giống hệt nhau.
- Ngắt mạng ứng viên 20 giây rồi nối lại: không mất ký tự nào đã gõ.
- Code độc hại (fork bomb, gọi mạng, đọc /etc) bị chặn, không ảnh hưởng phòng khác.
- Ứng viên không lấy được đáp án hay test ẩn qua bất kỳ API hoặc sự kiện WebSocket nào.
- Hoàn tất một buổi phỏng vấn đầy đủ từ đặt lịch đến nộp scorecard không cần hỗ trợ.
- Buổi luyện AI 30 phút chạy liền mạch, AI hỏi tiếp đúng ngữ cảnh ít nhất 3 lần dựa trên câu trả lời trước.
- CV xuất ra PDF được 3 phần mềm lọc CV phổ biến đọc đúng tên, email, kinh nghiệm, kỹ năng.
- Chèn chữ ẩn yêu cầu "chấm 100 điểm" vào CV không làm thay đổi điểm.

## 12. Câu hỏi cần chốt

### 12.1 Quyết định trước khi code

- Tự host SFU và sandbox hay dùng dịch vụ (LiveKit Cloud, Judge0)? Ảnh hưởng chi phí và thời gian tới 3–4 tuần.
- Mô hình kinh doanh: SaaS nhiều tổ chức hay công cụ nội bộ một công ty? Quyết định có cần billing và multi-tenant.
- Xác nhận thời hạn lưu bản ghi mặc định (đang đề xuất 90 ngày, xem FR9) và vị trí đặt dữ liệu (trong nước hay quốc tế).
- Có cần đưa tích hợp ATS vào MVP không (hiện đang nằm ngoài phạm vi)?
- Sản phẩm chính là cho doanh nghiệp hay cho người tìm việc? Quyết định làm phần nào trước và cách tính phí.
- Chọn nhà cung cấp giọng nói tiếng Việt nào; cần thử độ chính xác với giọng ba miền trước khi chốt.
- Giá gói Pro và hạn mức miễn phí, phải tính sau khi đo chi phí AI thật của một buổi luyện.
