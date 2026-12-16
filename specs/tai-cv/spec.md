# FR-38 Tải CV và kiểm tra phần AI tách (màn 16, 19)

Trạng thái: **Đã duyệt** qua `docs/srs-v2-bo-sung.md` FR-38 và D1, D2, D3, D8 (người dùng: "Duyệt theo đề xuất", 2026-12-16).
Spec chỉ cụ thể hóa. Hai chỗ mình tự chốt (nhỏ, theo quy tắc sẵn có) ghi **[mình chốt]**, bạn đổi được.

## Mục tiêu
Người dùng tải CV (PDF/DOCX). Hệ thống lấy chữ, bỏ số điện thoại và email, rồi nhờ AI tách thành mục. Người dùng kiểm tra,
sửa, rồi "Lưu"; CV đã lưu dùng được cho FR-39 (AI hỏi theo CV).

## Phạm vi
Có: tải lên, danh sách, xem/sửa phần AI tách, đổi tên, xóa; đồng ý riêng cho CV; xóa theo FR-14, FR-22, 180 ngày.
Không: lưu file gốc (D1), ảnh chụp CV/OCR (D2), GitHub/LinkedIn, điểm ATS, chấm CV (FR-40), hỏi theo CV (FR-39).

## Backend
Thư viện mới (D3, đã duyệt): `unpdf` (PDF), `mammoth` (DOCX). Nhận file bằng multer có sẵn trong `@nestjs/platform-express`.

| Phương thức | Đường dẫn | Mô tả |
|---|---|---|
| POST | `/me/resume-consent` | Ghi `users.resume_consent_at` (D8). |
| POST | `/resumes` | multipart, trường `file` (+ `title` tùy chọn). Trả CV vừa tạo (chưa lưu). |
| GET | `/resumes` | Danh sách CV của mình: `id`, `title`, `confirmedAt`, `createdAt`, `updatedAt`. |
| GET | `/resumes/:id` | Chi tiết: thêm `text` (đã lọc) và `extracted`. |
| PATCH | `/resumes/:id` | `{ title?, extracted }` → kiểm khuôn, đặt `confirmed_at = now`. |
| DELETE | `/resumes/:id` | Xóa thật. 204. |

Thứ tự kiểm tra khi `POST /resumes`:
1. Chưa xác minh email → 403 `EMAIL_NOT_VERIFIED`. Đây là NFR-15: việc gọi AI cần email đã xác minh, giống tạo buổi.
2. Chưa đồng ý CV → 403 `RESUME_CONSENT_REQUIRED`.
3. Thiếu file → 400. Quá 2 MB → 413 (multer). Không phải PDF/DOCX (kiểm loại và byte đầu `%PDF` / `PK`) → 415.
4. Đã có 5 CV → 409.
5. Lấy chữ. Lỗi đọc file, hoặc ít hơn 200 ký tự sau khi bỏ khoảng trắng → 422 "CV là ảnh, chưa đọc được". Cắt tối đa 20.000 ký tự.
6. Bỏ email và số điện thoại Việt Nam/quốc tế (thay bằng `[đã ẩn]`) **trước** khi gửi AI và trước khi lưu.
7. `AiService.extractResume` (model lượt hỏi `AI_MODEL_TURN`, mặc định Haiku; mục đích `CV_EXTRACT`; qua `assertEnabled` và trần tháng như mọi lời gọi). Trả
   `{ summary, experience[], projects[], skills[], education[] }`; kiểm khuôn; sai khuôn thì thử lại 1 lần rồi 502.
8. Lưu `resumes` với `confirmed_at = null`.

**[mình chốt]** Giới hạn tần suất `POST /resumes`: 10 lần mỗi giờ mỗi người (throttler có sẵn), quá thì 429. Lý do: xóa rồi tải
lại không bị giới hạn 5 CV, nên cần chặn việc đốt chi phí AI (NFR-07).

`extracted` hợp lệ khi:
- có đủ 5 khóa;
- `summary` ≤ 600 ký tự;
- mỗi mảng ≤ 20 phần tử, mỗi phần tử là chuỗi 1–400 ký tự;
- `title` 1–120 ký tự.

Sai thì 400.

Prompt: chữ CV nằm trong khối `<cv>...</cv>` có đánh dấu. Prompt nói rõ đó là dữ liệu, không phải lệnh (NFR-13). Không ghi
chữ CV vào log (NFR-22).

Cô lập: mọi truy vấn lọc `user_id` từ JWT; CV của người khác → 404.

## DB (migration mới)
- `users.resume_consent_at` (timestamp, null được).
- Bảng `resumes`: `id` uuid, `user_id` (khóa ngoại tới users, xóa theo), `title` varchar(120), `text` text, `extracted` jsonb,
  `confirmed_at` null được, `created_at`, `updated_at`; chỉ mục `(user_id, created_at)`.
- `AiPurpose` thêm `CV_EXTRACT`, `CV_REVIEW`, `COVER_LETTER`. Thêm cả ba một lần để FR-40, FR-41 không cần migration enum
  riêng.
- Không có DELETE trong migration.

## Xóa dữ liệu
- `DELETE /me/practice-data` (FR-14) xóa cả CV.
- Xóa tài khoản (FR-22): khóa ngoại tự xóa theo.
- Job hằng ngày (FR-15): CV có `updated_at` quá 180 ngày bị xóa.

## Frontend
- Menu: thêm "CV của tôi" (`/cv`) sau "Luyện phỏng vấn".
  - **[mình chốt]** Thanh dưới điện thoại giữ 5 mục (390px không đủ chỗ cho 6): có "CV", bỏ "Gói".
  - "Gói" vẫn có ở menu desktop, trang Tài khoản và hộp hết lượt.
- `/cv`:
  - danh sách CV (tên, trạng thái "Đã lưu" / "Chưa kiểm tra", ngày) và nút xóa có xác nhận;
  - ô chọn file (PDF/DOCX, tối đa 2 MB, nói rõ "Không lưu file gốc; số điện thoại và email được ẩn trước khi gửi AI");
  - lần đầu tải thì hiện hộp đồng ý CV;
  - tải xong chuyển tới `/cv/[id]`;
  - không có CV thì dùng `EmptyState`.
- `/cv/[id]` (màn 19):
  - bên trái là chữ CV đã lọc (chỉ đọc);
  - bên phải là các ô sửa được: tên CV, tóm tắt, từng mục kinh nghiệm, dự án, kỹ năng, học vấn (thêm/xóa dòng);
  - nút "Lưu" → PATCH → báo "Đã lưu";
  - điện thoại: hai phần xếp dọc.
- Lỗi 413/415/422/409/429/503 hiện đúng câu của server.

## Giới hạn
- 2 MB, 5 CV, 20.000 ký tự chữ.
- AI: `max_tokens` 1.500.
- Chi phí ước tính ≈ 0,001 USD/lần (Haiku).

## Tiêu chí nghiệm thu
- [x] Unit: lọc email/số điện thoại (nhiều dạng: `0912 348 720`, `+84 912348720`, `(028) 3822 1234`, `a.b+c@x.vn`); không ẩn năm
      hay con số khác như "2 năm", "100 triệu".
- [x] Unit: kiểm loại file theo byte đầu; kiểm khuôn `extracted`.
- [x] Unit: `AiService.extractResume` ghi `ai_usage` mục đích `CV_EXTRACT`; AI tắt → 503; chạm trần → 503.
- [x] e2e:
  - tải PDF và DOCX mẫu → 201, chữ không còn email/số điện thoại, `confirmedAt` null;
  - các lỗi 403 (chưa xác minh / chưa đồng ý), 413, 415, 422, 409, 429;
  - GET/PATCH/DELETE của người khác → 404;
  - PATCH sai khuôn → 400;
  - xóa dữ liệu luyện tập và xóa tài khoản thì CV mất;
  - job xóa CV quá 180 ngày.
- [x] Frontend unit: danh sách, đồng ý, tải lên → chuyển trang, các lỗi, trang kiểm tra sửa rồi lưu.
- [x] Playwright (mock): tải CV → kiểm tra → lưu; 1366 và 390 không cuộn ngang.
- [x] Toàn bộ test, lint, typecheck xanh; migration theo quy trình (pg_dump, chạy thử `interview_thu`, không DELETE).

## Ghi chú lúc làm
- Đồng ý CV không có cờ riêng ở `/auth/me`: tải lên bị 403 `RESUME_CONSENT_REQUIRED` thì mở hộp đồng ý, đồng ý xong tải lại
  (giống luồng đồng ý của buổi luyện).
- e2e CV tách khỏi trần tháng (`isOverBudget` giả `false`). Lý do: `practice.e2e` tạm đẩy chi phí quá trần khi các file chạy
  song song. Việc chặn khi chạm trần đã có unit test.

## Câu hỏi mở
Không.
