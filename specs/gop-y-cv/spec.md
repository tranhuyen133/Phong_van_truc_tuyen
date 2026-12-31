# FR-40 AI góp ý CV (màn 18)

Trạng thái: **Đã duyệt** qua `docs/srs-v2-bo-sung.md` FR-40 và D4 (người dùng: "Duyệt theo đề xuất", 2026-12-16).
Spec chỉ cụ thể hóa. Chỗ mình tự chốt ghi **[mình chốt]**.

> Cập nhật 2026-12-30 (`specs/cv-day-du`): chọn được JD đã lưu (GĐ 1); trang đổi tên thành "Chấm CV", có điểm thang 1–4,
> so khớp JD và khung góp ý ngay trên câu (GĐ 2). Những chỗ "không chấm điểm" bên dưới là bản đầu; vẫn không có điểm /100.

## Mục tiêu
Người tìm việc biết câu nào trong CV nên sửa và sửa thế nào: AI chỉ ra từng câu có thật trong CV, nói vấn đề, gợi ý cách viết
lại. Có thể dán JD để biết CV thiếu gì so với vị trí. **Không** chấm điểm (không có "điểm ATS /100": không có chuẩn thật).

## Khái niệm
- **Trích đúng câu**: chỉ giữ góp ý mà câu trích có thật trong chữ CV. AI đôi khi "trích" một câu nó tự viết lại; câu như vậy
  bị bỏ trước khi lưu, để người dùng không đi tìm một câu không có trong CV của mình.

## DB (migration mới `..._gop_y_cv`)
- `resume_reviews`: `id` uuid, `resume_id` FK → resumes ON DELETE CASCADE, `user_id` FK → users ON DELETE CASCADE,
  `jd_text` TEXT NULL, `result` JSONB, `created_at`. Chỉ mục `(resume_id, created_at)`.
  - Xóa CV → xóa góp ý của CV đó. Job xóa CV quá 180 ngày cũng kéo theo.
- `resume_ai_daily_usage` (`user_id`, `day` date, `count`), khóa chính `(user_id, day)`, FK xóa theo tài khoản **[mình chốt]**.
  - Bộ đếm lượt dùng AI cho CV theo ngày giờ Việt Nam, trừ bằng một câu lệnh (giống `practice_daily_usage`): hai yêu cầu cùng
    lúc không vượt hạn mức. FR-41 (thư xin việc) dùng chung bộ đếm này (SRS: "hạn mức dùng chung với FR-40").
  - Job xóa dữ liệu quá hạn xóa dòng cũ hơn 180 ngày (ngày VN), cùng mốc với `practice_daily_usage`, cộng vào số "hạn mức ngày".

## Backend
- Model: lời gọi `CV_REVIEW` dùng model chấm (`AI_MODEL_FEEDBACK`, mặc định Sonnet 5.5), đúng D4. Ghi `ai_usage` như mọi lời gọi.
- Hạn mức: miễn phí **2** lần/ngày, Pro **10** lần/ngày (giờ Việt Nam). Hằng số trong code **[mình chốt]** (bảng `plans` chỉ có
  hạn mức buổi luyện).
- `POST /resumes/:id/reviews` `{ jdText? }` (người tìm việc, JD tối đa 5.000 ký tự) → 201 góp ý vừa tạo.
  - Thứ tự kiểm: CV của mình (không thì 404) → AI tắt/chạm trần tháng (503, không trừ lượt) → trừ lượt (hết → 429
    "Bạn đã dùng hết N lượt góp ý CV hôm nay…") → gọi AI → lọc → lưu.
  - AI lỗi hoặc sai khuôn (502) → trả lại lượt vừa trừ.
- `GET /resumes/:id/reviews` → `{ items: Review[] (mới nhất trước, tối đa 10), quota: { limit, usedToday, remaining } }`.
- `Review` = `{ id, jdText, createdAt, summary, items: { category, quote, problem, suggestion }[] }`.
  - `category`: `VAGUE` (câu mơ hồ), `TYPO` (lỗi chính tả), `MISSING_METRIC` (thiếu số liệu), `JD_MISMATCH` (không khớp JD).
  - Không có trường điểm nào.
- Lọc kết quả AI (hàm thuần, test riêng):
  - `quote` phải có trong chữ CV khi so bỏ khác biệt khoảng trắng; lưu lại đúng đoạn **như trong CV** để giao diện tô sáng.
  - Không có JD thì bỏ mục `JD_MISMATCH`. Bỏ mục trùng (cùng loại, cùng câu). Tối đa 20 mục.
  - `quote` 1–300 ký tự, `problem` và `suggestion` 1–400 ký tự, `summary` tối đa 400 ký tự.
- Prompt: chữ CV và JD nằm trong khối dữ liệu đã vô hiệu thẻ (NFR-13, như FR-38). Yêu cầu chép nguyên văn câu trích,
  không chấm điểm, viết bằng ngôn ngữ của CV.
- AI giả (dev/test): chọn vài dòng có thật trong CV, mỗi dòng một loại; có JD thì thêm một mục `JD_MISMATCH`.

## Frontend
- `lib/api.ts`: kiểu `ResumeReview`, `resumesApi.reviews(token, id)`, `resumesApi.createReview(token, id, jdText?)`.
- Trang `/cv/[id]/gop-y` **[mình chốt tên đường dẫn]** (Stitch: `/cv/[id]/cham`; bỏ chữ "chấm" vì không chấm điểm):
  - Đầu trang: "Góp ý CV", tên CV, các nhãn đếm theo loại ("Câu mơ hồ (2)"…) như Stitch.
  - Cột trái (máy tính) / dưới (điện thoại): chữ CV, câu được góp ý tô màu theo loại (`<mark>`), bấm một góp ý thì cuộn tới câu.
  - Cột phải: ô "Dán JD (không bắt buộc)", nút "Góp ý CV", dòng "Còn n/N lượt hôm nay". Dưới là tóm tắt và danh sách thẻ
    góp ý: nhãn loại, câu trích, vấn đề, "Gợi ý viết lại".
  - Có lần góp ý cũ thì hiện lần mới nhất ngay; ô chọn "Lần góp ý" để xem lần trước.
  - Hết lượt (429) hoặc AI bận (502/503): báo lỗi, giữ kết quả cũ.
  - Bỏ so với Stitch: điểm /100, 5 tiêu chí có điểm, "% phù hợp JD", "Sửa CV với AI" (FR-42 đã hoãn).
- Trang kiểm tra CV (`/cv/[id]`): thêm link "Góp ý CV". Danh sách CV: thêm link "Góp ý" cho CV.

## Tiêu chí nghiệm thu
- [x] Lọc: câu trích không có trong CV bị bỏ; khác khoảng trắng vẫn khớp và lưu đúng đoạn trong CV; không JD thì bỏ
      `JD_MISMATCH`; bỏ trùng; tối đa 20.
- [x] `POST` tạo góp ý, lưu, `GET` trả lại; kết quả không có trường điểm.
- [x] CV người khác → 404. Gói miễn phí lần thứ 3 trong ngày → 429; Pro được 10 lần.
- [x] AI lỗi → 502 và không mất lượt. AI tắt hoặc chạm trần → 503 và không mất lượt.
- [x] Mỗi lần gọi ghi `ai_usage` mục đích `CV_REVIEW`.
- [x] Xóa CV xóa góp ý của CV đó; xóa tài khoản xóa cả bộ đếm.
- [x] Giao diện: góp ý có/không JD, tô sáng câu, xem lần cũ, hết lượt. Playwright chụp 1366px và 390px.

## Ngoài phạm vi
- Sửa CV ngay trên trang (FR-42 hoãn). Điểm số dưới mọi hình thức.
- Lưu JD dùng lại giữa các lần (mỗi lần dán lại).
