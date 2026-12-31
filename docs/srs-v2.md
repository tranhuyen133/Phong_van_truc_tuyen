# SRS v2 — Luyện phỏng vấn với AI cho người tìm việc
Trạng thái: Nháp
Ngày: 2026-12-11

Thay thế hướng sản phẩm của `docs/srs.md` (phỏng vấn kỹ thuật cho doanh nghiệp). File cũ giữ nguyên để tham khảo.
Chi tiết từng tính năng nằm trong `specs/<tinh-nang>/spec.md`; SRS này chỉ chốt khung và dẫn tới spec.

---

## 0. Hiện trạng (tổng hợp ngày 2026-12-11)

Đã có, dùng lại được:
- **Auth** (`backend/src/auth/`): đăng ký, đăng nhập email + mật khẩu (argon2, chống dò email bằng thời gian), JWT,
  `GET /auth/me`. `RolesGuard` toàn cục mặc định đóng, `@Public()` để mở, `@Roles()` để giới hạn vai trò.
- **Validate** toàn cục: `ValidationPipe` whitelist + chặn trường lạ (`backend/src/app.setup.ts`).
- **Prisma + PostgreSQL**: migration `20261210154948_init`, seed, `GET /health` (@Public).
- **Hạ tầng** (`infra/docker-compose.yml`): Postgres 16, Redis 7, LiveKit (chế độ dev). 3 Dockerfile sandbox
  (`infra/sandbox/{python,node,java}`), chưa có runner.
- **Frontend**: khung Next.js App Router (`frontend/src/app/layout.tsx`, `page.tsx`); chưa có `src/lib/api.ts`.
- **Spec nháp tính năng 1**: `specs/buoi-luyen-chu/spec.md`. Lộ trình: `docs/lo-trinh.md`.

Còn từ hướng doanh nghiệp, cần dọn (spec dọn dẹp riêng, sau tính năng 1):
- Bảng `organizations`, `memberships`, `candidates`, `interviews`, `interview_participants`, `interview_questions`;
  enum `OrgRole`, `InterviewStatus`, `ParticipantRole`; cột `users.totp_secret` (2FA chưa dùng).
- Bảng `questions`, `question_templates`, `test_cases` gắn bắt buộc với `org_id`; có thể tái dùng cho vòng code (giai đoạn sau)
  nhưng phải bỏ phụ thuộc tổ chức.
- Vai trò `ADMIN | INTERVIEWER | CANDIDATE` (`backend/src/auth/role.ts`) suy ra từ `memberships`; `CANDIDATE` thực chất là người tìm việc.
- Seed tạo "Công ty Demo", tài khoản admin/phỏng vấn viên qua membership.
- Chưa có: module AI, bảng luyện tập, ghi chi phí, hạn mức, đồng ý, xóa dữ liệu.

## 1. Mục tiêu sản phẩm

Giúp người đang tìm việc luyện phỏng vấn một mình, bất cứ lúc nào: AI đóng vai người phỏng vấn thật, hỏi, hỏi tiếp
dựa trên câu trả lời, hỏi vặn, rồi nhận xét thang 1–4 có lý do và bằng chứng để biết cần sửa gì. Hỗ trợ tiếng Việt và
tiếng Anh. Dự án cá nhân, một người làm, ra mắt nhỏ cho người dùng thật trên một máy chủ nhỏ với chi phí AI có trần.

Bản đầu (quyết định 2026-12-11): lộ trình tính năng 1–3 — luyện dạng chữ, giao diện web, lịch sử và tiến bộ.
Ra mắt với ngành IT (vị trí Backend, Frontend); "mọi ngành" là mục tiêu dài hạn, mở rộng bằng dữ liệu cấu hình.

## 2. Người dùng

Nhóm người dùng:
- **Người tìm việc** (chính): sinh viên, người mới đi làm, người chuyển việc. Bản đầu nhắm dân IT cấp Intern/Fresher/Junior.
- **Quản trị** (chính chủ dự án): cấu hình ngành, vị trí, tiêu chí chấm; theo dõi chi phí AI.

Vai trò hệ thống:

| Vai trò | Dùng cho | Ghi chú |
|---|---|---|
| `JOB_SEEKER` | Người tìm việc; mặc định khi đăng ký | Code hiện là `CANDIDATE`; đổi tên ở spec dọn dẹp (mục 9) |
| `ADMIN` | Quản lý cấu hình ngành/vị trí/tiêu chí, xem chi phí AI | Không tự đăng ký được; hiện suy ra từ `memberships`, cần cách cấp mới (mục 9) |
| `INTERVIEWER` | Phỏng vấn viên thật: lịch, ứng viên, phiếu chấm, ngân hàng câu hỏi | Bỏ 2026-12-14, mở lại 2026-12-29 (`specs/khong-gian-phong-van-vien`). Chỉ ADMIN cấp |
| ~~Ứng viên vào phòng bằng link, quan sát viên, tổ chức~~ | — | Bỏ: thuộc hướng doanh nghiệp |

## 3. Luồng chính

Chi tiết màn hình và API: `specs/buoi-luyen-chu/spec.md`.

1. Đăng ký (xác nhận đủ 16 tuổi) → xác minh email → đăng nhập.
2. Lần đầu tạo buổi: hộp đồng ý xử lý dữ liệu (nêu rõ nội dung gửi tới nhà cung cấp AI ở nước ngoài, giữ 180 ngày, xóa được bất cứ lúc nào).
3. Tạo buổi: chọn vị trí, cấp độ, ngôn ngữ (vi/en), số câu chính (3–8), dán JD (không bắt buộc).
4. Hệ thống kiểm tra: đã đồng ý → hạn mức ngày → trần ngân sách tháng.
5. Phòng luyện: AI chào và hỏi câu 1, chữ hiện dần (stream). Người dùng gõ trả lời. AI hỏi tiếp/hỏi vặn (tối đa 2 lần mỗi câu chính) hoặc sang câu mới.
6. Hết câu hoặc bấm "Kết thúc" → AI chấm → trang nhận xét: điểm 1–4 từng tiêu chí, lý do, trích câu trả lời, điểm mạnh, 3 việc cần cải thiện.
7. Lịch sử: danh sách buổi, mở lại nhận xét, xem tiến bộ theo tiêu chí qua các buổi; xóa một buổi hoặc toàn bộ.

Trường hợp lỗi:

| Tình huống | Hệ thống làm gì |
|---|---|
| Chưa đồng ý | Không tạo buổi (403); giao diện hiện hộp đồng ý |
| Email chưa xác minh | Không tạo buổi (403); giao diện nhắc kiểm tra hộp thư, cho gửi lại email |
| Hết hạn mức (đã tạo 3 buổi hôm nay, giờ Việt Nam) | 429, báo "Bạn đã dùng hết 3 buổi hôm nay, quay lại sau 0h" |
| Chạm trần ngân sách tháng | Chặn buổi mới và lượt mới (503), báo "Tạm ngưng luyện tập, quay lại sau"; không gọi AI |
| Chạm trần khi đang giữa buổi | Lượt hỏi tiếp theo bị chặn (503); các lượt đã có được giữ; buổi **vẫn được chấm** (cho phép đúng 1 lời gọi chấm vượt trần, NFR-07) |
| AI chậm / lỗi / timeout | Báo "Thử lại"; không mất lượt trước; gửi lại được câu trả lời; lời gọi không trả về không tính chi phí |
| AI trả sai định dạng khi chấm | Thử lại 1 lần, vẫn sai → 502, người dùng bấm chấm lại |
| Bỏ dở buổi | Giữ `IN_PROGRESS` 24 giờ, rồi tự chuyển `ABANDONED`, không chấm |
| Câu trả lời rỗng / > 4.000 ký tự | 400 |
| Truy cập buổi của người khác | 404 (không lộ là buổi có tồn tại) |

## 4. Yêu cầu chức năng

Ưu tiên: **Bắt buộc** (phải có để ra mắt), **Nên có** (làm nếu kịp), **Sau** (giai đoạn sau).

### 4.1 Bản đầu

| Mã | Yêu cầu (kiểm tra được) | Ưu tiên | Spec |
|---|---|---|---|
| FR-01 | Đăng ký, đăng nhập email + mật khẩu; đăng ký công khai luôn ra vai trò `JOB_SEEKER`. **Đã có** (`backend/src/auth/`), chỉ đổi tên vai trò | Bắt buộc | don-dep-huong-cu (xong) |
| FR-01a | Đăng ký phải tích ô "Tôi đủ 16 tuổi"; thiếu → 400. Lưu thời điểm xác nhận | Bắt buộc | tai-khoan |
| FR-01b | Xác minh email: sau đăng ký gửi link xác minh (hết hạn sau 24 giờ, gửi lại được); chưa xác minh thì tạo buổi trả 403 | Bắt buộc | tai-khoan |
| FR-02 | Người dùng đồng ý xử lý dữ liệu một lần (`POST /me/consent`); chưa đồng ý thì tạo buổi trả 403 | Bắt buộc | buoi-luyen-chu |
| FR-03 | `GET /tracks` trả ngành, vị trí, cấp độ đang bật từ dữ liệu cấu hình; thêm vị trí/ngành chỉ cần thêm dữ liệu, không sửa code | Bắt buộc | buoi-luyen-chu |
| FR-04 | Tạo buổi với vị trí, cấp độ, ngôn ngữ vi/en, số câu chính 3–8, JD tùy chọn; AI hỏi bằng ngôn ngữ đã chọn | Bắt buộc | buoi-luyen-chu |
| FR-05 | Hạn mức 3 buổi/người/ngày theo giờ Việt Nam (cấu hình bằng biến môi trường); buổi thứ 4 trong ngày trả 429; hai yêu cầu tạo buổi đồng thời không vượt hạn mức; **buổi đã xóa vẫn được tính** (không "xóa để lấy lại lượt") | Bắt buộc | buoi-luyen-chu |
| FR-06 | Trần ngân sách AI toàn hệ thống 20 USD/tháng (`AI_MONTHLY_BUDGET_USD`); tổng chi phí tháng ≥ trần thì tạo buổi và gửi lượt mới trả 503, AI Service không được gọi. Ngoại lệ: buổi đang dở vẫn được chấm (1 lời gọi chấm) | Bắt buộc | buoi-luyen-chu |
| FR-07 | Mỗi lượt AI (câu hỏi, hỏi tiếp) trả về dạng stream; giao diện hiện chữ dần. AI lỗi giữa chừng → lượt đó không được lưu dở, người dùng gửi lại được | Bắt buộc | buoi-luyen-chu (spec FR-07 stream đã cập nhật; code PR A, B, C) |
| FR-08 | AI hỏi tiếp / hỏi vặn dựa trên câu trả lời; mỗi câu chính tối đa 2 câu hỏi tiếp; hiện tiến độ "Câu x/n" | Bắt buộc | buoi-luyen-chu |
| FR-09 | Buổi kết thúc khi hết câu chính hoặc người dùng bấm "Kết thúc"; gửi trả lời vào buổi đã kết thúc trả 409 | Bắt buộc | buoi-luyen-chu |
| FR-10 | Nhận xét: mỗi tiêu chí của vị trí một điểm 1–4, có lý do và trích câu trả lời làm bằng chứng; điểm mạnh; đúng 3 việc cần cải thiện | Bắt buộc | buoi-luyen-chu |
| FR-11 | Buổi `IN_PROGRESS` quá 24 giờ tự chuyển `ABANDONED`, không chấm, không gọi AI | Bắt buộc | buoi-luyen-chu |
| FR-12 | Danh sách buổi của chính mình, mở lại các lượt và nhận xét | Bắt buộc | buoi-luyen-chu |
| FR-13 | Xóa một buổi: xóa thật lượt, nhận xét, JD; bản ghi chi phí giữ lại nhưng bỏ liên kết tới buổi | Bắt buộc | buoi-luyen-chu |
| FR-14 | Xóa toàn bộ dữ liệu luyện tập của mình (`DELETE /me/practice-data`); dữ liệu người khác không đổi | Bắt buộc | buoi-luyen-chu |
| FR-15 | Dữ liệu luyện tập quá 180 ngày (tính từ `ended_at`, hoặc `started_at` nếu không có) bị xóa thật bằng job định kỳ; dòng `ai_usage` quá 12 tháng cũng bị xóa | Bắt buộc | don-dep-huong-cu (xong: job xóa dữ liệu quá hạn) |
| FR-16 | Mỗi lời gọi AI ghi đúng một dòng `ai_usage`: người dùng, buổi, mục đích, mô hình, token vào/ra, chi phí | Bắt buộc | buoi-luyen-chu |
| FR-17 | Tiến bộ: với mỗi vị trí, trả điểm từng tiêu chí theo thời gian qua các buổi `COMPLETED` của chính mình | Bắt buộc | tien-bo |
| FR-18 | Biểu đồ tiến bộ theo tiêu chí trên giao diện | Nên có | tien-bo |
| FR-19 | Giao diện web đi hết một buổi: đăng nhập → đồng ý → tạo buổi → phòng luyện → nhận xét → lịch sử; xử lý trạng thái chờ AI, lỗi thử lại, hết hạn mức, tạm ngưng | Bắt buộc | buoi-luyen-chu |
| FR-20 | `ADMIN` xem tổng chi phí AI tháng hiện tại và số buổi theo ngày (không xem nội dung buổi) | Nên có | quan-tri-chi-phi (xong, nhánh `feat/chuan-bi-ra-mat`) |
| FR-21 | `ADMIN` thêm/sửa/tắt ngành, vị trí, tiêu chí qua API; bản đầu có thể chỉ dùng seed | Nên có | quan-tri-cau-hinh (spec đã duyệt 2026-12-16; bản ra mắt chỉ dùng seed) |
| FR-22 | Xóa tài khoản (`DELETE /me`, nhập lại mật khẩu): xóa thật tài khoản và mọi dữ liệu luyện tập; dòng `ai_usage` giữ lại ẩn danh (`user_id` = null) | Bắt buộc | tai-khoan |
| FR-23 | Khi tổng chi phí tháng chạm 80% trần, gửi một email cảnh báo cho quản trị (mỗi tháng tối đa 1 lần) | Bắt buộc | buoi-luyen-chu |

### 4.2 Giai đoạn sau

| Mã | Yêu cầu | Ưu tiên | Spec |
|---|---|---|---|
| FR-30 | AI hỏi bằng giọng nói (text-to-speech), vi và en | Sau | giong-noi |
| FR-31 | Người dùng trả lời bằng giọng nói (speech-to-text); luôn giữ chế độ gõ chữ dự phòng | Sau | giong-noi |
| FR-32 | Chấm cách nói: tốc độ nói, từ đệm, khoảng lặng dài, độ dài câu trả lời; là tiêu chí trong nhận xét | Sau | giong-noi |
| FR-33 | Audio chỉ xử lý tạm, không lưu lâu dài; chỉ giữ bản chữ và chỉ số cách nói | Sau | giong-noi |
| FR-34 | Vòng code cho IT: AI đưa đề, người dùng viết code trong editor, chạy thử với test case | Sau | vong-code |
| FR-35 | Chạy code trong sandbox tách riêng khỏi máy chủ ứng dụng (dùng lại `infra/sandbox/`) | Sau | vong-code |
| FR-36 | AI đọc code đã nộp, hỏi về độ phức tạp, cách mở rộng; chấm chất lượng code | Sau | vong-code |

FR-37–FR-48 (CV, 2FA, thông báo, trạng thái hệ thống, quản lý đề, nhật ký, báo cáo, thiết kế hệ thống): xem
`docs/srs-v2-bo-sung.md` (đã duyệt 2026-12-16).

**Nhà cung cấp giọng nói (chốt 2026-12-11): thử phương án B trước, phương án A dự phòng.**
- **B (ưu tiên, ≈ 0,16 USD/buổi 20 phút):** STT bằng ElevenLabs Scribe realtime (0,22 USD/giờ), TTS bằng Google Chirp 3 HD.
  Chỉ dùng B nếu bài thử bên dưới đạt cả ba: ElevenLabs realtime nhận tốt tiếng Việt ba miền có chen thuật ngữ IT;
  độ trễ đạt NFR-01; có cam kết không lưu audio (Nghị định 13, NFR-21). Thiếu một điều → dùng A.
  Với B, hộp đồng ý phải nêu cả ElevenLabs và Google.
- **A (dự phòng, ≈ 0,28 USD/buổi):** Google Cloud cho cả STT và TTS, chi tiết dưới đây.
- Không dùng giọng Google rẻ hơn (Standard/WaveNet/Neural2): chưa xác minh stream được, rủi ro vượt 1,5 giây.
- STT (A): Speech-to-Text V2, model `chirp_3`, `StreamingRecognize`; vi-VN có ở vùng `us` và `eu` (chưa thấy ở `asia-southeast1`); không chạy trên endpoint `global`. Chỉnh `endpointing_sensitivity` (SHORT/SUPERSHORT) để nhận biết người dùng nói xong nhanh hơn.
- TTS: Chirp 3 HD, `StreamingSynthesize`; có vi-VN; có vùng `asia-southeast1`. Khi stream không dùng SSML; vi-VN không có tùy chỉnh phát âm (thuật ngữ tiếng Anh như "Redis" phải thử thực tế).
- Giá (tham khảo 2026-12-11): STT 0,016 USD/phút; TTS 30 USD / 1 triệu ký tự → ước tính ≈ 0,28 USD cho buổi 20 phút (gấp ≈ 9 lần buổi chữ). Trước khi làm cần chốt lại trần/hạn mức riêng cho buổi giọng nói.
- Dữ liệu: mặc định Google không ghi log audio/bản chữ; **không** tham gia chương trình data logging (dữ liệu đã log không bị xóa khi xóa project). Hộp đồng ý phải nêu Google là bên xử lý giọng nói.
- Trước khi viết spec `giong-noi`: thử 20 câu trả lời mẫu (giọng Bắc, Trung, Nam, có chen thuật ngữ IT) qua **cả ElevenLabs và Google STT**, đo tỷ lệ sai từ và độ trễ tới âm thanh đầu tiên từ Việt Nam.
- Cả A và B: chỉ gửi audio khi người dùng đang nói (phát hiện khoảng lặng trên trình duyệt); tận dụng hạn mức TTS miễn phí hằng tháng của Google.

## 5. Ngoài phạm vi bản đầu

- Gói trả phí, thanh toán (lộ trình tính năng 6).
- Mentor (lộ trình tính năng 7, **chưa chốt** có làm hay không).
- (Cập nhật 2026-12-29: phỏng vấn viên, đặt lịch, email .ics, phiếu chấm và báo cáo đã đưa vào phạm vi theo
  `specs/khong-gian-phong-van-vien/spec.md`; phần còn lại vẫn ngoài phạm vi.)
- Toàn bộ hướng doanh nghiệp của `docs/srs.md`: tổ chức, mời thành viên, phỏng vấn viên, ứng viên vào bằng link, đặt lịch,
  email .ics, phòng chờ, video/audio/chat người–người, editor cộng tác (Yjs), ghi hình và phát lại, bảng vẽ,
  tín hiệu liêm chính, scorecard người chấm, báo cáo tổ chức (FR1–FR12 cũ).
- Từ phần mở rộng cũ: luyện cặp với người thật (FR15), viết CV (FR17, hoãn: FR-42), các mở rộng FR18. Đọc/góp ý CV đã đưa vào
  phạm vi (FR-38–FR-41, `docs/srs-v2-bo-sung.md`, duyệt 2026-12-16).
- Đăng nhập Google/GitHub. (2FA đã đưa vào phạm vi: FR-37.)
- Giao diện tiếng Anh (đã chốt: giao diện chỉ tiếng Việt; nội dung buổi vẫn chọn được tiếng Anh).
- Ngành ngoài IT (khung cấu hình có sẵn, chưa có dữ liệu).

## 6. Mô hình dữ liệu tối thiểu

Chi tiết cột: `specs/buoi-luyen-chu/spec.md` mục "Dữ liệu". Mọi thay đổi bằng migration mới, không sửa `20261210154948_init`.

| Bảng | Tình trạng | Cột chính | Quan hệ |
|---|---|---|---|
| `users` | Đã có, sửa | `id`, `email`, `name`, `password_hash`; **thêm** `data_consent_at`; **thêm** `role` (JOB_SEEKER/ADMIN) thay cho suy ra từ membership; **thêm** `email_verified_at`, `age_confirmed_at` | 1–n `practice_sessions`, `ai_usage` |
| `interview_tracks` | Mới | `industry`, `slug`, `name_vi`, `name_en`, `levels[]`, `active` | 1–n `rubric_criteria`, `practice_sessions` |
| `rubric_criteria` | Mới | `track_id`, `key`, `name_vi`, `name_en`, `description`, `sort_order` | n–1 `interview_tracks` |
| `practice_sessions` | Mới | `user_id`, `track_id`, `level`, `language`, `main_question_count`, `jd_text?`, `status` (IN_PROGRESS/COMPLETED/ABANDONED), `started_at`, `ended_at` | n–1 `users`; 1–n `practice_turns`; 1–1 `practice_feedback`; xóa buổi → xóa dây chuyền lượt và nhận xét |
| `practice_turns` | Mới | `session_id`, `seq`, `speaker`, `kind`, `question_index`, `text` | n–1 `practice_sessions` |
| `practice_feedback` | Mới | `session_id` (PK), `ratings` jsonb, `strengths[]`, `improvements[]` | 1–1 `practice_sessions` |
| `ai_usage` | Mới | `user_id`, `session_id?`, `purpose` (TURN/FEEDBACK), `model`, `input_tokens`, `output_tokens`, `cost_usd_micros`, `created_at`; thêm đề xuất `latency_first_token_ms?` (NFR-03) | n–1 `users`; `session_id` set null khi xóa buổi; `user_id` set null khi xóa tài khoản. Hạn mức ngày đếm từ đây hoặc bảng sự kiện tạo buổi riêng — quyết ở spec, miễn là xóa buổi không làm giảm số đếm |
| `organizations`, `memberships`, `candidates`, `interviews`, `interview_participants`, `interview_questions` | Cũ, cần dọn | — | Xóa ở spec dọn dẹp |
| `questions`, `question_templates`, `test_cases` | Cũ, giữ tạm | — | Quyết định tái dùng/bỏ khi viết spec vòng code; bỏ `org_id` |

Tiến bộ (FR-17) tính từ `practice_feedback.ratings` + `practice_sessions.track_id`, chưa cần bảng mới.
Giai đoạn giọng nói có thể thêm chỉ số cách nói (jsonb) vào lượt hoặc nhận xét; **không** có bảng/cột lưu audio.

## 7. API tối thiểu

Quy ước: JSON; lỗi dạng mặc định của NestJS `{ statusCode, message }`; mọi route cần JWT trừ khi ghi `@Public`.
Đường dẫn chi tiết của tính năng 1: `specs/buoi-luyen-chu/spec.md` mục "API".

| Method | Đường dẫn | Vai trò | Mô tả | Lỗi chính |
|---|---|---|---|---|
| POST | `/auth/register` | @Public | Đăng ký (đã có) | 400, 409 email trùng |
| POST | `/auth/login` | @Public | Đăng nhập (đã có) | 401 |
| GET | `/auth/me` | mọi vai trò | Thông tin mình (đã có) | 401 |
| GET | `/health` | @Public | Kiểm tra sống (đã có) | 503 DB lỗi |
| GET | `/tracks` | JOB_SEEKER, ADMIN | Vị trí + cấp độ đang bật | |
| POST | `/me/consent` | JOB_SEEKER | Ghi đồng ý | |
| POST | `/practice-sessions` | JOB_SEEKER | Tạo buổi | 400, 403 chưa đồng ý / email chưa xác minh, 429 hết hạn mức, 503 chạm trần |
| GET | `/practice-sessions` | JOB_SEEKER | Danh sách buổi của mình | |
| GET | `/practice-sessions/:id` | JOB_SEEKER | Buổi + các lượt | 404 |
| POST | `/practice-sessions/:id/answers` | JOB_SEEKER | Gửi trả lời; **response là stream** lượt AI kế tiếp | 400, 404, 409, 503 (trước stream); sự kiện `error` (trong stream) |
| POST | `/practice-sessions/:id/end` | JOB_SEEKER | Kết thúc sớm, bắt đầu chấm | 404, 409 |
| GET | `/practice-sessions/:id/feedback` | JOB_SEEKER | Nhận xét | 404, 409 chưa chấm xong |
| DELETE | `/practice-sessions/:id` | JOB_SEEKER | Xóa một buổi | 404 |
| DELETE | `/me/practice-data` | JOB_SEEKER | Xóa toàn bộ dữ liệu luyện tập | |
| DELETE | `/me` | JOB_SEEKER | Xóa tài khoản (FR-22) | 401 sai mật khẩu |
| POST | `/auth/verify-email` | @Public | Xác minh email bằng token trong link (FR-01b) | 400 token sai/hết hạn |
| POST | `/auth/resend-verification` | mọi vai trò | Gửi lại email xác minh, có giới hạn tần suất | 429 |
| GET | `/progress?trackId=` | JOB_SEEKER | Điểm theo tiêu chí qua các buổi (FR-17) | 400 |
| GET | `/admin/ai-usage/summary` | ADMIN | Chi phí tháng, số buổi theo ngày (FR-20, Nên có) | 403 |
| POST/PATCH | `/admin/tracks`, `/admin/tracks/:id/criteria` | ADMIN | Quản lý cấu hình (FR-21, Nên có) | 400, 403, 404 |

Lượt AI dạng stream (đề xuất SSE, `Content-Type: text/event-stream`):
- Kiểm tra quyền, validate, hạn mức, trần **trước** khi mở stream; lỗi lúc này trả mã HTTP bình thường.
- Sự kiện: `delta { text }` (từng đoạn chữ), `done { turnId, kind, questionIndex, sessionStatus }`, `error { code, message }`.
- Lượt AI chỉ được lưu vào `practice_turns` khi stream hoàn tất; lỗi giữa chừng → gửi `error`, không lưu lượt dở.
- Câu hỏi đầu tiên cũng stream. Cách mở stream cho lượt đầu (ví dụ `POST /practice-sessions` trả `id`, rồi client mở stream lượt đầu) quyết ở spec.
- Trình duyệt: `EventSource` không gửi được header `Authorization`, nên client đọc stream bằng `fetch` + `ReadableStream` trong `frontend/src/lib/api.ts`.

## 8. Yêu cầu phi chức năng

### 8.1 Độ trễ

| Mã | Yêu cầu |
|---|---|
| NFR-01 | **Thời gian tới chữ đầu tiên, P95 < 1.5 giây**: từ lúc server nhận câu trả lời (chế độ chữ) / người dùng ngừng nói (giọng, giai đoạn sau) tới lúc chữ đầu tiên của lượt AI được gửi ra / tiếng AI đầu tiên phát ra. 95% số lượt hỏi/hỏi tiếp phải dưới 1.5 giây. Bắt buộc stream (FR-07). |
| NFR-02 | Lượt chấm cuối buổi **không** thuộc NFR-01. Chỉ tiêu riêng (đề xuất, chỉnh được ở spec): nhận xét sẵn sàng trong 60 giây P95 kể từ khi buổi kết thúc (theo `docs/srs.md` 9.1 cũ); mỗi lời gọi chấm có timeout, quá hạn → 502 và cho chấm lại. Đề xuất chấm chạy nền, giao diện hỏi lại `GET .../feedback` (409 khi chưa xong) để không giữ kết nối lâu. |
| NFR-03 | Đo: server ghi hai mốc thời gian cho mỗi lượt (nhận câu trả lời, gửi `delta` đầu tiên) và lưu hiệu số (ví dụ `ai_usage.latency_first_token_ms`) hoặc log có cấu trúc. **Không** log nội dung câu trả lời/câu hỏi. Có cách tính P95 theo ngày (truy vấn SQL là đủ). |
| NFR-04 | Lượt hỏi có timeout tổng 30 giây (theo spec nháp); quá hạn → sự kiện `error`, người dùng gửi lại. |

### 8.2 Chi phí AI

| Mã | Yêu cầu |
|---|---|
| NFR-05 | Nhà cung cấp: Claude. Lượt hỏi/hỏi tiếp dùng Claude Haiku 5.5 (`claude-haiku-5-5`), lượt chấm dùng Claude Sonnet 5.5 (`claude-sonnet-5-5`). Tên mô hình lấy từ biến môi trường (hai biến riêng cho lượt hỏi và lượt chấm), khóa API từ biến môi trường. Mọi lời gọi qua AI Service (`backend/src/ai/`, interface có thể thay nhà cung cấp). |
| NFR-06 | Ghi chi phí từng lời gọi vào `ai_usage`; chi phí buổi = tổng các dòng của buổi. Đơn giá theo mô hình là cấu hình (không viết cứng), tiền lưu dạng micro-USD số nguyên. |
| NFR-07 | Hạn mức 3 buổi/người/ngày (giờ Việt Nam, `Asia/Ho_Chi_Minh`); trần 20 USD/tháng toàn hệ thống (`AI_MONTHLY_BUDGET_USD`), kiểm tra trước **mỗi** lời gọi AI, trừ lời gọi chấm buổi đang dở (mỗi buổi tối đa 1 lần). Cảnh báo email ở 80% trần (FR-23). Vượt trần một chút do các lời gọi đang chạy cùng lúc là chấp nhận được; mức vượt tối đa ≈ số lời gọi đồng thời × chi phí tối đa một lời gọi. |
| NFR-08 | Giới hạn token: `max_tokens` riêng cho lượt hỏi và lượt chấm; giới hạn độ dài đầu vào (câu trả lời ≤ 4.000 ký tự; JD có giới hạn — con số đặt ở spec); số lượt mỗi buổi bị chặn trên bởi ≤ 8 câu chính × (1 + 2 hỏi tiếp). |
| NFR-09 | Ước lượng chi phí một buổi (**giả định**, cần đo lại bằng `ai_usage` thật): 5 câu chính, trung bình 1 hỏi tiếp mỗi câu → khoảng 11 lượt Haiku, mỗi lượt khoảng 3.000 token vào (prompt + tiêu chí + JD + lịch sử) và 150 token ra → khoảng 33.000 vào / 1.700 ra; 1 lượt chấm Sonnet khoảng 6.000 vào / 1.500 ra. Chi phí buổi = Σ token × đơn giá mô hình; số buổi tối đa/tháng ≈ 20 USD ÷ chi phí buổi. **Đơn giá** (bảng giá Anthropic, bản 2026-11-03; kiểm tra lại khi cấu hình): Haiku 5.5 vào 0,10 / ra 0,50 USD mỗi triệu token (prompt ≤ 100K token); Sonnet 5.5 vào 2 / ra 10 USD mỗi triệu token, đọc cache 0,10. **Ước tính**: lượt hỏi ≈ 0,004 USD/buổi, lượt chấm ≈ 0,027 USD/buổi → **≈ 0,031 USD/buổi**, trần 20 USD ≈ **640 buổi/tháng** (≈ 7 người dùng hết 3 buổi/ngày cả tháng). Lượt chấm chiếm ≈ 87% chi phí. Token suy nghĩ (thinking) tính là token ra và làm chậm chữ đầu tiên: lượt hỏi Haiku nên tắt thinking hoặc effort thấp (cũng phục vụ NFR-01); Sonnet 5.5 không tắt hẳn được thinking bằng `disabled`, nên chi phí chấm thật có thể cao hơn ước tính — đo bằng `ai_usage`. Có thể giảm chi phí lượt hỏi bằng prompt caching phần cố định. |
| NFR-09a | Chiến lược chi phí (chốt 2026-12-11): bản đầu **chỉ trả tiền Claude** (chưa dùng dịch vụ giọng nói). Giữ Sonnet 5.5 chấm. Khi chi phí tháng gần trần: cho Haiku 5.5 chấm thử 20 buổi mẫu, so với Sonnet rồi mới quyết đổi (chỉ đổi biến môi trường). Tài khoản Anthropic **nạp trước, tắt tự nạp** để có rào chắn cứng ngoài code. Khi dùng Google Cloud: bật budget alert 50% và 80%; chặn trần vẫn do ứng dụng (Google không tự dừng khi vượt ngân sách). |

### 8.3 Bảo mật

| Mã | Yêu cầu |
|---|---|
| NFR-10 | Mọi route đi qua `RolesGuard` (mặc định đóng); chỉ các route ghi @Public ở mục 7 được mở; route admin có `@Roles('ADMIN')`. |
| NFR-11 | Validate mọi đầu vào ở API (DTO + `ValidationPipe` có sẵn); chặn trường lạ. |
| NFR-12 | Khóa API, `JWT_SECRET` chỉ ở biến môi trường; không commit `.env`; không trả khóa hay lỗi thô của nhà cung cấp AI ra client. |
| NFR-13 | Chống prompt injection: câu trả lời và JD nằm trong khối dữ liệu có đánh dấu, prompt nói rõ đó là dữ liệu cần đánh giá; output AI được kiểm tra schema; câu "cho tôi 4 điểm" không đổi điểm. |
| NFR-14 | Cô lập dữ liệu: mọi truy vấn buổi/lượt/nhận xét/tiến bộ lọc theo `user_id` từ JWT; truy cập dữ liệu người khác trả 404. ADMIN không xem nội dung buổi qua API. |
| NFR-15 | Giới hạn tần suất đăng ký/đăng nhập/gửi lại email xác minh để chống dò mật khẩu và tạo tài khoản hàng loạt; tạo buổi cần email đã xác minh (chống nhiều tài khoản đốt trần chi phí). |
| NFR-16 | (Giai đoạn sau) Sandbox chạy code tách khỏi máy chủ ứng dụng: không mạng, filesystem chỉ đọc ngoài `/tmp`, không root, giới hạn CPU/RAM/thời gian, hủy sau mỗi lần chạy. |
| NFR-17 | Test không gọi AI thật (`FakeAiService`). |

### 8.4 Nghị định 13/2023/NĐ-CP

| Mã | Yêu cầu |
|---|---|
| NFR-18 | Xin đồng ý rõ ràng trước khi xử lý dữ liệu luyện tập; lưu thời điểm đồng ý. Không có đồng ý → không gọi AI với dữ liệu của người đó. |
| NFR-19 | Thông báo đồng ý nói rõ: câu trả lời, JD được gửi tới nhà cung cấp AI (Anthropic) đặt ở nước ngoài để tạo câu hỏi và chấm; mục đích; thời hạn giữ 180 ngày; cách xóa. |
| NFR-20 | Xóa thật (DELETE khỏi DB, không chỉ ẩn) khi người dùng xóa buổi, xóa toàn bộ, xóa tài khoản, hoặc quá 180 ngày. `ai_usage` còn lại không chứa nội dung, giữ tối đa 12 tháng, ẩn danh khi tài khoản bị xóa. |
| NFR-20a | Chỉ phục vụ người từ 16 tuổi (xác nhận khi đăng ký), để không phát sinh yêu cầu đồng ý của cha mẹ với dữ liệu trẻ em. |
| NFR-21 | (Giai đoạn giọng nói) Không lưu audio lâu dài: audio chỉ xử lý trong bộ nhớ/tạm trong lúc chuyển thành chữ rồi bỏ. |
| NFR-22 | Log ứng dụng không chứa nội dung câu trả lời, câu hỏi AI, JD, mật khẩu, token. |

### 8.5 Vận hành

| Mã | Yêu cầu |
|---|---|
| NFR-23 | Chạy trên một máy chủ nhỏ: một tiến trình backend, PostgreSQL; không bắt buộc Redis/LiveKit ở bản đầu. Job định kỳ (chuyển `ABANDONED`, xóa 180 ngày) chạy trong backend. Sandbox (giai đoạn sau) chạy tách riêng. |
| NFR-24 | Sao lưu PostgreSQL hằng ngày; bản sao lưu cũng tuân thủ thời hạn xóa (bản sao lưu cũ hết hạn trong thời gian hợp lý). |
| NFR-25 | Hỗ trợ bản mới của Chrome, Edge, Firefox, Safari trên máy tính; điện thoại dùng được ở chế độ chữ. |

## 9. Việc kéo theo

1. **Cập nhật `specs/buoi-luyen-chu/spec.md`** — **đã làm** (spec FR-07 stream, duyệt 2026-12-15; code xong 2026-12-16: PR A, PR B,
   PR C nhánh `feat/fr07-c-giao-dien`; giao thức chọn: dòng đầu `ACTION: …` rồi chữ thuần, mục Q1 của spec):
   - `POST /practice-sessions/:id/answers` từ "trả trọn lượt AI" sang stream (mục 7); lượt đầu cũng stream.
   - `nextTurn` hiện trả JSON `{ action, text }` một lần — không stream được nguyên dạng. Cần cách cho biết `action` mà vẫn stream `text`
     (ví dụ quyết định action trước hoặc tách theo sự kiện); chọn ở spec.
   - Một biến `AI_MODEL` → hai biến (lượt hỏi, lượt chấm); bảng đơn giá theo mô hình.
   - Điền các con số đã chốt (3 buổi/ngày, 180 ngày, 20 USD) và đánh dấu câu hỏi mở 2–5 của spec là đã chốt.
   - Đổi vai trò ghi trong spec từ `CANDIDATE` sang `JOB_SEEKER` sau khi đổi tên.
   - Thêm chỉ tiêu và cách đo NFR-01/NFR-03 vào tiêu chí nghiệm thu.
2. **Spec dọn dẹp** (sau tính năng 1):
   - Đổi `CANDIDATE` → `JOB_SEEKER` (`backend/src/auth/role.ts`, `auth.service.ts`, test); JWT cũ mang `CANDIDATE` sẽ bị từ chối → người dùng đăng nhập lại.
   - Bỏ `INTERVIEWER`; chuyển `ADMIN` sang cột `users.role`, bỏ `resolveRole` theo membership.
   - Xóa bảng/enum hướng doanh nghiệp (mục 6); seed mới (không còn "Công ty Demo"); bỏ `users.totp_secret` nếu không làm 2FA.
   - Job xóa dữ liệu quá 180 ngày (FR-15).
3. `GET /health` (@Public) đang trả số người dùng (`backend/src/health.controller.ts`) — nên bỏ trường này.
4. Hạ tầng: Redis và LiveKit trong `infra/docker-compose.yml` chưa dùng; quyết định giữ LiveKit khi viết spec giọng nói.
5. Viết `specs/tien-bo/spec.md` cho FR-17, FR-18.
7. `.env.example` hiện chỉ có `AI_API_KEY` (không có `AI_MODEL` như spec nháp ghi): thêm `AI_MODEL_TURN`, `AI_MODEL_FEEDBACK`, `AI_MONTHLY_BUDGET_USD`, `DAILY_SESSION_LIMIT`, `ADMIN_ALERT_EMAIL`. Đã có sẵn `SMTP_HOST/USER/PASS` cho email (câu hỏi 12).
6. `docs/srs-review.md` mục 4 (MoSCoW theo hướng doanh nghiệp) không còn áp dụng; SRS này thay thế.

## 10. Câu hỏi mở

Đã chốt ngày 2026-12-11 (theo đề xuất):
1. Buổi đã xóa **vẫn tính** vào hạn mức ngày (FR-05).
2. Chạm trần giữa buổi: buổi dở **vẫn được chấm**, cho phép đúng 1 lời gọi chấm (FR-06, NFR-07).
3. Đơn giá hai mô hình: đã có (NFR-09).
4. **Có** xóa tài khoản; `ai_usage` giữ ẩn danh (FR-22).
5. `ai_usage` giữ **12 tháng** (FR-15, NFR-20).
8. Chỉ người **từ 16 tuổi**, xác nhận khi đăng ký (FR-01a, NFR-20a).
9. **Có** xác minh email trước khi tạo buổi (FR-01b).
10. Giao diện **chỉ tiếng Việt**; nội dung buổi vi/en.
11. **Có** cảnh báo email cho quản trị ở **80%** trần (FR-23).

Còn mở:
6. Có cần lập hồ sơ đánh giá tác động chuyển dữ liệu cá nhân ra nước ngoài theo Nghị định 13 cho dự án cá nhân quy mô nhỏ không; ai duyệt nội dung thông báo đồng ý? (Câu hỏi pháp lý: hỏi người có chuyên môn trước khi có người dùng thật.)
7. Máy chủ đặt ở đâu (trong nước hay nước ngoài)? Ảnh hưởng Nghị định 13 và độ trễ tới nhà cung cấp AI.
12. **Mới (kéo theo câu 9, 11):** gửi email bằng dịch vụ nào (SMTP của nhà cung cấp email, hay dịch vụ gửi email giao dịch)? `.env.example` đã có `SMTP_*`, nên chỉ cần chọn nhà cung cấp SMTP. Đây là phụ thuộc mới: cần khóa API và cân nhắc dữ liệu email người dùng đi qua bên thứ ba.
