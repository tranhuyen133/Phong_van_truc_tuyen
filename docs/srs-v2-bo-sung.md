# SRS v2 — Bổ sung từ các màn Stitch loại A

Trạng thái: **Đã duyệt** (2026-12-16, người dùng: "Duyệt theo đề xuất": FR-37–FR-48, thứ tự mục 3, và D1–D10 theo đề xuất,
gồm cả ba thư viện mới `unpdf`, `mammoth`, `qrcode`; FR-42 hoãn).
Nguồn: `docs/thiet-ke/phan-loai-man.md` (màn loại A và A nửa). Đánh số tiếp sau FR-36 của `docs/srs-v2.md`.

Khi duyệt, mục 5 "Ngoài phạm vi" của `docs/srs-v2.md` sẽ đổi:
- bỏ "đọc/chấm CV" và "2FA" khỏi danh sách ngoài phạm vi;
- "viết CV" (FR-42) vẫn ngoài phạm vi nếu bạn đồng ý hoãn.

Mỗi FR sẽ có spec riêng ở `specs/<tinh-nang>/spec.md` và được bạn duyệt trước khi code, như quy trình hiện tại.

## 1. Cách tính chi phí AI

Đơn giá như NFR-09 (bảng giá 2026-11-03), tính bằng USD trên 1 triệu token:

| Mô hình | Token vào | Token ra |
|---|---|---|
| Haiku 5.5 | 0,10 | 0,50 |
| Sonnet 5.5 | 2 | 10 |

- Một CV 2 trang ≈ 2.500 token.
- Mọi lời gọi mới ghi `ai_usage` với mục đích mới (thêm vào enum `AiPurpose`: `CV_EXTRACT`, `CV_REVIEW`, `COVER_LETTER`).
- Mọi lời gọi mới đều kiểm tra trần ngân sách tháng (FR-06) và `AI_ENABLED`.
- Số liệu dưới đây là **ước tính**; sau khi chạy thật phải đo lại bằng `ai_usage`.
- Sonnet 5.5 không tắt hẳn được thinking, nên chi phí thật có thể cao hơn.

## 2. Yêu cầu mới

### FR-37 — Xác thực 2 lớp bằng ứng dụng xác thực (màn 6, 7)

- **Mức ưu tiên:** Nên có.
- **Yêu cầu:**
  - Người dùng bật 2FA ở trang Tài khoản: quét mã QR bằng Google Authenticator, Authy hoặc 1Password, rồi nhập mã 6 số để xác nhận.
  - Khi bật xong, hệ thống hiện 10 mã dự phòng **một lần duy nhất**.
  - Khi đăng nhập, nếu đã bật 2FA thì sau mật khẩu phải nhập mã 6 số hoặc một mã dự phòng.
  - Tắt 2FA phải nhập mật khẩu và mã hiện tại.
- **Tiêu chí chấp nhận:**
  - Bật 2FA: chỉ có hiệu lực khi mã 6 số đúng. Mã sai thì 400 và 2FA vẫn tắt.
  - Đăng nhập khi đã bật 2FA:
    - đúng mật khẩu thì **chưa** trả JWT, chỉ trả "vé chờ 2FA" hạn 5 phút;
    - mã đúng thì trả JWT; mã sai thì 401;
    - sai 5 lần thì khóa 15 phút (dùng `@nestjs/throttler` có sẵn).
  - Mã dự phòng chỉ dùng được một lần. Dùng lại thì 401.
  - Mã 6 số chấp nhận lệch ±1 chu kỳ 30 giây. Một mã đã dùng thì không dùng lại được trong chu kỳ đó.
  - Khóa bí mật TOTP lưu **đã mã hóa**, không bao giờ trả ra API sau bước bật, và không ghi vào log.
  - Đặt lại mật khẩu qua email **không** tắt 2FA.
- **Ảnh hưởng DB (migration mới):**
  - `users`: thêm `totp_secret_enc` (text, mã hóa AES-256-GCM bằng khóa trong biến môi trường mới `TOTP_ENC_KEY`), `totp_enabled_at`.
  - Bảng mới `totp_backup_codes` (`id`, `user_id`, `code_hash`, `used_at`). Xóa theo tài khoản (FR-22).
- **Chi phí AI:** 0.
- **Ước lượng công:** 4 ngày.

### FR-38 — Tải CV và kiểm tra phần AI tách (màn 16, 19)

- **Mức ưu tiên:** Phải có, vì FR-39 cần nó.
- **Yêu cầu:**
  - Người dùng tải CV (PDF hoặc DOCX) ở trang "CV của tôi".
  - Hệ thống lấy chữ từ file, bỏ số điện thoại và email, rồi nhờ AI tách thành các mục: kinh nghiệm, dự án, kỹ năng, học vấn.
  - Người dùng xem và sửa từng mục ở màn kiểm tra, bấm "Lưu" thì CV mới dùng được.
- **Tiêu chí chấp nhận:**
  - File được nhận phải là PDF hoặc DOCX và không quá giới hạn dung lượng (đề xuất 2 MB; từ 2026-12-30 là **5 MB**, xem `specs/cv-day-du`). Sai loại thì 415; quá cỡ thì 413.
  - PDF không lấy được chữ (bản scan, ảnh chụp) thì 422, kèm câu "CV là ảnh, chưa đọc được".
  - **Không lưu file gốc.** File chỉ xử lý trong bộ nhớ rồi bỏ. Chỉ lưu chữ đã lọc và phần AI tách.
  - Số điện thoại và email bị xóa khỏi chữ **trước** khi gửi cho AI. Có test cho việc này.
  - Mỗi người tối đa 5 CV. CV thứ 6 thì 409.
  - Lần đầu tải CV phải đồng ý thêm: CV được gửi tới Anthropic để phân tích (NFR-19 mở rộng). Chưa đồng ý thì 403.
  - Chữ CV nằm trong khối dữ liệu có đánh dấu trong prompt (chống prompt injection, NFR-13). Kết quả AI được kiểm schema.
  - Xóa một CV là xóa thật. "Xóa toàn bộ dữ liệu luyện tập" (FR-14) và "Xóa tài khoản" (FR-22) xóa cả CV. CV không sửa quá 180 ngày bị job hiện có xóa (FR-15).
  - Người khác truy cập CV của mình thì 404 (NFR-14).
- **Ảnh hưởng DB:**
  - Bảng mới `resumes` (`id`, `user_id`, `title`, `text` (đã lọc), `extracted` jsonb, `confirmed_at`, `created_at`, `updated_at`).
  - `users`: thêm `resume_consent_at`.
- **Chi phí AI:** 1 lời gọi Haiku mỗi lần tải. Khoảng 3.500 token vào và 1.000 ra, tức **≈ 0,001 USD/lần**.
- **Ước lượng công:** 4 ngày.

### FR-39 — AI hỏi theo CV (màn 16, phần chọn CV ở màn thiết lập 12)

- **Mức ưu tiên:** Phải có. Đây là giá trị chính của nhóm CV: hỏi đúng dự án người dùng đã làm.
- **Yêu cầu:** khi tạo buổi, người dùng có thể chọn một CV đã lưu (tùy chọn, như JD). AI hỏi xoáy vào kinh nghiệm và dự án trong CV.
- **Tiêu chí chấp nhận:**
  - Tạo buổi với CV của người khác thì 404. Với CV chưa "Lưu" (chưa kiểm tra) thì 409.
  - Buổi giữ **bản chép** phần tóm tắt CV (≤ 1.200 token). Sửa hay xóa CV sau đó không làm đổi buổi cũ. Bản chép bị xóa cùng buổi (FR-13).
  - Có ít nhất 1 câu chính nhắc tới một dự án hoặc kinh nghiệm trong CV. Kiểm bằng AI giả trong test: prompt có chứa phần CV.
  - Nhận xét cuối buổi không chấm CV, chỉ chấm câu trả lời.
- **Ảnh hưởng DB:** `practice_sessions` thêm `resume_snapshot` (text, null được).
- **Chi phí AI:** không thêm lời gọi, nhưng mỗi lượt dài thêm khoảng 1.200 token.
  - 11 lượt Haiku cộng 1 lượt chấm Sonnet: ≈ **+0,004 USD/buổi**, từ 0,031 lên khoảng 0,035 (+12%).
  - Prompt caching phần cố định có thể giảm khoản này.
- **Ước lượng công:** 2 ngày.

### FR-40 — AI góp ý CV (màn 18)

- **Mức ưu tiên:** Nên có.
- **Yêu cầu:**
  - Người dùng bấm "Góp ý CV" (có thể dán kèm JD).
  - AI trả danh sách góp ý theo nhóm: câu mơ hồ, lỗi chính tả, thiếu số liệu, không khớp JD.
  - Mỗi góp ý trích **đúng** một câu trong CV và gợi ý cách viết lại.
- **Tiêu chí chấp nhận:**
  - Câu được trích phải có thật trong chữ CV. Góp ý trích câu không có thì bị bỏ trước khi trả về.
  - **Không** có "điểm ATS /100".
  - Có hạn mức riêng (đề xuất: miễn phí 2 lần/ngày, Pro 10 lần/ngày, giờ Việt Nam). Vượt thì 429.
  - Kết quả lưu để xem lại và bị xóa cùng CV.
- **Ảnh hưởng DB:** bảng mới `resume_reviews` (`id`, `resume_id`, `user_id`, `jd_text`, `result` jsonb, `created_at`).
- **Chi phí AI:**
  - Dùng Sonnet (cần chất lượng): khoảng 4.000 token vào và 2.000 ra, **≈ 0,028 USD/lần**. 100 lần/tháng ≈ 2,8 USD, tức 14% trần 20 USD.
  - Dùng Haiku: ≈ 0,0014 USD/lần. Câu hỏi D4.
- **Ước lượng công:** 3 ngày.

### FR-41 — Viết nháp thư xin việc (màn 20)

- **Mức ưu tiên:** Nên có (thấp).
- **Yêu cầu:** chọn một CV đã lưu và dán JD; AI viết nháp thư ứng tuyển (vi hoặc en). Người dùng sao chép để dùng.
- **Tiêu chí chấp nhận:**
  - Thư chỉ nhắc kinh nghiệm có trong CV. Prompt cấm bịa; kiểm bằng test prompt.
  - Hạn mức dùng chung với FR-40.
  - **Không lưu thư.** Trả về một lần; hạn mức đếm bằng `ai_usage` (mục đích `COVER_LETTER`).
- **Ảnh hưởng DB:** không có bảng mới.
- **Chi phí AI:** Haiku, khoảng 4.000 token vào và 700 ra, **≈ 0,001 USD/lần**.
- **Ước lượng công:** 1,5 ngày.

### FR-42 — Soạn CV trên web (màn 17)
> **Mở lại 2026-12-30** qua `specs/cv-day-du` (giai đoạn 3). Cũng theo spec đó: CV sẽ có điểm thang 1–4 (giai đoạn 2); email, điện thoại
> lưu riêng ở thẻ liên hệ và vẫn không gửi AI; đồng ý CV trước 2026-12-30 phải đồng ý lại.

- **Mức ưu tiên:** Nên có, **đề xuất hoãn** (giữ ngoài phạm vi).
- **Lý do:** đây là một sản phẩm riêng. Cần trình soạn nhiều mục, mẫu CV, lịch sử phiên bản, xuất PDF/DOCX (cần thư viện xuất file), chia sẻ link.
- **Ước lượng công:** 8–10 ngày nếu làm.

### FR-43 — Thông báo trong ứng dụng (màn 46, 50)

- **Mức ưu tiên:** Nên có.
- **Yêu cầu:** chuông ở thanh trên có số chưa đọc. Bảng thông báo có tab "Tất cả" và "Chưa đọc", và nút "Đánh dấu đã đọc tất cả". Sự kiện:
  - nhận xét buổi đã xong;
  - buổi bị bỏ dở (`ABANDONED`);
  - thanh toán thành công;
  - Pro còn 3 ngày;
  - Pro đã hết hạn.
- **Tiêu chí chấp nhận:**
  - Mỗi sự kiện tạo đúng 1 thông báo. Chạy job lại không nhân đôi (khóa duy nhất theo loại và đối tượng).
  - Thông báo chỉ chứa id và loại, **không** chứa nội dung buổi. Chữ hiển thị do frontend dựng.
  - Người khác không đọc hay đánh dấu được thông báo của mình (404).
  - Không cần realtime: frontend hỏi lại mỗi 60 giây khi tab đang mở, và khi mở bảng.
  - Thông báo quá 90 ngày bị job xóa. Xóa tài khoản thì xóa hết.
  - Không gửi thêm email mới; email Pro sắp hết hạn đã có giữ nguyên.
- **Ảnh hưởng DB:** bảng mới `notifications` (`id`, `user_id`, `type` enum, `target_id`, `read_at`, `created_at`, khóa duy nhất `(user_id, type, target_id)`).
- **Chi phí AI:** 0.
- **Ước lượng công:** 3 ngày.

### FR-44 — Các trạng thái hệ thống còn thiếu (màn 47, khối 3, 5, 6)

- **Mức ưu tiên:** Phải có. Rẻ, và làm trọn màn 47 đang dở.
- **Yêu cầu:**
  - (a) Mất mạng trong phòng luyện hoặc vòng code: hiện dải "Mất kết nối, đang thử lại", đồng thời giữ chữ và code đã gõ.
  - (b) Danh sách trống thống nhất (một component) cho lịch sử buổi, CV, thông báo.
  - (c) Hết lượt trong ngày: hộp thoại "Bạn đã dùng hết N buổi hôm nay", có nút "Xem gói Pro" (người dùng miễn phí) hoặc giờ được dùng lại (người dùng Pro).
- **Tiêu chí chấp nhận:**
  - Tắt mạng (Playwright `context.setOffline`): dải báo hiện ra; bật lại thì tự ẩn; chữ trong ô trả lời và code vẫn còn sau khi tải lại trang (lưu `sessionStorage`).
  - Tạo buổi bị 429: hiện hộp thoại (c), không hiện lỗi chung.
- **Ảnh hưởng DB:** không.
- **Chi phí AI:** 0.
- **Ước lượng công:** 1,5 ngày.

### FR-45 — ADMIN quản lý đề vòng code (màn 30, 31)

- **Mức ưu tiên:** Nên có.
- **Yêu cầu:**
  - ADMIN xem danh sách đề (lọc theo loại và độ khó), thêm, sửa, tắt đề.
  - Soạn đề bằng Markdown có xem trước, và nhập test case.
  - Bấm "Chạy thử đáp án" chạy đáp án mẫu qua runner có sẵn. Đề chỉ được bật khi đáp án qua hết test case.
- **Tiêu chí chấp nhận:**
  - Chỉ ADMIN gọi được (403 với người khác).
  - Đề đang có trong buổi chưa xong thì không sửa được nội dung (409); vẫn tắt được.
  - Tắt đề thì buổi mới không bốc đề đó; buổi cũ vẫn xem lại được.
  - Thay đổi được ghi vào nhật ký FR-46.
- **Ảnh hưởng DB:** bảng `questions`, `test_cases` đã có. Có thể thêm `active`, `updated_at`; khi viết spec sẽ kiểm tra cột nào đã có.
- **Chi phí AI:** 0 (runner không gọi AI).
- **Ước lượng công:** 4 ngày.

### FR-46 — Nhật ký thao tác của ADMIN (màn 45)

- **Mức ưu tiên:** Nên có.
- **Yêu cầu:** ghi mọi thao tác ghi của ADMIN: cấp Pro thủ công, sửa ngành/vị trí/tiêu chí (FR-21), sửa đề (FR-45). Trang xem có lọc theo loại thao tác và khoảng ngày.
- **Tiêu chí chấp nhận:**
  - Mỗi thao tác ghi đúng 1 dòng: ai làm, loại, đối tượng (id), lúc nào. **Không** chứa nội dung buổi, email người mua, hay lý do tự do có thể chứa dữ liệu cá nhân (lý do cấp Pro vẫn giữ ở `pro_grants` như hiện tại).
  - Không có API sửa hay xóa dòng nhật ký. Dòng quá 12 tháng bị job xóa.
- **Ảnh hưởng DB:** bảng mới `admin_audit_logs` (`id`, `actor_id`, `action` enum, `target_type`, `target_id`, `created_at`).
- **Chi phí AI:** 0.
- **Ước lượng công:** 2 ngày.

### FR-47 — Báo cáo quản trị theo khoảng ngày (màn 41)

- **Mức ưu tiên:** Nên có (thấp).
- **Yêu cầu:** trang `/quan-tri` thêm chọn khoảng ngày (7 ngày, 30 ngày, tháng này, tự chọn). Hiện:
  - số buổi theo ngày;
  - tỷ lệ buổi hoàn thành;
  - chi phí AI theo ngày;
  - số người dùng hoạt động.

  Có nút xuất CSV.
- **Tiêu chí chấp nhận:**
  - Số liệu tính theo giờ Việt Nam.
  - CSV không có email hay nội dung buổi.
  - Khoảng tối đa 366 ngày (quá thì 400).
- **Ảnh hưởng DB:** không (truy vấn bảng có sẵn).
- **Chi phí AI:** 0.
- **Ước lượng công:** 2 ngày.

### FR-48 — Buổi "Thiết kế hệ thống" với AI (màn 36)

- **Mức ưu tiên:** Nên có.
- **Yêu cầu:**
  - Thêm vị trí luyện "Thiết kế hệ thống" (Backend, cấp Junior) bằng **dữ liệu cấu hình** (FR-03), với 4 tiêu chí riêng: làm rõ yêu cầu, ước lượng quy mô, chọn thành phần và đánh đổi, xử lý điểm nghẽn.
  - AI đưa một bài (ví dụ rút gọn link) và hỏi tiếp như buổi chữ.
  - Không có bảng vẽ.
- **Tiêu chí chấp nhận:**
  - Thêm bằng seed/migration dữ liệu, không sửa luồng buổi.
  - Nhận xét chấm đúng 4 tiêu chí mới.
- **Ảnh hưởng DB:** chỉ thêm dữ liệu (`interview_tracks`, `rubric_criteria`).
- **Chi phí AI:** như buổi chữ (≈ 0,031 USD/buổi). Câu trả lời thiết kế dài hơn nên có thể tới khoảng 0,04 USD.
- **Ước lượng công:** 1,5 ngày.

## 3. Thứ tự đề xuất

| Thứ tự | Việc | Ưu tiên | Công (ngày) | Lý do xếp chỗ này |
|---|---|---|---|---|
| 1 | FR-44 trạng thái hệ thống | Phải có | 1,5 | Rẻ, làm trọn màn 47 đang dở |
| 2 | FR-38 tải CV + kiểm tra | Phải có | 4 | Nền cho FR-39, 40, 41 |
| 3 | FR-39 AI hỏi theo CV | Phải có | 2 | Giá trị chính của nhóm CV |
| 4 | FR-43 thông báo | Nên có | 3 | Dùng lại được cho các sự kiện sau |
| 5 | FR-37 2FA | Nên có | 4 | Độc lập, nên có trước khi ra mắt nếu admin dùng 2FA |
| 6 | FR-40 góp ý CV | Nên có | 3 | Cần FR-38 |
| 7 | FR-46 nhật ký ADMIN | Nên có | 2 | Phải có trước FR-45 và giao diện FR-21 để ghi được |
| 8 | Giao diện FR-21 (màn 44, spec đã duyệt) | Nên có | 4 | Đã có spec `quan-tri-cau-hinh` |
| 9 | FR-45 quản lý đề vòng code | Nên có | 4 | Cần FR-46 |
| 10 | FR-48 thiết kế hệ thống | Nên có | 1,5 | Chỉ là dữ liệu |
| 11 | FR-41 thư xin việc | Nên có | 1,5 | Cần FR-38 |
| 12 | FR-47 báo cáo | Nên có | 2 | Ít người dùng cần |
| — | FR-42 soạn CV | Hoãn | 8–10 | Sản phẩm riêng |

Tổng (không tính FR-42): khoảng **33 ngày công**. Thêm các khoản sau, đã ghi ở lộ trình:
- giọng nói (FR-30–33), chặn bởi bài đo;
- hoàn tất màn 13, cũng chặn bởi bài đo.

## 4. Câu cần bạn quyết

Mỗi câu kèm đề xuất của mình. Trả lời "theo đề xuất" là đủ.

- **D1. Lưu file CV ở đâu?**
  - Đề xuất: **không lưu file gốc**, chỉ lưu chữ đã bỏ số điện thoại và email, cùng phần AI tách.
  - Lý do: ít dữ liệu cá nhân (Nghị định 13), không cần ổ chứa file hay S3, máy chủ nhỏ vẫn đủ.
  - Đánh đổi: không mở lại được bản PDF gốc trên web (màn 19 bên trái sẽ hiện chữ, không hiện PDF).
- **D2. Giới hạn file CV?** Đề xuất PDF hoặc DOCX, tối đa 2 MB, tối đa 5 CV mỗi người. Không nhận ảnh chụp (cần OCR).
- **D3. Thư viện mới cho CV (cần bạn duyệt):**
  - `unpdf` để đọc chữ PDF: không có phần native, chạy được trên Node;
  - `mammoth` để đọc DOCX.

  Nhận file upload dùng multer có sẵn trong `@nestjs/platform-express`, không thêm thư viện. Nếu không muốn thêm thư viện: chỉ nhận PDF và vẫn cần `unpdf`.
- **D4. Góp ý CV (FR-40) dùng mô hình nào?**
  - Đề xuất **Sonnet 5.5** (≈ 0,028 USD/lần), hạn mức miễn phí 2 lần/ngày, Pro 10 lần/ngày.
  - Phương án rẻ hơn: Haiku (≈ 0,0014 USD/lần), góp ý kém sâu hơn.
- **D5. 2FA dùng gì?**
  - Đề xuất **ứng dụng xác thực (TOTP)**: miễn phí, không phụ thuộc email. Mã TOTP tự viết bằng `node:crypto` theo RFC 6238 (khoảng 40 dòng, có vector test chuẩn), không thêm thư viện.
  - Mã QR: đề xuất thêm thư viện nhỏ `qrcode` (cần bạn duyệt). Nếu không thêm: chỉ hiện khóa để nhập tay và link `otpauth://`.
  - Phương án email OTP: dễ dùng hơn nhưng phụ thuộc SMTP và chậm.
- **D6. 2FA có bắt buộc với ADMIN không?** Đề xuất: bắt buộc. ADMIN chưa bật thì mọi trang `/quan-tri` chuyển tới trang bật 2FA. Người tìm việc tự chọn.
- **D7. Khóa mã hóa mới `TOTP_ENC_KEY`.** Thêm vào `.env.example` (giá trị mẫu rỗng) và kiểm tra khi khởi động như các biến khác. Bạn tự đặt giá trị trong `.env` thật.
- **D8. Đồng ý cho CV:** hiện hộp đồng ý riêng lần đầu tải CV (lưu `resume_consent_at`), thay vì bắt mọi người đồng ý lại. Đồng ý?
- **D9. Soạn CV (FR-42):** hoãn như đề xuất?
- **D10. Thứ tự ở mục 3:** đồng ý, hay muốn đổi?

## 5. Ghi chú về các bước sau (Bước 3 trong yêu cầu của bạn)

- **3.1 FR-07 PR C (T6, T7, T7a, T8): đã xong** ở nhánh `feat/fr07-c-giao-dien`. Lệnh `grep -rn TAM-FR07` (ngoài `docs/`, `specs/`) ra 0. Chỉ còn chờ merge.
- **3.2 Hai màn dở:**
  - Màn 47 làm trọn bằng FR-44.
  - Màn 13 (giọng nói) chặn bởi bài đo `spikes/voice`, cần khóa ElevenLabs/Google và bản ghi âm của bạn.
- **3.4 Hạ tầng: đã xong** ở các nhánh đang chờ merge:
  - tách DB e2e `interview_test`;
  - `AI_ENABLED` (`feat/ai-enabled`);
  - smoke test CI;
  - bật lại `no-explicit-any`.

  Xem `docs/thu-tu-merge.md`.
