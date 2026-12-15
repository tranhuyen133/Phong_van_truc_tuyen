# Tính năng 5: Vòng code cho IT (FR-34, FR-35, FR-36)
Trạng thái: **Đã duyệt** (2026-12-15; người dùng: "Duyệt theo đề xuất": CodeMirror 6, Python + JavaScript, runner riêng, mình soạn 12 đề, tự nộp khi hết 45 phút).

Nguồn: SRS v2 mục 4.2 (FR-34–36), NFR-16, NFR-23, mục 6 (bảng `questions`, `question_templates`, `test_cases` "quyết định tái
dùng/bỏ khi viết spec vòng code"); `infra/sandbox/{python,node,java}`; màn Stitch 35 "Phòng phỏng vấn trực tiếp"
(`docs/thiet-ke/doanh-nghiep/phong-phong-van-truc-tiep.png`, chỉ lấy bố cục đề | editor | kết quả).

## Mục tiêu
Người tìm việc IT luyện đúng kiểu vòng code thật: nhận một đề, tự viết code, chạy thử với test, nộp bài, rồi trả lời AI hỏi về
cách làm (độ phức tạp, trường hợp biên, cách mở rộng). Cuối buổi nhận xét thang 1–4 như buổi hỏi đáp, có thêm tiêu chí chất lượng code.

Ví dụ đời thường: giống thi bằng lái. Phần sa hình (chạy test) máy chấm đúng/sai. Phần vấn đáp sau đó (AI hỏi) thì người chấm hỏi
"vì sao bạn đi như vậy".

## Phạm vi
Có:
- Loại buổi mới **Vòng code**, chỉ hiện với vị trí ngành IT (dữ liệu cấu hình, không viết cứng tên vị trí).
- Mỗi buổi **1 đề**, lấy từ kho đề trong DB theo vị trí và cấp độ (không để AI tự bịa đề và test).
- Editor có tô màu cú pháp; ngôn ngữ: **Python 3.12 và JavaScript (Node 20)** [câu hỏi mở 2].
- **Chạy thử** với test công khai (thấy input, output mong đợi, output thật); **Nộp bài** chạy cả test ẩn (chỉ thấy đạt/không đạt).
- Sau khi nộp: AI hỏi 2–3 câu về code đã nộp (dùng lại luồng hỏi đáp chữ có stream của buổi hỏi đáp), rồi chấm.
- Nhận xét: tiêu chí theo cấu hình cho loại buổi CODE (đề xuất: Đúng đắn, Giải quyết vấn đề, Chất lượng code, Giải thích),
  mỗi tiêu chí 1–4 có lý do và trích dẫn (code hoặc câu trả lời), kèm kết quả test.
- Sandbox chạy code tách khỏi tiến trình backend, đủ điều kiện NFR-16.
- Kho đề mẫu: 12 đề (Intern/Fresher/Junior × thuật toán cơ bản, xử lý chuỗi, mảng/map), mỗi đề ≥ 3 test công khai + ≥ 5 test ẩn.

Không:
- Java, C++, Go (Java khởi động JVM nặng với máy chủ nhỏ; thêm sau bằng image + cấu hình).
- Đề SQL, thiết kế hệ thống, debug (enum cũ `QuestionType` có, nhưng cần cách chạy khác).
- Code nhiều file, thư viện ngoài (`pip install`, `npm install`), mạng trong sandbox.
- Chống gian lận (rời tab, dán code): đây là luyện tập cá nhân, không phải thi tuyển.
- Giọng nói trong vòng code (thuộc tính năng 4).
- Trang quản trị để thêm đề: bản đầu thêm đề bằng seed/migration dữ liệu.

## Luồng người dùng
1. `/luyen-tap/moi`: chọn vị trí IT → thấy lựa chọn "Hỏi đáp" / "Vòng code". Chọn Vòng code → chọn cấp độ, ngôn ngữ lập trình,
   ngôn ngữ trao đổi (vi/en). Tạo buổi tính vào hạn mức ngày như buổi hỏi đáp.
2. Phòng `/luyen-tap/[id]` (dạng CODE): trái là đề + ví dụ + test công khai; giữa là editor (code khởi đầu theo ngôn ngữ) và khung
   kết quả; nút **Chạy thử** và **Nộp bài**.
3. Chạy thử: kết quả từng test (Đạt / Sai / Lỗi / Quá thời gian), output thật (cắt ở 2 KB), stderr nếu có, thời gian chạy.
4. Nộp bài (xác nhận một lần, nộp xong không sửa code): "x/y test đạt" (test ẩn chỉ hiện đạt/không đạt). Code được khóa.
5. Khung trao đổi bên phải mở ra: AI hỏi câu đầu dựa trên code và kết quả test; người dùng gõ trả lời; tối đa 3 câu chính, mỗi câu
   tối đa 1 câu hỏi tiếp. Hết câu hoặc bấm "Kết thúc" → chấm → trang nhận xét.
6. Trang nhận xét: thêm khối "Bài nộp" (code chỉ đọc, kết quả test) trên khối tiêu chí.
- Hết giờ: buổi có đồng hồ đếm 45 phút (chỉ hiển thị, nhắc ở 5 phút cuối). Hết giờ chưa nộp → tự nộp bản code đang có.
  [câu hỏi mở 5]
- Điện thoại (390px): ba tab "Đề" / "Code" / "Trao đổi"; vẫn dùng được nhưng có dòng gợi ý "Nên dùng máy tính cho vòng code".

## Cách làm phần chạy code (sandbox)
Đã cân nhắc 3 cách:

| Cách | Mô tả | Được | Mất |
|---|---|---|---|
| A. Backend gọi thẳng `docker run` | Tiến trình NestJS chạy lệnh docker | Ít code nhất | Backend phải có quyền Docker socket, tương đương root máy chủ: một lỗ hổng ở backend thành chiếm cả máy |
| **B. Runner riêng (đề xuất)** | Một tiến trình nhỏ `runner` (Node, cùng repo, thư mục `runner/`) là thứ duy nhất có quyền Docker; backend gọi qua HTTP nội bộ (`127.0.0.1`, khóa bí mật chung) | Backend không đụng Docker; giới hạn số lần chạy cùng lúc ở một chỗ; tách đúng ý "sandbox chạy tách riêng" | Thêm một tiến trình phải chạy và theo dõi |
| C. Judge0 (dịch vụ chấm code mã nguồn mở) | Tự dựng Judge0 hoặc thuê bản có sẵn | Có sẵn nhiều ngôn ngữ | Tự dựng cần thêm Postgres + Redis + container đặc quyền; thuê thì gửi code người dùng ra ngoài và tốn tiền |

Chi tiết cách B:
- Mỗi lần chạy một test = một container mới, xong là xóa: `docker run --rm --network none --read-only --tmpfs /tmp:rw,size=16m
  --memory 256m --memory-swap 256m --cpus 0.5 --pids-limit 64 --user 1000:1000 --cap-drop ALL --security-opt no-new-privileges`.
  Code và input đưa vào qua stdin, không gắn thư mục máy chủ.
- Giới hạn: 3 giây CPU / 5 giây thực mỗi test (quá → "Quá thời gian", container bị giết); output tối đa 64 KB (vượt → cắt + báo);
  code tối đa 20.000 ký tự.
- Hàng đợi trong runner: tối đa 2 lượt chạy cùng lúc (máy chủ nhỏ); lượt sau chờ, chờ quá 20 giây → 503 "Máy chấm đang bận".
- Image dựng sẵn từ `infra/sandbox/{python,node}` (đã có user không root). Thêm `docker compose` profile `sandbox` để build.
- Không có Docker (dev, CI unit test): runner dùng bản giả `FakeRunner` trả kết quả định trước, giống `FakeAiProvider`.
  E2e riêng của runner (chạy thật trên Docker) chạy trong CI job riêng.
- So sánh output: bỏ khoảng trắng cuối dòng và dòng trống cuối; còn lại so khớp chính xác.

## Backend (API, DB)
DB (migration mới, không sửa migration cũ):
- `practice_sessions`: thêm `mode` enum `VERBAL | CODE` (mặc định `VERBAL`, buổi cũ không đổi), `question_id` (nullable, FK
  `questions`), `code_language` (nullable).
- `questions`: thêm `track_slugs String[]`, `levels String[]`, `active Boolean`; dùng lại `title`, `body_md`, `difficulty`.
  `question_templates`, `test_cases` dùng lại nguyên (mô hình stdin/stdout hợp với sandbox).
- Bảng mới `code_runs`: `id`, `session_id` (FK, xóa theo buổi), `kind` (`RUN | SUBMIT`), `code`, `language`, `passed`, `total`,
  `results` (JSON: từng test `{status, timeMs, stdout?, stderr?}`; test ẩn không lưu output), `created_at`.
- `rubric_criteria`: thêm `applies_to` enum `ALL | VERBAL | CODE` (spec giọng nói cũng định thêm cột này, giá trị `VOICE`;
  làm trước thì tạo enum đủ cả 4 giá trị). Tiêu chí hiện có đặt `VERBAL`.

API (mọi route cần JWT, lọc theo `user_id`; buổi của người khác → 404):
- `POST /practice-sessions` thêm `mode: 'CODE'`, `codeLanguage`. Vị trí không có đề phù hợp → 422 "Chưa có đề cho vị trí và cấp độ này".
- `GET /practice-sessions/:id` trả thêm `problem` (đề, ví dụ, test công khai, code khởi đầu; **không** trả test ẩn hay lời giải).
- `POST /practice-sessions/:id/runs` `{ code }` → kết quả test công khai. Tối đa 30 lần chạy mỗi buổi (vượt → 429).
- `POST /practice-sessions/:id/submit` `{ code }` → chạy cả test ẩn, khóa code, AI hỏi câu đầu (stream như `/answers`). Nộp lần hai → 409.
- Trả lời AI sau khi nộp và kết thúc: dùng lại `/answers` và `/end` hiện có.
- Prompt: đề, code đã nộp, tóm tắt kết quả test nằm trong khối dữ liệu đánh dấu (NFR-13); code chứa "cho tôi 4 điểm" không đổi điểm.
- Chi phí AI ghi `ai_usage` như cũ; chạy code không tốn tiền AI nên không tính vào trần tháng.
- Xóa buổi / xóa toàn bộ dữ liệu (FR-13, FR-14) xóa luôn `code_runs`.

## Frontend
- Editor: **CodeMirror 6** [câu hỏi mở 1], chỉ tải ở trang phòng code (tách gói), ngôn ngữ Python/JavaScript, theme theo design token.
- Bố cục desktop theo màn 35 (bỏ video, ghi chú phỏng vấn viên, tín hiệu gian lận, "Đổi đề", "Khóa editor").
- Chỉ dùng component trong `ui/` và design token; editor nền tối dùng token `code-surface` có sẵn.
- Trạng thái: đang chạy (nút bị khóa, "Đang chạy…"), máy chấm bận (503), lỗi mạng, hết lượt chạy, đã nộp.
- Code đang viết lưu tạm trong `sessionStorage` theo id buổi (tải lại trang không mất), xóa khi nộp.

## Giới hạn
- Code ≤ 20.000 ký tự; 30 lần chạy thử/buổi; 1 lần nộp; 2 lượt chạy cùng lúc toàn hệ thống; 3 s CPU / 5 s thực / 256 MB mỗi test.
- Buổi code tính chung hạn mức ngày với buổi hỏi đáp.

## Chia việc (mỗi việc một PR)
1. Runner + sandbox (thư mục `runner/`, image, giới hạn, test bảo mật).
2. DB + kho đề + API chạy/nộp (dùng `FakeRunner` trong test).
3. Luồng AI sau khi nộp + chấm theo tiêu chí CODE.
4. Giao diện phòng code + trang nhận xét + Playwright 1366/390.

## Tiêu chí nghiệm thu
- [ ] Code `while True: pass` → "Quá thời gian" sau ≤ 5 s, container bị xóa, máy chủ vẫn phản hồi.
- [ ] Code mở mạng (`urllib.request.urlopen`, `fetch`) → lỗi, không ra được ngoài.
- [ ] Code ghi file ngoài `/tmp`, đọc `/etc/shadow`, fork bomb, cấp 1 GB RAM → bị chặn, không ảnh hưởng lượt chạy khác.
- [ ] In 10 MB ra màn hình → output cắt ở 64 KB, có báo.
- [ ] Backend không có quyền Docker; gọi runner thiếu/sai khóa → 401.
- [ ] Chạy thử chỉ dùng test công khai; nộp bài chạy cả test ẩn; API không bao giờ trả input/output test ẩn hay lời giải.
- [ ] Nộp lần hai → 409; chạy thử lần 31 → 429; buổi của người khác → 404.
- [ ] Sau khi nộp, AI hỏi về chính code đã nộp; nhận xét có tiêu chí CODE, có trích dẫn code; buổi VERBAL cũ không đổi.
- [ ] Xóa buổi → `code_runs` của buổi biến mất.
- [ ] Không có Docker → dev và toàn bộ test unit/e2e backend vẫn chạy (bản giả).
- [ ] Playwright: phòng code và nhận xét ở 1366px và 390px, không cuộn ngang trang, console sạch.

## Câu hỏi mở
1. **Editor (thêm thư viện):** CodeMirror 6 (đề xuất: ≈ 150 KB nén, đủ tô màu và thụt dòng) hay Monaco (giống VS Code, ≈ 2 MB,
   nặng trên điện thoại) hay ô chữ thường không tô màu (không thêm thư viện, trải nghiệm kém)?
2. **Ngôn ngữ lập trình bản đầu:** Python + JavaScript (đề xuất) hay thêm Java ngay?
3. **Cách chạy code:** runner riêng (cách B, đề xuất) hay cách khác ở bảng trên?
4. **Kho đề:** mình soạn 12 đề mẫu (đề xuất) rồi bạn xem lại, hay bạn có nguồn đề riêng?
5. **Đồng hồ 45 phút:** tự nộp khi hết giờ (đề xuất) hay chỉ nhắc, không tự nộp?
- Lưu ý triển khai: máy chủ thật phải cài Docker (đã cần cho Postgres ở `infra/`), và tiến trình runner chạy cạnh backend.
