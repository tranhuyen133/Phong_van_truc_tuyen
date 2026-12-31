# FR-45 ADMIN quản lý đề vòng code (màn 30, 31)

Trạng thái: **Đã duyệt** qua `docs/srs-v2-bo-sung.md` FR-45 (người dùng: "Duyệt theo đề xuất", 2026-12-16).
Spec chỉ cụ thể hóa. Chỗ mình tự chốt ghi **[mình chốt]**.

## Mục tiêu
Quản trị viên thêm, sửa, bật/tắt đề vòng code trên giao diện thay vì sửa `prisma/de-mau.json` và chạy seed. Đề chỉ bật
được khi đáp án mẫu đã chạy qua hết test case, để người tìm việc không gặp đề sai đáp án.

Ví dụ đời thường: thầy giáo ra đề thi. Trước khi phát đề, thầy tự làm bài bằng đáp án của mình; đáp án không khớp barem
thì chưa phát. Đề đang có học sinh làm dở thì không sửa nội dung (sửa giữa giờ là bất công), nhưng thu lại được.

## Khái niệm
- **Đáp án mẫu (reference)**: code lời giải của quản trị viên, mỗi ngôn ngữ một bản. Chỉ ADMIN thấy (từ 2026-12-30 thêm một ngoại lệ:
  người luyện thấy bản đúng ngôn ngữ mình dùng ở nhận xét buổi code **đã xong**, xem `specs/goc-luyen-tap`); ngoài ra không trả cho
  người tìm việc.
- **Đã kiểm (verified)**: lần "Chạy thử đáp án" gần nhất cho thấy mọi ngôn ngữ của đề đều qua mọi test, và nội dung chưa
  đổi từ đó. Sửa nội dung, test hay đáp án → mất trạng thái đã kiểm.
- **Đề đang được dùng**: có buổi `IN_PROGRESS` dùng đề này, bắt đầu chưa quá 24 giờ (quá 24 giờ coi là bỏ dở, như FR-07).

## Bối cảnh (code hiện có)
- Bảng `questions` (`title`, `body_md`, `type`, `difficulty`, `tags`, `solution_md`, `track_slugs`, `levels`, `active`,
  `created_at`), `question_templates` (code khởi đầu theo ngôn ngữ), `test_cases` (`input`, `expected_output`, `is_hidden`,
  `sort_order`). Đã có `active`. Chưa có đáp án mẫu trong DB (chỉ có trong `de-mau.json`), chưa có `updated_at`.
- Chọn đề: `pickQuestion` lấy ngẫu nhiên đề `active` khớp vị trí, cấp độ, ngôn ngữ.
- Runner (`CodeRunner`): Python, JavaScript; tối đa 20 input mỗi lần, code ≤ 20.000 ký tự, input ≤ 64 KB.
- Người tìm việc thấy `body_md` dạng chữ thường giữ xuống dòng (`whitespace-pre-wrap`), không dựng Markdown.
- Seed `seedCodeProblems` **xóa test và mẫu rồi ghi lại** mỗi lần chạy → sẽ xóa chỉnh sửa của quản trị.

## Phạm vi
Có:
- API quản trị đề, test case, code khởi đầu, đáp án mẫu; chạy thử đáp án; bật/tắt.
- Trang `/quan-tri/de` (danh sách, lọc loại và độ khó) và `/quan-tri/de/moi`, `/quan-tri/de/[id]` (soạn đề).
- Seed chỉ tạo đề khi chưa có, và thêm đáp án mẫu cho 12 đề sẵn có.

Không:
- Xóa hẳn đề (chỉ tắt), nhập từ file, "số lần dùng / tỷ lệ đúng" theo tổ chức, gợi ý 3 mức (màn 31) — hướng cũ hoặc chưa
  có trong SRS v2.
- Ngôn ngữ ngoài Python/JavaScript (runner chưa có).
- Dựng Markdown thành HTML. **[mình chốt]** "Xem trước" hiện đúng như người tìm việc thấy (chữ giữ xuống dòng). Dựng
  Markdown cần thư viện mới; để sau, khi đó đổi cả màn người tìm việc.

## Backend
Mọi route `@Roles('ADMIN')`; người khác 403; chưa đăng nhập 401.

| Phương thức | Đường dẫn | Việc |
|---|---|---|
| GET | `/admin/questions?type=&difficulty=` | Danh sách: tiêu đề, loại, độ khó, thẻ, vị trí, cấp độ, ngôn ngữ, số test công khai/ẩn, số buổi đã dùng, `active`, `verifiedAt`, `updatedAt`, `inUse` |
| GET | `/admin/questions/:id` | Toàn bộ đề, gồm test ẩn và đáp án mẫu |
| POST | `/admin/questions` | Tạo đề (luôn tắt, chưa kiểm) |
| PUT | `/admin/questions/:id` | Thay toàn bộ nội dung. Đề đang được dùng → 409. Xóa trạng thái đã kiểm |
| PATCH | `/admin/questions/:id/active` | `{ active }`. Bật khi chưa kiểm → 400. Tắt luôn được, kể cả đề đang dùng |
| POST | `/admin/questions/:id/verify` | Chạy đáp án mẫu từng ngôn ngữ qua mọi test; qua hết → đặt `verifiedAt`. Trả kết quả từng test |

Nội dung đề (POST/PUT), **[mình chốt]** giới hạn:
- `title` 1–200; `bodyMd` 1–20.000; `type`, `difficulty` theo enum; `tags` ≤ 10 thẻ, mỗi thẻ ≤ 40; `solutionMd` ≤ 5.000 (tùy chọn).
- `trackSlugs` ≥ 1 (slug vị trí phải có trong `interview_tracks`, nếu không → 400); `levels` ≥ 1 trong 5 cấp.
- `languages`: 1–2 phần tử, mỗi phần tử `{ language: python|javascript, starterCode ≤ 20.000, referenceCode 1–20.000 }`,
  không trùng ngôn ngữ.
- `tests`: 1–20 (giới hạn runner), ít nhất 1 công khai; `input` ≤ 10.000, `expectedOutput` 1–10.000. Thứ tự lưu đúng thứ tự gửi.

Quy tắc:
- Chạy thử đáp án: dùng runner có sẵn, không gọi AI. Runner lỗi → 503 như vòng code. So kết quả bằng `testStatus` (cùng
  luật với người tìm việc). Đặt `verifiedAt` chỉ khi nội dung không đổi trong lúc chạy (so `updatedAt` trước và sau).
- Buổi cũ vẫn xem lại được: tắt đề không đụng buổi; sửa đề chỉ làm được khi không có buổi đang làm. Kết quả chấm đã lưu
  trong `code_runs` giữ nguyên. **[mình chốt]** Xem lại buổi cũ hiện nội dung đề hiện tại (chưa lưu bản theo từng buổi).
- Nhật ký FR-46: `QUESTION_CREATE` khi tạo; `QUESTION_UPDATE` khi sửa nội dung, bật/tắt, và khi chạy thử thành công
  (đổi trạng thái đã kiểm). Không ghi nội dung đề.
- Migration (thêm, không xóa): bảng `question_references (question_id, language, code)`; cột
  `questions.updated_at timestamptz not null default now()`, `questions.verified_at timestamptz null`. 12 đề cũ giữ
  `active`, `verified_at` null (đang bật vẫn bật; muốn tắt rồi bật lại thì phải chạy thử).
- **[mình chốt]** `updated_at` chỉ đổi khi sửa nội dung (đặt tay, không đổi khi bật/tắt).
- Seed: đề đã có (theo tiêu đề) thì không ghi đè; chỉ thêm đáp án mẫu còn thiếu (lấy từ `reference` trong `de-mau.json`).
  Ghi trong `docs/deploy.md`.

## Frontend
- Thanh bên quản trị thêm "Đề vòng code" (`/quan-tri/de`), **[mình chốt]** không thêm vào thanh dưới điện thoại (đã đủ
  5 mục); trên điện thoại vào từ liên kết ở trang "Cấu hình vị trí".
- `/quan-tri/de`: bảng (tiêu đề, loại, độ khó, vị trí/cấp độ, số test, số buổi, trạng thái: Đang bật / Đang tắt / Chưa kiểm),
  lọc "Loại" và "Độ khó", nút "Thêm đề". Điện thoại: mỗi dòng một khối, không cuộn ngang.
- Trang soạn đề (theo bố cục màn 31): thông tin (tiêu đề, loại, độ khó, thẻ, vị trí, cấp độ); nội dung với hai tab "Soạn" /
  "Xem trước"; mỗi ngôn ngữ một khối (code khởi đầu, đáp án mẫu — ghi "Người tìm việc không thấy phần này"); bảng test
  (input, output mong đợi, ẩn, xóa dòng, thêm dòng); nút "Lưu", "Chạy thử đáp án", "Bật đề"/"Tắt đề".
  - "Bật đề" khóa kèm lý do khi chưa kiểm; "Chạy thử đáp án" khóa khi có thay đổi chưa lưu (chạy theo bản đã lưu).
  - Đề đang được dùng: hiện cảnh báo, ô nội dung chỉ đọc, vẫn tắt được.
  - Kết quả chạy thử: từng ngôn ngữ "x/y test qua", test lỗi hiện input, mong đợi, output thực tế.
- Lỗi 400/409/503 hiện đúng thông báo server. Playwright chụp 1366/390.

## Giới hạn
- Không có lịch sử phiên bản đề; buổi cũ xem lại thấy nội dung đề hiện tại.
- Không dựng Markdown (xem Phạm vi).
- Mỗi lần chạy thử tốn một lượt runner cho mỗi ngôn ngữ (không tốn tiền AI).

## Tiêu chí nghiệm thu
- [x] E2e: mọi route `/admin/questions*` — ADMIN được; JOB_SEEKER 403; không token 401.
- [x] E2e: tạo đề → tắt, chưa kiểm; bật → 400; chạy thử với runner giả cho đúng → `verifiedAt` có; bật → 200; buổi mới bốc được đề.
- [x] E2e: chạy thử có test sai → không kiểm, trả input/mong đợi/thực tế của test sai; sửa nội dung sau khi kiểm → mất kiểm.
- [x] E2e: đề có buổi đang làm → PUT 409; PATCH tắt vẫn 200; buổi đang làm vẫn chạy/nộp được; buổi cũ xem lại được.
- [x] E2e: tắt đề → `pickQuestion` không bốc đề đó.
- [x] E2e: validate (0 test, không test công khai, 21 test, trùng ngôn ngữ, slug vị trí lạ, cấp độ lạ) → 400.
- [x] E2e: người tìm việc không bao giờ nhận đáp án mẫu (`GET /practice-sessions/:id/problem` không chứa đáp án mẫu).
- [x] E2e: nhật ký FR-46 ghi đúng loại cho tạo, sửa, bật/tắt, chạy thử thành công; không ghi khi lỗi.
- [x] Seed chạy lại không ghi đè đề đã sửa; đề sẵn có có đáp án mẫu.
- [x] Unit frontend: lọc, nút "Bật đề" khóa kèm lý do, tab xem trước, thêm/xóa test, hiện kết quả chạy thử và lỗi server.
- [x] Không gọi AI thật; e2e dùng runner giả.
