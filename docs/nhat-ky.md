# Nhật ký công việc

Mỗi task: ngày, việc đã làm, file đã sửa, kết quả test.

## 2026-12-11
- Thêm SRS: `docs/srs.docx`, `docs/srs.md`, `docs/images/`; nhận xét ở `docs/srs-review.md`.
- Viết lại `CLAUDE.md` theo hướng mới: luyện phỏng vấn với AI cho người tìm việc.
- Test: không chạy (chỉ sửa tài liệu).
- Gỡ `backend/tsconfig.build.tsbuildinfo` khỏi git, thêm `*.tsbuildinfo` vào `.gitignore` (file build tự sinh).
- Dựng harness: `.claude/settings.json` (quyền, chặn đọc .env, hook), `.claude/hooks/check-after-edit.sh`,
  3 subagent (`spec-writer`, `reviewer`, `tester`), 7 lệnh tắt, cập nhật CI.
  Thêm script `typecheck` cho backend và frontend (trước đó `pnpm typecheck` bị lỗi vì thiếu script).
  Test: lint qua, typecheck qua, 10/10 test qua. Hook đã thử bằng dữ liệu giả: bắt được lỗi kiểu và test đỏ.
- Push nhánh `feat/t06-auth` lên GitHub.
- Viết `docs/lo-trinh.md` (7 tính năng theo thứ tự) và spec nháp `specs/buoi-luyen-chu/spec.md`. Chờ duyệt, chưa code.
- Chốt: bản đầu cho dân IT. Ghi vào CLAUDE.md và câu hỏi mở số 1 của spec.
- Viết `docs/srs-v2.md` (subagent `spec-writer`, Nháp): 25 FR bản đầu + 7 FR giai đoạn sau, 26 NFR.
  Đã chốt: lượt AI stream, P95 tới chữ đầu tiên < 1,5 giây; Claude Haiku 5.5 hỏi, Sonnet 5.5 chấm (≈ 0,031 USD/buổi);
  trần 20 USD/tháng; 3 buổi/ngày; giữ 180 ngày; `JOB_SEEKER`; từ 16 tuổi; xác minh email; xóa tài khoản.
  Còn mở: pháp lý Nghị định 13, vị trí máy chủ, nhà cung cấp SMTP.
- Rút hệ thống thiết kế từ Stitch (51 màn hình) vào `docs/he-thong-thiet-ke.md`; chốt 10 quy tắc thống nhất (L1–L10);
  ghi 5 chỗ nội dung thiết kế lệch SRS (thang /100, hạn mức theo tháng…). Ảnh tự chụp từ HTML Stitch,
  giữ 14 ảnh bản đầu trong `docs/thiet-ke/`.
- `CLAUDE.md`: thêm mục "Giao diện"; đổi lệnh `/ship` → `/dong-goi` (trùng lệnh có sẵn của Claude Code sẽ push).
  `.claude/settings.json`: chặn đọc từng file `.env.*` cụ thể để đọc được `.env.example`.
  Test: typecheck qua, lint qua, 10/10 test qua (chỉ sửa tài liệu và cấu hình).
- So sánh nhà cung cấp giọng nói (STT/TTS streaming) và chốt chiến lược chi phí trong `docs/srs-v2.md`:
  bản đầu chỉ trả tiền Claude, giữ Sonnet 5.5 chấm, Anthropic nạp trước và tắt tự nạp (NFR-09a);
  giai đoạn giọng nói thử phương án B (ElevenLabs STT + Google Chirp 3 HD TTS, ≈ 0,16 USD/buổi 20 phút),
  dự phòng A (Google cả hai, ≈ 0,28 USD). Test: typecheck qua, lint qua, 10/10 test qua (chỉ sửa tài liệu).
- Đối chiếu lại Stitch qua MCP (`list_screens`, `download_file`): vẫn 51 màn, không mới/đổi/xóa; token không đổi.
  34 màn lớn so từng byte: giống hệt; 16 màn nhỏ không so byte được (MCP trả thẳng vào hội thoại), màn 22 vượt giới hạn 16 MB.
  14 ảnh bản đầu chụp lại trùng khít từng điểm ảnh, không thay ảnh. Ghi chú vào `docs/he-thong-thiet-ke.md`.

## 2026-12-12
- Giao diện tài khoản (`specs/giao-dien-tai-khoan/`, plan T2–T4): tiếp nối phần nền T1 và các test đỏ có sẵn.
  Thêm component `Logo`, `Card`, `Badge`, `StatusIcon`, `PasswordStrength`, `Dialog`, `Skeleton`; khung `AuthSplitLayout`,
  `AuthStatusLayout`, `AppShell`; 6 màn `/dang-nhap`, `/dang-ky`, `/xac-thuc-email`, `/quen-mat-khau`, `/dat-lai-mat-khau`, `/tai-khoan`;
  `/` chuyển về `/dang-nhap`. `TRANG_SAU_DANG_NHAP` tạm là `/tai-khoan`.
  Sửa: icon Material Symbols trước đây luôn 24px (CSS của Google thắng lớp Tailwind) nên icon giờ bọc 2 lớp để lấy cỡ token;
  bỏ cỡ chữ tùy ý `text-[18px]`, `text-[20px]` trong `ui/`.
  Test: frontend 70/70, backend 10/10, typecheck qua, lint qua, `next build` qua.
  Kiểm tra trong trình duyệt (API giả): đăng nhập sai/đúng, vào `/tai-khoan`, hộp xóa tài khoản (Esc đóng, focus trả về nút),
  1366px và 390px không cuộn ngang, console không lỗi.
  Khác Stitch (cố ý, theo D1–D31): bỏ nút Google/GitHub, bỏ bước chọn vai trò, thêm ô 16 tuổi, ô logo vàng, nút chính không viền,
  thẻ không bóng, panel trái đổi câu chữ sang luyện phỏng vấn AI (nháp, chờ duyệt Q1), thanh bên chỉ có menu người tìm việc
  (3 mục chưa có trang thì khóa), tài khoản bỏ 2FA/phiên/liên kết/ảnh đại diện. Test có sẵn yêu cầu đưa email lên URL
  `/xac-thuc-email?email=` và chuyển `/dang-nhap` không kèm `?next`, khác spec; giữ theo test, ghi lại để bàn.
  Chưa làm: T5 (test quét token, Playwright chụp so ảnh), T6 (tài liệu); backend còn thiếu API xác thực email, quên/đặt lại
  mật khẩu, xóa tài khoản/dữ liệu (các nút này hiện báo "Tính năng này đang được hoàn thiện").
- T5 giao diện tài khoản: cài `@playwright/test` (đã được đồng ý) + Chromium; script `pnpm --filter frontend test:e2e`.
  - `src/test/quy-uoc.spec.ts`: quét mã nguồn, không mã màu, không `text-[`/`bg-[`/`border-[`, không màu/cỡ chữ gốc Tailwind,
    chỉ `lib/api.ts` gọi `fetch`; kiểm tra đủ token trong `globals.css`.
  - `e2e/tai-khoan.e2e.ts`: 8 kịch bản × 2 cỡ (1366px, 390px), API giả bằng `page.route`; kiểm tra không cuộn ngang, console sạch,
    390px ẩn panel giới thiệu và nút Đăng nhập nằm trong 884px đầu, `/tai-khoan` 390px không có thanh bên, thanh trên 56px.
    Chụp 13 trạng thái mỗi cỡ vào `frontend/e2e/anh/` (không commit); `node e2e/so-sanh.mjs` ghép cạnh ảnh Stitch.
  - **Playwright bắt được lỗi thật**: `/xac-thuc-email?token=…` xóa token khỏi URL rồi đọc lại URL nên quay về thẻ "Kiểm tra hộp thư",
    không bao giờ hiện kết quả. Sửa: đọc token một lần vào state. Thêm unit test hồi quy (đỏ trước khi sửa, xanh sau).
  - Thêm nhãn trạng thái trên thẻ (Chờ xác thực, Thành công, Hết hạn, Đã tiếp nhận yêu cầu) cho giống Stitch.
  - Khác biệt còn lại so với Stitch (1366px): (1) mỗi route một thẻ thay vì 2–3 thẻ cạnh nhau (D7); (2) icon đầu thẻ chờ email là
    vòng tròn, Stitch là ô vuông bo góc; (3) "Quay lại đăng nhập" chỉ ở thanh trên, Stitch có thêm ở chân thẻ form;
    (4) Vùng nguy hiểm nền trắng viền đỏ, Stitch nền đỏ nhạt; (5) không có menu phụ Hồ sơ/Bảo mật/Thông báo/Ngôn ngữ (D28);
    (6) thanh bên khóa 3 mục chưa có trang; (7) các khác biệt D1–D31 đã ghi ở mục trên.
    390px: Stitch không có bản mobile; đã theo L10/D30/D31. Ảnh chụp toàn trang làm thanh bên (sticky) trông ngắn hơn trang, trên trình duyệt thật không bị.
  - Chưa chụp được trạng thái thành công của xác thực email, quên/đặt lại mật khẩu, xóa dữ liệu: các hàm này chưa gọi mạng (backend chưa có API).
  - Test: frontend 114 unit + 16 e2e, backend 10/10; typecheck, lint qua.
- T6 giao diện tài khoản (tài liệu):
  - `docs/he-thong-thiet-ke.md`: đầu tài liệu trỏ tới bộ ảnh/HTML theo nhóm `docs/thiet-ke/<nhom>/` (51 màn, từ bản xuất Stitch);
    thêm mục 10 "Đã dựng trong frontend" (Icon, thẻ trạng thái, khung ứng dụng) và Phụ lục A (số Stitch 01–51 → file).
  - `docs/thiet-ke/danh-sach.md`: cột "Đã dựng" cho 6 màn tài khoản; ghi chú hình minh họa trỏ link ngoài.
  - Phát hiện: HTML xuất của Stitch trỏ hình minh họa tới `lh3.googleusercontent.com`, nên 6 ảnh bản đầu trong bộ mới mất hình
    (trang chủ, nhận xét, giới thiệu, tài khoản, thiết lập buổi, tiến bộ). Giữ bản chụp cũ (đủ hình) cho 6 màn đó;
    8 ảnh còn lại trùng từng byte hoặc chỉ khác cách vẽ chữ. Xóa 14 ảnh cũ `docs/thiet-ke/NN-*.png` (đã được đồng ý trong plan).

## 2026-12-12 — Tính năng 1: buổi luyện AI dạng chữ
- Người dùng chọn: làm tính năng 1 trước (backend + frontend), AI Anthropic `claude-sonnet-5-5`, trần 20 USD/tháng,
  3 buổi/ngày, giữ 180 ngày, giữ vai trò `CANDIDATE`. Spec chuyển "Đã duyệt", thêm `plan.md` (T1–T6).
- T1: migration `buoi_luyen_chu` (interview_tracks, rubric_criteria, practice_sessions, practice_turns, practice_feedback,
  ai_usage, users.data_consent_at); seed IT backend/frontend × 4 tiêu chí; `GET /tracks`, `POST /me/consent`.
  e2e `test/practice.e2e-spec.ts` (đỏ 404 trước, xanh sau). `ai_usage` không có khóa ngoại để xóa dữ liệu vẫn giữ chi phí.
- T2: `backend/src/ai/` — `AiProvider` (chỉ gọi nhà cung cấp) + `AiService` (cửa duy nhất: chặn trần tháng 503,
  ghi `ai_usage` mỗi lời gọi, kiểm khuôn JSON + hành động được phép, sai thì thử lại 1 lần rồi 502; câu trả lời/JD nằm
  trong khối `<du_lieu>` đã thoát ký tự `<>`). `FakeAiProvider` có kịch bản, dùng khi chưa có nhà cung cấp thật.
  Adapter Anthropic chưa làm: cần cài `@anthropic-ai/sdk` (chờ duyệt).
- T3: `backend/src/practice/` — tạo buổi (403 chưa đồng ý, 400, 429 quá 3 buổi/ngày giờ VN, 503 chạm trần), trả lời
  (gọi AI trước, lưu sau; tối đa 2 câu hỏi tiếp/câu; câu cuối → CLOSE → chấm), kết thúc sớm (chưa trả lời câu nào thì
  "bỏ dở", không chấm), nhận xét, danh sách (điểm trung bình), xóa một buổi / toàn bộ (giữ chi phí, bỏ liên kết),
  `GET /me/practice-quota`. Buổi quá 24 giờ tự thành "bỏ dở". e2e 24 ca.
  - Lỗi test chập chờn: `auth.e2e-spec` xóa mọi email `e2e-*` khi chạy song song → đổi tiền tố sang `luyentap-e2e-`.
  - Biến môi trường mới (có mặc định): `AI_MODEL`, `AI_MONTHLY_BUDGET_USD`, `PRACTICE_DAILY_LIMIT`. Chưa thêm vào
    `.env.example` vì file này đang có thay đổi chưa commit của người khác (khóa spike giọng nói).
- T4–T5 frontend (5 màn): `/trang-chu`, `/luyen-tap`, `/luyen-tap/thiet-lap`, `/luyen-tap/[id]`, `/luyen-tap/[id]/nhan-xet`.
  - Thành phần mới: `ProtectedPage` (kiểm đăng nhập, 401 → /dang-nhap, bọc AppShell), `ChoiceGroup` (thẻ radio),
    `TextArea` (đếm ký tự), `ScoreBadge` (1–4 kèm chữ Chưa đạt/Cần cải thiện/Đạt/Tốt).
  - `practiceApi` trong `lib/api.ts`; `authApi.deletePracticeData` chạy thật.
  - Đổi yêu cầu theo spec: sau đăng nhập về `/trang-chu` (sửa 2 test login/verify trước, thấy đỏ, rồi sửa code);
    menu mở Trang chủ + Luyện phỏng vấn, mục sáng theo tiền tố đường dẫn.
  - Route động bọc `Suspense` (cacheComponents yêu cầu khi dùng `useParams`).
  - Đi thử thật trong trình duyệt (AI giả): đăng nhập → trang chủ → thiết lập → hộp đồng ý → chat, hỏi tiếp →
    kết thúc → nhận xét; 390px không tràn ngang. Phát hiện và sửa:
    - Backend: tiêu chí trong nhận xét bị xếp theo ABC thay vì thứ tự cấu hình (`validate.ts` sắp xếp chính mảng
      dùng làm thứ tự). Thêm test đỏ trước, rồi sửa.
    - Ô nhập dính đáy che tin nhắn cuối: chuyển mốc cuộn xuống dưới ô nhập. Câu chữ lặp "nhận nhận xét".
  - Kiểm tra: frontend 155/155, backend unit 21/21, e2e 27/27, lint + typecheck sạch, `next build` qua.
  - Còn lại: T6 (Playwright chụp 1366/390 so ảnh Stitch), adapter Anthropic (chờ duyệt cài `@anthropic-ai/sdk`).
- T2 (phần còn lại) adapter Claude thật — người dùng duyệt cài `@anthropic-ai/sdk` (^1.20.0, backend).
  - `backend/src/ai/anthropic-ai.provider.ts`: gọi `client.beta.messages.create` với `output_config.format` (JSON Schema),
    effort `low` cho lượt hỏi, `medium` cho chấm điểm; bật `fallbacks: "default"` (beta `server-side-fallback-2026-07-01`)
    để khi model từ chối vì chính sách, API tự chạy lại trên model dự phòng. Bị từ chối cả chuỗi → lỗi → AiService trả 502.
    Hết `max_tokens` hoặc JSON hỏng → `json: null` → AiService thử lại một lần (token vẫn được ghi chi phí).
  - `ai.module.ts`: có `AI_API_KEY` thì dùng Claude (`AI_MODEL`, mặc định `claude-sonnet-5-5`, timeout 60 giây,
    thử lại 2 lần), không có thì AI giả. Thêm giá `claude-sonnet-5` (model dự phòng).
  - Test 8 ca với SDK giả (đỏ "không có module" trước). Chưa gọi API thật: chưa có khóa trong `.env`
    (mình không đọc `.env`). Backend unit 29/29, e2e 27/27, frontend 155/155, lint/typecheck/build sạch.
- T6 kiểm thử giao diện — tính năng 1 xong.
  - `frontend/e2e/luyen-tap.e2e.ts`: backend giả có trạng thái, đi hết một buổi (trang chủ → thiết lập → hộp đồng ý →
    chat, hỏi tiếp → kết thúc → nhận xét → danh sách → trang chủ còn 2/3) ở 1366px và 390px; kiểm không cuộn ngang,
    console sạch, tiêu chí theo thứ tự cấu hình, tin nhắn cuối không bị ô nhập che. Chạy 3 lần liền: 20/20.
  - Test bắt được lỗi thật: trên mobile thanh menu dưới đẩy ô nhập dính đáy lên đè 31px tin nhắn cuối → mốc cuộn
    thêm `scroll-mb-20` (bỏ ở md).
  - Lỗi của test (không phải app): Next giữ trang trước ẩn trong DOM nên `getByText`/`locator('form')` khớp 2 chỗ →
    khớp chính xác / lọc theo ô nhập. Nút công cụ dev của Next đè mục "Trang chủ" trên mobile (chỉ khi `pnpm dev`) →
    test kiểm `href` rồi mở trang thay vì bấm.
  - So ảnh Stitch (`node e2e/so-sanh.mjs`, thêm 3 cặp luyen-ai). Sửa: "Tiếng Việt" bị xuống dòng (thẻ tối thiểu 120px);
    thẻ cấp độ thêm số năm kinh nghiệm như Stitch, dòng phụ thành mô tả `aria-describedby` (test đỏ trước).
    Khác có chủ đích ghi ở `he-thong-thiet-ke.md` mục 10.
  - Cập nhật `danh-sach.md` (màn 11–14), `he-thong-thiet-ke.md`, `lo-trinh.md` (tính năng 1–2: Xong), plan T6.
  - Kiểm tra: frontend 156/156, backend 29/29, e2e backend 27/27, Playwright 20/20, lint/typecheck/build sạch.

## 2026-12-12 — Tính năng 3: Lịch sử và tiến bộ
- Spec `specs/tien-bo/spec.md` duyệt (người dùng chọn: biểu đồ SVG tự vẽ, có lịch nhiệt + chuỗi, mặc định 8 buổi có nút xem 30,
  điểm mạnh/yếu không dùng AI; thời lượng quá 90 phút ghi "> 90 phút"). `plan.md` T1–T3.
- T1 backend `backend/src/progress/`: `GET /progress?trackId=&limit=` (điểm từng tiêu chí qua các buổi COMPLETED, cũ → mới,
  vị trí mặc định = buổi chấm gần nhất, tóm tắt tăng/giảm, mạnh/yếu theo 3 buổi gần nhất) và `GET /progress/activity`
  (140 ngày giờ VN, chuỗi hiện tại/dài nhất). Hàm thuần `progress.calc.ts` (unit 11). e2e 9 ca, test đỏ 404 trước.
  Không bảng mới, không gọi AI; xóa buổi là mất khỏi số liệu. Backend unit 40/40, e2e 36/36 (2 lần), lint/typecheck sạch.
- T2 frontend (test đỏ trước: thiếu `progressApi`, thiếu component): `progressApi` trong `lib/api.ts`; `LineChart`, `Heatmap`,
  `SegmentedControl` ở `components/ui/`; trang `features/tien-bo/progress-page.tsx` + route `/tien-bo` (trống, 1 buổi, đổi vị trí,
  Xem 30/8 buổi, lịch nhiệt + chuỗi, mạnh/yếu, lịch sử có "> 90 phút" và nút Xem → nhận xét); thẻ Tiến bộ ở trang chủ (ẩn khi
  chưa có buổi chấm, lỗi thì ẩn thẻ); mở khóa menu Tiến bộ. Spec trang chủ thêm mock `progressApi.get` (yêu cầu mới, không phải
  sửa cho pass). Frontend 176/176.
- T3 Playwright `e2e/tien-bo.e2e.ts` (1366 + 390): bắt 3 lỗi thật trên mobile — bảng `sr-only` làm trang cuộn ngang 602px
  (`<table>` không bị cắt → bọc div `sr-only`); chú thích điểm cuối lòi ra ngoài khung; nhãn ngày trục ngang đè nhau
  → neo chú thích theo vị trí, thưa nhãn theo bề ngang (thêm kiểm tra vào test trước, thấy đỏ, rồi sửa). Playwright 26/26 (2 lần).
  So ảnh Stitch thêm cặp `luyen-ai/tien-bo`. Cập nhật `danh-sach.md` (màn 15), `he-thong-thiet-ke.md`, `lo-trinh.md`
  (tính năng 3: Xong). Lint/typecheck/build sạch.

## 2026-12-13 — Tính năng 4: Giọng nói (spec nháp)
- Bài đo `spikes/voice` chưa chạy được: chưa có khóa (ElevenLabs, Google Cloud, Claude) trong `.env` và chưa có ghi âm.
  README bộ đo ghi sai lệnh chạy: script tên `run` trùng lệnh của pnpm → phải gõ `pnpm run run --ids=…`.
- Theo yêu cầu "cứ chạy tiếp": viết `specs/giong-noi/spec.md` dạng **Nháp**, phần phụ thuộc bài đo ghi [chờ đo]; chưa duyệt được.
  Hướng đề xuất: trình duyệt → WebSocket → backend → STT/TTS (không dùng Web Speech API, không LiveKit); lượt AI phải stream trước.
  7 câu hỏi mở (tiêu chí Cách nói, hạn mức/ngân sách, cách mở micro, nói lại, nhà cung cấp, thuật ngữ, giọng ba miền).
- Chốt câu hỏi 1–4 của spec giọng nói theo đề xuất ("Theo đề xuất"): tiêu chí Cách nói trong cấu hình; 1 buổi giọng nói/ngày, trần riêng 10 USD/tháng; micro tự bật; cho "Nói lại" 3 giây. Còn 5–7 chờ bài đo.

## 2026-12-13 — Trang giới thiệu (spec)
- `specs/trang-gioi-thieu/spec.md`: trang `/` công khai thay cho chuyển thẳng sang đăng nhập, nội dung viết lại cho người tìm việc (bỏ toàn bộ phần doanh nghiệp của Stitch), thêm `/chinh-sach-du-lieu` (Nghị định 13). Chốt theo đề xuất: hình dựng từ component, \"sắp có\" chỉ trong hỏi đáp, đã đăng nhập thấy nút \"Vào trang chủ\". Chờ duyệt; còn hỏi email liên hệ.
- Spec duyệt ("Duyệt, làm đi"). T1 (test đỏ trước): `features/gioi-thieu/` — trang `/` tĩnh (thanh trên, hero + khung phòng luyện
  dựng từ component, 3 thẻ, 3 bước, dữ liệu của bạn, hỏi đáp `<details>`, kêu gọi, chân trang), nút thanh trên đổi "Vào trang chủ"
  khi có token (đọc ở trình duyệt sau khi tải); `/chinh-sach-du-lieu` (Nghị định 13: thu gì, mục đích, Anthropic, 180 ngày / 12 tháng,
  quyền xóa, 16 tuổi, liên hệ) — **người dùng cần tự đọc lại**; link chính sách ở đăng ký và hộp đồng ý dữ liệu; ảnh xem trước
  `opengraph-image` (màu đọc từ token). Email liên hệ: `NEXT_PUBLIC_LIEN_HE_EMAIL` (chưa có → "đang cập nhật").
  Ghi chú test: chọn câu hỏi bằng `selector: 'summary'` (câu trả lời cũng chứa "giọng nói"); năm bản quyền viết cố định 2026
  vì `cacheComponents` không cho `new Date()` khi dựng tĩnh (build báo lỗi) → test kiểm "© 2026".
- T2 Playwright `e2e/gioi-thieu.e2e.ts` (1366 + 390): không gọi API, không cuộn ngang, đã đăng nhập, ảnh xem trước trả PNG.
  Bắt lỗi thật trên mobile: "Đăng nhập" không ẩn (lớp `hidden` thua `inline-flex`) và "Bắt đầu miễn phí" bị ép nhiều dòng → bọc span,
  `whitespace-nowrap` (thêm kiểm tra vào test trước, thấy đỏ). Playwright 32/32 (2 lần), frontend 190/190, lint/typecheck/build sạch.
  So ảnh Stitch thêm cặp `luyen-ai/trang-gioi-thieu`; cập nhật `danh-sach.md`, `he-thong-thiet-ke.md`.

## 2026-12-13 — Backend tài khoản (spec)
- Rà SRS v2: còn thiếu bắt buộc FR-01a/01b, FR-22, NFR-15 (tài khoản), FR-07 (stream), FR-15 + FR-23 (job, email cảnh báo), đổi vai trò. Người dùng chọn làm tài khoản trước.
- `specs/tai-khoan/spec.md`: 16 tuổi, xác minh email (403 `EMAIL_NOT_VERIFIED` khi tạo buổi), quên/đặt lại mật khẩu, xóa tài khoản, giới hạn tần suất. Chốt: nodemailer + SMTP, @nestjs/throttler (đồng ý thêm 2 thư viện), tài khoản cũ coi như đã xác minh, đổi mật khẩu đăng xuất mọi nơi. Chờ duyệt.

## 2026-12-13 — Tài khoản T1 (backend)
- Thêm thư viện (người dùng đồng ý): `nodemailer`, `@types/nodemailer`, `@nestjs/throttler`.
- Migration `tai_khoan`: `age_confirmed_at`, `email_verified_at`, `password_changed_at`, bảng `email_tokens` (chỉ bản băm SHA-256); tài khoản có sẵn coi như đã xác minh. Seed đánh dấu đã xác minh.
- `MailModule`: SMTP khi có `SMTP_HOST`, không có thì in email ra log (production thiếu `SMTP_HOST` → không khởi động). Link dùng `APP_URL`.
- Route mới: verify-email, resend-verification, forgot-password, reset-password, `DELETE /me`. Đăng ký bắt buộc `ageConfirmed: true`. `/auth/me` có `emailVerified`. Tạo buổi chưa xác minh → 403 `EMAIL_NOT_VERIFIED`.
- Guard: tài khoản đã xóa hoặc JWT phát trước lần đặt lại mật khẩu → 401.
- Giới hạn: 10 lần đăng nhập sai/15 phút theo email+IP (bộ đếm riêng); throttler `AUTH_RATE_LIMIT` (mặc định 20) request/15 phút mỗi IP cho từng route tài khoản; email 1/60 giây, 5/giờ.
- Test bắt lỗi thật: hash mật khẩu hỏng làm `argon2.verify` ném lỗi → 500; sửa thành 401.
- Biến môi trường mới (chưa thêm vào `.env.example` vì file đó đang có thay đổi của người khác): `APP_URL`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM`, `AUTH_RATE_LIMIT`.
- Kiểm tra: unit 46/46, e2e 57/57, typecheck, lint sạch.

## 2026-12-13 — Tài khoản T2 (frontend)
- `api.ts`: verifyEmail, resendVerification, forgotPassword, resetPassword, deleteAccount gọi API thật; `ApiError.code` (mã lỗi riêng); `PublicUser.emailVerified`; đăng ký gửi `ageConfirmed: true`. Còn `notReady`: đổi mật khẩu, sửa hồ sơ (ngoài phạm vi spec).
- Thành phần mới `features/tai-khoan/resend-verification.tsx`. Trang chủ: dải "Xác minh email" khi chưa xác minh. Thiết lập buổi: 403 `EMAIL_NOT_VERIFIED` hiện thông báo + nút gửi lại (khác hộp đồng ý, cũng là 403).
- `/xac-thuc-email`: chờ gửi lại 60 giây (khớp backend); không có `?email` thì lấy email tài khoản đang đăng nhập; chưa đăng nhập thì nút "Đăng nhập để gửi lại" (trước đây có thể gửi email rỗng → 400).
- Xóa tài khoản xong về trang giới thiệu `/` (spec), không về `/dang-nhap`.
- Playwright: API giả khớp hợp đồng mới; thêm luồng đăng ký → xác minh → trang chủ, đặt lại mật khẩu thành công, xóa tài khoản sai/đúng mật khẩu, email chưa xác minh ở trang chủ và trang thiết lập. Ảnh mới 14, 15, 16, 28, 29.
- Sự cố khi chạy Playwright: máy tải nặng (load 7). Máy chủ dev preview cũ chạy 2 giờ trả lỗi console "instant navigation" ở `/` và chậm; tắt rồi chạy trên bản build production. Với 4 luồng vẫn có 1–3 test quá 30 giây ở bước chờ font (`load`, `document.fonts.ready`), mỗi lần một test khác; với `--workers=2` qua 40/40 hai lần liền. Chưa sửa cấu hình số luồng.
- Chỗ còn chưa đẹp: câu "Đã gửi lại email xác minh" ở trang thiết lập nằm trong khung lỗi màu đỏ.
- Kiểm tra: frontend unit 197/197, typecheck, lint, build sạch; Playwright 40/40 (2 lần, 2 luồng); backend không đổi từ T1 (unit 46/46, e2e 57/57).

## 2026-12-14 — T06 đăng ký, đăng nhập (đóng lại)
- Đối chiếu FR-01, FR-01a, FR-01b, FR-22, NFR-15 với code: đã có đủ từ tính năng tài khoản. Giữ quyết định cũ: JWT 12 giờ, không refresh token, không sửa `api.ts`. Bảng hướng cũ và đổi `CANDIDATE` → `JOB_SEEKER` để spec dọn dẹp.
- Test mới (`backend/test/auth.e2e-spec.ts`): họ tên trống → 400 "Tên không được để trống", họ tên > 120 ký tự → 400, mật khẩu > 128 ký tự → 400. Đã cố tình bỏ ràng buộc trong DTO để thấy đỏ (bỏ giới hạn 120 thì ra 500 vì cột DB), rồi trả lại.
- `specs/tai-khoan/spec.md`: sửa quên mật khẩu "200" → "204" cho khớp code; thêm "Hạn chế đã biết" (đăng xuất chỉ phía trình duyệt) và bảng nối yêu cầu SRS với test.
- `specs/tai-khoan/thu-bang-curl.md`: bộ lệnh curl tự thử, đã chạy thử trên backend thật (cổng phụ).
- File mẫu spec chuyển `docs/specs/_template.md` → `specs/_template.md`, bỏ thư mục `docs/specs/`; CLAUDE.md cập nhật đường dẫn.
- Kiểm tra: backend unit 46/46, e2e 60/60, frontend 197/197, typecheck, lint sạch.

## 2026-12-14 — Sửa FR-05 hạn mức ngày (/fix)
- Lỗi: hạn mức đếm từ `practice_sessions` nên (1) xóa buổi thì lấy lại lượt, (2) "kiểm rồi mới tạo" không khóa: 6 yêu cầu cùng lúc tạo được cả 6 buổi. Test tái hiện đỏ trước khi sửa.
- Sửa: bảng mới `practice_daily_usage` (`user_id`, `day` giờ VN, `count`), migration `20261214064051_han_muc_ngay` có bước chép số buổi đã có. Trừ lượt bằng một câu upsert có điều kiện `count < limit` (`$queryRaw` tagged template); trả lượt cho đúng ngày đã trừ khi lời gọi AI đầu tiên (hoặc tạo buổi) lỗi; kiểm trần tháng trước khi trừ lượt.
- Test: 2 test lỗi gốc trong `practice.e2e-spec.ts`; file mới `han-muc.e2e-spec.ts` (AI lỗi không mất lượt; qua nửa đêm trả đúng ngày cũ, đã kiểm bằng cách cố tình làm sai; hết trần 503 không trừ lượt). Test cũ "sang ngày mới" chỉ đổi bước giả lập sang lùi `day` (người dùng duyệt).
- Spec `buoi-luyen-chu`: thêm "Hạn chế đã biết" (trần tháng là giới hạn mềm; xóa tài khoản xóa dòng hạn mức).
- Kiểm tra: typecheck, lint sạch; backend unit 46/46, e2e 65/65, frontend 197/197.

## 2026-12-14 — FR-23 T1: bảng budget_alerts, claim và markSent
- Nhánh `feat/fr23-canh-bao-chi-phi`. Migration `20261214070637_canh_bao_chi_phi` (bảng `budget_alerts`: `month` khóa chính, `claimed_at`, `sent_at`, số đã dùng, trần).
- `BudgetAlertService.claim()`: `INSERT … ON CONFLICT DO NOTHING RETURNING`, không được thì `UPDATE … WHERE sent_at IS NULL AND claimed_at < now() - 5 phút RETURNING`; `markSent()`. Giờ lấy từ `now()` của Postgres. Chưa nối vào `AiService` (T5).
- Test e2e (subagent tester viết, 7 test, tháng 2099): đỏ 7/7 với bản khung, xanh sau khi code; chạy 6 lần liền đều xanh.
- Kiểm tra: typecheck, lint sạch; backend unit 46/46, e2e 72/72, frontend 197/197.

## 2026-12-14 — FR-23 T2: email cảnh báo chi phí, thời gian chờ SMTP
- `MailService.sendBudgetAlert()`: chỉ số liệu tổng hợp (tháng, đã dùng/trần, % làm tròn xuống bằng bigint, giờ VN, số buổi, việc nên làm); không link, không dữ liệu người dùng.
- `smtpOptions()`: `connectionTimeout` 10s, `greetingTimeout` 10s, `socketTimeout` 30s cho mọi email (mặc định nodemailer tới 10 phút, dài hơn ngưỡng giành lại 5 phút).
- Đổi tên trong email: `APP_NAME` (mặc định "Luyện phỏng vấn với AI") ở tiêu đề, chữ ký của email xác minh, đặt lại mật khẩu, cảnh báo; `mailFrom()` dùng `MAIL_FROM` hoặc `APP_NAME <no-reply@localhost>`. `.env.example`: thêm `APP_NAME`, để trống `MAIL_FROM` (trước ghi "InterviewHub"). Frontend còn 22 file ghi "InterviewHub", chưa sửa (ngoài FR-23).
- Kiểm tra: typecheck, lint sạch; backend unit 54/54, e2e 72/72, frontend 197/197.

## 2026-12-14 — FR-23: sửa sau review T1+T2 (/fix)
- `monthKeyVn(now)` → `'YYYY-MM-01'` theo giờ VN (nguồn duy nhất của khóa tháng); `claim`/`markSent` từ chối chuỗi sai dạng (test tái hiện: `claim('2099-09-15')` đã chèn được dòng). `markSent` trả boolean. Bỏ export `BudgetAlertService`.
- Migration mới `20261214071842_canh_bao_chi_phi_timestamptz`: `claimed_at`, `sent_at` sang `TIMESTAMPTZ(3)` (ghi `now()` vào cột không múi giờ phụ thuộc TimeZone của phiên). Rà cột thời gian thêm hôm nay: chỉ `budget_alerts` bị ảnh hưởng.
- Spec: tiêu đề `[<APP_NAME>] …`, mục tên ứng dụng trong email, mục khóa tháng, ghi chú `Promise.race` trong Giới hạn. Plan: vấn đề 6, 7 vào T3; task riêng R1 (kiểm tra biến môi trường khi chạy production). `docs/lo-trinh.md`: mục việc trước khi ra mắt (đổi tên giao diện 22 file, R1).
- Kiểm tra: typecheck, lint sạch; backend unit 56/56, e2e 75/75, frontend 197/197.

## 2026-12-14 — FR-23 T3: luồng kiểm tra chi phí và gửi cảnh báo
- `BudgetAlertService.checkAfterUsage(now)`: khóa tháng `monthKeyVn` → nhớ `sentMonth` thì dừng → tổng `ai_usage` trong tháng giờ VN → dưới 80% (so số nguyên `spent×10 < budget×8`) thì dừng → `claim` → đếm buổi từ `practice_daily_usage` → `sendBudgetAlert` → `markSent` true thì nhớ tháng. Cấu hình `BUDGET_ALERT_CONFIG` (trần từ `AI_CONFIG`, người nhận `ADMIN_ALERT_EMAIL`).
- Review vấn đề 7: HTML email cảnh báo dựng từ mảng `summary`/`actions`. Vấn đề 6: thêm test đúng 80%, trần 0, thoát ký tự, cấu trúc HTML (xanh ngay vì code đã đúng; giữ hành vi khi tách mảng).
- Test e2e mới `canh-bao-chi-phi-luong.e2e-spec.ts` (subagent tester, năm 2098): 5 đỏ đúng lý do với khung rỗng, 1 xanh ngay (dưới 80%); sau khi code 6/6.
- Kiểm tra: typecheck, lint sạch; backend unit 58/58, e2e 81/81, frontend 197/197.

## 2026-12-14 — FR-23 T4: gửi lỗi, gửi treo, thiếu người nhận
- `budgetAlertConfig(env, budget)`: production thiếu `ADMIN_ALERT_EMAIL` → ném lỗi lúc khởi động; dev cảnh báo một lần, không giành quyền. `sendTimeoutMs` 30 giây.
- `checkAfterUsage`: gửi bọc `withTimeout` (`Promise.race`, luôn `clearTimeout`) + `try/catch`; lỗi/quá giờ → log error (tháng + lý do, không nội dung thư), `sent_at` null, không ném ra ngoài.
- Test: unit `budget-alert-config.spec.ts` (1 đỏ đúng lý do, 2 xanh ngay); e2e `canh-bao-chi-phi-loi.e2e-spec.ts` (subagent tester, năm 2097; 4 đỏ đúng lý do, 2 xanh ngay do T1/T3 đã đúng). File test T3 thêm `sendTimeoutMs` vào cấu hình dựng tay.
- Kiểm tra: typecheck, lint sạch; backend unit 61/61, e2e 87/87, frontend 197/197.

## 2026-12-14 — FR-23 T5: nối cảnh báo vào AiService
- `AiService.call()`: sau mỗi `record()` gọi `void this.alerts.checkAfterUsage().catch(() => undefined)` (không chờ). `checkAfterUsage` bọc toàn bộ `check()` bằng `try/catch` (bổ sung của người dùng: lỗi DB ở bước cộng chi phí/claim/đếm buổi cũng chỉ ghi log).
- Test `ai.service.spec.ts`: gọi đúng 1 lần mỗi lời gọi AI (thử lại = 2), promise treo/bị từ chối không ảnh hưởng lượt AI, DB hỏng ở truy vấn chi phí/claim → không unhandled rejection (lắng nghe `process` 'unhandledRejection'); 5 đỏ đúng lý do rồi xanh. Bảy chỗ dựng `AiService` thêm `fakeAlerts()`.
- `.env.example`: thêm `ADMIN_ALERT_EMAIL=` (chỉ stage dòng này). Spec: đánh dấu 13 tiêu chí.
- Kiểm tra: typecheck, lint sạch; backend unit 66/66, e2e 87/87, frontend 197/197. Review toàn bộ FR-23: 2 lỗi vừa + 6 nhẹ, sửa ở lượt /fix tiếp theo.

## 2026-12-14 — FR-23: sửa sau review toàn bộ (T1–T5)
- (1) `claim()` trả `'claimed' | 'sent' | 'busy'`; `'sent'` → ghi nhớ `sentMonth`, nên sau khởi động lại không còn 3 truy vấn mỗi lời gọi AI tới hết tháng (test: service mới, lần 2 không gọi `aggregate`/`$queryRaw`).
- (2)(5) Mới `backend/src/common/vn-time.ts` (`VN_OFFSET_MS`, `vnClock`, `vnDay`, `monthKeyVn`, `nextMonthKey`, `monthRangeVn`); bỏ `startOfMonthVn` và 4 bản `VN_OFFSET_MS` ở ai/budget-alert/mail/practice/progress. `isOverBudget(now)` lọc `[gte, lt)` (trước thiếu cận trên).
- (3) `vitest.config.e2e.ts`: `ADMIN_ALERT_EMAIL: ''` (+ test `adminEmail` null). (4) Test 5 lần `checkAfterUsage` song song → 1 email; test email lỗi đi qua `AiService` với `BudgetAlertService` thật. (6) Log chỉ `err.name`/`err.code`. (7) e2e FR-23 dọn `ai_usage` theo `model` riêng mỗi file. (8) Spec: cột `TIMESTAMPTZ`, mục kết quả giành quyền; plan; bỏ user thừa trong test lỗi.
- Test T1 đổi khẳng định `true/false` sang trạng thái theo yêu cầu đổi kiểu trả về (chặt hơn). Đỏ đúng lý do trước khi sửa; 3 test mới xanh ngay (hành vi đã đúng, giữ lại làm chốt).
- Kiểm tra: typecheck, lint sạch; backend unit 73/73, e2e 89/89, frontend 197/197.

## 2026-12-14 — R1 T1: hàm kiểm tra biến môi trường production
- Mới `backend/src/config/env-check.ts`: `REQUIRED_IN_PRODUCTION` (DATABASE_URL, JWT_SECRET, AI_API_KEY, SMTP_HOST, MAIL_FROM, APP_URL, ADMIN_ALERT_EMAIL), `checkProductionEnv(env) → { missing, invalid, warnings }`, `assertProductionEnv(env)` ném một lỗi gộp "Thiếu: … Sai: …", chỉ tên biến và lý do. Hàm thuần, chưa nối vào `main.ts` (T3).
- Kiểm tra giá trị: `JWT_SECRET` chuỗi mẫu / < 32 ký tự; `APP_URL` xét hostname bằng `new URL` (localhost, *.localhost, 127.0.0.1, ::1, 0.0.0.0; không phân tích được → "không phải URL hợp lệ"; http chỉ cảnh báo); `MAIL_FROM` xét domain của địa chỉ (bỏ tên hiển thị). `NODE_ENV` chưa đặt → cảnh báo.
- Người dùng yêu cầu thêm khi làm (xét hostname/domain thay vì regex cả chuỗi): 3 test đỏ trước (`[::1]` lọt, `notlocalhost.vn` bị chặn nhầm, `abc` không báo, `@localhost.luyen.vn` bị chặn nhầm) rồi sửa; spec thêm tiêu chí 20b, 20c, 22b.
- Test `env-check.spec.ts` 21 test: 13 đỏ đúng lý do với bản khung, 5 xanh ngay (các trường hợp "không được lỗi"). Kiểm tra: typecheck, lint sạch; backend unit 94/94, frontend 197/197.

## 2026-12-14 — R1 T2: factory AI không dùng AI giả ở production; NODE_ENV chỉ nhận 3 giá trị
- Mới `backend/src/ai/ai-provider.factory.ts`: `createAiProvider(env, config)` (chuyển nguyên từ `ai.module.ts` làm bản khung rồi mới đổi hành vi). Khóa trim; production (NODE_ENV trim) thiếu khóa → ném lỗi, không WARN "AI giả"; dev/test → `FakeAiProvider` như cũ. `ai.module.ts` chỉ gọi factory.
- Người dùng yêu cầu thêm: `checkProductionEnv` báo lỗi khi `NODE_ENV` đã đặt nhưng khác development/test/production (`Production`, `prod`, `staging`…), không in giá trị, không kiểm biến khác; chỉ khoảng trắng = chưa đặt (cảnh báo).
- Sửa test: test 26 cũ có `not.toContain(nodeEnv.trim())` sai logic, vì giá trị kiểm tra (`prod`) trùng chữ cố định "production" trong thông báo → báo đỏ oan dù code không in giá trị. Bỏ dòng đó (giữ `toBe` nguyên văn), thêm test 26c với giá trị lính gác `gia-tri-la-xyz-123`; test 6 và 20c cũng đổi sang giá trị lính gác (`…linh-gac…`).
- Spec: thêm luật `NODE_ENV`, tiêu chí 9b, 26, 26b, 26c; sửa Giới hạn.
- Đỏ trước: factory 3 đỏ (8, 9, 10) + 9b; env-check 26 đỏ. Kiểm tra: typecheck, lint sạch; backend unit 102/102, e2e 89/89, frontend 197/197.

## 2026-12-14 — R1 T3: main.ts kiểm tra biến môi trường trước khi nạp AppModule
- `backend/src/main.ts`: import tĩnh chỉ `NestFactory` + `config/env-check.js`; `assertProductionEnv(process.env)` lỗi → `console.error` một dòng, `process.exit(1)`; không lỗi → `console.warn` cảnh báo; sau đó mới `await import('./app.module.js')`, `app.setup.js`.
- Mới `backend/test/khoi-dong-production.e2e-spec.ts` (subagent tester + bổ sung): tiến trình con `node --import tsx src/main.ts`, env tối thiểu (không kế thừa `process.env`), giá trị lính gác. Test 12–14 + test 15 (người dùng yêu cầu): không có dấu vết dựng AppModule (`InjectorLogger`, `decorator metadata`, `UndefinedDependencyException`).
- Đã chốt giữ tsx (lựa chọn a): tsx không sinh decorator metadata nên không dựng được AppModule; test chỉ phủ đường thoát sớm. Ghi Giới hạn trong spec; `docs/lo-trinh.md` thêm smoke test CI chạy `dist` + `/health`.
- Đỏ: 13, 14, 15 đỏ đúng lý do (12 xanh ngay vì Nest chết ở bước tiêm phụ thuộc). Xanh 4/4. Kiểm thêm `nest build` + `node dist/main.js` env trống: một dòng, mã thoát 1 (cả `NODE_ENV=prod`).
- Kiểm tra: typecheck, lint sạch; backend unit 102/102, e2e 93/93 (11 file), frontend 197/197.

## 2026-12-14 — R1 T4 và sửa sau review R1
**T4**
- `backend/src/app.module.ts`: Observe mặc định `''` thay cho khóa mẫu `YOUR_APP_KEY`/`YOUR_APP_SECRET` (đã đọc `@nestjs/observe`: khóa rỗng = chưa liên kết, worker không chạy, không gửi gì).
- `backend/.oxlintrc.json`: tiêu chí 27 (người dùng yêu cầu sau T3): `overrides` cho `src/main.ts`, `no-restricted-imports` cấm import `./app.module(.js)`. oxlint chặn cả `import()` nên dòng `await import('./app.module.js')` duy nhất có `oxlint-disable-next-line` kèm chú thích (`backend/src/main.ts`). Đỏ: import tĩnh tạm, lint cũ không báo; xanh: lint báo lỗi đúng thông báo; bỏ import tạm thì sạch.
- `.env.example`: chú thích "Bắt buộc khi NODE_ENV=production" cho 7 biến, luật `JWT_SECRET`/`APP_URL`/`MAIL_FROM`/`NODE_ENV`; AI giả chỉ dev/test.
- **Sự cố**: script Python `open(dst,'w').write(transform(open(src).read()))` với src = dst đã xóa trắng `.env.example` (mất 6 dòng spike chưa commit). Khôi phục từ stash đã drop `8f2f8ea` (còn trong kho git), so `diff` với HEAD đúng 6 dòng spike. Từ đây quy tắc mới trong CLAUDE.md: không sửa file repo bằng script ghi đè; dùng Edit hoặc file tạm rồi đổi tên.

**Sửa sau review** (subagent `reviewer`, 7 mục; TDD: 9 test mới đỏ trước, rồi xanh)
- `backend/src/config/env-check.ts`: `APP_URL` phải là `http:`/`https:` và có hostname (`localhost:3000` bị `new URL` hiểu thành scheme `localhost:`, hostname rỗng, trước đây lọt). Cảnh báo https xét `protocol` thay cho regex. Localhost: bỏ dấu chấm cuối, thêm `[::]`, cả dải `127.0.0.0/8`, IPv6 ánh xạ `[::ffff:7fxx:x]`. `MAIL_FROM` bỏ dấu chấm cuối. Thêm `nodeEnvOf` và `requiresProductionConfig` (production hoặc giá trị không hợp lệ → bắt buộc đủ biến, đóng an toàn).
- Lớp thứ hai dùng `requiresProductionConfig`: `backend/src/mail/mail.module.ts` (tách `createMailTransport(env)` để test được), `backend/src/ai/budget-alert.service.ts`, `backend/src/ai/ai-provider.factory.ts`. Trước đây `NODE_ENV=Production` đi đường không qua `main.ts` thì cả ba coi là dev (AI giả, email in ra log).
- `backend/test/khoi-dong-production.e2e-spec.ts`: đổi tên test 15 đúng phạm vi ("Nest chưa dựng module nào…"), chú thích lớp chặn import tĩnh là lint 27.
- `.env.example`: `NODE_ENV=development` (bớt cảnh báo mỗi lần `pnpm dev:be`). Spec: tiêu chí 20d, 20e, 22c, 28, 29; giới hạn import bắc cầu; sửa câu cũ (so khớp chính xác `production`, "không chứa localhost").
- Test mới: env-check 20d, 20e, 22c, 28, 28b; factory 9c; budgetAlertConfig (`' production '`, `Production`); `createMailTransport` 2 test.
- `docs/lo-trinh.md`: R1 xong; ghi việc bật lại `no-explicit-any` (chưa làm). Plan: T4 `[x]`; `specs/canh-bao-chi-phi/plan.md`: R1 `[x]`.
- Kiểm tra: typecheck, lint sạch; backend unit 111/111, e2e 93/93 (11 file), frontend 197/197. `nest build` + `node dist/main.js` với `APP_URL=localhost:3000` → "Sai: APP_URL (không phải URL hợp lệ)", `http://LOCALHOST.` → "trỏ về localhost", mã thoát 1.
- Commit riêng phần spike giọng nói trong `.env.example` (5 tên biến, để trống; đã kiểm không có giá trị).

## 2026-12-14 — Dọn dẹp hướng cũ: spec, kế hoạch, T1 (M1 cột users.role)
**Spec và kế hoạch** (`specs/don-dep-huong-cu/`, commit 929c36e): spec do subagent `spec-writer` viết, người dùng chốt 9 câu hỏi và gộp 4 PR. Kiểm chứng trên bản sao `interview_thu` (transaction + ROLLBACK): `DROP TABLE organizations` lỗi (còn FK), `DROP ... CASCADE` chỉ gỡ ràng buộc (questions/question_templates/test_cases giữ 1/2/3), `DELETE FROM organizations` cascade xóa cả 6 dòng; SQL do `prisma migrate diff` sinh không có `DELETE`. Đếm DB dev: organizations 1, memberships 2, 4 bảng cũ còn lại 0, `totp_secret` khác null 0.

**T1** (PR 1):
- `backend/prisma/schema.prisma`: `enum UserRole { JOB_SEEKER, ADMIN }`, `User.role` mặc định `JOB_SEEKER`.
- Migration mới `backend/prisma/migrations/20261214143138_vai_tro_nguoi_dung/migration.sql`: tạo enum, thêm cột, dòng `UPDATE` thêm tay chép ADMIN từ `memberships`.
- `backend/prisma/seed.ts`: `admin@demo.vn` đặt `role: 'ADMIN'` ở cả `create` và `update`; không đặt lại mật khẩu.
- `backend/test/vai-tro.e2e-spec.ts` (mới, subagent `tester`): 3 test T1. Đỏ: 3/3 fail vì `column "role" does not exist`.
- Không dùng `prisma migrate dev` (có thể đòi reset DB): sinh SQL bằng `prisma migrate diff` so với `interview_thu`, chạy thử `migrate deploy` trên `interview_thu`, rồi `migrate deploy` lên DB dev. Kết quả cả hai: ADMIN 1 (`admin@demo.vn`), JOB_SEEKER 3 (`pv@demo.vn` từ INTERVIEWER). Quy tắc này ghi vào CLAUDE.md (mục Lệnh, dòng DB; lưu ý `db:migrate` chính là `migrate dev`).
- Kiểm tra: typecheck, lint sạch; backend unit 111/111, e2e 96/96 (12 file), frontend 197/197; `prisma migrate diff` schema ↔ DB dev rỗng; migration cũ không đổi.

## 2026-12-14 — Dọn dẹp hướng cũ T2: guard đọc vai trò từ DB (cách C)
- `backend/src/auth/role.ts`: `ROLES = ['JOB_SEEKER','ADMIN']` (khớp enum `UserRole`), `JwtPayload = { sub, email }`, bỏ `resolveRole`.
- `backend/src/auth/roles.guard.ts`: một truy vấn mỗi request (`sessionRole`) chọn `passwordChangedAt` và `role`; `req.user.role` và `@Roles` dùng vai trò trong DB; không còn từ chối token có `role` lạ (token cũ mang `CANDIDATE` vẫn dùng được).
- `backend/src/auth/auth.service.ts`: chọn `users.role`, `issue()` ký `{ sub, email }` (token mới không có `role`).
- `backend/src/practice/practice.controller.ts`, `backend/src/progress/progress.controller.ts`: `@Roles('JOB_SEEKER')`.
- Test mới, viết trước, đỏ đúng lý do:
  - `backend/src/auth/roles.guard.spec.ts` viết lại: 6/10 đỏ, gồm token cũ, token khai ADMIN, ADMIN trong DB, thu hồi ngay.
  - `backend/test/vai-tro.e2e-spec.ts` thêm 5 test T2 (subagent `tester`): 3 đỏ, gồm đăng ký trả `CANDIDATE`, token có `role`, ADMIN lọt 201. 2 test xanh sẵn vì là hành vi giữ nguyên (register kèm `role` → 400; token cũ → 200).
- **Xóa `backend/src/auth/role.spec.ts`** (người dùng duyệt bảng phủ thay). (1) "không tổ chức → CANDIDATE" phủ bởi e2e T1 "người dùng mới là JOB_SEEKER" và T2 "đăng ký → JOB_SEEKER". (2) "INTERVIEWER → INTERVIEWER": bỏ vì hành vi không còn (M1 chuyển thành JOB_SEEKER, kiểm bằng SQL). (3) "ADMIN + INTERVIEWER → ADMIN": bỏ vì hành vi không còn; "membership ADMIN → ADMIN" do M1 làm, "ADMIN đọc từ DB" phủ bởi unit tiêu chí 8.
- **Sửa 5 test cũ** (người dùng đồng ý; chuyển từ T3 lên T2 vì T2 làm chúng đỏ), giữ nguyên điều test kiểm:
  - `auth.e2e` đăng ký, đăng nhập, `/auth/me`: `CANDIDATE` → `JOB_SEEKER`.
  - `auth.e2e` "admin ADMIN, pv INTERVIEWER" → "admin trong seed đăng nhập có vai trò ADMIN": bỏ nửa phỏng vấn viên vì hành vi không còn; giữ nửa admin vì đây là chỗ duy nhất kiểm đăng nhập trả `ADMIN`.
  - `progress.e2e` 403: người dùng ADMIN do test tự tạo thay cho tài khoản phỏng vấn viên của seed; vẫn kỳ vọng 403.
- `specs/don-dep-huong-cu/plan.md`: T2 `[x]`, chuyển phần test e2e từ T3 lên T2, thêm quy tắc "task đổi hành vi thì sửa luôn test cũ kiểm hành vi đó trong cùng task".
- Kiểm tra: typecheck, lint sạch; backend unit 110/110 (bỏ 3 test `resolveRole`, unit guard 10), frontend 197/197, e2e 101/101 (12 file); `grep pv@demo.vn` trên `auth.e2e`, `progress.e2e` ra 0.

## 2026-12-14 — Dọn dẹp hướng cũ T3: ADMIN không tự xóa tài khoản, hướng dẫn cấp ADMIN
- `backend/src/auth/auth.service.ts`: `deleteAccount` chọn thêm `role`; `ADMIN` → 403 "Tài khoản quản trị không tự xóa được. Hãy chuyển quyền quản trị cho tài khoản khác trước.", không xóa gì. Chặn trước bước kiểm mật khẩu để `DELETE /me` không thành chỗ dò mật khẩu admin (ghi vào spec).
- Test viết trước (subagent `tester`), `backend/test/vai-tro.e2e-spec.ts` +2: ADMIN `DELETE /me` đúng mật khẩu → 403, tài khoản, vai trò, buổi luyện còn nguyên (đỏ: nhận 204); JOB_SEEKER → 204 (xanh sẵn, giữ hành vi).
- `backend/test/gioi-han.e2e-spec.ts`: token tự ký bỏ `role` (định dạng mới; điều test kiểm không đổi).
- `docs/deploy.md` (trước đó trống): mục "Cấp quyền quản trị" với SQL cấp, kiểm, thu hồi.
- `specs/don-dep-huong-cu/spec.md`: thêm lý do chặn ADMIN trước kiểm mật khẩu. `plan.md`: T3 `[x]`.
- Kiểm tra: typecheck, lint sạch; backend unit 110/110, frontend 197/197, e2e 103/103 (12 file).

## 2026-12-14 — Dọn dẹp hướng cũ T4: frontend kiểu `Role` mới
- `frontend/src/lib/api.ts`: `type Role = 'JOB_SEEKER' | 'ADMIN'` (khớp enum `UserRole`).
- Đỏ: đổi kiểu trước, `pnpm --filter frontend typecheck` báo 18 lỗi, tất cả ở dữ liệu mẫu còn `CANDIDATE`.
- Sửa giá trị dữ liệu mẫu (đã ghi trong plan T4; không đổi điều test kiểm): `lib/api.spec.ts`, `features/luyen-tap/fixtures.ts`, `features/tien-bo/fixtures.ts`, `features/tai-khoan/{register-form,login-form,account-page,verify-email}.spec.tsx`.
- `grep CANDIDATE|INTERVIEWER frontend/src` ra 0. Frontend không có chỗ nào rẽ nhánh theo vai trò.
- Kiểm tra: typecheck, lint sạch; backend unit 110/110, frontend 197/197, e2e 103/103.

## 2026-12-14 — Review PR 1 dọn dẹp hướng cũ (T1–T4)
- Subagent `reviewer`: không có lỗi chặn merge. Bảo mật đạt (guard mặc định đóng, vai trò chỉ đọc từ DB, ADMIN chặn trước argon2); migration M1 an toàn khi không có membership ADMIN; không có `any`.
- Đã sửa (chỉ tài liệu): chú thích cũ ở đầu `backend/test/vai-tro.e2e-spec.ts`; bảng tiêu chí trong `plan.md` tách phần còn lại của tiêu chí 4 (`timviec@demo.vn`, `/auth/me` của ADMIN) sang T7.
- Để người dùng quyết: ADMIN không tự xóa được dữ liệu luyện tập (`DELETE /me/practice-data` nằm dưới `@Roles('JOB_SEEKER')` cấp class) lẫn tài khoản; `auth.e2e` vẫn đăng nhập `admin@demo.vn` của seed (đã được đồng ý giữ). Chú thích "membership" trong `auth.service.ts`, `seed.ts` để T6, T7.
- Kiểm tra: typecheck, lint sạch; backend unit 110/110, frontend 197/197, e2e 103/103 (12 file).

## 2026-12-14 — Dọn dẹp hướng cũ T5: M2 bỏ `questions.org_id` (PR 2, nhánh `feat/don-dep-xoa-bang`)
- Nhánh `feat/don-dep-xoa-bang` tách từ `feat/don-dep-huong-cu` (PR 1 chưa merge; thứ tự merge ở `docs/thu-tu-merge.md`).
- `backend/prisma/schema.prisma`: bỏ `Question.orgId`, quan hệ `org`, `@@index([orgId])`, `Organization.questions`.
- Migration mới `backend/prisma/migrations/20261214154635_bo_org_khoi_cau_hoi/migration.sql`, sinh bằng `prisma migrate diff --from-url <DB dev> --to-schema-datamodel` (không dùng `migrate dev`): `DROP CONSTRAINT questions_org_id_fkey`, `DROP INDEX questions_org_id_idx`, `DROP COLUMN org_id`. `grep -ci delete` = 0.
- `backend/prisma/seed.ts`: câu hỏi mẫu tìm theo `title`, không gắn `orgId`.
- `specs/don-dep-huong-cu/khoi-phuc.md` (mới): khôi phục cả DB bằng `pg_restore --clean`, down thủ công M2/M3.
- Test viết trước: `backend/test/schema-don-dep.e2e-spec.ts` (mới) 3 test. Đỏ 3/3: cột `org_id` còn, chưa có migration. (Sửa lỗi của chính test mới: so `uuid` với tham số text, thêm `::uuid`.)
- Quy trình sao lưu (spec mục 6):
  - Backend đang chạy ở cổng 4000 (`node dist/main`, khởi động 13:41, không do phiên này chạy) **không dừng**; M2 không ghi dữ liệu nên chấp nhận, ghi lại ở đây.
  - Sao lưu `~/sao-luu-interview/truoc-M2-20261214-224642.dump` (43 952 byte, quyền 600, `pg_restore --list` đọc được 20 bảng dữ liệu).
  - Đếm trước (DB dev): organizations 1, memberships 2, candidates/interviews/interview_participants/interview_questions 0, questions 1, question_templates 2, test_cases 3, users 4, totp_secret khác null 0, interview_tracks 2, rubric_criteria 8, practice_sessions 1, practice_turns 5, practice_feedback 1, ai_usage 21, practice_daily_usage 1, email_tokens 0, budget_alerts 0, _prisma_migrations 7.
  - Chạy thử: nạp bản sao lưu vào `interview_thu` (`pg_restore --clean --if-exists`, số dòng khớp DB dev), `migrate deploy`, đếm sau: mọi bảng như trước, chỉ `_prisma_migrations` 8. e2e `schema-don-dep` trỏ vào `interview_thu` 3/3 xanh; `migrate diff --exit-code` schema ↔ `interview_thu` rỗng.
  - Đủ điều kiện người dùng đặt (sao lưu > 0 byte, đã thử trên `interview_thu`, số dòng khớp spec, không DELETE) → áp `migrate deploy` lên DB dev. Đếm sau: như trước, `_prisma_migrations` 8.
- Seed chạy thử trên `interview_thu`: thoát 0.
- Kiểm tra: typecheck, lint sạch; backend unit 110/110, frontend 197/197, e2e 106/106 (13 file).

## 2026-12-14 — Dọn dẹp hướng cũ T6: M3 xóa 6 bảng, 3 enum, `users.totp_secret` (PR 2)
- `backend/prisma/schema.prisma`: bỏ model `Organization`, `Membership`, `Candidate`, `Interview`, `InterviewParticipant`, `InterviewQuestion`; enum `OrgRole`, `InterviewStatus`, `ParticipantRole`; `User.totpSecret`, `User.memberships`, `User.participations`; `Question.interviewQuestions`.
- Migration mới `backend/prisma/migrations/20261214155039_xoa_bang_huong_doanh_nghiep/migration.sql` (sinh bằng `prisma migrate diff`): 9 `DROP CONSTRAINT` (FK thứ 10 `questions_org_id_fkey` đã gỡ ở M2), `DROP COLUMN totp_secret`, 6 `DROP TABLE`, 3 `DROP TYPE`. Sắp lại `DROP TABLE` con trước cha như spec mục 1.1 (Prisma xếp theo chữ cái; kết quả như nhau vì FK đã gỡ trước). `grep -ci delete` = 0.
- `backend/prisma/seed.ts`: bỏ "Công ty Demo", membership, `pv@demo.vn`, import `OrgRole`; dòng log mới. (Seed hoàn chỉnh ở T7.) `backend/src/auth/auth.service.ts`: sửa chú thích còn nhắc membership.
- Test viết trước: `backend/test/schema-don-dep.e2e-spec.ts` +10 test M3 (6 bảng, 3 enum, `totp_secret`, bảng giữ tạm còn, migration không DELETE). Đỏ 9/9 (test bảng giữ tạm xanh sẵn vì là hành vi giữ nguyên).
- Quy trình sao lưu:
  - Backend ở cổng 4000 (`node dist/main`, không do phiên này chạy) vẫn không dừng. **Bản build đó dùng Prisma Client cũ, có thể lỗi ở truy vấn `users` không có `select` (cột `totp_secret` đã mất); cần build lại/khởi động lại.**
  - Sao lưu `~/sao-luu-interview/truoc-M3-20261214-225054.dump` (43 308 byte, quyền 600, đọc được 20 bảng dữ liệu).
  - Đếm trước (DB dev): như sau M2 (organizations 1, memberships 2, 4 bảng cũ 0, totp khác null 0, questions 1/2/3, users 4, …, _prisma_migrations 8). Khớp spec mục 1.
  - Chạy thử trên `interview_thu`. Lần đầu lệnh nạp bản sao lưu không chạy (biến `$DC` trong zsh không tách chữ) nên M3 áp lên bản sao trạng thái sau M2 (tương đương DB dev); làm lại đúng quy trình: nạp bản sao lưu trước M3 (`pg_restore --clean`, số dòng khớp DB dev), `migrate deploy`. Đếm sau: questions 1, question_templates 2, test_cases 3, users 4, interview_tracks 2, rubric_criteria 8, practice_sessions 1, practice_turns 5, practice_feedback 1, ai_usage 21, practice_daily_usage 1, email_tokens 0, budget_alerts 0, _prisma_migrations 9; bảng cũ còn 0, enum cũ còn 0, ADMIN 1. e2e `schema-don-dep` trên bản sao 13/13; `migrate diff --exit-code` rỗng. Seed chạy trên bản sao: thoát 0.
  - Đủ điều kiện → áp lên DB dev. Đếm sau trùng khớp bản thử.
- `specs/don-dep-huong-cu/khoi-phuc.md`: điền tên migration và bản sao lưu M3.
- `git diff main -- backend/prisma/migrations` chỉ có thư mục mới (tiêu chí 19).
- Tiêu chí 12 chưa đạt trọn: `CANDIDATE`/`INTERVIEWER` còn trong test token cũ (`roles.guard.spec.ts` tiêu chí 6, `vai-tro.e2e-spec.ts`) và chú thích giải thích tương thích ngược (`role.ts`, `roles.guard.ts`). Không sửa vì chính tiêu chí 6 cần chuỗi đó; hỏi người dùng (ghi ở `docs/bao-cao-dem.md`).
- Kiểm tra: typecheck, lint sạch; backend unit 110/110, frontend 197/197, e2e 116/116 (13 file).

## 2026-12-14 — Dọn dẹp hướng cũ T7: seed mới (PR 3, nhánh `feat/don-dep-seed`)
- Nhánh `feat/don-dep-seed` tách từ `feat/don-dep-xoa-bang` (PR 2 chưa merge).
- `backend/prisma/seed.ts` viết lại: `seedConfig()` (2 vị trí, 8 tiêu chí, câu hỏi mẫu, mọi môi trường) và `seedDemoAccounts()` (chỉ khi `nodeEnvOf(process.env) !== 'production'`). `admin@demo.vn` ADMIN, `timviec@demo.vn` JOB_SEEKER có `dataConsentAt`; cả hai đã xác minh email và xác nhận tuổi. Upsert `update` chỉ đặt lại `role`, không đặt lại mật khẩu. Production in "Bỏ qua tài khoản demo (NODE_ENV=production)". Dòng log cuối theo spec mục 4.2.
- Test viết trước: `backend/test/seed.e2e-spec.ts` (mới). Test tự tạo hai DB tạm `seed_e2e_<ngẫu nhiên>_{dev,prod}` trên cùng Postgres, `migrate deploy`, chạy `prisma db seed` bằng tiến trình con với env tối thiểu, rồi `DROP DATABASE ... WITH (FORCE)` đúng hai DB đó (không đụng DB dev). Đỏ 3/5 (log, `dataConsentAt`, chặn production); 22 và 24 xanh sẵn (T6 đã bỏ tổ chức; upsert cũ đã không đặt lại mật khẩu). Kiểm sau khi chạy: không còn DB `seed_e2e%`.
- `backend/test/auth.e2e-spec.ts` +2 test (tiêu chí 4 phần chuyển sang T7): đăng nhập và `/auth/me` của `admin@demo.vn` → ADMIN, `timviec@demo.vn` → JOB_SEEKER. Xanh ngay khi viết (hành vi đã có từ T2 + seed), là test bổ sung chứ không phải đỏ-xanh.
- Chạy `pnpm --filter backend db:seed` trên DB dev (chỉ upsert): "Seed xong: 2 vị trí luyện tập, 8 tiêu chí, 1 câu hỏi mẫu, 2 tài khoản demo …". `pv@demo.vn` vẫn còn (đã chốt 4).
- Tiêu chí 12: grep còn 13 dòng, đều có chủ đích (test token cũ `CANDIDATE` của tiêu chí 6, chú thích tương thích ngược, test khẳng định bảng/enum đã mất). Hỏi người dùng có nới tiêu chí 12 không.
- Kiểm tra: typecheck, lint sạch; backend unit 110/110, frontend 197/197, e2e 123/123 (14 file).

## 2026-12-14 — Dọn dẹp hướng cũ T8: `RetentionService.purge(now, batch)` (PR 4, nhánh `feat/don-dep-xoa-du-lieu`)
- Nhánh `feat/don-dep-xoa-du-lieu` tách từ `feat/don-dep-seed` (PR 3 chưa merge).
- `backend/src/retention/retention.service.ts` (mới): xóa theo lô (chọn khóa `take: batch` rồi `deleteMany` theo khóa, tối đa 200 lô mỗi bảng, còn thì WARN):
  - `practice_sessions` có `started_at < mốc AND (ended_at < mốc OR ended_at null)` (= `COALESCE(ended_at, started_at) < mốc`), mốc `now − 180 ngày`; trong một `$transaction`: `ai_usage.session_id = null` rồi xóa buổi (lượt, nhận xét xóa theo cascade).
  - `ai_usage` `created_at < now − 365 ngày`; `practice_daily_usage` `day < ngày VN hôm nay − 180 ngày`; `email_tokens` `expires_at < now − 1 ngày`.
  - Một dòng log "Xóa dữ liệu quá hạn: n buổi, n dòng ai_usage, n hạn mức ngày, n token email (ms)", chỉ số đếm.
- `backend/src/retention/retention.module.ts` (mới); chưa đăng ký trong `AppModule` (T9 cùng bộ hẹn giờ).
- Test viết trước: `backend/test/xoa-du-lieu-qua-han.e2e-spec.ts` (mới, 9 test, `now` = 2001-06-01, dữ liệu năm 2000, người dùng `xoahan-e2e-`). Đỏ: trước hết thiếu module; dựng bản rỗng trả 0 thì đỏ 8/9 (test 32 "dữ liệu khác không đổi" xanh sẵn vì không xóa gì). Code thật: 9/9.
- Kiểm tra: typecheck, lint sạch; backend unit 110/110, frontend 197/197, e2e 132/132 (15 file).

## 2026-12-14 — Dọn dẹp hướng cũ T9: hẹn giờ 03:00 giờ VN và 60 giây sau khởi động (PR 4)
- `backend/src/common/vn-time.ts`: `msUntilNextVnTime(now, hour)` (đúng giờ thì hẹn hôm sau).
- `backend/src/retention/retention.scheduler.ts` (mới): `onApplicationBootstrap` chỉ hẹn giờ rồi trả về ngay (60 giây sau khởi động + 03:00 VN hằng ngày), `unref()`, `onModuleDestroy` hủy cả hai, cờ `running` chống chạy chồng, `NODE_ENV=test` không hẹn gì; lỗi chỉ ghi `err.name` + `err.code`. Env qua token `RETENTION_ENV` (mặc định `process.env`) để test truyền env riêng.
- `RetentionModule` đăng ký scheduler; `AppModule` import `RetentionModule`. (e2e dựng `AppModule` với `NODE_ENV=test` nên không tự xóa.)
- Test viết trước: `vn-time.spec.ts` +4 (tiêu chí 36), `retention.scheduler.spec.ts` (mới, 6 test, fake timers: 37, 38, 47, chống chồng, 39). Đỏ: thiếu hàm/lớp. e2e `xoa-du-lieu-qua-han` +1 (39): dựng module với `NODE_ENV=development`, `close()` hủy đúng 2 timer, không gọi `purge`.
- Lần chạy toàn bộ đầu tiên đỏ 2 test do chính test mới viết sai (lần sửa 1/2): (a) test 32 đếm `ai_usage` cả bảng trong khi file e2e khác chạy song song cũng ghi → đếm theo hai người dùng test, thêm một dòng `ai_usage` mới của người dùng khác để kiểm nó còn; (b) test 39 đếm timer bằng `process.getActiveResourcesInfo()`, nhưng timer đã `unref()` không hiện ở đó → theo dõi `setTimeout`/`clearTimeout`. Điều kiểm không đổi.
- Kiểm tra: typecheck, lint sạch; backend unit 120/120, frontend 197/197, e2e 133/133 (15 file).

## 2026-12-14 — Dọn dẹp hướng cũ T10: `GET /health` bỏ số người dùng, DB lỗi trả 503 (PR 4)
- `backend/src/health.controller.ts`: trả `{ status: 'ok', db: 'connected' }`; `SELECT 1` lỗi → 503 `{ statusCode: 503, message: 'DB không kết nối được' }`, không trả lỗi gốc của Prisma.
- Test viết trước: `backend/src/health.controller.spec.ts` (mới, 2 test, tiêu chí 40, 41) đỏ 2/2; `backend/test/auth.e2e-spec.ts` thêm test mới kiểm body (tiêu chí 40), đỏ vì còn `users`. Test cũ "/health vẫn công khai" giữ nguyên.
- **Test chập chờn có sẵn** (không do task này): `frontend/src/features/tien-bo/progress-page.spec.tsx` "tiêu đề, biểu đồ có bảng số liệu…" đỏ khoảng 1/3 lần chạy (`get` chưa được gọi khi tiêu đề đã hiện). Chạy riêng 3 lần: xanh, đỏ, xanh; chạy toàn bộ lại: 197/197. Chưa sửa; để `/fix` (ghi ở `docs/bao-cao-dem.md`).
- Kiểm tra: typecheck, lint sạch; backend unit 122/122, frontend 197/197 (lần chạy lại), e2e 134/134.

## 2026-12-14 — Playwright với backend thật cho luồng chính, thêm vào job e2e của CI (PR 5, nhánh `feat/e2e-backend-that`)
- Nhánh `feat/e2e-backend-that` tách từ `feat/don-dep-xoa-du-lieu` (PR 4 chưa merge; cần seed mới và DB sau M3).
- `frontend/playwright.that.config.ts` (mới): tự dựng backend thật ở cổng 4100 (build `tsc` ra `backend/dist-e2e/` để không ghi đè `dist/` của tiến trình đang chạy ở 4000; `node --env-file-if-exists=.env`) với `AI_API_KEY` rỗng (AI giả, không tốn tiền), `SMTP_HOST` rỗng, `JWT_SECRET` riêng; frontend `next dev` ở 3100 trỏ `/api` sang 4100. Một worker, một trình duyệt desktop.
- `frontend/e2e/luong-chinh.that.ts` (mới): đăng ký người dùng mới `that-e2e-<giờ>@test.vn` → đánh dấu email đã xác minh bằng SQL (`prisma db execute` của backend, không thêm thư viện) → trang chủ "Còn 3/3" → thiết lập Fresher 3 câu → hộp đồng ý → câu 1, trả lời ngắn bị hỏi tiếp, trả lời đủ sang câu 2 → kết thúc → nhận xét 4 tiêu chí, 3 việc cần cải thiện → danh sách "Đã chấm" → trang chủ "Còn 2/3" → xóa tài khoản → đăng nhập lại bị từ chối. `afterAll` xóa người dùng `that-e2e-` còn sót nếu test dừng giữa chừng.
- `frontend/package.json`: script `test:e2e:that`. `.gitignore`: `frontend/e2e/.ket-qua-that/`, `backend/dist-e2e/`.
- `.github/workflows/ci.yml` job `e2e-backend`: cài Chromium, chạy `test:e2e:that`, lưu kết quả Playwright 7 ngày khi lỗi.
- Đây là test bổ sung cho hành vi đã có (không phải đỏ-xanh cho code mới). Lần chạy đầu đỏ ở bước cuối do bộ chọn `getByLabel('Mật khẩu')` trùng nút "Hiện mật khẩu", thêm `exact: true` → xanh (13 giây). Sau khi chạy: không còn người dùng `that-e2e-`, cổng 4100/3100 đã đóng.
- Chưa kiểm được trên GitHub Actions (máy không có `gh`); xem tab Actions của nhánh.
- Kiểm tra: typecheck, lint sạch; backend unit 122/122, frontend 197/197, e2e backend 134/134, Playwright (giả) 40/40, Playwright (thật) 1/1.

## 2026-12-14 — Màn 47: trang 404 và trang lỗi chung (PR 6, nhánh `feat/man-47-trang-loi`)
- Nhánh `feat/man-47-trang-loi` tách từ `feat/e2e-backend-that` (PR 5 chưa merge).
- `specs/trang-loi/spec.md` (mới, **Chờ duyệt**): làm theo danh sách việc người dùng giao (mục 6), chưa qua bước duyệt spec như CLAUDE.md quy định; người dùng xem lại khi review PR. Chỉ khối "1. Lỗi 404" của màn 47 thuộc bản đầu; khối 2–6 thuộc hướng cũ/ngoài phạm vi.
- `frontend/src/features/he-thong/system-state.tsx` (mới): `NotFoundView`, `ErrorView` dựng bằng `StatusCard`, `Logo`, `Button`, `Icon`; `ErrorView` không hiện `error.message`, chỉ hiện "Mã lỗi: <digest>" khi có.
- `frontend/src/app/not-found.tsx`, `frontend/src/app/error.tsx` (mới). Đọc tài liệu Next 16.5 trong `node_modules/next/dist/docs`: `error.tsx` nhận `{ error, retry }` (không còn `reset`), `error` có kiểu `unknown`.
- Test viết trước: `system-state.spec.tsx` (4 test) đỏ vì chưa có module → xanh. `frontend/e2e/he-thong.e2e.ts` (mới): `/duong-dan-khong-ton-tai` trả HTTP 404, tiêu đề, link về `/`, không cuộn ngang, ảnh `e2e/anh/{desktop,mobile}/50-trang-404.png` (viết sau khi đã có `not-found.tsx`, nên không có bước đỏ cho e2e).
- So với ảnh Stitch (`docs/thiet-ke/chung/cac-trang-thai-he-thong.png`, khối 1): nhãn "404" là badge phía trên icon (Stitch: chữ mono màu primary dưới icon); icon tròn 80px (Stitch: ô vuông bo góc ~48px); nút "Về trang chủ" rộng hết thẻ, có đường kẻ phía trên (Stitch: nút gọn giữa thẻ); có logo phía trên (Stitch là thư viện 6 khối). Ba điểm đầu theo quy tắc "thẻ trạng thái" đã chốt trong `docs/he-thong-thiet-ke.md` (giống màn xác thực email).
- Kiểm tra: typecheck, lint sạch; backend unit 122/122, frontend 201/201, e2e backend 134/134, Playwright 42/42.

## 2026-12-14 — Đổi tên giao diện "InterviewHub" → "Luyện phỏng vấn với AI" (PR 7, nhánh `feat/doi-ten-giao-dien`)
- Nhánh `feat/doi-ten-giao-dien` tách từ `feat/man-47-trang-loi` (PR 6 chưa merge).
- `frontend/src/lib/ten-san-pham.ts` (mới): `TEN_SAN_PHAM` và `tieuDeTrang` (`title.template` "%s — Luyện phỏng vấn với AI" cho root layout).
- 22 file `frontend/src` + 1 file e2e: logo, `layout.tsx` (template), 12 trang chỉ còn phần tiêu đề riêng ("Đăng nhập"…; `/luyen-tap` đổi "Luyện phỏng vấn" thành "Các buổi luyện" để khỏi lặp với tên), trang giới thiệu (title đầy đủ vì cùng segment với root layout), ảnh chia sẻ (dòng lớn đổi thành "Phỏng vấn thử cho người tìm việc" để khỏi lặp tên), chính sách dữ liệu, chân trang, `aria-label` cột giới thiệu ở đăng nhập/đăng ký.
- Giữ nguyên khóa `localStorage` `interviewhub.token` (không hiển thị; đổi sẽ đăng xuất mọi người).
- Test viết trước, đỏ: `ten-san-pham.spec.ts` (mới, 2), `logo.spec.tsx` (mới, 2), `quy-uoc.spec.ts` thêm luật "không còn tên cũ" (25 dòng vi phạm). Sau khi sửa: xanh.
- Sửa 3 test cũ vì hành vi (tên hiển thị) đã đổi theo yêu cầu; chỉ đổi chuỗi mong đợi, điều kiểm giữ nguyên (bảng trong commit message): `landing-page.spec.tsx` chân trang, `privacy-page.spec.tsx` link về trang giới thiệu, `e2e/tai-khoan.e2e.ts` vùng giới thiệu ẩn trên mobile.
- Xem ảnh 390px/1366px: logo dài không gây cuộn ngang (Playwright kiểm `scrollWidth`); trên mobile app shell chỉ hiện ô logo.
- Kiểm tra: typecheck, lint sạch; backend unit 122/122, frontend 206/206, Playwright 42/42.

## 2026-12-14 — Sửa `docs/thiet-ke/danh-sach.md` (PR 8, nhánh `docs/sua-danh-sach-man`)
- Bỏ ô thừa `||` ở dòng màn 11–14 (bảng lệch cột); cả 51 dòng giờ đủ 8 cột.
- Cột "Đã dựng": màn 15 "✓" → "Có (`tien-bo`)" cho cùng kiểu; màn 47 "Một phần" (404 + trang lỗi chung, `trang-loi`); màn 51 "Có" (dùng chung trang nhận xét màn 14 ở 390px).
- `docs/lo-trinh.md`: đánh dấu xong việc đổi tên giao diện.
- Chỉ sửa tài liệu; không chạy lại test.

## 2026-12-14 — Review gộp PR 1–8 và các câu người dùng chốt
- **Màn 47 làm trước khi spec được duyệt:** `specs/trang-loi/spec.md` (trạng thái "Chờ duyệt") được viết và làm luôn trong lượt chạy
  đêm vì nằm trong danh sách việc, trái quy trình 1 của CLAUDE.md. Người dùng sẽ đọc và duyệt sau; nếu spec đổi thì sửa code theo.
- Review gộp `main...docs/sua-danh-sach-man` (subagent `reviewer`): không có vấn đề Nặng/Vừa; 8 vấn đề Nhẹ. Sửa trên nhánh
  `fix/sau-review`: mock `CANDIDATE` ở 3 file e2e, seed dùng `requiresProductionConfig`, test tiến bộ đỏ ngẫu nhiên, tiêu chí 12.
  Các vấn đề Nhẹ còn lại (job xóa chạy khi Playwright backend thật, `ai_usage` sót khi test dừng giữa chừng, nửa sau tiêu chí 21,
  thứ tự test seed, `HomeLink` thiếu viền focus, thời gian job CI) ghi ở `docs/bao-cao-dem.md` để làm sau.
- Kiểm tra đầy đủ trên `docs/sua-danh-sach-man`: typecheck, lint sạch; unit backend 122/122, frontend 206/206; e2e backend 134/134
  (15 file); Playwright API giả 42/42; Playwright backend thật 1/1.
- Người dùng chốt câu hỏi mở FR-07 6–8 (ghi trong spec, nhánh `spec/fr07-stream`); review gộp PR 2–8 một lần, tạo một PR duy nhất
  `main...docs/sua-danh-sach-man`.

## 2026-12-15 — Sửa sau review gộp (nhánh `fix/sau-review`, tách từ `docs/sua-danh-sach-man`)
- **Test tiến bộ đỏ ngẫu nhiên** (`/fix`, commit riêng): tiêu đề h1 render cùng lần với `View`, `progressApi.get` chạy trong
  `useEffect` sau đó; test kiểm `get` ngay khi thấy tiêu đề nên phụ thuộc thứ tự hàng đợi timer của Node. Tái hiện bằng test tạm
  (lúc tiêu đề vào DOM, `get` đã gọi 0 lần, 5/5), test tạm đã xóa. Sửa: kiểm `get` sau khi bảng hiện; điều kiện giữ nguyên
  (bảng test cũ/mới trong commit). Chạy riêng file 20 lần liên tiếp đều xanh.
- **Seed** (người dùng chốt câu 6, theo reviewer): chỉ tạo tài khoản demo khi `NODE_ENV` là `development` hoặc `test`; trống,
  chỉ dấu cách, `Production`, `staging` đều bỏ qua (thông báo khác cho production và cho trống/không hợp lệ). Test e2e 25 (4 ca,
  truyền `NODE_ENV: ''` vì `prisma.config.ts` nạp `backend/.env` bằng dotenv, không ghi đè biến đã có), 26 (`test` → có demo).
  Đỏ trước (4 ca), xanh sau. CI: bước "Seed dữ liệu" thêm `env: NODE_ENV: test` (trước đây CI không đặt `NODE_ENV`, nên sau thay
  đổi này sẽ mất tài khoản demo mà e2e cần). Máy dev: `db:seed` cần `NODE_ENV=development` trong `.env` (`.env.example` đã có).
  Spec dọn dẹp: mục 4.2 và tiêu chí 23a.
- **Mock e2e** (câu 5): `role: 'CANDIDATE'` → `'JOB_SEEKER'` ở `luyen-tap.e2e.ts`, `tai-khoan.e2e.ts` (2 chỗ), `tien-bo.e2e.ts`
  (review thấy thêm 2 file ngoài file đã biết). Test quét mới trong `quy-uoc.spec.ts` (đỏ 4 dòng trước khi sửa) giữ cho `e2e/` không
  còn `CANDIDATE`/`INTERVIEWER`.
- **Tiêu chí 12** viết lại thành lệnh grep có loại trừ: chú thích đánh dấu `(vai-tro-cu)` (3 chú thích + 1 dòng kiểm "đã không còn"
  trong `seed.e2e-spec.ts` được đánh dấu), test tương thích token cũ, test kiểm "đã không còn". Lệnh ra 0 dòng.
- Trả quyền 644 cho 8 file bị đổi thành 600 do cách "ghi file tạm rồi `mv`" (`mktemp` tạo file 600). Git không lưu quyền đọc nên
  repo không đổi; lần sau dùng `cat file-tạm > file-gốc` hoặc `chmod` sau `mv`.
- Kiểm tra: typecheck, lint sạch; unit backend 122/122, frontend 207/207; e2e backend 139/139 (15 file); Playwright API giả 42/42;
  Playwright backend thật 1/1.
## 2026-12-14 — FR-07 stream: cập nhật spec và kế hoạch, DỪNG (nhánh `spec/fr07-stream`)
- `specs/buoi-luyen-chu/spec.md`: bản cập nhật FR-07 theo `docs/srs-v2.md` mục 9.1, trạng thái **chờ duyệt**. Thêm mục
  "Stream lượt AI (FR-07)" (Q1–Q8): một lời gọi, JSON `{action,text}` đọc dần, `action.enum` theo từng lượt; lượt đầu tách
  sang `POST /practice-sessions/:id/opening`; SSE trên POST với `delta`/`done`/`error`; lưu khi xong; không thử lại lượt hỏi
  sai khuôn; `CLOSING` rồi client gọi `/end`; hủy khi client ngắt; `ai_usage.latency_first_token_ms` và SQL P95; hai biến
  `AI_MODEL_TURN`/`AI_MODEL_FEEDBACK`. Đổi vai trò ghi trong spec sang `JOB_SEEKER`, điền số đã chốt (3 buổi, 180 ngày).
  Thêm 16 tiêu chí nghiệm thu và câu hỏi mở 6–8.
- `specs/buoi-luyen-chu/plan-fr07.md`: T1–T8, chưa làm task nào.
- **Lý do dừng:** đúng điểm dừng "xong mục 9" của lượt chạy đêm. Ngoài ra CLAUDE.md quy định không code khi spec chưa được
  duyệt; bản cập nhật có 3 câu hỏi cần chốt (6: trả lượt ngày khi lượt đầu lỗi, ngoại lệ của FR-05; 7: bỏ tự thử lại lượt hỏi
  sai khuôn; 8: chạy thử Haiku bằng khóa thật).
- Chỉ sửa tài liệu; không chạy lại test.

## 2026-12-15 — Duyệt spec FR-07, xóa nhánh đã merge
- `main` (`235c6e1`) có đủ PR #7, #8, #9, #10. Kiểm tra trên `main`: typecheck, lint sạch; unit backend 122/122, frontend 207/207;
  e2e backend 139/139; Playwright API giả 42/42 (lần đầu 9 test quá 30 giây do Next dev biên dịch lại sau khi đổi nhánh, chạy lại
  xanh); backend thật 1/1.
- Xóa 15 nhánh mà `git branch --merged main` / `git branch -r --merged main` xác nhận đã merge, cả local và GitHub (người dùng
  duyệt danh sách). Còn lại `main`.
- Spec FR-07 **Đã duyệt** với chỉnh sửa: Q1 so sánh (a) JSON + bộ đọc dần và (b) giao thức chữ `ACTION: <...>`, chọn (b) (ít code,
  không rủi ro escape; bù bằng kiểm chặt dòng đầu); `/opening` gọi lại an toàn (có câu đầu thì trả lại, đang dở thì 409, khóa theo
  buổi trong bộ nhớ); `/end` gọi lại an toàn, mở lại trang có `CLOSING` chưa chấm thì tự gọi `/end`; lượt hỏi 30 giây tổng, 10 giây
  chữ đầu, SDK không tự thử lại; mentor để sau; câu pháp lý/máy chủ/email để khi deploy. `plan-fr07.md` viết lại theo 3 PR tuần tự.

## 2026-12-15 — T1 FR-07: hai biến model (nhánh `feat/fr07-a-cau-hinh`)
- `AI_MODEL` thay bằng `AI_MODEL_TURN` (mặc định `claude-haiku-5-5`) và `AI_MODEL_FEEDBACK` (mặc định `claude-sonnet-5-5`);
  `AI_MODEL` không còn được đọc, còn đặt thì cảnh báo lúc khởi động.
- `backend/src/ai/ai-config.ts` (mới, hàm thuần): `aiConfigFromEnv`, `aiModelsFromEnv`, bảng giá `AI_PRICES` (chuyển từ
  `ai.module.ts`), `isPricedModel`. `AiConfig.model` → `models: {turn, feedback}`; `AnthropicAiProvider` chọn model theo `purpose`.
- `config/env-check.ts`: model không có trong bảng giá (kể cả `fake`) → lỗi khởi động ở production, cảnh báo ở dev/test; chỉ nêu
  tên biến, không in tên model. `.env.example` cập nhật; người dùng tự sửa `.env` của mình.
- File: `ai-config.ts`, `ai-config.spec.ts`, `ai.service.ts`, `ai.module.ts`, `anthropic-ai.provider.ts`, `ai-provider.factory.ts`,
  `env-check.ts` và các `*.spec.ts` tương ứng, `.env.example`, `plan-fr07.md`.
- Kiểm tra: typecheck, lint sạch; unit backend 134/134 (thêm 12), frontend 207/207; e2e backend 139/139.

## 2026-12-15 — T2 FR-07: migration `ai_usage.latency_first_token_ms` (nhánh `feat/fr07-a-cau-hinh`)
- Test viết trước (subagent `tester`): `backend/test/fr07-schema.e2e-spec.ts`. Đỏ 3/3 đúng lý do (cột chưa có; Prisma
  `Unknown argument 'latencyFirstTokenMs'`; chưa có thư mục migration).
- `schema.prisma`: `AiUsage.latencyFirstTokenMs Int? @map("latency_first_token_ms")` (`prisma format` căn lại khối).
  Migration `20261215123726_ai_usage_latency_chu_dau` sinh bằng `prisma migrate diff`: một dòng `ALTER TABLE ... ADD COLUMN ...
  INTEGER`; không có DELETE/DROP/UPDATE/TRUNCATE.
- Quy trình như M2/M3: `pg_dump` → `~/sao-luu-interview/truoc-T2-20261215-123727.dump` (31.621 B); nạp vào `interview_thu`
  (`pg_restore --clean`), `migrate deploy`, e2e mới 3/3, `migrate diff --exit-code` rỗng; rồi `migrate deploy` lên `interview`.
  `ai_usage` trước/sau: 41/41, md5 nội dung (id, model, token, chi phí, thời điểm) không đổi, cột mới null ở mọi dòng;
  `_prisma_migrations` 9 → 10.
- Plan: câu chữ T1 khớp code (`models.turn`/`models.feedback`). Lộ trình: thêm việc tách DB e2e riêng (`interview_test`), sau FR-07.
- Kiểm tra: typecheck, lint sạch; unit backend 134/134, frontend 207/207; e2e backend 142/142 (16 file).

## 2026-12-15 — Review PR A (FR-07 T1 + T2), sửa 2 vấn đề Vừa
- Subagent `reviewer`: không có Nặng; 2 Vừa (đều có từ trước PR); 5 Nhẹ (để lại, xem báo cáo trong hội thoại).
- Vừa 1, `AI_MONTHLY_BUDGET_USD`: `Number('')` = 0 làm mọi lượt 503; `'20usd'` → NaN làm `BigInt()` ném lỗi. Sửa:
  `parseMonthlyBudgetUsd` (rỗng → 20, không phải số dương hữu hạn → null); env-check: production lỗi khởi động
  `AI_MONTHLY_BUDGET_USD (không phải số dương)`, dev/test cảnh báo và dùng 20. Hàm `aiModelProblems` đổi tên `aiCostConfigProblems`.
- Vừa 2, chi phí theo model API trả về (có thể là model dự phòng) mà không có giá thì ghi 0: nay tính theo giá đắt nhất trong
  bảng và `log.warn` chỉ nêu tên model.
- Test viết trước, đỏ 5 đúng lý do (`expected +0 to be 20`, `expected 0n to be 8000n`, env-check chưa báo); sau sửa: typecheck,
  lint sạch; unit backend 141/141, frontend 207/207; e2e backend 142/142.

## 2026-12-15 — PR A đã merge; mở PR B (nhánh `feat/fr07-b-stream`), sửa tài liệu Nhẹ 3, 4
- PR #11 (PR A) đã merge vào `main` (`c15dc5d`). Nhánh `feat/fr07-b-stream` tách từ `main` mới.
- Nhẹ 3: `specs/buoi-luyen-chu/spec.md` (bảng giá ở `ai-config.ts`), `specs/kiem-tra-bien-moi-truong/spec.md` (hai biến model
  thay `AI_MODEL`).
- Nhẹ 4: thống nhất định nghĩa `latency_first_token_ms` = từ lúc server nhận yêu cầu tới lúc gửi `delta` đầu tiên cho client
  (spec Q7, NFR-01, chú thích `schema.prisma`); không có `delta` → `null`. Ghi rõ giới hạn 10 giây chờ chữ đầu (Q4a) là giới hạn
  hủy, đo khác chỉ số này. Chú thích `///` không đổi DB (`migrate diff --exit-code` rỗng).
- Nhẹ 5 chấp nhận (kiểm tay, có trong nhật ký); Nhẹ 6 sửa trong PR B; Nhẹ 7 làm trong T4. Lộ trình: thêm `AI_ENABLED` (chưa làm).
- Kiểm tra: typecheck sạch; unit backend 141/141, frontend 207/207.

## 2026-12-15 — T3 FR-07: bộ tách dòng ACTION và nhà cung cấp stream (nhánh `feat/fr07-b-stream`)
- Giao thức (b) đã chốt: dòng đầu `ACTION: <ASK|FOLLOW_UP|NEXT|CLOSE>`, sau `\n` đầu tiên là chữ thuần.
- `turn-protocol.ts` (mới): `ActionLineParser` gom tới `\n` đầu (tối đa 40 ký tự, quá thì lỗi ngay), kiểm hành động theo danh
  sách của lượt, bỏ khoảng trắng đầu, dòng ACTION không lọt ra; sai khuôn → `AiInvalidOutputError` (không chứa chữ AI viết).
- `ai.provider.ts`: `AiStreamRequest`, `TurnStreamEvent` (`start`/`text`/`usage`), `streamTurn(req, signal)` bắt buộc.
- `FakeAiProvider.streamTurn`: kịch bản `chunkSize`, `delayMs`, `failAfterChunks`, `firstLine`, `hang` (`before-first`/`mid`), hủy được.
- `AnthropicAiProvider.streamTurn`: SDK `stream: true`, model lượt hỏi, effort thấp, không ép JSON, không `fallbacks` (chạy lại giữa
  chừng sẽ nối thêm dòng ACTION); `signal`, `maxRetries: 0`, timeout 30 giây; refusal → lỗi, `max_tokens` → sai khuôn, cả hai phát
  `usage` trước. Factory nối `create`/`createStream`. `prompts.ts`: `buildStreamTurnPrompt` (prompt JSON cũ giữ tới T5).
- Test cũ chỉ đổi dữ liệu mẫu theo kiểu mới (`createStream: vi.fn()`; hai lớp giả trong `ai.service.spec.ts` thêm `streamTurn` rỗng).
- Kiểm tra: typecheck, lint sạch; unit backend 175/175 (thêm 34), frontend 207/207; e2e backend 142/142.

## 2026-12-15 — T4 FR-07: AiService.streamTurn (nhánh `feat/fr07-b-stream`)
- `ai.service.ts`: `streamTurn(ctx, allowed, owner, { signal?, receivedAt? })` kiểm trần trước (503, chưa gọi AI), trả async
  generator chỉ phát phần chữ (dòng ACTION đi qua `ActionLineParser`), hết lượt trả `{ action, text }`. Hẹn giờ 10 giây chờ mẩu
  đầu và 30 giây cả lượt; mỗi lần chờ mẩu kế đều đua với tín hiệu hủy (không tin nhà cung cấp tự dừng). Lỗi là `AiTurnError`
  mã `AI_UNAVAILABLE` / `AI_INVALID` / `CANCELLED`, câu tiếng Việt cố định. `finally` hủy lời gọi và ghi đúng một dòng
  `ai_usage` (nếu nhà cung cấp đã nhận) kèm `latency_first_token_ms` = từ lúc server nhận yêu cầu tới delta đầu cho client
  (null nếu chưa có). Log một dòng JSON không có nội dung. `record()` nhận thêm độ trễ; lượt chấm để null.
- `ai.service.stream.spec.ts` (mới, 21 test, đồng hồ giả): 503 trước khi gọi, prompt (b), chỉ phát chữ, token cuối, latency
  600 ms / mặc định / null, sai khuôn không thử lại vẫn ghi chi phí, lỗi trước/giữa chừng, 10 giây, 30 giây, dọn hẹn giờ, hủy
  giữa chừng / từ trước / `return()`, log không lộ nội dung, DB lỗi không che kết quả; Nhẹ 7: hai model hai giá.
- `/review` T3 + T4: không Nặng; Vừa 1 (token ra ghi thiếu khi lượt dừng giữa chừng, đúng chữ spec Q7 nhưng đếm thiếu) chờ
  quyết định; 10 mục Nhẹ để lại.
- Kiểm tra: typecheck, lint sạch; unit backend 196/196, frontend 207/207; e2e backend 142/142.

## 2026-12-15 — Review T3+T4 Vừa 1: ước lượng token ra khi lượt dừng giữa chừng; plan cách A (nhánh `feat/fr07-b-stream`)
- Spec Q7 (chốt): lượt dừng khi chưa có usage cuối → `output_tokens = max(số đã báo, ceil(ký tự đã nhận / 2))`, tính cả dòng
  ACTION; có usage cuối thì dùng đúng số đã báo. `AiService.runTurn` đếm ký tự thô và áp quy tắc trong `finally`.
- Test mới (đỏ trước: 3 ca ghi 0): hủy giữa chừng 21 ký tự → 11; quá 30 giây; sai khuôn trước usage → 12; có usage cuối nhỏ hơn
  ước lượng → giữ 4; chưa có ký tự (10 giây) → 0. Đổi 1 test (lỗi giữa chừng: 0 → 8 token, 1000n → 1040n).
- Plan: cách A giữ main không hỏng giữa PR B và PR C (`Accept: text/event-stream`, `/opening`, `?opening=later`, chú thích
  `TAM-FR07: xóa ở PR C`); bỏ `nextTurn` dời sang T7a của PR C với tiêu chí grep `TAM-FR07` ra 0; Nhẹ 1, 2, 4, 5 vào commit đầu
  T5; Nhẹ 10 vào T5 kèm test e2e đóng kết nối giữa chừng vẫn ghi `ai_usage`.
- Để sau (Nhẹ từ review T3+T4): (3) sửa ghi chú timeout SDK — với stream chỉ chặn tới lúc có header, giới hạn cả lượt do
  AiService đếm; (6) lỗi lượt hỏi đang ra hai dòng log (warn + JSON), nên gộp `errorName` vào dòng JSON; (8) dòng ACTION đúng
  40 ký tự kèm `\r` mà `\n` rơi sang mẩu sau bị báo sai khuôn; (9) kiểu trả về khiến `return()` phải truyền kết quả giả.
- Kiểm tra: typecheck, lint sạch; unit backend 201/201, frontend 207/207.

## 2026-12-15 — T5 FR-07 (phần 1): Nhẹ 1, 2, 4, 5 từ review T3+T4 (nhánh `feat/fr07-b-stream`)
- Nhẹ 1: `AiService.runTurn` gọi `return()` cho iterator nhà cung cấp khi dừng (không await), để `finally` của nhà cung cấp chạy.
- Nhẹ 2: `AnthropicAiProvider.streamTurn`: `stop_reason` khác `end_turn` / `stop_sequence` / null (và khác `refusal`) → báo usage
  rồi `AiInvalidOutputError("dừng giữa chừng (<lý do>)")`, không lưu nửa câu.
- Nhẹ 4: test AiService: `max_tokens` → AI_INVALID, refusal → AI_UNAVAILABLE, hủy khi bên gọi dừng ở `yield` → CANCELLED, mới có
  mẩu thô thì chỉ còn giới hạn 30 giây (bốn ca này xanh ngay: chốt hành vi đã có).
- Nhẹ 5: signal đã hủy từ trước → `AiTurnError('CANCELLED')`, không gọi nhà cung cấp, không ghi `ai_usage`.
- Test: đỏ trước 7 ca (4 Nhẹ 2, 2 Nhẹ 1, 1 Nhẹ 5). Lớp giả `ScriptProvider` thêm cờ `cleaned` (chỉ thêm quan sát).
- Kiểm tra: typecheck, lint sạch; unit backend 215/215, frontend 207/207; e2e backend 142/142.

## 2026-12-15 — T5 FR-07: API stream + gọi lại an toàn, kèm sửa review T5 (nhánh `feat/fr07-b-stream`)
- Cách A (giữ main không hỏng tới PR C): `POST /practice-sessions?opening=later` không gọi AI; `POST /:id/opening` (mới) stream
  câu đầu; `answers` có `Accept: text/event-stream` thì stream, không có thì JSON cũ. Code tạm gắn `TAM-FR07` (10 chỗ, 5 file).
- `practice/sse.ts` (mới): `writeTurnStream` ghi SSE `delta`/`done`/`error`, luôn đọc generator tới hết (khóa được nhả,
  `ai_usage` được ghi kể cả khi client ngắt hoặc ghi header lỗi); `abortOnClose`. `practice/session-locks.ts` (mới): khóa
  theo buổi trong bộ nhớ. `practice/practice.errors.ts` (mới): `TurnDone`, `TurnConflictError` (CONFLICT).
- `practice.service.ts`: `openingStream` (gọi lại → trả lượt đã có, không gọi AI; lỗi AI → trả lượt ngày, xóa buổi 0 lượt,
  `ai_usage` bỏ liên kết; hủy → giữ buổi), `answerStream` (danh sách hành động theo lượt; lưu câu trả lời + lượt AI cùng lúc;
  CLOSE → CLOSING, không chấm), `end` gọi lại an toàn (đã kết thúc → 200 kết quả có sẵn).
- `AiConfig.turnTimeouts` (không bắt buộc, chỉ e2e đặt 300/800 ms). Gắn `TAM-FR07` cho `nextTurn`, `buildTurnPrompt`,
  `TURN_SCHEMA`, `parseTurn`.
- Review T5 (người dùng): lỗi 1 đọc buổi → lấy khóa → đọc lại (`/end` hai lần chỉ chấm một lần; `/end` chen lúc câu trả lời đầu
  vừa lưu thì chấm, không bỏ dở; `answers`/`/opening` thấy buổi đổi → 409, không gọi AI); lỗi 2 nhánh JSON cũ lấy cùng khóa;
  lỗi 3 ghi header nằm trong `try`, generator luôn được đọc hết; lỗi 5 thông báo 409 "Câu hỏi đầu đang được tạo" và thông báo
  chung khi `/end` gặp khóa. Lỗi 4 chấp nhận: trả lượt ngày theo `vnDay(startedAt)`, buổi tạo sát 0h có thể lệch một ngày
  (ghi trong plan T5). Plan T7: xử lý 409 trước câu đầu và `/end` 409 ngay sau khi hủy stream.
- Test: e2e `fr07-stream.e2e-spec.ts` 27 test (tester viết; trên HEAD sạch 27/27 đỏ đúng lý do); unit `practice.service.spec.ts`
  10 (Prisma giả có cổng, đỏ 9/9 trước khi sửa), `sse.spec.ts` 13, `session-locks.spec.ts` 3, `turnTimeouts` 1.
  Đổi 1 test e2e cũ theo spec Q5 (`/end` trên COMPLETED: 409 → 200).
- Chưa chạy Playwright backend thật (`test:e2e:that`); giao diện chưa đổi, luồng cũ giữ nguyên.
- Kiểm tra: typecheck, lint sạch; unit backend 242/242, frontend 207/207; e2e backend 169/169 (17 file).

## 2026-12-15 — Nhẹ 6 (review PR A): cảnh báo cấu hình AI khi chưa đặt NODE_ENV
- `config/env-check.ts`: nhánh `NODE_ENV` chưa đặt trước đây trả sớm, chỉ có một cảnh báo NODE_ENV, nên máy chạy không đặt
  NODE_ENV không thấy cảnh báo model không có giá / trần tháng sai / `AI_MODEL` cũ. Nay thêm các cảnh báo đó (giống
  development/test), vẫn không kiểm biến production, không in giá trị biến.
- Test (`env-check.spec.ts`): 24b (gộp model + `AI_MODEL` cũ + trần sai, không lộ giá trị), 24c (chỉ model không có giá),
  24d (trần `abc`, `0`, `-5`). Đỏ 3/3 khi tạm bỏ bản sửa, test cũ 37/37 xanh; test 24 (`{}` → đúng một cảnh báo) không đổi.
- CI của `7b0e0bb` xanh, gồm Playwright với backend thật (`test:e2e:that`).
- Kiểm tra: typecheck, lint sạch; unit backend 245/245, frontend 207/207; e2e backend 169/169.

## 2026-12-15 — Sửa e2e chập chờn: test trần ngân sách làm file khác nhận 503
- CI của `a2055b7` đỏ: `fr07-stream.e2e-spec.ts` (ca "cả lượt quá giới hạn tổng") nhận 503 khi tạo buổi. Nguyên nhân: hai test
  trần (`practice.e2e-spec.ts`, `fr07-stream.e2e-spec.ts`) thêm tạm một dòng `ai_usage` 10.000 USD vào tháng hiện tại; trần tính
  trên tổng cả DB, các file e2e chạy song song trên cùng DB nên file khác thấy "chạm trần". "Để cuối" chỉ có tác dụng trong
  một file. Tái hiện: chạy lặp test trần của `practice.e2e` ở nền trong lúc chạy `fr07-stream` → 2 test đỏ, có 503.
- Sửa: mỗi test trần dựng một app riêng (cùng DB) có `AI_CONFIG` với `monthlyBudgetUsd: 0` (dựng trực tiếp, vì
  `parseMonthlyBudgetUsd` không nhận 0), không thêm chi phí giả. Điều kiểm giữ nguyên (xem bảng trong commit).
- Grep thư mục test: các chỗ khác thêm `ai_usage` chỉ 0 hoặc 1 micro-USD (`fr07-schema`, `tai-khoan`, `xoa-du-lieu-qua-han`)
  hoặc ngày năm 2098 (`canh-bao-chi-phi*`), không ảnh hưởng trần.
- Sau sửa: cùng kịch bản tranh chấp, cả hai chiều, 7/7 lượt xanh. Typecheck, lint sạch; unit backend 245/245, frontend
  207/207; e2e backend 169/169.

## 2026-12-15 — Spec + T1 hồ sơ, đổi mật khẩu (nhánh `feat/doi-mat-khau-ho-so`, worktree `../interview-app-ho-so`)
- Spec `specs/ho-so-mat-khau/spec.md` duyệt: đổi mật khẩu đăng xuất mọi nơi khác; không gửi email báo đổi; sai mật khẩu hiện
  tại trả 401 như `DELETE /me`. Làm ở worktree riêng vì thư mục chính đang ở nhánh FR-07 của phiên khác.
- Test viết trước: `test/ho-so-mat-khau.e2e-spec.ts` (10 test) và 1 ca 429 trong `gioi-han.e2e-spec.ts`. Đỏ 11/11 đúng lý do
  (404, route chưa có).
- Code: `UpdateProfileDto`, `ChangePasswordDto`; `AuthService.updateProfile`, `changePassword` (kiểm mật khẩu hiện tại, chặn trùng,
  một transaction ghi hash + `passwordChangedAt` và vô hiệu link đặt lại chưa dùng, ký token mới sau khi ghi);
  `PATCH /me`, `POST /me/password` (ThrottlerGuard) trong `AccountController`.
- Test "token cũ hết hiệu lực" đợi sang giây mới trước khi đổi, vì JWT `iat` tính bằng giây (spec mục Giới hạn).
- Kiểm tra: typecheck, lint sạch; unit backend 141/141; e2e backend 153/153 (17 file).

## 2026-12-15 — T2 hồ sơ, đổi mật khẩu: giao diện (nhánh `feat/doi-mat-khau-ho-so`)
- Test viết trước: `api.spec.ts` (gọi thật 2 hàm, hết `notReady`), `session.spec.ts` (`replaceToken` giữ nơi lưu), `account-page.spec.tsx`
  (6 test). Đỏ đúng lý do (501 "đang hoàn thiện", `replaceToken is not a function`, chưa có nút "Lưu hồ sơ").
  Sửa một test cho khớp spec trước khi code: lỗi tên rỗng là câu của `validateName` ("Vui lòng nhập họ tên").
- Code: `api.ts` gọi `POST /me/password`, `PATCH /me`, bỏ `notReady`; `session.ts` thêm `replaceToken`; `/tai-khoan` sửa được họ tên
  (nút khóa khi tên chưa đổi, tên ở khung ứng dụng đổi ngay), đổi mật khẩu lưu token mới và trang dùng token mới cho thao tác sau
  (thêm test: xóa dữ liệu luyện tập sau khi đổi gửi token mới), 401 hiện dưới ô mật khẩu hiện tại, 429 báo đợi 15 phút.
- Playwright `tai-khoan.e2e.ts`: thêm 2 test, chạy ở cổng 3100 vì cổng 3000 là máy chủ của thư mục chính. Ảnh 14, 15 (1366 và 390px).
  Khác Stitch (màn "Tài khoản của tôi"): không có ảnh đại diện, số điện thoại, chức danh, 2FA, phiên đăng nhập, tài khoản liên kết (ngoài
  phạm vi SRS v2); nút "Lưu hồ sơ" căn trái cho đồng bộ với nút đổi mật khẩu; 3 ô mật khẩu xếp 1 + 2 thay vì 3 cột.
- Kiểm tra: typecheck, lint sạch; unit frontend 216/216, backend 141/141; Playwright tài khoản 26/26.

## 2026-12-15 — Spec chuẩn bị ra mắt + quản trị chi phí; T1 (R5) cấm `any` (nhánh `feat/chuan-bi-ra-mat`)
- Duyệt cả hai spec ("Duyệt cả hai"; câu hỏi mở theo đề xuất): `specs/chuan-bi-ra-mat/`, `specs/quan-tri-chi-phi/`.
- R5, đỏ trước: file tạm `src/thu-any.ts` có `x: any` → oxlint backend không báo (exit 0); eslint frontend đã báo
  (`@typescript-eslint/no-explicit-any` có sẵn trong cấu hình Next), nên frontend không đổi.
- Sửa: `backend/.oxlintrc.json` `typescript/no-explicit-any` → `"error"`. File tạm bị báo đúng luật, rồi xóa file tạm.
  Lint toàn backend sạch (0 chỗ dùng `any`).
- Kiểm tra: lint, typecheck sạch; unit backend 245/245, frontend 216/216; e2e backend 180/180.

## 2026-12-15 — T2 (R4) smoke test khởi động bản build (nhánh `feat/chuan-bi-ra-mat`)
- `backend/scripts/smoke-khoi-dong.sh`: chạy `dist/main.js` với `NODE_ENV=production`, môi trường sạch (`env -i`), 7 biến bắt
  buộc bằng giá trị giả hợp lệ (JWT_SECRET sinh ngẫu nhiên mỗi lần), chờ `GET /health` 200 tối đa 60 giây; thoát sớm hoặc quá
  hạn → in 50 dòng log cuối, exit 1. `SMOKE_BO_BIEN` để thử bỏ một biến.
- Đỏ trước: `SMOKE_BO_BIEN=AI_API_KEY` → tiến trình thoát với "Thiếu: AI_API_KEY", script exit 1. Đủ biến → xanh (máy, DB dev).
- CI: job `e2e-backend` thêm bước "Smoke test khởi động bản build" (`pnpm build && bash scripts/smoke-khoi-dong.sh`), sau e2e.
- Chưa kiểm trên CI (chưa push).

## 2026-12-15 — T3 (R2) e2e backend chạy trên DB riêng `<tên>_test` (nhánh `feat/chuan-bi-ra-mat`)
- Test viết trước: `backend/test/db-e2e.spec.ts` (9 unit: đổi tên `interview` → `interview_test`, `ci` → `ci_test`, giữ nguyên
  tên đã có `_test`, URL sai/không phải Postgres → lỗi, lỗi không lộ mật khẩu; hàm chặn: DB dev, `interview_testing`,
  `test_interview`, thiếu URL đều bị chặn). Đỏ: chưa có module. Sửa câu thông báo (tên DB đứng trước) để khớp test.
- Code: `test/db-e2e.ts` (hàm thuần), `test/setup-db-e2e.ts` làm `globalSetup` trong `vitest.config.e2e.ts`: lấy
  `DATABASE_URL` (env, hoặc chỉ riêng biến này trong `.env`, không nạp khóa AI/SMTP), tạo DB test nếu chưa có, `migrate deploy`,
  `db seed` với `NODE_ENV=test`, rồi trỏ worker vào DB test. Chỉ in tên DB.
- Đối chiếu: đếm dòng 14 bảng DB dev `interview` trước/sau e2e: không đổi. Lần 1 tự tạo `interview_test`; lần 2 dùng lại, không xóa.
- `CLAUDE.md` (mục Lệnh) và chú thích CI cập nhật. Test seed vẫn tự tạo/xóa DB tạm, nay từ DB test.
- Kiểm tra: lint, typecheck sạch; unit backend 254/254 (thêm 9), frontend 216/216; e2e backend 180/180 (hai lần).

## 2026-12-15 — FR-20 T1 backend `GET /admin/usage` (nhánh `feat/chuan-bi-ra-mat`)
- Test viết trước: `backend/test/quan-tri.e2e-spec.ts` (9 test; dữ liệu ở tháng 2026-03 để không lẫn file khác). Đỏ 9/9 (404).
- Code: module `admin` (`@Roles('ADMIN')`): tổng `ai_usage` theo tháng giờ VN (cùng ranh giới với kiểm trần), chia TURN/FEEDBACK
  kèm số lời gọi, tính cả dòng ẩn danh; `sessionsByDay` từ `practice_daily_usage` (đủ ngày, ngày trống = 0; tháng hiện tại tới
  hôm nay). Tháng ngoài 2026-01…hiện tại → 400. Không trả email, tên, id. `AiModule` export thêm `AI_CONFIG` (đọc trần).
  `aiEnabled` luôn `true` tới khi làm R3.
- Kiểm tra: lint, typecheck sạch; unit backend 254/254; e2e mới 9/9; smoke khởi động xanh.
- E2e toàn bộ: 188/189. Ca đỏ là `fr07-stream` "cả lượt quá giới hạn tổng" nhận 503 khi tạo buổi: lỗi chập chờn đã biết (main
  chưa có bản sửa 19345a5, hai test trần vẫn thêm 10.000 USD vào DB chung). Chạy riêng file đó 3 lần: 27/27 cả 3. Ghép main
  sau khi PR sửa test merge rồi chạy lại.

## 2026-12-15 — FR-20 T2 giao diện `/quan-tri` (nhánh `feat/chuan-bi-ra-mat`)
- Test viết trước (đỏ đúng lý do: thiếu `adminApi`, thiếu trang, menu và chuyển hướng chưa xét vai trò): `api.spec.ts` (`adminApi`),
  `app-shell.spec.tsx`, `protected-page.spec.tsx`, `login-form.spec.tsx` (+2), `features/quan-tri/admin-page.spec.tsx` (7).
  Sửa cách giả lập `mockFetch` (mỗi lần gọi một `Response` mới, vì body chỉ đọc được một lần); điều kiểm không đổi.
- Code: `adminApi.usage`; `homeFor(role)` trong `session.ts`; đăng nhập: ADMIN không có `?next=` → `/quan-tri`; `ProtectedPage` có
  `role` (mặc định người tìm việc), sai vai trò → trang chính của vai trò đó; `AppShell` menu quản trị chỉ "Quản trị" + "Tài khoản";
  trang `/quan-tri`: chọn 12 tháng (mốc theo tháng server trả), thẻ chi phí (thanh đổi màu từ 80% và 100%, chia lượt hỏi/chấm
  buổi), cột số buổi theo ngày tự vẽ (cuộn ngang trong khung trên điện thoại), trạng thái AI, tải/lỗi + thử lại/trống.
- Lint bắt `setState` trong effect: chuyển xóa lỗi sang nút thử lại và lúc đổi tháng. Playwright bắt nhãn "Tháng" bọc cả ô chọn
  (tên truy cập thành "Tháng Tháng 12/2026"): tách nhãn, nối bằng `htmlFor`.
- Playwright `e2e/quan-tri.e2e.ts` (API giả): 2/2 (1366 và 390px), ảnh 30, 31; tài khoản 26/26 vẫn xanh.
  Khác màn Stitch "Báo cáo" (hướng doanh nghiệp): chỉ lấy bố cục thẻ số liệu + biểu đồ cột; không có tỷ lệ hire, scorecard,
  người phỏng vấn, xuất CSV (ngoài phạm vi).
- Kiểm tra: lint, typecheck sạch; unit backend 254/254, frontend 231/231.
## 2026-12-15 — Vòng code T1: runner + sandbox (nhánh `docs/spec-vong-code`)
- Spec `specs/vong-code/` duyệt ("Duyệt theo đề xuất"): CodeMirror 6, Python + JavaScript, runner riêng, 12 đề mẫu, tự nộp hết 45 phút.
- Test trước (đỏ: thiếu module): `sandbox-args.spec.ts` (rào chắn docker run), `run-queue.spec.ts` (2 lượt cùng lúc, chờ quá hạn
  → bận, lỗi vẫn trả chỗ), `runner-server.spec.ts` (khóa sai → 401, đầu vào sai → 400, bận → 503, lỗi Docker → 500 không lộ chi tiết);
  `test/runner.sandbox-spec.ts` chạy thật trên Docker (9 ca: stdin/stdout, lỗi chạy, vòng lặp vô hạn, mạng, ghi ngoài /tmp,
  /etc/shadow, uid 1000, fork bomb, 1 GB RAM, in 10 MB).
- Code: `backend/src/runner/` (tiến trình riêng `runner-main.ts`, không import vào AppModule; `node:http` nghe 127.0.0.1:4300),
  `scripts/dung-sandbox.sh`, `vitest.config.sandbox.ts`, script `test:sandbox`/`runner:dev`/`runner:start`, job CI `sandbox`,
  `.env.example` (`RUNNER_SECRET`, `RUNNER_PORT`).
- Lỗi bắt được: `infra/sandbox/node/Dockerfile` cũ không dựng được (`node:20-alpine` đã có user `node` uid 1000, `adduser -u 1000`
  lỗi) → dùng `USER node`. Đổi cổng mặc định runner sang 4300 (4100 là backend thật của Playwright trong CI).
- Kiểm: unit 12/12, sandbox thật 9/9 (không còn container `runner-*` sót), chạy thử bản build: đúng khóa → kết quả, sai → 401,
  `RUNNER_SECRET` ngắn → thoát mã 1. Toàn bộ: backend 257/257, frontend 216/216; lint, typecheck sạch.

## 2026-12-15 — Vòng code T2: DB, 12 đề mẫu, API chạy thử/nộp bài (nhánh `feat/vong-code`)
- Đổi gốc nhánh sang `feat/chuan-bi-ra-mat` (cần e2e chạy DB `_test` riêng để thử migration, không đụng DB dev dùng chung);
  đổi tên nhánh `docs/spec-vong-code` → `feat/vong-code`. Gỡ xung đột `docs/nhat-ky.md` (giữ cả hai phần).
- Test trước (đỏ): `output-compare.spec.ts`, `code-runner.spec.ts`, `env-check.spec.ts` (+RUNNER_SECRET), `test/vong-code.e2e-spec.ts`
  (13 ca: tạo buổi CODE/400/422 không trừ lượt, đề không lộ test ẩn và lời giải, chạy Đạt/Sai/Lỗi, 400, lần 31 → 429, máy chấm bận
  → 503, nộp chỉ trả trạng thái test ẩn, nộp lại/chạy sau nộp → 409, nộp đồng thời chỉ lưu một, xóa buổi xóa lần chạy),
  `seed.e2e-spec.ts` (20b: 12 đề, đủ 3 cấp, 2 ngôn ngữ, ≥ 3 công khai, ≥ 5 ẩn; tiêu chí cũ VERBAL).
- Migration `20261215170000_vong_code` (sinh bằng `prisma migrate diff`, thử trên DB `interview_test`, chưa áp lên DB dev):
  `practice_sessions.mode/question_id/code_language`, `questions.track_slugs/levels/active`, `test_cases.sort_order`, bảng
  `code_runs`, `rubric_criteria.applies_to` (tiêu chí cũ → VERBAL). Đã xóa và dựng lại DB `interview_test` một lần (DB test riêng
  của e2e, setup tự tạo lại) vì sửa migration chưa ra ngoài nhánh.
- 12 đề: `scripts/sinh-de-mau.py` sinh `prisma/de-mau.json` (đáp án = output lời giải mẫu Python); `test/de-mau.sandbox-spec.ts`
  chạy lời giải mẫu Python và JavaScript qua cả 96 test trong sandbox thật: 24/24. Thu nhỏ 2 test lớn vượt 64 KB input.
- Sửa test cũ vì dữ liệu đổi theo spec: `schema-don-dep` "Tổng hai số" có 3 test → ít nhất 3 (giờ 8); `env-check.spec` danh sách
  7 → 8 biến; `practice.service.spec` thêm tham số hàm dựng.
- Kiểm: lint, typecheck sạch; unit 272/272; e2e 203/203 (một lần chạy trước đỏ 2 ca: "Tổng hai số" (đã sửa) và một ca vòng code
  503 khi tạo buổi, cùng nguyên nhân lỗi chập chờn trần ngân sách của `fr07-stream`, sửa ở PR `fix/e2e-tran-ngan-sach`; chạy riêng
  file 6 lần đều 13/13); sandbox 9/9 + 24/24; smoke xanh.

## 2026-12-15 — Vòng code T3: AI hỏi về code sau khi nộp, chấm theo tiêu chí vòng code (nhánh `feat/vong-code`)
- Test trước (đỏ): `src/ai/prompts.code.spec.ts` (3 ca: prompt có đề/code/kết quả test trong khối dữ liệu, thẻ đóng giả bị vô
  hiệu; buổi hỏi đáp không nhắc vòng code), `test/vong-code-ai.e2e-spec.ts` (8 ca: `/opening` chưa nộp → 409; ngữ cảnh AI có code
  và kết quả, không lộ test ẩn hay lời giải; tối đa 1 câu hỏi tiếp; AI lỗi không xóa buổi CODE; `/end` chấm theo tiêu chí
  CODE + ALL; chưa nộp → bỏ dở; nhận xét có khối bài nộp; `/tracks` và tiến bộ chỉ dùng tiêu chí hỏi đáp).
- Code: `ai.types.ts` (`CodeContext`), `prompts.ts` (khối code, luật vòng code), `practice.service.ts` (opening/answers/end/
  finish/feedback theo loại buổi), `tracks.controller.ts`, `progress.service.ts`, seed thêm 4 tiêu chí vòng code mỗi vị trí.
- Sửa test cũ vì yêu cầu đổi theo spec: `seed.e2e-spec` 8 → 16 tiêu chí và câu log seed; `progress.e2e-spec` lấy tiêu chí
  hỏi đáp làm mốc. Một kỳ vọng trong test mới của mình sai (tiến bộ không có buổi hỏi đáp nào thì rỗng), sửa lại cho đúng ý.
- Kiểm: lint, typecheck sạch; unit backend 275/275, frontend 231/231; e2e 211/211.

## 2026-12-15 — Vòng code T4: giao diện phòng code, thiết lập, nhận xét (nhánh `feat/vong-code`)
- Thêm thư viện (đã duyệt ở spec Q1): `codemirror`, `@codemirror/{state,view,language,lang-python,lang-javascript}`,
  `@lezer/highlight`. Nạp bằng `import()` khi editor hiện lần đầu nên chỉ phòng code tải.
- Test trước (đỏ): `api.spec` (+6: route chạy/nộp/đề, đọc SSE kể cả sự kiện bị cắt giữa hai mẩu, sự kiện `error`, lỗi JSON
  trước stream, stream đứt), `vong-code/code-room.spec` (14), `setup-form.spec` (+2), `feedback-view.spec` (+2),
  `session-list.spec` (+1).
- Code: `lib/api.ts` (kiểu vòng code, `codeApi`, `practiceApi.opening/answerStream` đọc SSE), `features/vong-code/`
  (`code-room`, `code-editor`, `test-results`), `practice-room` chuyển buổi CODE sang phòng code, `setup-form` thêm "Loại buổi"
  và "Ngôn ngữ lập trình", `feedback-view` thêm khối "Bài nộp", `session-list` thêm nhãn "Vòng code".
- Quyết định nhỏ: frontend nhánh này chưa có phần đọc stream (thuộc PR C của FR-07) nên viết `streamTurn` gọn trong `api.ts`;
  khi gộp với PR C thì giữ một bản. Phòng code dùng stream cho cả `/opening` và `/answers`.
- Playwright `e2e/vong-code.e2e.ts` (CodeMirror thật, backend giả trả SSE), ảnh 40–47 ở 1366px và 390px. So với Stitch màn 35:
  cùng bố cục 3 cột; bỏ video, ghi chú riêng, tín hiệu gian lận, "Đổi đề", "Khóa editor" (theo spec); thêm khung trao đổi AI ở
  cột phải thay cho video; nút "Chạy"/"Chạy test" gộp thành "Chạy thử" + "Nộp bài"; bảng màu cú pháp theo token (bảng mặc định của
  CodeMirror cho nền sáng, đọc không được trên nền tối). Ảnh chụp tắt hiệu ứng chuyển màu (Chrome chạy ngầm chụp giữa hiệu ứng).
- Kiểm: lint, typecheck sạch; unit backend 275/275, frontend 256/256; Playwright 50/50; `next build` qua.

## 2026-12-15 — Vòng code: chạy thật trên bản sao DB, sửa 2 lỗi giao diện (nhánh `feat/vong-code`)
- Bản sao DB dev `interview_vong_code` (pg_dump → DB mới, DB dev không đổi): `prisma migrate deploy` áp `20261215170000_vong_code`
  sạch; 2 buổi cũ thành `VERBAL`; seed 2 lần vẫn 12 đề, 96 test, 16 tiêu chí (không nhân đôi).
- Chạy thật runner (Docker) + backend + frontend trên bản sao, đi hết luồng trên trình duyệt: code sai thụt dòng → "Lỗi" kèm
  `IndentationError`; thiếu nhánh FizzBuzz → 2/3, test 2 "Sai"; tải lại trang còn nháp; nộp → 8/8, test ẩn chỉ trạng thái;
  nộp lần hai → 409; AI hỏi và trả lời qua stream (AI giả, máy không có khóa); kết thúc → nhận xét có "Bài nộp" và 4 tiêu chí
  vòng code; danh sách có nhãn "Vòng code". Sandbox Node: vòng lặp vô hạn → TIMEOUT ~5 s; in 30 MB → OUTPUT_LIMIT, cắt 2 KB;
  không có mạng (`ENETUNREACH`).
- Lỗi tìm thấy và sửa (test trước, thấy đỏ):
  - Khổ 784px: "Kết thúc buổi" xuống 3 dòng, tràn khỏi nút (nút cao cố định nên đo chiều cao không bắt được; test so
    `scrollHeight` với `clientHeight`). Sửa: hàng tiêu đề chỉ chia ngang từ `lg`, nút và đồng hồ không ngắt dòng.
  - Trang Tiến bộ báo "chưa có buổi luyện nào được chấm" dù vừa chấm xong buổi vòng code (trang chỉ tính buổi hỏi đáp, chốt ở
    T3). Đổi câu chữ: "chưa có buổi hỏi đáp nào", kèm chỉ chỗ xem kết quả vòng code. Sửa kỳ vọng ở `progress-page.spec`,
    `e2e/tien-bo` vì yêu cầu đổi theo spec vòng code.
- Còn để ý (chưa sửa): kết quả lần chạy thử gần nhất không hiện lại sau khi tải trang (code vẫn còn).
- Kiểm: lint, typecheck sạch; unit backend 275/275, frontend 256/256; Playwright 52/52. Đã dừng runner, backend, frontend tạm.

## 2026-12-15 — Áp migration vòng code lên DB dev (người dùng: "Áp migration DB dev")
- Trước khi áp: danh sách migration của DB dev khớp bản sao đã chạy thử; sao lưu DB dev bằng `pg_dump` (file trong scratchpad
  của phiên, không commit).
- `prisma migrate deploy` áp `20261215170000_vong_code`; `prisma migrate status`: "Database schema is up to date".
- Seed: 12 đề vòng code, tiêu chí 8 `VERBAL` + 8 `CODE`; 2 buổi cũ là `VERBAL`; 4 người dùng không đổi.
- Lưu ý: code ở thư mục chính (nhánh chưa có vòng code) không lọc tiêu chí theo `applies_to`, nên trên DB dev nó sẽ thấy cả 8 tiêu
  chí vòng code (hiện ở `/tracks`, chấm buổi hỏi đáp mới theo 16 tiêu chí) cho tới khi nhánh đó có code vòng code.

## 2026-12-15 — Vòng code: hiện lại kết quả chạy thử, phòng code cho buổi đã dừng (nhánh `feat/vong-code`)
- Test trước (đỏ): `vong-code.e2e-spec` (`/problem` có `lastRun`: null lúc đầu, sau khi chạy là kết quả lần gần nhất, chỉ test
  công khai), `code-room.spec` (+2: tải lại trang thấy kết quả chạy thử; buổi bỏ dở báo rõ, không còn nút, không đồng hồ, có
  link luyện buổi mới).
- Code: `code-round.service.ts` (`lastRun`), `api.ts`, `code-room.tsx` (hiện `lastRun` khi tải; buổi không còn diễn ra thì
  khóa editor, ẩn nút và đồng hồ, không tự nộp khi hết giờ vì backend sẽ trả 409).
- Kiểm: lint, typecheck sạch; unit backend 275/275, frontend 258/258; e2e backend 211/211; Playwright 52/52.

## 2026-12-15 — Spec nháp gói trả phí (nhánh `feat/goi-tra-phi`, tách từ `feat/vong-code`)
- Viết `specs/goi-tra-phi/spec.md` (Nháp): gói Miễn phí / Pro 30 ngày trong bảng `plans`; mua một lần qua link payOS, chỉ bật Pro
  khi nhận webhook đúng chữ ký và số tiền, idempotent theo `order_code`; hạn mức ngày theo gói; sổ `pro_grants`; quản trị cấp tay.
- 8 câu hỏi mở chờ chốt: giá/lượt Pro, payOS có nhận cá nhân không, hóa đơn/thuế, giữ đơn khi xóa tài khoản, trần chi phí cho Pro,
  email nhắc hết hạn, giao diện Stitch, SDK hay tự gọi HTTP. Chưa code.

## 2026-12-15 — Gói trả phí: duyệt spec, plan, T1 DB (nhánh `feat/goi-tra-phi`)
- Người dùng: "Duyệt theo đề xuất". Spec ghi mục "Quyết định đã chốt": Pro 99.000 đ / 30 ngày / 10 buổi/ngày; không thêm thư viện
  (`fetch` + `node:crypto`); dùng chung trần tháng; email nhắc hết hạn; giữ đơn 10 năm khi xóa tài khoản; payOS cá nhân và
  hóa đơn/thuế là điều kiện trước khi bật bán thật. `specs/goi-tra-phi/plan.md`: T1–T6.
- T1: test trước (`goi-tra-phi-schema.e2e-spec.ts`, đỏ 3/3) → migration `20261215200000_goi_tra_phi` (sinh bằng
  `prisma migrate diff`, chỉ thêm: `plans`, `payment_orders`, `pro_grants`, `users.pro_until`) → seed 2 gói (upsert).
- Kiểm: typecheck sạch; unit backend 275/275; e2e backend 214/214.
- T2: test trước (`goi-tra-phi-han-muc.e2e-spec.ts`, đỏ 2/3) → `BillingModule`/`BillingService.dailyLimitFor`: Pro còn hạn → lượt của
  `PRO_30` trong `plans`, ngược lại `PRACTICE_DAILY_LIMIT`. `PracticeService` dùng nó cho `quota` và lúc trừ lượt (câu lệnh nguyên tử
  giữ nguyên). Unit `practice.service.spec` chỉ thêm tham số hàm dựng. Kiểm: lint, typecheck sạch; unit 275/275; e2e 217/217.
- T3: test trước (unit chữ ký payOS 3, nhà cung cấp 7; e2e `goi-tra-phi-don` 8, đều đỏ) → `payos-signature.ts` (HMAC-SHA256,
  `timingSafeEqual`), `payment-provider.ts` (payOS thật qua `fetch`, giả cho dev/test, tắt mua khi production thiếu khóa),
  `BillingController`: `GET /billing/plans` (công khai), `GET /billing/me`, `POST /billing/orders` (xác minh email, 5 đơn/giờ,
  payOS lỗi → 503 + FAILED), `GET /billing/orders/:mã`, `POST …/cancel`. Không thêm thư viện.
- Kiểm: lint, typecheck sạch; unit backend 285/285; e2e 224/225 lần đầu: `fr07-stream` "cả lượt quá giới hạn tổng" đỏ một lần
  (test đo thời gian của FR-07, không đụng tới), chạy lại riêng 3 lần đều 27/27.
- T4: test trước (`goi-tra-phi-webhook.e2e-spec.ts`, đỏ 9/9) → `POST /billing/payos/webhook` (công khai, kiểm chữ ký), lệch tiền →
  `AMOUNT_MISMATCH` + email quản trị, đã trả → `PAID` + cộng 30 ngày + `pro_grants` + email xác nhận (idempotent kể cả 5 webhook
  cùng lúc), đơn đã hủy vẫn ghi nhận, người mua đã xóa tài khoản: đơn PAID không cộng cho ai; `POST /billing/fake/pay/:mã` chỉ có
  với nhà cung cấp giả. Sửa lần đầu: `make_interval` cần ép `::int`; `pro_until` không múi giờ nên so với `now() AT TIME ZONE 'UTC'`.
- Kiểm: lint, typecheck sạch; unit 285/285; e2e 234/234.
- T5: test trước (`goi-tra-phi-quan-tri.e2e-spec.ts` 4, `billing.scheduler.spec.ts` 2, đỏ) → `GET /admin/billing/orders` (tháng giờ VN,
  doanh thu theo `paid_at`, không email/tên), `POST /admin/billing/grants` (theo email, 1–365 ngày, lý do bắt buộc, sổ ADMIN),
  `BillingService.housekeeping` (PENDING > 24 giờ → EXPIRED; nhắc một lần khi Pro còn ≤ 3 ngày, giành quyền bằng UPDATE … RETURNING),
  `BillingScheduler`; migration mới `20261215210000_nhac_het_han_pro`.
- Sửa test của mình khi chạy cả bộ: dọn dẹp của test quản trị xóa nhầm đơn của file khác (lọc theo mã ≥ 9e11) → chỉ xóa mã tự tạo;
  test T2 đôi khi 503 vì file cảnh báo chi phí chạy song song đẩy chi phí tháng quá trần → AiService giả "chưa chạm trần".
- Còn chập chờn (không phải code gói trả phí): `fr07-stream` "cả lượt quá giới hạn tổng" đỏ khoảng 1/2 lần chạy cả bộ e2e
  (test đo thời gian của FR-07, nhánh `feat/fr07-b-stream`); chạy riêng luôn xanh.
- Kiểm: lint, typecheck sạch; unit 287/287; e2e 238/238 (1 trong 3 lần), 2 lần còn lại chỉ đỏ `fr07-stream`.
- T6: test trước (unit `features/goi` 15, Tài khoản 1, thiết lập buổi 1; đều đỏ) → `billingApi` trong `lib/api.ts`, trang `/goi` (hai
  thẻ gói, mua/gia hạn, khóa khi chưa mở bán), `/goi/ket-qua` (hỏi trạng thái mỗi 2 giây tới 60 giây; `huy=1` → hủy đơn; lệch tiền,
  hết hạn), `/goi/thanh-toan-gia` (chỉ dev, gọi `fake/pay`), khối "Gói và thanh toán" ở Tài khoản (chỉ người tìm việc), mục "Gói"
  trên menu, link "Xem gói Pro" khi hết lượt. Playwright `e2e/goi.e2e.ts` (luồng mua đủ, hủy, thanh dưới 5 mục) ở 1366/390.
- Sửa khi chạy: test Playwright chập chờn vì backend giả đếm số lần hỏi mà React dev chạy effect hai lần → tính theo thời gian;
  bảng lịch sử bị cắt cột ở 390px → ẩn cột mã đơn trên điện thoại.
- Kiểm: lint, typecheck sạch; unit frontend 274/274, backend 287/287; Playwright 58/58; e2e backend 238/238.

## 2026-12-15 — Áp migration gói trả phí lên DB dev (người dùng: "làm toàn bộ dự án")
- Sao lưu DB dev bằng `pg_dump` (file trong scratchpad của phiên, không commit), nạp vào bản sao `interview_thu`
  (`pg_restore --clean`); đếm số dòng hai bên khớp (users 4, practice_sessions 2, practice_turns 10, ai_usage 44, …, migrations 11).
- Chạy thử trên bản sao: `migrate deploy` áp `20261215200000_goi_tra_phi`, `20261215210000_nhac_het_han_pro`; seed 2 lần vẫn 2 gói
  (FREE, PRO_30 99.000 đ/30 ngày/10 buổi); dữ liệu cũ không đổi; `migrate diff --exit-code` schema ↔ bản sao rỗng.
- Áp lên DB dev bằng `migrate deploy` + seed; `migrate status`: "Database schema is up to date"; số dòng trùng bản thử.
- Lưu ý: code ở thư mục chính (chưa có gói trả phí) không đọc các bảng mới nên không bị ảnh hưởng.


## 2026-12-16 — Spec nháp: trang quản trị đơn và doanh thu
- `specs/quan-tri-don/spec.md`: giao diện cho API quản trị đơn đã có (T5 gói trả phí): thẻ Doanh thu ở `/quan-tri`, trang
  `/quan-tri/thanh-toan` (đơn theo tháng, lọc, tìm mã, cấp Pro tay). Không thêm API/DB. 3 câu hỏi mở (lãi/lỗ, sổ cấp Pro, vị trí).

## 2026-12-16 — Trang quản trị đơn và doanh thu (spec `quan-tri-don`, duyệt "Duyệt theo đề xuất")
- Spec chốt: không quy đổi tỷ giá, chưa làm sổ cấp Pro, trang riêng + thẻ tóm tắt. Sửa bảng API spec `goi-tra-phi`: cấp Pro nhận email.
- Test trước (đỏ): `billing-admin-page.spec` 11, `admin-page.spec` +2 (thẻ Doanh thu; lỗi thì ẩn thẻ).
- Code (chỉ frontend, không thêm API/DB): `adminApi.orders`/`grantPro`; `RevenueCard` ở `/quan-tri`; trang `/quan-tri/thanh-toan`
  (tóm tắt, đếm theo trạng thái, lọc/tìm mã ở trình duyệt, lệch tiền "Cần xử lý tay", cảnh báo 500 đơn, `?thang=`, form cấp Pro có
  hộp thoại xác nhận); `thang.ts` dùng chung; menu quản trị "Thanh toán", sáng theo mục khớp dài nhất.
- Playwright `e2e/quan-tri-thanh-toan.e2e.ts` 1366/390 (ảnh 60–62), không cuộn ngang, console sạch.
- Sửa test chập chờn `result-page.spec` (T6 gói trả phí): tua đồng hồ trước khi lần hỏi đầu xong; giờ chờ từng lần rồi mới tua.
- Kiểm: lint, typecheck sạch; unit frontend 287/287, backend 287/287; Playwright 62/62; e2e backend 238/238.


## 2026-12-16 — Đối chiếu toàn bộ màn Stitch, bổ sung màn 21 và 23
- Người dùng: "xem giao diện đã làm xong hết chưa nếu chưa làm đầy đủ". Đối chiếu 51 màn (bản xuất Stitch trong Downloads, khớp
  `docs/thiet-ke/`) với route hiện có; điền cột "Đã dựng" cho mọi màn ở `docs/thiet-ke/danh-sach.md` kèm lý do.
- Phát hiện: spec `goi-tra-phi` ghi nhầm "không có màn Stitch" cho trang Gói, nên T6 chưa đối chiếu màn 21, 23. Đã sửa spec.
- Test trước (đỏ 2): trang Gói có số buổi còn lại hôm nay, bảng so sánh chi tiết, câu hỏi thường gặp; trang kết quả có khối chi tiết
  thanh toán và hai nút "Bắt đầu buổi luyện mới", "Về trang chủ" (đổi tên nút cũ "Bắt đầu luyện" theo Stitch).
- Code: `plans-page.tsx` (`Comparison`, `Faq` bằng thẻ details, số buổi từ `practiceApi.quota`, lỗi thì ẩn), `result-page.tsx` (`Detail`).
- Ngoài phạm vi, không dựng: 2FA, CV, hướng doanh nghiệp cũ, thông báo (SRS v2 mục 5). Còn thiếu trong phạm vi: phòng luyện giọng nói
  (màn 13), chờ bài đo.
- Kiểm: lint, typecheck sạch; unit frontend 289/289, backend 287/287; Playwright 62/62; e2e 238/238 (lần đầu 237/238: `fr07-stream`
  chập chờn đã biết, nhánh FR-07; chạy lại xanh).


## 2026-12-16 — Lượt chạy theo docs/srs-v2.md (phần còn lại)
- Bước 0: PR B (`feat/fr07-b-stream`, PR 12) đã vào main. Kiểm main ở worktree tạm `main-kiem`, DB riêng `interview_kiem_main`:
  typecheck, lint sạch; unit backend 245, frontend 216; e2e 180/180 (lần đầu đỏ 4 vì seed thiếu `NODE_ENV`, seed lại thì xanh).
  Commit 1e325cc (sửa test trần ngân sách) push sau khi merge nên chưa có trong main.
- Bước 1: 51/51 màn Stitch giống hệt `docs/thiet-ke/` (băm SHA-256), không màn mới hay đổi; không có `docs/ui/`.
  Bảng ở `docs/thiet-ke/doi-chieu-stitch.md` (nhánh `docs/doi-chieu-stitch`).
- FR-07 PR C (`feat/fr07-c-giao-dien`): T6 đọc stream + hủy bằng AbortSignal; T7 phòng luyện hiện dần lượt AI; T7a xóa luồng JSON
  cũ (`grep TAM-FR07` = 0); T8 câu SQL P95 vào `docs/deploy.md`. Review tìm 2 lỗi nặng ("Thử lại" gửi câu trả lời lần hai khi tải
  lại lỗi; "Thử lại" câu đầu tạo buổi mới làm mất lượt) và các lỗi vừa: đã sửa, có test trước. Kiểm: unit frontend 309, backend 283;
  e2e 236/236; Playwright 64/64; luồng chính backend thật 1/1.
- Câu SQL P95 trong spec `buoi-luyen-chu` mục Q7 nhóm sai ngày (`created_at` là UTC không múi giờ, lệch 14 giờ): bản đúng ở
  `docs/deploy.md`; spec đã duyệt chưa sửa, chờ bạn.
- R3 `AI_ENABLED` (`feat/ai-enabled`): test trước (đỏ: 5 unit cấu hình/env-check, 4 unit AiService, 5 e2e `ai-tat`), rồi code:
  `parseAiEnabled`, env-check (production chặn giá trị sai), `AiService.assertEnabled` trước kiểm trần ở tạo buổi, lượt hỏi stream,
  lời gọi JSON (chấm), log khởi động một dòng, quản trị `aiEnabled` theo công tắc, `.env.example`. Frontend không đổi code (chỗ hiện
  503 đã có), thêm 3 test khóa hành vi. Hai file e2e thay AiService bằng bản giả phải thêm `assertEnabled` vào bản giả.
- Máy rất tải (load ~20, do tiến trình hệ thống contactsd và các ứng dụng khác) nên e2e song song bị quá giờ hoặc không khởi động
  được worker; chạy tuần tự (`--no-file-parallelism`) thì xanh.

## 2026-12-16 — Duyệt spec FR-21 (`quan-tri-cau-hinh`, "Duyệt theo đề xuất")
- Chốt: bản ra mắt giữ seed (chưa code; làm khi cần ngành thứ hai); 3–8 tiêu chí VERBAL/ALL đang bật mỗi vị trí; chưa có bảng
  nhật ký, chỉ log `admin.config.changed` có id; sửa được tiêu chí vòng code cùng màn. SRS v2 dòng FR-21 trỏ tới spec.

## 2026-12-16 — "Làm toàn bộ project": phần còn làm được (nhánh `fix/sau-review-c`)
- Rà SRS v2 và lộ trình: phần còn lại không bị chặn chỉ có lỗi 8 và nit 9b của review PR C, cùng bảng trạng thái SRS.
- Lỗi 8 (test trước, đỏ): sau done giữ câu trả lời và câu AI trên màn tới khi tải lại xong. Nit 9b: bỏ `allowedActions`,
  `TurnAction`, `TurnResult`; AI giả đọc thẳng `StreamAction`. SRS v2: cột spec của FR-01, FR-07, FR-15, FR-20.
- Kiểm (máy đã hết tải): lint, typecheck sạch; unit frontend 313, backend 292; e2e 242/242; Playwright 64/64; luồng chính 1/1.
- Còn bị chặn, cần người dùng: giọng nói (bài đo cần khóa thật + ghi âm; spec chỉ duyệt sau bài đo), mentor (chưa chốt có làm),
  merge 8 PR, sửa câu SQL P95 trong spec đã duyệt, dọn worktree/DB tạm.

## 2026-12-16 — "Lấy hết giao diện": phân loại màn và yêu cầu bổ sung (nhánh `docs/bo-sung-yeu-cau`)
- Đọc nội dung 35 màn Stitch chưa dựng; phân loại vào `docs/thiet-ke/phan-loai-man.md` (A 6, A nửa 12, B 17).
- Viết `docs/srs-v2-bo-sung.md`: FR-37–FR-48 kèm tiêu chí chấp nhận, DB, chi phí AI (đơn giá NFR-09), ưu tiên, công, thứ tự,
  10 câu cần quyết (D1–D10). Chưa code; dừng chờ duyệt theo yêu cầu.
- Chỉ đổi tài liệu, không chạy test (không có code thay đổi).

## 2026-12-16 — FR-44 trạng thái hệ thống (nhánh `feat/fr44-trang-thai`)
- Spec `specs/trang-thai-he-thong/spec.md` (cụ thể hóa FR-44 đã duyệt).
- TDD: 12 test mới đỏ trước (useOnline, EmptyState, phòng luyện mất mạng + giữ nháp, phòng code mất mạng, hộp hết lượt miễn
  phí/Pro/lỗi). Hai test hộp hết lượt sửa thứ tự giả lập hạn mức (test mới viết, chưa có trước).
- Code: `use-online.ts`, `OfflineBanner`, nháp `nhap:<id>` trong sessionStorage, `EmptyState` (4 nơi, giữ câu cũ),
  `QuotaDialog` khi tạo buổi 429 (gói lấy từ `/billing/me`). Không đổi backend.
- Kiểm: typecheck, lint sạch; unit frontend 324/324, backend 292/292; Playwright 66/66 (thêm 1 test × 2 cỡ màn).
  Không chạy lại e2e backend vì không đổi backend.

## 2026-12-16 — FR-38 tải CV (nhánh `feat/fr38-tai-cv`)
- Spec `specs/tai-cv/spec.md` (cụ thể hóa FR-38 đã duyệt; 2 chỗ "[mình chốt]": giới hạn 10 lần tải/giờ, thanh dưới điện thoại
  bỏ "Gói" để giữ 5 mục).
- Thư viện mới (đã duyệt D3): `unpdf` (PDF), `mammoth` (DOCX), chỉ ở backend. Đọc file trong bộ nhớ, không ghi đĩa.
- Migration `20261216120000_tai_cv` theo quy trình:
  - `pg_dump` → `~/sao-luu-interview/truoc-FR38-20261216-064419.dump` (272.067 B);
  - nạp vào `interview_thu` (số dòng khớp DB dev: users 4, practice_sessions 3, ai_usage 46);
  - `migrate deploy` trên bản sao, số dòng giữ nguyên, `migrate diff --exit-code` rỗng;
  - SQL không có DELETE/DROP/TRUNCATE (chỉ `ON DELETE CASCADE` của khóa ngoại);
  - áp lên DB dev `interview` và `interview_test`.
- TDD backend:
  - test đỏ trước: `resume-text.spec` (22), `ai.service.cv.spec` (5), `tai-cv.e2e-spec` (14), `resume-upload-limiter.spec` (1).
  - Ba test cũ đổi vì kết quả job xóa có thêm số CV; bảng trong commit d09a17c.
- TDD frontend:
  - test đỏ trước: `resume-list.spec` (10), `resume-review.spec` (6), menu CV (1).
  - `lib/api.ts` (gửi FormData) mình lỡ sửa trước khi viết test. Đã viết test sau, chạy trên bản `api.ts` cũ thấy 2 đỏ, rồi
    trên bản mới thấy xanh.
- Lỗi chập chờn: e2e CV có lúc 503 khi chạy cả bộ, vì `practice.e2e` tạm đẩy chi phí tháng quá trần. Cách xử lý: e2e CV giả
  `isOverBudget=false`; unit test đã kiểm việc chặn khi chạm trần.
- Kiểm:
  - backend: unit 320/320, e2e 256/256 (chạy cả bộ 3 lần);
  - frontend: unit 343/343, Playwright mock 68/68 (thêm `e2e/cv.e2e.ts` × 2 cỡ màn);
  - lint, typecheck sạch.
- Ảnh: `frontend/e2e/anh/{desktop,mobile}/60–62-cv-*.png`. So với Stitch (màn 16, 19), bản này khác ở các điểm sau:
  - không có điểm ATS, JD, "Tạo từ đầu", "Từ GitHub/LinkedIn", tải ảnh chụp (ngoài phạm vi D1/D2, FR-40/42);
  - phần AI tách là các dòng chữ tự do, không chia ô công ty/vị trí/thời gian (giữ khuôn đơn giản của SRS);
  - không tô vàng "vùng cần kiểm tra lại" (AI không trả độ tin cậy từng mục).
- Tự review FR-38, sửa 4 điểm (test viết trước, đỏ rồi xanh):
  - Kết quả AI lố khuôn (vd. 25 kỹ năng) trước đây sẽ sai khuôn → thử lại → 502, người dùng mất CV mà vẫn tốn hai lần gọi
    AI. Nay `normalizeExtracted` cắt cho vừa; PATCH của người dùng vẫn kiểm chặt.
  - PATCH CV vừa bị xóa trả 500. Nay dùng `updateMany` lọc theo `userId`, trả 404.
  - Đọc PDF/DOCX có hạn 10 giây (`withTimeout`). PDF dị dạng không làm treo request; quá hạn thì trả 422.
  - Tên file tiếng Việt: multer dùng `defParamCharset: 'utf8'`, bỏ cách đổi latin1 bằng tay. Có test e2e giữ dấu.
  - Kiểm lại: backend unit 325/325, e2e 258/258, lint/typecheck sạch.

## 2026-12-16 (khuya) — FR-39 AI hỏi theo CV (nhánh `feat/fr39-hoi-theo-cv`, chồng trên `feat/fr38-tai-cv`)
- Spec `specs/hoi-theo-cv/spec.md` (cụ thể hóa FR-39 đã duyệt). Mình chốt: vòng code kèm CV → 400; bản chép dựng từ phần đã
  tách (không dùng chữ CV thô) và cắt ở 3.600 ký tự.
- Migration `20261216150000_hoi_theo_cv` (chỉ `ADD COLUMN resume_snapshot TEXT`) theo quy trình:
  - `pg_dump` → `~/sao-luu-interview/truoc-FR39-20261216-070607.dump` (274.357 B);
  - nạp vào `interview_thu`, số dòng khớp DB dev; `migrate deploy` trên bản sao, số dòng giữ nguyên, schema khớp;
  - SQL không có DELETE/DROP/TRUNCATE; áp lên `interview` và `interview_test`.
- TDD backend:
  - test đỏ trước: `resume-snapshot.spec` (4), `prompts.cv.spec` (5), `hoi-theo-cv.e2e-spec` (4).
  - Prompt lượt hỏi có khối "Tóm tắt CV của ứng viên" (đã vô hiệu thẻ) và quy tắc hỏi xoáy; prompt chấm không có CV.
  - AI giả: có CV thì câu chính số 2 nhắc dự án đầu tiên.
- Sửa lỗi test chập chờn: test "job xóa CV quá 180 ngày" (FR-38) gọi purge với giờ thật. Khi chạy song song, nó xóa luôn dữ
  liệu năm 2001 của `xoa-du-lieu-qua-han`, làm test #25 đỏ. Đã chuyển test này vào `xoa-du-lieu-qua-han` (dùng NOW giả),
  điều kiểm giữ nguyên; bảng ghi trong commit 955e863.
- TDD frontend: test đỏ trước `setup-form.cv.spec` (5): chỉ CV đã lưu, gửi `resumeId`, link `/cv`, lỗi thì ẩn, vòng code ẩn.
  Playwright `cv.e2e.ts` thêm bước chọn CV ở thiết lập (ảnh 63); sửa 2 cảnh báo lint cũ trong file này.
- Kiểm: backend unit 334/334, e2e 262/262 (cả bộ 3 lần liền); frontend unit 348/348, Playwright 68/68; lint, typecheck sạch.
- So với Stitch màn 12: Stitch chọn CV bằng ô thả xuống kèm điểm ATS; bản này dùng thẻ lựa chọn như các mục khác của form và
  không có điểm ATS (FR-40 chưa làm).

## 2026-12-16 (khuya) — FR-43 Thông báo trong ứng dụng (nhánh `feat/fr43-thong-bao`, chồng trên `feat/fr39-hoi-theo-cv`)
- Spec `specs/thong-bao/spec.md`. Mình chốt:
  - chuông là link tới trang `/thong-bao` ở mọi cỡ màn, không làm bảng nổi riêng;
  - `target_id` là chữ: id buổi, id đơn, hoặc mốc `pro_until` (mỗi kỳ Pro một thông báo);
  - việc quét buổi bỏ dở chạy cùng job 03:00, chỉ xét buổi bắt đầu trong 30 ngày;
  - không có "Cài đặt thông báo".
- Migration `20261216170000_thong_bao` (CREATE TYPE, CREATE TABLE, chỉ mục, khóa ngoại) theo quy trình:
  - `pg_dump` → `~/sao-luu-interview/truoc-FR43-20261216-072100.dump` (274.499 B);
  - chạy thử trên `interview_thu`, số dòng giữ nguyên, schema khớp; không có DELETE/DROP/TRUNCATE;
  - áp lên `interview` và `interview_test`.
- TDD backend:
  - test đỏ trước: `thong-bao.e2e-spec` (8), `notifications.service.spec` (4), quét trong `retention.scheduler.spec` (1),
    xóa 90 ngày trong `xoa-du-lieu-qua-han` (1);
  - đổi 4 test cũ vì kết quả/log job xóa có thêm số thông báo và mock cần bảng mới; bảng trong commit ab1dbb9.
- Lỗi thật tìm thấy khi chạy e2e cả bộ:
  - `housekeeping` chọn người dùng rồi mới ghi thông báo; tài khoản bị xóa giữa hai bước → lỗi khóa ngoại, cả job dừng,
    email nhắc hết hạn không gửi.
  - Sửa bằng `notifyMany`: gặp P2003 thì ghi từng dòng, bỏ qua tài khoản đã xóa. Test đơn vị viết trước, đỏ rồi xanh.
- Một lần chạy cả bộ, test "thanh toán thành công" của file mới đỏ một lần (196 ms) mà mình không giữ được log. 5 lần chạy
  sau đều xanh. Còn ca `fr07-stream` "cả lượt quá giới hạn tổng" là lỗi chập chờn cũ (nhánh `fix/e2e-tran-ngan-sach`).
- TDD frontend: test đỏ trước `format.spec` (12), `notification-bell.spec` (6), `notifications-page.spec` (7),
  `app-shell.bell.spec` (2). Playwright `thong-bao.e2e.ts` (ảnh 64).
- Kiểm: backend unit 339/339, e2e 271/271 (4/5 lần, lần đỏ là ca fr07 cũ); frontend unit 374/374, Playwright 70/70;
  lint, typecheck sạch.
- So với Stitch màn 46/50: không có "Cài đặt thông báo"; các loại thông báo kiểu doanh nghiệp (phòng chờ, scorecard) thay
  bằng 5 loại của người tìm việc; máy tính mở trang riêng thay cho bảng nổi.

## 2026-12-16 (khuya) — FR-37 Xác thực 2 lớp (nhánh `feat/fr37-2fa`, chồng trên `feat/fr43-thong-bao`)
- Spec `specs/xac-thuc-2-lop/spec.md`. Mình chốt:
  - TOTP tự viết bằng `node:crypto` (D5), kiểm bằng vector chuẩn RFC 6238;
  - chống dùng lại mã bằng cột `totp_last_step` và UPDATE có điều kiện;
  - mã dự phòng băm SHA-256 (ngẫu nhiên 40 bit nên không cần argon2);
  - vé chờ 2FA ký bằng khóa riêng dẫn ra từ `JWT_SECRET`, có `purpose: '2fa'`; RolesGuard từ chối cả hai lớp;
  - sai 5 lần theo tài khoản → 429 trong 15 phút (ThrottlerGuard có sẵn chỉ đếm theo IP);
  - `TOTP_ENC_KEY` bắt buộc ở production; dev/test để trống dùng khóa dev và cảnh báo, để `.env` hiện tại không phải sửa;
  - bước nhập mã nằm trong form đăng nhập, vé chỉ trong bộ nhớ; một ô nhập thay 6 ô rời.
- Migration `20261216190000_xac_thuc_2_lop` (3 cột `users.totp_*`, bảng `totp_backup_codes`, FK xóa theo tài khoản):
  - `pg_dump` → `~/sao-luu-interview/truoc-FR37-20261216-133452.dump` (277.431 B);
  - chạy thử trên `interview_thu`: số dòng giữ nguyên, schema khớp; SQL không có lệnh DELETE/DROP/TRUNCATE (chỉ có
    `ON DELETE CASCADE` của khóa ngoại);
  - áp lên `interview` và `interview_test`.
- TDD backend: test đỏ trước `totp.spec` (6 vector + lệch chu kỳ + dùng lại), `secret-cipher.spec`, `backup-codes.spec`,
  `xac-thuc-2-lop.e2e-spec` (10). Đổi 5 test cũ (env-check: danh sách 9 biến, valid(), lính gác, tên test; auth.e2e: thêm
  `twoFactorEnabled: false` vào hình dạng user); bảng trong commit 28c8844.
- TDD frontend: `two-factor-step.spec` (6), `two-factor-setup.spec` (6), `two-factor-section.spec` (4), thêm 2 test vào
  `login-form.spec`, 3 test vào `protected-page.spec`. Playwright `xac-thuc-2-lop.e2e.ts` (ảnh 65–67). Thư viện `qrcode`.
- Kiểm: backend unit 357/357, e2e 281/281; frontend unit 395/395, Playwright 76/76; lint, typecheck sạch.
- So với Stitch màn 6/7: không có chữ "dữ liệu ứng viên"; một ô nhập mã thay 6 ô; trang bật 2FA nằm trong khung ứng dụng
  (có menu) thay cho trang trống; nút "Xong" thêm vào bước 3; đăng nhập 2 bước không có trang riêng.
- Biết trước: đổi `TOTP_ENC_KEY` thì mã 6 số của người đã bật không giải mã được (lỗi 500); họ dùng mã dự phòng để vào và
  tắt rồi bật lại. Ghi trong `.env.example`.

## 2026-12-16 (khuya) — FR-40 AI góp ý CV (nhánh `feat/fr40-gop-y-cv`, chồng trên `feat/fr37-2fa`)
- Spec `specs/gop-y-cv/spec.md`. Mình chốt:
  - đường dẫn `/cv/[id]/gop-y` (Stitch ghi `/cham`, nhưng tính năng không chấm điểm);
  - hạn mức miễn phí 2, Pro 10 lần/ngày là hằng số trong code; bộ đếm riêng `resume_ai_daily_usage`, FR-41 dùng chung;
  - câu trích so khớp bỏ qua khác biệt khoảng trắng, thử thêm dạng NFC; lưu lại đúng đoạn trong CV để giao diện tô màu;
  - bỏ khỏi màn Stitch: điểm /100, 5 tiêu chí có điểm, "% phù hợp JD", nút "Sửa CV với AI" (FR-42 đã hoãn).
- Migration `20261216200000_gop_y_cv` (bảng `resume_reviews` xóa theo CV và tài khoản; bảng `resume_ai_daily_usage`):
  - `pg_dump` → `~/sao-luu-interview/truoc-FR40-20261216-135000.dump` (279.503 B);
  - chạy thử trên `interview_thu`: số dòng giữ nguyên, schema khớp; SQL không có DELETE/DROP/TRUNCATE;
  - áp lên `interview` và `interview_test`.
- TDD backend: test đỏ trước `review-result.spec` (11), `ai.service.cv-review.spec` (5), `gop-y-cv.e2e-spec` (6), thêm 1 test
  xóa bộ đếm quá 180 ngày vào `xoa-du-lieu-qua-han`. Không đổi test cũ nào.
- TDD frontend: `review-highlight.spec` (3), `resume-feedback.spec` (6), thêm 1 test link vào `resume-list.spec` và
  `resume-review.spec`. Playwright `gop-y-cv.e2e.ts` (ảnh 68, 69).
- Kiểm: backend unit 373/373, e2e 289 (1 đỏ là ca `fr07-stream` chập chờn cũ; chạy lại riêng xanh); frontend unit 406/406,
  Playwright 78/78; lint, typecheck sạch.
- Ghi chú khi chạy Playwright: cổng 3100 đang có `next dev` của thư mục này (không phải mình mở trong lượt này); Next 16 chỉ cho
  một dev server mỗi thư mục nên mình dùng lại máy chủ đó (API đều giả trong trình duyệt), không tắt nó.
- Biết trước: CV đọc từ PDF có dấu dạng tổ hợp (NFD) thì câu khớp sau khi chuẩn hóa không tô màu được trên trang (thẻ góp ý
  vẫn hiện đủ).

## 2026-12-16 (khuya) — FR-46 Nhật ký thao tác quản trị (nhánh `feat/fr46-nhat-ky-admin`, chồng trên `feat/fr40-gop-y-cv`)
- Spec `specs/nhat-ky-quan-tri/spec.md`. Mình chốt:
  - ghi bằng hàm thuần `recordAdminAction(tx, …)` trong transaction của thao tác (không đổi constructor `BillingService`);
  - enum khai báo sẵn loại của FR-21, FR-45; `actor_id` ON DELETE SET NULL;
  - mặc định 30 ngày, tối đa 366 ngày, 50 dòng/trang, con trỏ là id dòng cuối;
  - bỏ "Xuất CSV", cột IP, lọc theo người, menu "Cài đặt" của Stitch màn 45.
- Migration `20261216210000_nhat_ky_quan_tri`:
  - `pg_dump` → `~/sao-luu-interview/truoc-FR46-20261216-140156.dump` (283.317 B);
  - chạy thử trên `interview_thu`: số dòng giữ nguyên, schema khớp; SQL không có DELETE/DROP/TRUNCATE;
  - áp lên `interview` và `interview_test`.
- TDD backend: test đỏ trước `nhat-ky-quan-tri.e2e-spec` (5), thêm 1 test xóa 365 ngày vào `xoa-du-lieu-qua-han`. Đổi 3 test
  cũ vì kết quả job có thêm `auditLogs` (bảng trong commit 26312cb). Lỗi trong chính test mới (lý do 1 ký tự bị chặn 400)
  sửa trước khi test từng xanh.
- TDD frontend: `nhat-ky-format.spec` (4), `audit-log-page.spec` (5), thêm 1 test menu vào `app-shell.spec`. Playwright
  `nhat-ky-quan-tri.e2e.ts` (ảnh 70). Lint bắt lỗi gọi setState đồng bộ trong effect; sửa bằng kết quả gắn khóa bộ lọc.
- Lỗi thật tìm thấy: thanh dưới của quản trị viên cố định 3 cột, thêm mục thứ 4 thì xuống dòng. Thêm kiểm tra Playwright
  (đỏ), sửa thành 4 cột (xanh).
- Kiểm: backend unit 373/373, e2e 294/294; frontend unit 416/416, Playwright 80/80; lint, typecheck sạch.
- Biết trước: ô chọn ngày là ô gốc của trình duyệt, hiện theo ngôn ngữ máy (Playwright tiếng Anh hiện mm/dd/yyyy).
  Test cấp Pro cũ (`goi-tra-phi-quan-tri`) giờ để lại dòng nhật ký với actor null trong `interview_test`; job xóa sau 365 ngày.

## 2026-12-16 (khuya) — FR-21 giao diện cấu hình vị trí và tiêu chí (nhánh `feat/fr21-cau-hinh`, chồng trên `feat/fr46-nhat-ky-admin`)
- Spec `specs/quan-tri-cau-hinh/spec.md` (đã duyệt trước), thêm mục "Bổ sung 2026-12-16":
  - ghi nhật ký FR-46 thay log `admin.config.changed`;
  - mình chốt: giới hạn ô nhập; tiến bộ vẫn giữ cột tiêu chí đã tắt; bỏ "Nhân bản mẫu", mô tả 4 mức, "Bắt buộc", kéo thả.
- Migration `20261216220000_tieu_chi_bat_tat` (thêm cột `rubric_criteria.active`, mặc định true):
  - `pg_dump` → `~/sao-luu-interview/truoc-FR21-20261216-141324.dump` (286.284 B);
  - `interview_thu`: số dòng giữ nguyên (4 users, 2 vị trí, 16 tiêu chí), migrations 19 → 20, diff exit 0;
  - SQL chỉ có `ADD COLUMN`; áp lên `interview` và `interview_test`.
- Backend (TDD, test đỏ trước): `test/quan-tri-cau-hinh.e2e-spec.ts` (7) và seed #27.
  - Mọi thay đổi trên một vị trí khóa dòng vị trí (`SELECT … FOR UPDATE`) để luật 3/8 không bị hai yêu cầu cùng lúc vượt qua.
  - Chấm buổi bỏ tiêu chí đã tắt; lưu `name`/`description` vào `ratings`; trang nhận xét ưu tiên tên đã lưu.
  - Seed đổi `update` thành `{}`; ghi chú trong `docs/deploy.md`.
  - Lần chạy đầu có 2 lỗi: (1) thêm tiêu chí trùng mã khi đã đủ 8 trả 400 thay vì 409 → đổi service kiểm trùng mã trước
    (báo đúng nguyên nhân); (2) dữ liệu test: một người tìm việc tạo 4 buổi bị hạn mức ngày (429) → mỗi test tạo buổi dùng
    người riêng. Cả hai đều ở test mới, chưa từng xanh.
- Frontend (TDD): `cau-hinh-format.spec` (4), `track-config-page.spec` (9), `app-shell.spec` (+1);
  Playwright `e2e/cau-hinh-quan-tri.e2e.ts` (ảnh 71, 72). Đổi 1 test cũ: thanh dưới quản trị 4 → 5 mục (bảng trong 6cfea66).
- Review tự làm: đổi thứ tự lỗi thì màn hình giữ thứ tự sai → thêm test (đỏ), trả lại thứ tự cũ (xanh). Ảnh điện thoại bản
  đầu bị lệch cột → đổi mỗi dòng thành khối xếp dọc.
- Kiểm: backend unit 373/373, e2e 302/302; frontend unit 430/430, Playwright 84/84; lint, typecheck sạch.
- Biết trước: tắt hết tiêu chí vòng code của một vị trí thì buổi CODE chấm với danh sách tiêu chí rỗng (luật 3/8 chỉ tính
  tiêu chí hỏi đáp, theo câu hỏi mở 4). Chưa chặn; ghi để xem lại khi làm FR-45.

## 2026-12-16 (khuya) — FR-45 quản trị đề vòng code (nhánh `feat/fr45-de-code`, chồng trên `feat/fr21-cau-hinh`)
- Spec mới `specs/de-vong-code/spec.md` (theo thứ tự đã duyệt). Mình chốt:
  - "đang dùng" = buổi IN_PROGRESS bắt đầu trong 24 giờ;
  - xem trước là chữ thường giữ xuống dòng, không thêm thư viện markdown;
  - `updated_at` đặt tay, chỉ đổi khi sửa nội dung, để bật/tắt không làm hỏng một lần chạy thử đang chạy.
- Migration `20261216230000_de_vong_code` (bảng `question_references`, cột `questions.updated_at`, `verified_at`):
  - `pg_dump` → `~/sao-luu-interview/truoc-FR45-20261216-142827.dump` (286.435 B);
  - `interview_thu`: số dòng giữ nguyên (4 users, 12 đề, 96 test, 24 code khởi đầu), migrations 20 → 21, diff exit 0;
  - SQL không có DELETE/DROP/TRUNCATE; áp lên `interview` và `interview_test`.
- Backend (TDD, đỏ 7/7 rồi xanh): `test/de-vong-code.e2e-spec.ts` (7, runner giả EchoRunner) và seed #28.
  - Chạy thử dùng runner có sẵn và hàm so output của vòng code; chỉ đánh dấu đã kiểm nếu nội dung không đổi giữa chừng
    (`updateMany where updatedAt`), đổi thì 409.
  - Seed thôi xóa/ghi lại test và code khởi đầu của đề đã có; chỉ thêm đáp án mẫu còn thiếu. Ghi chú `docs/deploy.md`.
- Frontend (TDD, đỏ trước): `de-format.spec` (3), `question-bank-page.spec` (6), `app-shell.spec` (+1); Playwright
  `e2e/de-vong-code.e2e.ts` (ảnh 73, 74). `TextArea` thêm tùy chọn `mono` cho ô code. Mục menu chỉ ở thanh bên
  (`quick: false`); điện thoại vào qua link ở trang Cấu hình.
- Lỗi trong test mới (chưa từng xanh): `userEvent.type` hiểu `[` là phím → viết `[[`.
- Review tự làm:
  - nhãn "Chưa kiểm" cùng màu cam với độ khó "Trung bình" → đổi sang màu primary;
  - kết quả chạy thử nằm cuối trang → tự cuộn tới;
  - ô nghiệm thu ghi "buổi đang làm vẫn nộp được, xem lại được" nhưng test chỉ kiểm chạy thử → thêm kiểm nộp bài và xem lại.
- Kiểm: backend unit 373/373, e2e 310/310; frontend unit 440/440, Playwright 90/90; lint, typecheck sạch.
- Biết trước:
  - buổi cũ xem lại thấy nội dung đề hiện tại (không lưu bản đề theo buổi);
  - DB dev chưa có đáp án mẫu cho 12 đề cũ tới khi chạy seed;
  - tắt hết tiêu chí vòng code của một vị trí vẫn chưa chặn (ghi từ FR-21).

## 2026-12-16 (khuya) — FR-48 buổi thiết kế hệ thống (nhánh `feat/fr48-thiet-ke-he-thong`, chồng trên `feat/fr45-de-code`)
- Spec mới `specs/thiet-ke-he-thong/spec.md`. Mình chốt hai chỗ:
  - cột cấu hình `interviewer_brief` cho vị trí. Lời nhắc lượt hỏi chỉ biết tên vị trí, nên AI không chắc đưa một bài thiết
    kế. Lệch SRS "chỉ thêm dữ liệu"; vị trí cũ để null nên lời nhắc giữ nguyên từng chữ;
  - `GET /tracks` có `codeRound`, nên trang chọn buổi không hiện "Vòng code" cho vị trí không có đề (trước: mọi vị trí IT).
- Migration `20261217000000_huong_dan_vi_tri` (chỉ `ADD COLUMN ... TEXT`):
  - `pg_dump` → `~/sao-luu-interview/truoc-FR48-20261216-183620.dump` (288.171 B);
  - `interview_thu`: số dòng giữ nguyên (4 users, 2 vị trí, 16 tiêu chí, 12 đề), migrations 21 → 22, diff exit 0;
  - áp lên `interview` và `interview_test`.
- Backend (TDD, đỏ trước): `thiet-ke-he-thong.e2e-spec` (4), seed #29, `prompts.stream.spec` (+1).
  - Đổi 4 test seed cũ vì có thêm 1 vị trí và 4 tiêu chí (bảng trong 54217a5). Lần chạy đầu sót #26 (cùng số đếm), sửa ngay.
  - `fr07-stream` "cả lượt quá giới hạn tổng" lại chập chờn một lần, chạy lại qua.
- Frontend (TDD, đỏ trước): `setup-form.spec` (+1), `track-config-page.spec` (+1); Playwright `thiet-ke-he-thong.e2e.ts`
  (ảnh 75). Dữ liệu giả của test cũ thêm `codeRound: true` (fixture luyện tập, 3 file Playwright) cho khớp API mới.
- Kiểm: backend unit 374/374, e2e 315/315; frontend unit 442/442, Playwright 92/92; lint, typecheck sạch.
- Biết trước:
  - DB dev chưa có vị trí mới tới khi chạy seed;
  - hướng dẫn đọc ở mỗi lượt, nên sửa giữa buổi thì áp ngay lượt sau;
  - chưa đo chất lượng câu hỏi của AI thật (chỉ FakeAi).

## 2026-12-16 (khuya) — FR-41 viết nháp thư xin việc (nhánh `feat/fr41-thu-xin-viec`, chồng trên `feat/fr48-thiet-ke-he-thong`)
- Spec mới `specs/thu-xin-viec/spec.md`. Mình chốt hai chỗ:
  - chỉ CV đã lưu (409 như FR-39); gửi AI bản chép từ phần đã tách, không gửi chữ CV thô;
  - không gửi họ tên, liên hệ: thư dùng chỗ trống `[Họ và tên]`, `[Tên công ty]` (Nghị định 13: ít dữ liệu nhất).
- Không có migration: enum `COVER_LETTER` và bảng `resume_ai_daily_usage` đã có từ FR-38/FR-40.
- Backend (TDD, đỏ trước): `prompts.cover.spec` (3), `cover-letter.spec` (2), `test/thu-xin-viec.e2e-spec.ts` (4).
  - `POST /resumes/:id/cover-letter` trả `{ letter, quota }`, không ghi DB; `GET /me/cv-ai-quota`.
  - Tách `CvAiQuotaService` (trừ/trả lượt) ra khỏi góp ý CV để hai tính năng đếm chung; câu báo 429 của FR-40 giữ nguyên.
  - AI giả viết thư mẫu từ dòng dự án đầu tiên của bản chép.
- Frontend (TDD, đỏ trước): `cover-letter.spec` (7), `resume-list.spec` (+1); Playwright `thu-xin-viec.e2e.ts` (ảnh 76).
  - Hai chỗ sai trong test mới, sửa trước khi từng xanh: `/Ngắn/` khớp cả "Ngắn gọn"; câu thử đếm từ có 5 từ chứ không 4.
- Review tự làm:
  - trang trống có hai link về /cv → chỉ giữ "Tới CV của tôi";
  - tiêu đề thẻ trùng nhãn ô thư → đổi thành "Bản thảo thư xin việc";
  - chép thất bại bị nuốt im lặng → báo chép tay ngay dưới ô thư (test +1).
- Kiểm: backend unit 379/379, e2e 319/319; frontend unit 450/450, Playwright 94/94; lint, typecheck sạch.
- Biết trước:
  - chưa đo bằng AI thật việc AI có bịa hay không (chỉ có luật trong lời nhắc và test lời nhắc);
  - không có "viết lại đoạn này" và "tải DOCX" (Stitch có): cần lượt AI riêng và thư viện mới.

## 2026-12-16 (khuya) — FR-47 báo cáo quản trị theo khoảng ngày (nhánh `feat/fr47-bao-cao`, chồng trên `feat/fr41-thu-xin-viec`)
- Spec mới `specs/bao-cao-quan-tri/spec.md`. Mình chốt hai chỗ:
  - trang riêng `/quan-tri/bao-cao` (link ở `/quan-tri`): trang `/quan-tri` lọc theo tháng gắn trần ngân sách, thêm bộ lọc
    khoảng ngày lên cùng trang thì hai bộ lọc chọi nhau;
  - CSV dựng ở trình duyệt từ số liệu API trả (API không có email, nội dung buổi nên CSV cũng không).
- Stitch màn 41 là hướng cũ (tỷ lệ tuyển, người phỏng vấn): chỉ mượn bố cục.
- Không có migration.
- Backend (TDD, đỏ trước): `test/bao-cao-quan-tri.e2e-spec.ts` (4).
  - Dữ liệu dựng ở 42–45 ngày trước: ngoài cửa sổ quét buổi bỏ dở (30 ngày), trong hạn giữ dữ liệu (180 ngày).
    Test dọn buổi và chi phí trong khoảng đó trên DB test trước khi chạy, để số liệu chính xác.
  - SQL gom theo `(cột + 7 giờ)::date`; ca 23:30 và 00:30 giờ VN rơi đúng ngày.
- Frontend (TDD, đỏ trước): `bao-cao-format.spec` (6), `report-page.spec` (5), `admin-page.spec` (+1); Playwright
  `bao-cao-quan-tri.e2e.ts` (ảnh 77, có kiểm file CSV tải về).
  - Ba chỗ sai trong test mới, sửa trước khi từng xanh:
    - "Số buổi" trùng chữ giữa ô số và cột bảng;
    - Playwright giả định gọi API 1 lần, bản dev StrictMode gọi 2 lần;
    - kiểu tham số trong test e2e backend.
  - Lint: không đặt state đồng bộ trong `useEffect` → xóa lỗi lúc đổi khoảng.
- Review tự làm:
  - màu "chưa hoàn thành" quá nhạt → đổi sang cam `accent`;
  - bảng gãy chữ trên điện thoại → `whitespace-nowrap`, cuộn trong khung;
  - cột biểu đồ dồn trái ở khoảng ngắn → giãn đều;
  - thu hồi link tải ở nhịp sau để trình duyệt không hủy lượt tải.
- Kiểm: backend unit 379/379, e2e 323/323; frontend unit 461/461, Playwright 96/96; lint, typecheck sạch.
  - Lần chạy e2e đầu có `vong-code-ai` "sau khi nộp: AI hỏi câu đầu…" và `fr07-stream` hỏng một lần khi chạy song song.
    Chạy riêng qua, chạy lại cả bộ qua; test đó không đụng báo cáo. Ghi để theo dõi.
- Biết trước:
  - `practice_sessions` không có chỉ mục riêng cho `started_at`, nên khoảng 366 ngày quét cả bảng. Ổn ở quy mô nhỏ;
    thêm chỉ mục khi dữ liệu lớn;
  - buổi của tài khoản đã xóa, hoặc buổi người dùng tự xóa, không còn trong báo cáo quá khứ; chi phí AI thì vẫn còn.

## 2026-12-16 (khuya) — "làm đầy đủ hết": phần mình làm được trong quy tắc
- Sửa câu SQL P95 trong spec đã duyệt `buoi-luyen-chu` mục Q7 (đổi giờ hai bước, như `docs/deploy.md`); chạy thử trên
  `interview_test` được.
- Migration `20261218000000_chi_muc_bao_cao` (chỉ mục `practice_sessions(started_at)` cho FR-47):
  - `pg_dump` → `~/sao-luu-interview/truoc-FR47-20261216-194747.dump` (288.316 B);
  - `interview_thu`: số dòng giữ nguyên (4 users, 3 buổi, 46 ai_usage), migrations 22 → 23, diff exit 0;
  - SQL chỉ `CREATE INDEX`; áp lên `interview` và `interview_test`.
- Seed DB dev `interview`: trước 2 vị trí, 16 tiêu chí, 0 đáp án mẫu; sau 3 vị trí, 20 tiêu chí, 24 đáp án mẫu. Người dùng
  (4) và buổi (3) giữ nguyên. Tài khoản demo bỏ qua (seed chỉ tạo khi NODE_ENV=development; tài khoản đã có sẵn).
- Kiểm: backend unit 379/379, e2e 323/323.
- Không làm, vì đụng quy tắc hoặc cần bạn:
  - merge vào `main` (cả `fix/e2e-tran-ngan-sach`);
  - xóa worktree và DB tạm;
  - tạo PR: máy chưa có `gh`, cài thêm cần duyệt;
  - `TOTP_ENC_KEY`, khóa giọng nói, đo AI thật (`.env`, khóa bí mật, tiền thật);
  - nối NestJS Observe (cần bạn duyệt mã trên trình duyệt).

## 2026-12-16 (khuya) — dọn đồ tạm (bạn đồng ý: "Xóa đồ tạm")
- Kiểm trước khi xóa:
  - worktree `main-kiem` ở commit `60878ab` của `main` (detached), không có thay đổi chưa lưu;
  - 3 DB không có kết nối nào.
- Gỡ worktree bằng `git worktree remove` (không `--force`, không `rm -rf`). Worktree `../interview-app` của dự án khác giữ nguyên.
- `dropdb`: `interview_kiem_main` (8,7 MB), `interview_vong_code` (9,4 MB), `interview_thu` (9,9 MB). Còn `interview` và
  `interview_test`.
- Lần migration sau: tạo lại bản sao trước bước `pg_restore`, bằng
  `docker exec infra-postgres-1 createdb -U app interview_thu`. Các file sao lưu trong `~/sao-luu-interview` giữ nguyên.

## 2026-12-16 (khuya) — cài gh, tạo 21 PR (bạn yêu cầu)
- Cài GitHub CLI `gh` 2.106.1 bằng Homebrew. Bạn tự đăng nhập (mình không nhập mã hay token).
- Kiểm trước: 21 nhánh đã push, khớp `origin`; GitHub chưa có PR nào cho các nhánh này.
- Tạo PR #14–#34 theo `docs/thu-tu-merge.md`, base là nhánh ngay trên (PR 1 base `main`). Tiêu đề `[N/21] …`, nội dung lấy
  từ mô tả trong `thu-tu-merge.md`.
- **Không merge.** Merge xong một PR thì đổi base PR kế tiếp sang `main`.
- Sửa số commit dòng 20 trong bảng: 3 → 4 (thêm commit sửa lỗi clipboard).


## 2026-12-17 — sửa CI đỏ (bạn đồng ý: "Sửa theo đề xuất")
- CI: 8 PR đỏ (từ `feat/fr37-2fa` tới `feat/fr47-bao-cao`), đều ở job `e2e-backend`. Hai nguyên nhân:
  1. Bước smoke test: `Thiếu: TOTP_ENC_KEY`. FR-37 bắt buộc biến này khi production, nhưng `scripts/smoke-khoi-dong.sh`
     chưa có giá trị giả. Sửa trên `feat/fr37-2fa` (thêm khóa base64 32 byte ngẫu nhiên mỗi lần chạy).
     Ở máy: trước đỏ đúng thông báo CI, sau xanh, `SMOKE_BO_BIEN=TOTP_ENC_KEY` vẫn đỏ.
     Merge thường (không rebase, không force) lần lượt lên 7 nhánh sau trong chuỗi.
  2. `fr07-stream.e2e-spec.ts:541` thỉnh thoảng nhận 503: test trần ngân sách ghi tạm 10.000 USD vào DB chung. Bản sửa có
     sẵn ở `fix/e2e-tran-ngan-sach` (`19345a5`), chưa vào nhánh nào: tạo PR vào `main`, bạn merge trước chuỗi 21 PR.

## 2026-12-17 — sửa tách CV 2 cột (bạn duyệt: "Duyệt theo đề xuất")
- Nguyên nhân (kiểm bằng `ai_usage` trên `interview_demo`: lần tách lỗi có `model = fake`):
  - AI giả (dev/test) lấy dòng đầu làm tóm tắt (ngày sinh), lấy mọi dòng có chữ "kinh nghiệm" làm kinh nghiệm, lấy dòng
    tiêu đề "Dự án", "Học vấn" làm nội dung. Prompt thật chưa từng chạy với CV này.
  - Trích chữ PDF đọc cột phụ (trái) trước cột chính; đoạn văn bị ngắt theo dòng hiển thị.
  - Spec chưa có ô họ tên, vị trí, ngoại ngữ.
- Sửa (nhánh `fix/tach-cv-2-cot`, tách từ `feat/fr47-bao-cao`):
  - `resume-sections.ts`: danh sách tiêu đề mục dùng chung.
  - `resume-reader.ts`: tìm khe giữa 2 cột theo tọa độ; cột nhiều chữ đọc trước; liên hệ của cột phụ đặt sau họ tên/vị trí;
    nối dòng bị ngắt (chữ thường đầu dòng, hoặc dòng trên chạy hết bề ngang cột).
  - `resume-text.ts`: thêm `fullName`, `targetRole`, `languages` (tùy chọn, thiếu thì rỗng; không cần migration);
    bản chép buổi luyện có vị trí và ngoại ngữ, không có họ tên.
  - `prompts.ts`: tóm tắt chỉ từ Mục tiêu/Giới thiệu, không có thì rỗng; không đưa ngày sinh, liên hệ vào ô nào.
  - `fake-ai.provider.ts`: AI giả tách theo tiêu đề mục.
  - Frontend `/cv/[id]`: ô Họ tên, Vị trí ứng tuyển, mục Ngoại ngữ.
  - Fixture giả `cv-2-cot.pdf`, `cv-1-cot.pdf`, `cv-1-cot.docx` và script sinh lại `test/fixtures/sinh-cv-mau.mjs`.
- Không commit thay đổi Gemini đang có trong thư mục (không phải của mình). Lưu ý: e2e chạy khi `.env` có
  `GEMINI_API_KEY` thì `readPdfWithGemini` gọi Google thật; mình chạy test với `GEMINI_API_KEY=` và `AI_API_KEY=` rỗng.

## 2026-12-22 — cập nhật trang giới thiệu (bạn duyệt: "Duyệt đề xuất")
- Nhánh `feat/gioi-thieu-cap-nhat`, tách từ `feat/fr47-bao-cao`. Spec: `specs/trang-gioi-thieu/spec.md`, mục "Cập nhật theo tính
  năng mới". Không làm khối doanh nghiệp trong ảnh Stitch.
- Trang `/`: 6 thẻ tính năng (thêm góp ý CV, thư xin việc, vòng code), mục "Bảng giá", 4 liên kết thanh trên, gạch chân vàng.
- Cờ build mới `NEXT_PUBLIC_MO_BAN_PRO`: chưa đặt `true` thì thẻ Pro ghi "Sắp mở bán", không hiện giá.
- `/chinh-sach-du-lieu`: thêm CV, code đã nộp, thanh toán payOS. **Cần bạn đọc lại trước khi ra mắt** (văn bản pháp lý).
- File: `features/gioi-thieu/{noi-dung.ts,landing-page.tsx,pricing.tsx (mới)}`, 2 file test, `.env.example`.
- Liên kết thanh trên chỉ hiện từ 1280px: ở 768px bản đầu bị chèn chữ, e2e nay đo cả chiều cao logo và liên kết.
- Test (bản sao sạch): frontend unit 467/467, typecheck và lint sạch, e2e trang giới thiệu 9/9 (1366, 768, 390), e2e gói + luyện
  tập + cấu hình xanh. Backend không đổi nên không chạy lại test backend.
- Thấy thêm, chưa sửa: trang quản trị danh sách đề cuộn ngang ở 768px (803px), có từ trước.

## 2026-12-23 — ghép nhánh ra mắt (bạn chốt: "Ra mắt trước đã")
- Hoãn không gian phỏng vấn viên (spec nháp ở nhánh `spec/khong-gian-phong-van-vien`).
- Nhánh `feat/ra-mat` = `feat/fr47-bao-cao` (chứa #14–#34) + #35 + #36 + #38. Xung đột duy nhất ở file này, giữ cả hai mục. Không gồm #37.
- 4 PR đỏ (#17, #26, #29, #32) cùng nguyên nhân: test ghi chi phí giả vào DB dùng chung, test chạy song song nhận 503. #35 đã sửa.
- Danh sách việc còn lại: `docs/lo-trinh.md`, mục "Đường tới ra mắt".
- Test trên bản ghép: lint, typecheck sạch; unit backend 396, frontend 469; e2e backend 324; build production cả hai xanh.
  Playwright (bản build production): 96 test đều xanh ít nhất một lần, chưa có lượt nào xanh trọn vẹn. Nguyên nhân đỏ: máy ngủ
  khi đóng nắp, và font icon 4 MB tải chậm. `cau-hinh-quan-tri.e2e.ts:149` tràn ngang (514px ở khổ 390px) khi font chưa về;
  cho font tải từ máy thì xanh. Không sửa test nào.
- Chưa chạy: `test:e2e:that`, `test:sandbox` (CI chạy hai phần này).

## 2026-12-29
- Duyệt `specs/khong-gian-phong-van-vien` và làm **giai đoạn 1** trên nhánh `feat/pv-1-vai-tro` (từ `feat/ra-mat`).
  - Migration `20261229100000_vai_tro_phong_van_vien`: thêm `INTERVIEWER` và `USER_ROLE_CHANGE`, không có DELETE/DROP. Đã sao lưu, chạy thử trên
    `interview_thu`, rồi `migrate deploy` vào DB dev; số dòng các bảng trước và sau bằng nhau.
  - Backend `src/interviewer/`: `/admin/interviewers` (danh sách, cấp, thu hồi), `/interviewer/questions` (xem, soạn, chạy thử; đề đang bật → 403).
  - Frontend: `/phong-van/cau-hoi`, `/moi`, `/[id]`; `/quan-tri/phong-van-vien`; menu riêng. Khung soạn đề dùng chung qua tham số `source`.
  - Test: backend unit 400/400, e2e 337/337; frontend 479/479; Playwright 104/104 trong một lần chạy; lint, typecheck, build qua.
    Chưa chạy: `test:e2e:that`, `test:sandbox`.
  - Sửa 3 test cũ theo spec mới (bảng trong commit): tập vai trò, số loại nhật ký, quy ước cấm chữ `INTERVIEWER`.
  - Khác Stitch: mục menu chọn nền vàng (L3); thẻ nằm dưới tiêu đề; thêm cột Trạng thái; nút Xem/Sửa thay cho "…"; bỏ "Nhập từ file", ô tìm toàn cục,
    chuông, thẻ "Nhịp phỏng vấn tuần này", Java/C++, gợi ý 3 mức. Trang soạn giữ tiêu đề "Soạn đề" chung với trang quản trị.
- Viết spec nháp `specs/cai-dat-phong-van` (3 màn Cài đặt, giai đoạn 1B). Chờ duyệt, chưa code.
- Cài đặt không gian phỏng vấn (`specs/cai-dat-phong-van/`, giai đoạn 1B), nhánh `feat/pv-1b-cai-dat`.
  Backend `src/workspace/`: tổ chức và logo, thành viên và lời mời, mẫu phiếu chấm; email mời tiếng Việt/Anh; 6 loại nhật ký mới.
  Migration `20261229160000_cai_dat_phong_van` (chỉ thêm; sao lưu 299.627 byte, chạy thử trên `interview_thu`, số dòng cũ không đổi).
  Frontend: `/quan-tri/cai-dat`, `/thanh-vien`, `/mau-scorecard`, `/tham-gia/[token]`; `/quan-tri/phong-van-vien` chuyển về Thành viên.
  Sửa thêm: xóa tài khoản thì xóa lời mời của email đó.
  Test: backend 400/400 và e2e 360/360; frontend 493/493; Playwright 111/112; lint, typecheck, build qua.
  Test Playwright đỏ: `cau-hinh-quan-tri` khổ 390 "không được cuộn ngang", có từ trước 1B (bản trước cũng đỏ 4/4):
  trang rộng 514px khi font icon 4 MB chưa tải xong, xong thì 390px. Chưa sửa; cần rút gọn font icon.
- Chỉnh trang Mẫu scorecard và Nhật ký theo ảnh bạn gửi (chỉ frontend, không đổi API hay DB). Thêm `components/ui/switch.tsx`.
  Viết spec nháp `specs/nhat-ky-loc-xuat` (lọc theo người, khoảng ngày nhanh, xuất CSV). Chờ duyệt, chưa code.
  Test: backend 400/400, e2e 360/360; frontend 496/496; Playwright 108/112 (chạy cùng lúc với test backend). 4 test đỏ: 1 lỗi font đã biết
  (`cau-hinh-quan-tri` khổ 390); 3 test quá 30 giây (`cv`, `goi`, `luyen-tap`), chạy riêng thì xanh. Vết chạy của `goi`: mỗi lần mở trang chờ
  font icon 4 MB 2–7 giây. Cần rút gọn font icon.
- Nhật ký thao tác: lọc theo người, khoảng ngày nhanh, xuất CSV (`specs/nhat-ky-loc-xuat`, bạn duyệt).
  Backend: `GET /admin/audit-logs/actors`, `/export` (tối đa 5.000 dòng, chặn công thức Excel, tự ghi nhật ký), tham số `actorId`.
  Migration `20261229200000_xuat_nhat_ky` (thêm `AUDIT_EXPORT`; sao lưu 310.429 byte, chạy thử trên `interview_thu`, số dòng không đổi).
  Test: backend 400/400, e2e 364/364; frontend 499/499; Playwright 111/112 (đỏ: lỗi font đã biết). Chưa chạy `test:e2e:that`, `test:sandbox`.

## 2026-12-30
- Không gian phỏng vấn viên, **giai đoạn 2** (ứng viên, tạo buổi, chi tiết buổi, trang lời mời), nhánh `feat/pv-2-ung-vien-buoi` (từ
  `feat/pv-1b-cai-dat`). Phần cụ thể hóa nằm trong `specs/khong-gian-phong-van-vien/spec.md`, mục "Giai đoạn 2, cụ thể hóa".
  - Migration `20261230100000_ung_vien_va_buoi`: 5 bảng mới, không có DELETE/DROP. Sao lưu 310.542 byte, chạy thử trên `interview_thu`,
    rồi `migrate deploy`; số dòng bảng cũ không đổi.
  - Backend `src/interviews/`: ứng viên, buổi (kiểm trùng lịch có khóa), lời mời công khai theo token, file `.ics`. Email có Reply-To là người
    chủ trì. Dọn dữ liệu quá hạn xóa cả ứng viên theo số ngày trong Cài đặt.
  - Frontend: `/phong-van/ung-vien`, `/phong-van/buoi/moi`, `/phong-van/buoi/[id]`, `/loi-moi/[token]`. Component mới: `tabs`, `select-field`, `initial`.
    `/chinh-sach-du-lieu` thêm mục cho ứng viên được mời. **Cần bạn đọc lại** (văn bản pháp lý).
  - Test: backend unit 412/412, e2e 392/392; frontend 529/529; lint, typecheck, build qua. Chạy thử thật (DB `interview_xem`, email in ra log):
    tạo buổi, báo trùng lịch, xác nhận, tải lịch, gửi lại thì link cũ hết dùng. Chưa chạy `test:e2e:that`, `test:sandbox`; chưa gửi qua SMTP thật.
  - Playwright: lấy font từ Google thì 67/120 (53 test quá 30 giây khi chờ trang tải). Phục vụ đúng file font icon 4 MB đó từ máy, không
    sửa test: 120/120 trong 30 giây, kể cả `cau-hinh-quan-tri` khổ 390 vốn luôn đỏ. Người dùng mạng chậm cũng gặp: cần rút gọn font icon.
  - Lỗi tự tìm ra khi xem ảnh: nút ở trang lời mời bẹp còn 20px trên điện thoại; đã thêm kiểm chiều cao và sửa.
  - Khác Stitch: thêm Link họp, Ghi chú, Sửa/Xóa ứng viên; "Kiểm tra thiết bị" thành "Mở link họp"; trang lời mời thêm nút xác nhận/từ chối và
    mục dữ liệu; cột điểm, kết luận và chấm phiếu để giai đoạn 4; đổi giờ, hủy để giai đoạn 3; bỏ ghi hình, ảnh chân dung, chuông.
- Sửa CI đỏ ngẫu nhiên ở PR #41 (commit nằm ở nhánh `feat/pv-1b-cai-dat`, đã ghép sang nhánh giai đoạn 2). Nguyên nhân: `goi-tra-phi-han-muc`
  tạm đổi gói Pro trong DB e2e dùng chung, `goi-tra-phi-schema` chạy song song đọc trúng. Nay đổi trong transaction rồi hủy.
  Đo từ ngoài khi test chạy: trước thấy số 12, sau 16.891 lần đọc đều là 10. Test: backend 412/412, e2e 392/392 (2 lượt); frontend 529/529; lint, typecheck sạch.
- **Góc luyện tập, giai đoạn 1** (`specs/goc-luyen-tap`, bạn duyệt), nhánh `feat/goc-luyen-tap` (từ `feat/pv-2-ung-vien-buoi`). Không đổi DB,
  không thêm thư viện, không thêm lượt gọi AI.
  - Backend: `GET .../feedback` thêm hội thoại, mốc giờ, tên đề, lời giải (chỉ buổi code đã xong, đáp án đã kiểm, đúng ngôn ngữ);
    `POST /practice-sessions/:id/retry`; `GET /progress?mode=CODE`. Tạo buổi và luyện lại dùng chung `openSession` (công tắc AI, ngân sách, hạn mức).
  - Seed: 12 đề mẫu được đánh dấu đã kiểm đáp án khi nội dung còn y bản gốc. **DB đang có cần chạy lại `db:seed`** thì "So sánh code" mới có lời giải.
  - Frontend: Nhận xét (mạng nhện, mốc giờ, so sánh code, hội thoại, luyện lại, chia sẻ), Thiết lập (thẻ, thời lượng, "Thiết kế hệ thống" thành
    loại buổi, thanh dính đáy), Trang chủ (minh họa, biểu đồ từng tiêu chí, thẻ CV, thẻ gợi ý), mục tiêu tuần ở thanh bên, Tiến bộ (lọc loại,
    lịch có nhãn tháng). Component mới: `radar-chart`.
  - Sửa kèm: nhãn ngày cuối của biểu đồ đường bị cắt ở mép phải.
  - Test: backend 412/412, e2e 402/402; frontend 556/556; Playwright 120/120 (font icon phục vụ từ máy); lint, typecheck, build sạch.
    Chạy thật trên DB `interview_xem` với AI giả: tạo buổi, trả lời, chấm, luyện lại, tiến bộ. Chưa chạy `test:e2e:that`, `test:sandbox`.
  - Khác Stitch: thang 1–4 thay cho 100; CV không có điểm số; chưa có giọng nói, gợi ý, phỏng vấn hành vi; giữ khung thanh bên ở trang Thiết lập;
    bộ lọc Tiến bộ không có "Tất cả" (hai loại chấm theo tiêu chí khác nhau); "Mục tiêu tuần" chỉ hiện trên máy tính.
- **CV đầy đủ, giai đoạn 1** (`specs/cv-day-du`, bạn duyệt), nhánh `feat/cv-day-du` (từ `feat/goc-luyen-tap`). Không thêm thư viện, không thêm lượt gọi AI.
  - Migration `20261230160000_cv_day_du`: bảng `saved_jobs`; `resumes` thêm `contact`, `saved_job_id`. Chỉ thêm, không xóa dữ liệu. Sao lưu
    323.501 byte, chạy thử trên `interview_thu` (đã bỏ sau khi xong), rồi `migrate deploy`; số dòng bảng cũ không đổi.
  - Backend: `/saved-jobs` (tối đa 10, JD người khác 404); phần tách có cấu trúc (`resume-details.ts`), các dòng chữ cũ được ghép lại từ đó nên
    buổi luyện, góp ý, thư không phải đổi; liên hệ tìm bằng quy tắc (`resume-contact.ts`), không gửi AI; file CV tối đa 5 MB; job 180 ngày xóa cả JD.
  - Đồng ý CV trước 2026-12-30 phải đồng ý lại ở lần tải sau, vì hộp cũ chưa nói tới việc lưu email, điện thoại.
  - Frontend: `/cv` (kéo thả, bước xử lý, cột JD, gắn JD), `/cv/[id]` (ô có cấu trúc, liên hệ, chỗ cần kiểm tra lại, phóng to chữ), chọn JD đã lưu
    ở Thiết lập và Góp ý CV. `/chinh-sach-du-lieu` sửa theo. **Cần bạn đọc lại** (văn bản pháp lý).
  - Test: backend 421/421, e2e 412/412; frontend 569/569; Playwright 122/122 (font icon phục vụ từ máy); lint, typecheck, build sạch. Chạy thật
    trên DB `interview_xem` với AI giả. Chưa chạy `test:e2e:that`, `test:sandbox`; chưa thử tách CV bằng AI thật.
  - Khác Stitch: chưa có điểm (GĐ 2), Tải PDF và tạo từ đầu (GĐ 3); bỏ ảnh chụp CV, GitHub/LinkedIn, Chia sẻ, phần trăm xử lý, ô tìm kiếm; cột
    trái là chữ CV thay cho ảnh trang; gắn JD bằng ô chọn trên thẻ CV; thêm mục Ngoại ngữ.

## 2026-12-31
- **CV đầy đủ, giai đoạn 2: Chấm CV, Thư xin việc** (`specs/cv-day-du`), nhánh `feat/cv-2-cham-thu` (từ `feat/cv-day-du`). Không thêm thư viện.
  - Migration `20261231090000_cv_viet_lai`: thêm giá trị `CV_REWRITE` và cột `rewrite_count`. Chỉ thêm, không DELETE. Sao lưu 326.476 byte,
    chạy thử trên `interview_thu` (đã bỏ sau khi xong), rồi `migrate deploy`; số dòng bảng cũ không đổi.
  - Backend: một lần gọi AI trả 4 tiêu chí, góp ý và danh sách yêu cầu của JD; tiêu chí "Dễ đọc bằng máy" và phần so khớp do mã nguồn tính
    (`cv-score.ts`). Viết lại một đoạn thư: che họ tên, liên hệ trước khi gửi AI rồi điền lại (`cover-paragraph.ts`); hạn mức riêng 10 lượt
    (Pro 50) mỗi ngày.
  - Frontend: trang Chấm CV (điểm, lý do, so khớp JD, khung góp ý khi rê/chạm/focus vào câu), điểm trên thẻ CV, thư chia đoạn có
    "Viết lại đoạn này" và "Hoàn tác", ô "Lưu JD này". Sửa câu chữ ở trang giới thiệu và `/chinh-sach-du-lieu`: **cần bạn đọc lại**.
  - Test: backend 454/454, e2e 420/420; frontend 580/580; Playwright 122/122 (font icon phục vụ từ máy); lint, typecheck, build sạch. Chạy thật
    trên DB `interview_xem` với AI giả (lần đầu quá giờ khi mở trang, chạy lại thì qua). Chưa chạy `test:e2e:that`, `test:sandbox`; chưa thử
    chấm bằng AI thật.
  - Khác Stitch: thang 1–4 thay cho 100; "Đạt x/y yêu cầu" thay cho phần trăm; thêm danh sách yêu cầu đã có; ô JD nằm dưới phần điểm; chưa có
    "Sửa CV với AI", "Tải DOCX" (GĐ 3); thanh "Đang chọn đoạn" có thêm Hoàn tác và số lượt còn lại.
  - Giới hạn: AI chấm trên chữ gốc của CV, chưa tính phần bạn sửa ở trang kiểm tra; so khớp JD thì tính cả phần đã sửa.
- **Tự thử GĐ 2 trên app thật** (AI giả, tài khoản thử, 1366 và 390px): 37 điểm kiểm đều đạt. Xem lại ảnh thì thấy thêm một lỗi kịch bản không bắt được:
  hai góp ý trích cùng một câu thì "Xem trong CV" của góp ý sau không làm gì và khung góp ý chỉ hiện cái đầu. Đã sửa (`review-highlight.ts`:
  `markOwners`), viết test đỏ trước. Frontend 582/582, Playwright 122/122.
- **Trang Gói dịch vụ, Thanh toán, Thanh toán thành công, giai đoạn 1** (`specs/trang-thanh-toan`, bạn duyệt), nhánh `feat/trang-thanh-toan`
  (từ `feat/cv-2-cham-thu`). Không đổi DB, không thêm thư viện, không thêm lượt gọi AI.
  - Backend: `GET /billing/plans` thêm `cvAiDaily`, `cvRewriteDaily`; hằng số hạn mức CV chuyển sang `common/cv-limits.ts` để `billing` và
    `resume` cùng đọc mà không import vòng.
  - Frontend: `/goi` dựng lại thẻ và bảng; trang mới `/goi/thanh-toan` (đơn chỉ tạo khi bấm "Thanh toán"); `/goi/ket-qua` có tiêu đề
    "Thanh toán thành công" khi đơn `PAID`. Khung `CheckoutLayout` không có menu; `ProtectedPage` nhận `shell` để thay khung.
  - Tìm thấy khi mua thử: hai cú bấm trong cùng một nhịp tạo hai đơn vì nút chỉ khóa sau khi React vẽ lại. Viết test đỏ trước, sửa bằng `useRef`.
    Ở 390px nút "Bắt đầu buổi luyện mới" bị bẹp: đã sửa, thêm kiểm chiều cao vào Playwright.
  - Test: backend 454/454; frontend 593/593; Playwright 122/122; lint, typecheck, build sạch; mua thử trên DB `interview_xem` với cổng giả
    13/13. **e2e 419/420**: test "bấm đúp" của "Luyện lại" (`goc-luyen-tap.e2e-spec.ts`) đỏ, chạy riêng đỏ 3/4 lần. Chưa chạy
    `test:e2e:that`, `test:sandbox`; chưa thử payOS thật.
  - Lỗi có sẵn tìm thấy từ test đỏ đó: xem mục ngay dưới.
- **Sửa: bấm đúp "Luyện lại" tạo hai buổi, trừ hai lượt** (`practice.service.ts`, `retry`; có từ PR #43). Khóa chỉ giữ trong lúc yêu cầu đầu
  chạy, nên yêu cầu thứ hai đến ngay sau khi khóa nhả vẫn lọt. Nay trong khóa còn kiểm: có buổi cùng thiết lập tạo trong 10 giây qua thì 409.
  Không đổi DB. Test tái hiện viết trước, đỏ rồi mới sửa; file e2e này chạy 6 lần liền đều xanh.
  Test: backend 454/454, e2e 421/421, frontend 593/593; lint, typecheck sạch. Không đổi frontend nên không chạy lại Playwright.
- **Sửa trang Tiến bộ: chọn loại buổi khi trang đang tải** (`progress-page.tsx`; có từ PR #43). Tìm thấy khi CI của PR #46 đỏ ngẫu nhiên: test kiểm loại
  đang chọn trước khi dữ liệu về. Trên giao diện cũng có lỗi thật: bấm "Hỏi đáp" lúc đang tải thì bị bỏ qua; bấm "Viết code" lúc đang tải
  rồi quay lại "Hỏi đáp" thì không tải được. Viết hai test đỏ trước rồi sửa; test cũ nay chờ đúng lúc, điều kiểm giữ nguyên.
  Test: backend 454/454, e2e 421/421; frontend 595/595; Playwright 122/122; lint, typecheck sạch.
- **Spec `trang-thai-va-thong-bao`** (màn 46–51: trạng thái hệ thống, bảng thông báo, 4 màn điện thoại), chờ duyệt. Đã đối chiếu từng màn với code;
  chia 2 giai đoạn; ghi rõ phần không làm và lý do. Chỉ tài liệu, chưa đổi code nên không chạy test.
- **Trạng thái hệ thống, bảng thông báo, màn điện thoại: giai đoạn 1** (spec được duyệt). Không đổi backend, DB hay thư viện.
  - Bảng nổi từ chuông: tách `notification-feed.tsx` dùng chung cho bảng và trang `/thong-bao`; `events.ts`; ô icon theo màu từng loại.
  - Dải đỏ mất kết nối; "Đã lưu tạm" chỉ hiện khi nháp ghi được; hộp hết lượt có huy hiệu, số buổi Pro lấy từ `/billing/plans`; 404 theo ảnh.
  - Lời mời: 404 → màn hết hạn. Sửa lỗi có sẵn: mất mạng, 429, 500 từng bị hiện như link hỏng, nay có "Thử lại".
  - Nhận xét: nhãn "Hoàn thành"; ở khổ hẹp dùng thanh điểm thay biểu đồ mạng nhện.
  - Khác ảnh có chủ ý: tab kiểu nút của app; "Xem tất cả thông báo" thay "Cài đặt thông báo"; ô icon trạng thái hình tròn như các màn khác; thẻ điểm nền vàng;
    giữ nút xác nhận, từ chối và phần dữ liệu cá nhân ở lời mời; không có phân tích giọng nói, phòng chờ.
  Test: frontend 615/615, Playwright 126/126; backend 454/454, e2e 421/421; lint, typecheck sạch.
- **Lịch hôm nay và thông báo cho phỏng vấn viên: giai đoạn 2** của `trang-thai-va-thong-bao`. Không thư viện mới.
  - Migration `20261231170000_thong_bao_phong_van_vien`: thêm 4 giá trị vào `NotificationType`, không có DELETE/DROP. Sao lưu 326.650 byte,
    chạy thử trên `interview_thu` (đã bỏ sau khi xong), rồi `migrate deploy`; số dòng bảng cũ không đổi.
  - Backend: báo khi được thêm vào buổi, khi ứng viên trả lời, và khi còn 15 phút (`interview-reminder.*`, chạy mỗi phút, chạy lại không nhân đôi).
    `/notifications` mở cho phỏng vấn viên, trả kèm tên ứng viên, tên buổi, giờ đọc từ buổi lúc xem; mỗi vai trò chỉ thấy loại của mình.
    `delete-candidates.ts` dùng chung cho nút xóa và việc dọn quá hạn: xóa ứng viên thì xóa luôn thông báo về các buổi.
    Danh sách buổi thêm `meetingUrl`, `questionCount`.
  - Frontend: `/phong-van/lich` (chỉ buổi mình tham gia, nhãn và nút tự đổi theo giờ, "Vào phòng" từ 10 phút trước), mở khóa mục Lịch,
    chuông cho phỏng vấn viên; `ProtectedPage` nhận danh sách vai trò.
  - Khác ảnh: chữ cái đầu thay ảnh chân dung; không có "đang ở phòng chờ"; menu dưới giữ 5 mục, thông báo ở chuông trên.
  Test: backend 457/457, e2e 427/427; frontend 637/637; Playwright 132/132; lint, typecheck sạch.
- **Sửa test e2e đỏ ngẫu nhiên: đơn "đang chờ" thành "hết hạn"** (CI của PR #46). `goi-tra-phi-quan-tri` giả lập "30 ngày sau" rồi chạy việc định kỳ,
  vốn quét cả DB chung, nên làm hết hạn đơn vừa tạo của `goi-tra-phi-webhook` chạy song song. Chứng minh bằng đơn mồi: trước khi sửa bị đổi thành
  `EXPIRED`, sau khi sửa chạy 6 lần vẫn `PENDING`. Test nhắc hạn Pro của file này nay dùng năm 2001, của `thong-bao` dùng năm 2002 (hai file còn có thể
  nhắc hộ nhau). Điều kiểm giữ nguyên, không đổi code ứng dụng. Test: backend 454/454, e2e 421/421; lint, typecheck sạch.
