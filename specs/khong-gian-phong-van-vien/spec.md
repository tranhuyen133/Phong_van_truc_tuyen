# Không gian phỏng vấn viên (9 màn Stitch)
Trạng thái: **Đã duyệt** (2026-12-29, người dùng: "Duyệt, làm giai đoạn 1"; câu hỏi mở theo đề xuất: link họp ngoài, một nhóm dùng chung).
Xong giai đoạn 1 và 1B. Đang làm giai đoạn 2 (2026-12-30, người dùng: "Làm giai đoạn 2"); mỗi giai đoạn sau bắt đầu khi người dùng bảo.

Nguồn: 8 ảnh Stitch người dùng gửi ngày 2026-12-22 (bản lưu ở `docs/thiet-ke/doanh-nghiep/`), `docs/srs.md` FR1, FR2, FR7, FR8.

## Điều cần biết trước khi duyệt
Đây là **hướng doanh nghiệp đã bỏ**: `CLAUDE.md` và `docs/srs-v2.md` mục 5 ghi ngoài phạm vi; `specs/don-dep-huong-cu` đã xóa vai trò
`INTERVIEWER` và 6 bảng (`organizations`, `memberships`, `candidates`, `interviews`, `interview_participants`, `interview_questions`).
Làm phần này là thêm một sản phẩm thứ hai (người phỏng vấn người) bên cạnh sản phẩm luyện tập với AI. Duyệt spec này đồng nghĩa
đồng ý sửa `CLAUDE.md` và `docs/srs-v2.md` cho khớp. Phần luyện tập của người tìm việc giữ nguyên.

## Đối chiếu 8 màn với code
| # | Màn | Đã có? | Việc |
|---|---|---|---|
| 1 | Bảng điều khiển | Chưa | Thêm |
| 2 | Lịch phỏng vấn tuần | Chưa | Thêm |
| 3 | Tạo buổi phỏng vấn | Chưa | Thêm |
| 4 | Chi tiết buổi | Chưa | Thêm |
| 5 | Ứng viên (danh sách) | Chưa | Thêm |
| 6 | Hồ sơ ứng viên | Chưa | Thêm |
| 7 | Ngân hàng câu hỏi | **Một phần**: `/quan-tri/de` (FR-45), chỉ ADMIN | Giữ trang cũ, dùng lại phần lõi cho phỏng vấn viên |
| 8 | Soạn câu hỏi | **Một phần**: `/quan-tri/de/[id]` (FR-45), chỉ ADMIN | Như trên |
| 9 | Báo cáo phỏng vấn | Chưa. `/quan-tri/bao-cao` (FR-47) là báo cáo buổi luyện với AI, số liệu khác | Thêm trang mới, giữ trang cũ |

Nguyên tắc (người dùng: "có rồi thì không thay đổi, chưa có thì thêm vào"): trang, API và test đang chạy giữ nguyên hành vi.

## Mục tiêu
Người phỏng vấn lên lịch với ứng viên, chọn đề, gửi lời mời, chấm điểm sau buổi và xem lại lịch sử của ứng viên ở một chỗ.

Ví dụ đời thường: như sổ hẹn của phòng khám. Lịch hẹn (buổi), hồ sơ bệnh nhân (ứng viên), phiếu khám (phiếu chấm).

## Phạm vi
Có:
- Vai trò `INTERVIEWER`. Đăng ký công khai vẫn luôn là `JOB_SEEKER`; chỉ ADMIN đổi vai trò, có ghi nhật ký quản trị (FR-46).
- **Một nhóm dùng chung** **[đề xuất]**: mọi phỏng vấn viên thấy chung ứng viên và buổi. Không có nhiều công ty.
- Ứng viên, buổi, người tham gia, đề đã chọn, lời mời qua email kèm file lịch `.ics`, trang xác nhận cho ứng viên, phiếu chấm.
- "Vào phòng" mở **link họp ngoài** (Google Meet, Zoom…) do người tạo buổi dán vào **[đề xuất]**.

Không (có trong ảnh nhưng bỏ, kèm lý do):
- Phòng video, viết code chung, ghi hình, "Xem bản ghi": 8 ảnh không có màn phòng; cần LiveKit, lưu video và đồng ý ghi hình. Spec riêng.
- Điểm "4.7/5" và "CV đạt 88/100": dự án chốt thang 1–4 có lý do và không chấm điểm CV (FR-40). Dùng thang 1–4.
- Java, C++ ở màn soạn đề: runner chỉ có Python, JavaScript. Gợi ý 3 mức và "Nhập từ file": để sau.
- Ảnh chân dung người thật: dùng chữ cái đầu của tên.
- Menu "Cài đặt" dẫn tới `/tai-khoan`; chưa làm trang cài đặt tổ chức.
- Tìm kiếm toàn cục ở thanh trên, chuông thông báo cho phỏng vấn viên: để sau. (Chuông và trang Lịch hôm nay đã làm ở `specs/trang-thai-va-thong-bao`, giai đoạn 2.)

## Frontend
Tiền tố `/phong-van`, chỉ `INTERVIEWER`. Dùng `AppShell` (thêm một menu), component và token có sẵn. Theo quy tắc đã chốt: mục đang chọn
nền vàng viền đậm (L3), không phải nền xanh như ảnh.

| Đường dẫn | Màn | Nội dung |
|---|---|---|
| `/phong-van` | 1 | Lời chào và số buổi hôm nay; 4 ô số liệu (buổi tuần này, chờ chấm, đã tuyển tháng này, tỷ lệ Hire); lịch sắp tới; cần chấm; hoạt động gần đây |
| `/phong-van/lich` | 2 | Lưới tuần 08:00–18:00, buổi ngoài giờ thì lưới tự mở rộng; lọc theo người; màu theo trạng thái; bấm buổi mở khung chi tiết; Vào phòng, Đổi lịch, Hủy. Chế độ Ngày và Tháng để sau |
| `/phong-van/buoi/moi` | 3 | Thông tin hẹn, ứng viên (gợi ý người đã có), người phỏng vấn cùng, quan sát viên, bộ tiêu chí, link họp, chọn và sắp thứ tự đề (nút lên/xuống, dùng được bằng bàn phím) |
| `/phong-van/buoi/[id]` | 4 | Tab Tổng quan, Lời mời, Phiếu chấm. Không có tab Bản ghi |
| `/phong-van/ung-vien` | 5 | Lọc theo tên/email, vị trí, kết luận, khoảng ngày; phân trang; thêm ứng viên |
| `/phong-van/ung-vien/[id]` | 6 | Thông tin, dòng thời gian các buổi, điểm trung bình theo tiêu chí, kết luận từng người, AI gợi ý 5 câu hỏi (giai đoạn 6) |
| `/phong-van/cau-hoi`, `/moi`, `/[id]` | 7, 8 | Dùng lại lõi của `/quan-tri/de`; thêm cột số lần dùng và tỷ lệ làm đúng |
| `/phong-van/bao-cao` | 9 | Xem mục "Báo cáo" bên dưới |
| `/loi-moi/[token]` | — | Công khai, cho ứng viên: giờ hẹn, link họp, thông báo xử lý dữ liệu, Xác nhận hoặc Từ chối |

Khổ 390px: thanh dưới 5 mục; lịch tuần đổi thành danh sách theo ngày; bảng đổi thành thẻ.

## Backend
### DB (migration mới, chỉ thêm, không xóa dữ liệu)
- Enum `UserRole` thêm `INTERVIEWER`.
- `candidates`: họ tên, email (duy nhất), vị trí, số năm kinh nghiệm, thẻ kỹ năng, ghi chú, người tạo.
- `interviews`: tiêu đề, ứng viên, vị trí, `starts_at`, `duration_min` (30/45/60/90), link họp, ghi chú, `track_id` (bộ tiêu chí),
  `cancelled_at`, lý do hủy, người tạo. Trạng thái Đã lên lịch / Đang diễn ra / Đã kết thúc tính từ giờ, không lưu; chỉ lưu Đã hủy.
- `interview_participants`: người dùng, vai `HOST` | `INTERVIEWER` | `OBSERVER`.
- `interview_questions`: đề và thứ tự.
- `interview_invites`: băm của token, hạn, trạng thái chờ/đã xác nhận/từ chối, lúc gửi, lúc trả lời.
- `interviews.actual_min`: thời lượng thực tế, chủ trì nhập khi nộp phiếu (họp ở link ngoài nên hệ thống không tự đo được).
- `interview_questions.result`: Đạt / Chưa đạt / chưa hỏi, chủ trì đánh dấu khi nộp phiếu.
- `scorecards`: buổi, người chấm (duy nhất theo cặp), điểm 1–4 và lý do từng tiêu chí, kết luận
  `STRONG_HIRE | HIRE | NO_HIRE | STRONG_NO_HIRE`, lúc nộp.

### API (`@Roles('INTERVIEWER')`, tiền tố `/interviewer`)
- `GET /dashboard`; `GET|POST /candidates`; `GET|PATCH|DELETE /candidates/:id`.
- `GET /interviews?from=&to=&userId=`; `POST /interviews`; `GET|PATCH /interviews/:id`; `POST /interviews/:id/cancel|resend-invite`.
- `PUT /interviews/:id/scorecard`, `GET /interviews/:id/scorecards`; `GET /colleagues` (chỉ id và tên).
- `GET /report?from=&to=`: số liệu màn Báo cáo.
- `GET|POST|PUT /questions…` cho phỏng vấn viên. Bật/tắt đề và sửa đề đang bật vẫn chỉ ADMIN, vì đề đó người tìm việc đang luyện.
- Công khai: `GET /invites/:token`, `POST /invites/:token/respond`, có giới hạn tần suất.

### Quy tắc
- **Trùng lịch:** người tham gia (trừ quan sát viên) đã có buổi khác chồng giờ → 409, nêu tên người. Kiểm trong transaction có khóa để
  hai yêu cầu cùng lúc không lọt.
- **Chống thiên kiến** (`docs/srs-review.md` mục 3): chưa nộp phiếu của mình thì không xem được phiếu của người khác.
- Quan sát viên không chấm. Chỉ chấm sau giờ bắt đầu. Đã nộp thì sửa được trong 24 giờ.
- Đổi lịch và hủy: chỉ chủ trì; ứng viên nhận email mới kèm `.ics` cập nhật cùng mã sự kiện. Đổi lịch thì trạng thái xác nhận về chờ.
- `MailService` hiện chưa gửi được file đính kèm: thêm trường tùy chọn (nodemailer có sẵn, không cần thư viện mới).
- Giờ hiển thị theo giờ Việt Nam. Email gửi sau khi ghi DB; gửi lỗi thì buổi vẫn được tạo và tab Lời mời có nút gửi lại.

## Báo cáo (màn 9)
Chọn khoảng: 7 ngày, 30 ngày, tháng này, tự chọn (tối đa 366 ngày, ngày theo giờ Việt Nam), dùng lại cách làm của FR-47. Mọi số tính trên
buổi **đã kết thúc và không hủy** trong khoảng.

| Khối | Cách tính |
|---|---|
| Tổng số buổi | Số buổi; so với khoảng liền trước cùng độ dài. Khoảng trước không có buổi thì ghi "Chưa có kỳ trước" |
| Tỷ lệ Hire | Buổi có kết luận của **chủ trì** là Hire hoặc Strong Hire / buổi đã có kết luận của chủ trì |
| Thời lượng TB | Trung bình `actual_min` của buổi đã nhập; chưa buổi nào nhập thì "—" |
| Scorecard trễ hạn | Phiếu chưa nộp quá 24 giờ sau giờ kết thúc dự kiến (quan sát viên không tính) |
| Số buổi theo tuần | Biểu đồ cột, tuần bắt đầu thứ Hai, 6 tuần gần nhất tính tới ngày cuối khoảng |
| Tỷ lệ Hire theo vị trí | Như tỷ lệ Hire, kèm "đạt/tổng"; xếp theo số buổi, tối đa 6 vị trí |
| Câu hỏi dùng nhiều nhất | 5 đề có nhiều lượt giao nhất; tỷ lệ đạt = Đạt / (Đạt + Chưa đạt) |
| Hiệu suất người phỏng vấn | Số buổi tham gia, thời gian trung bình từ giờ kết thúc dự kiến tới lúc nộp phiếu |

- "Xuất CSV" dựng ở trình duyệt từ số liệu đã trả, không có tên hay email ứng viên; ô bắt đầu bằng `=`, `+`, `-`, `@` được vô hiệu công thức.
- Trong ảnh có mẫu số mâu thuẫn (18/48 là 37,5% nhưng ghi "các buổi đã có kết luận (48 buổi)"): trang luôn ghi rõ mẫu số thật.
- Chưa có dữ liệu thì hiện khối "chưa có gì", không hiện số giả.
- Khổ 390px: ô số xếp 2 cột, biểu đồ và bảng cuộn trong khung riêng.

## Giai đoạn 1, cụ thể hóa (chỗ mình tự chốt ghi **[mình chốt]**)
**Cấp vai trò** (ADMIN, trang `/quan-tri/phong-van-vien`, vào từ `/quan-tri`):
- `GET /admin/interviewers`: `{ id, name, emailMasked }`; email che bớt (`la***@devmail.vn`) theo tinh thần NFR-14.
- `POST /admin/interviewers { email }`: 404 không có tài khoản; 409 tài khoản là ADMIN; 400 chưa xác minh email. Đã là phỏng vấn viên thì
  trả như thường, không ghi nhật ký thêm.
- `DELETE /admin/interviewers/:id`: về `JOB_SEEKER`; 404 nếu không phải phỏng vấn viên. Chỉ đổi vai trò, không xóa tài khoản hay dữ liệu.
- Mỗi lần đổi ghi nhật ký FR-46, loại mới `USER_ROLE_CHANGE`. Có hiệu lực ngay ở request kế tiếp (guard đọc vai trò từ DB).
- Khi là phỏng vấn viên thì không luyện tập được; dữ liệu luyện cũ còn nguyên và mở lại khi thu hồi. Hộp xác nhận nói rõ điều này.

**Ngân hàng câu hỏi** (`/phong-van/cau-hoi`, `/moi`, `/[id]`; API `/interviewer/questions`):
- `GET /`, `GET /:id`, `POST /`, `PUT /:id`, `POST /:id/verify`. Không có route bật/tắt. Luật nội dung, khóa khi có buổi làm dở và nhật ký
  dùng chung `QuestionAdminService`.
- `PUT` đề đang bật → 403 "Đề đang bật cho người tìm việc luyện, chỉ quản trị viên sửa được."; kiểm trong transaction, sau khi khóa dòng.
- Danh sách thêm `correctRate`: số buổi vòng code có lần nộp **cuối** qua mọi test / số buổi đã nộp, làm tròn %; chưa ai nộp thì `null` ("—").
  "Số lần dùng" ở giai đoạn này là số buổi luyện; từ giai đoạn 2 cộng thêm số buổi phỏng vấn.
- Tìm theo tiêu đề hoặc thẻ, lọc loại và độ khó ở trình duyệt.
- **[mình chốt]** Danh sách vị trí trong trang soạn lấy từ `GET /tracks` (chỉ vị trí đang bật), không mở API quản trị cho phỏng vấn viên.
- **[mình chốt]** API và trang `/quan-tri/de*` không đổi.

**Khung**: menu Bảng điều khiển, Lịch phỏng vấn, Ứng viên, Ngân hàng câu hỏi, Báo cáo, Tài khoản; mục chưa làm thì khóa ("sắp có").
Trang chính tạm thời của phỏng vấn viên là `/phong-van/cau-hoi`, đổi sang `/phong-van` khi có bảng điều khiển.

## Giai đoạn 2, cụ thể hóa (chỗ mình tự chốt ghi **[mình chốt]**)
**Dữ liệu**
- Lúc tạo buổi, bộ tiêu chí được **chép** từ mẫu scorecard vào buổi (`scorecard_name`, `criteria`): sửa hay xóa mẫu không đổi buổi đã hẹn.
- Cột của đổi lịch/hủy và của phiếu chấm (`cancelled_at`, `actual_min`, `result`…) thêm ở giai đoạn 3 và 4, khi có chỗ dùng.
- **[mình chốt]** `candidates.search_text`: tên và email bỏ dấu, chữ thường, để gõ "nguyen lan" ra "Nguyễn Lan".

**Tạo buổi** (`POST /interviewer/interviews`)
- Người tạo là chủ trì. Người phỏng vấn cùng và quan sát viên phải đang là `INTERVIEWER`, không trùng nhau, tối đa 6 người tính cả chủ trì.
- Giờ bắt đầu ở tương lai, trong 365 ngày. 0–10 đề, dùng được cả đề đang tắt. Vị trí gõ tự do, gợi ý từ `GET /tracks`.
- **[mình chốt]** Email ứng viên đã có thì dùng hồ sơ cũ, không ghi đè họ tên; chưa có thì tạo hồ sơ mới. Trang tạo buổi báo rõ là đã có.
- Trùng lịch → 409 `SCHEDULE_CONFLICT`, "Giờ này bị trùng lịch của …". Hạn 30 email/giờ kiểm sau khi qua kiểm trùng lịch; vượt → 429.
- API phụ: `GET /interviewer/colleagues`, `GET /interviewer/scorecard-templates` (tên, mặc định, số tiêu chí).

**Email mời và lịch**
- **[mình chốt]** "Trả lời" của email và người tổ chức trong `.ics` là email của chủ trì, để ứng viên hỏi hoặc yêu cầu xóa dữ liệu. Trang tạo buổi
  báo trước cho chủ trì điều này.
- **[mình chốt]** `.ics` dùng `METHOD:PUBLISH`: chỉ thêm vào lịch, không hiện nút trả lời riêng của Gmail/Outlook (bấm ở đó hệ thống không biết).
- **[mình chốt]** Link hết hạn khi buổi kết thúc (404). Trước giờ bắt đầu đổi câu trả lời được; đã bắt đầu → 409.
- Mọi phỏng vấn viên gửi lại được; link cũ hết dùng, câu trả lời đã có giữ nguyên. Buổi đã kết thúc → 409.

**Trang**
- Chi tiết buổi: tab Phiếu chấm hiện bộ tiêu chí, phần chấm ở giai đoạn 4. "Sao chép link mời" đổi thành "Sao chép link họp" vì DB chỉ giữ bản băm
  của link mời. Có danh sách buổi khác của cùng ứng viên (chưa có trang Lịch).
- Ứng viên: cột và bộ lọc điểm, kết luận ở giai đoạn 4 (chưa có dữ liệu, không hiện cột rỗng). Sửa và xóa ở từng dòng. Lọc ngày theo buổi, giờ Việt Nam.
- `/loi-moi/[token]`: nút "Kiểm tra thiết bị" trong ảnh đổi thành "Mở link họp" (họp ở link ngoài); có "Thêm vào lịch".
- "Số lần dùng" ở `/phong-van/cau-hoi` = buổi luyện + buổi phỏng vấn. API `/admin/questions` không đổi.
- Chưa có ở giai đoạn này: sửa giờ và hủy buổi (giai đoạn 3).

## Dữ liệu cá nhân (Nghị định 13)
Ứng viên là người thứ ba, không tự đăng ký, nên cần chặt hơn phần luyện tập:
- Email mời và trang `/loi-moi` nêu ai lưu dữ liệu, để làm gì, lưu bao lâu, cách yêu cầu xóa.
- Chỉ lưu dữ liệu cần cho buổi. Xóa ứng viên là xóa hẳn cả buổi và phiếu chấm.
- Tự xóa sau 180 ngày kể từ buổi gần nhất (hoặc từ lúc tạo, nếu chưa có buổi).
- Chỉ gửi nội dung ứng viên cho AI khi ứng viên đã đồng ý riêng ở trang `/loi-moi`.
- Cập nhật `/chinh-sach-du-lieu` trước khi bật cho người dùng thật.

## Giai đoạn (mỗi giai đoạn một nhánh, một PR, dùng được ngay)
1. **Vai trò và ngân hàng câu hỏi** (màn 7, 8): `INTERVIEWER`, menu, cấp vai trò.
2. **Ứng viên và buổi** (màn 3, 4, 5): tạo buổi, email mời, trang xác nhận.
3. **Lịch tuần** (màn 2): lưới, đổi lịch, hủy.
4. **Phiếu chấm và tổng hợp** (màn 1, 6): chấm 1–4, hồ sơ ứng viên, bảng điều khiển.
5. **Báo cáo** (màn 9): cần dữ liệu của giai đoạn 2 và 4 nên không làm trước được.
6. **AI gợi ý câu hỏi theo hồ sơ** (phần cuối màn 6): qua AI Service, ghi `ai_usage`, có hạn mức và chịu trần tháng.

## Giới hạn
- Danh sách 20 dòng mỗi trang; lịch xem tối đa 31 ngày mỗi lần gọi; tối đa 6 người tham gia và 10 đề mỗi buổi.
- Tối đa 30 email mời mỗi giờ mỗi người. Link họp phải là `https://`.

## Tiêu chí nghiệm thu
- [ ] `JOB_SEEKER` gọi `/interviewer/*` → 403; `INTERVIEWER` gọi `/admin/*` → 403; đăng ký công khai không tạo được `INTERVIEWER`.
- [ ] Tạo buổi trùng giờ → 409, kể cả hai yêu cầu đồng thời.
- [ ] Ứng viên nhận email có link và `.ics`; xác nhận xong, trang chi tiết đổi trạng thái; token sai hoặc hết hạn → 404.
- [ ] Đổi lịch và hủy gửi `.ics` cập nhật đúng sự kiện cũ.
- [ ] Chưa nộp phiếu thì API không trả phiếu của người khác; quan sát viên nộp phiếu → 403.
- [ ] Xóa ứng viên không còn dòng nào ở các bảng liên quan; việc dọn 180 ngày có test.
- [ ] Số liệu bảng điều khiển khớp dữ liệu mẫu trong test.
- [ ] Báo cáo: từng khối khớp dữ liệu mẫu; buổi hủy không tính; buổi 23:30 và 00:30 giờ Việt Nam rơi đúng ngày; khoảng trống không chia cho 0.
- [ ] Toàn bộ test cũ vẫn xanh, không sửa kỳ vọng của phần người tìm việc.
- [ ] Playwright 1366 và 390px, đặt cạnh ảnh Stitch, liệt kê khác biệt.

## Câu hỏi mở (duyệt không ghi gì thêm = lấy theo đề xuất)
1. **Có thật sự mở lại hướng doanh nghiệp không?** Đề xuất: ra mắt phần luyện tập (21 PR đang chờ merge) trước, rồi làm giai đoạn 1.
2. "Vào phòng": link họp ngoài, hay chờ phòng video riêng? Đề xuất: link ngoài.
3. Một nhóm dùng chung, hay nhiều công ty tách biệt dữ liệu? Đề xuất: một nhóm. Đổi sang nhiều công ty về sau phải thêm cột tổ chức
   vào mọi bảng, nên nếu định bán cho nhiều công ty thì chốt từ đầu.
