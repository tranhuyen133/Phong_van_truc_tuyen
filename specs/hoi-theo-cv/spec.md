# FR-39 AI hỏi theo CV (chọn CV ở màn thiết lập)

Trạng thái: **Đã duyệt** qua `docs/srs-v2-bo-sung.md` FR-39 (người dùng: "Duyệt theo đề xuất", 2026-12-16). Spec chỉ cụ thể
hóa. Chỗ mình tự chốt ghi **[mình chốt]**.

## Mục tiêu
Khi tạo buổi, người dùng chọn một CV đã lưu (tùy chọn, như JD). AI hỏi xoáy vào kinh nghiệm và dự án trong CV.

## Phạm vi
Có:
- trường `resumeId` khi tạo buổi;
- bản chép tóm tắt CV lưu trong buổi;
- prompt lượt hỏi có khối CV;
- ô chọn CV ở trang thiết lập.

Không:
- chấm CV (FR-40);
- dùng CV trong lượt chấm (nhận xét chỉ chấm câu trả lời);
- CV cho vòng code.

## Backend
`POST /practice-sessions` nhận thêm `resumeId?: uuid`.
- CV không có hoặc của người khác → 404 "Không tìm thấy CV.".
- CV chưa "Lưu" (`confirmed_at` null) → 409 "Bạn cần kiểm tra và lưu CV trước khi dùng để luyện.".
- **[mình chốt]** `mode = CODE` kèm `resumeId` → 400 "CV chỉ dùng cho buổi hỏi đáp.". Vòng code hỏi về code đã nộp.
- Kiểm CV **trước** khi trừ lượt ngày (lỗi không làm mất lượt), sau khi kiểm vị trí/cấp độ.
- Bản chép (`resume_snapshot`) dựng từ `extracted`:
  - thứ tự: tóm tắt, kinh nghiệm, dự án, kỹ năng, học vấn;
  - mỗi mục một đoạn, mỗi dòng bắt đầu bằng "- ";
  - cắt ở 3.600 ký tự (≈ 1.200 token; tiếng Việt trung bình ~3 ký tự/token).
  - Không lấy `text` (chữ CV thô), để prompt gọn và chắc chắn không có liên hệ.
- `SessionDetail` thêm `hasResume: boolean` (như `hasJd`).
- Prompt lượt hỏi (`buildStreamTurnPrompt`):
  - có CV thì khối `<du_lieu>` thêm "Tóm tắt CV của ứng viên:" (đã vô hiệu thẻ);
  - system thêm quy tắc "Ít nhất một câu chính hỏi về một dự án hoặc kinh nghiệm cụ thể trong CV; không hỏi thông tin cá nhân".
- Prompt chấm (`buildScorePrompt`): **không** có CV.
- AI giả: có CV thì câu chính số 2 nhắc một dòng dự án (hoặc kinh nghiệm) đầu tiên trong bản chép, để thử bằng tay thấy được.

## DB (migration mới)
`practice_sessions.resume_snapshot` (text, null được). Không khóa ngoại tới `resumes`: CV bị xóa thì buổi cũ không đổi. Bản chép
mất cùng buổi (FR-13, FR-14, job 180 ngày). Không có DELETE trong migration.

## Frontend
- Trang thiết lập (`setup-form.tsx`) thêm mục "Dùng CV (tùy chọn)", đặt sau ô JD, chỉ ở buổi hỏi đáp.
  - Tải `resumeApi.list`; chỉ liệt kê CV đã lưu.
  - Lựa chọn đầu "Không dùng CV".
  - Không có CV đã lưu: câu "Bạn chưa có CV đã lưu." và link "Tải CV" tới `/cv`.
  - Gọi danh sách CV lỗi: ẩn mục này (phần phụ, không chặn tạo buổi).
  - Tạo buổi gửi `resumeId` khi có chọn.
- Phòng luyện: không đổi.

## Chi phí
Không thêm lời gọi AI. Mỗi lượt hỏi dài thêm tối đa ≈1.200 token đầu vào (≈ +0,004 USD/buổi, theo SRS bổ sung).

## Tiêu chí nghiệm thu
- [ ] Unit:
  - `resumeSnapshot(extracted)` đúng thứ tự, bỏ mục rỗng, cắt 3.600 ký tự;
  - prompt lượt hỏi có khối CV đã vô hiệu thẻ và quy tắc hỏi xoáy;
  - prompt chấm không có CV;
  - AI giả nhắc dự án ở câu 2.
- [ ] e2e:
  - tạo buổi với CV đã lưu → 201, `hasResume`, DB có bản chép;
  - CV người khác → 404, chưa lưu → 409, vòng code kèm CV → 400; cả ba không trừ lượt;
  - sửa và xóa CV sau đó không đổi bản chép;
  - lượt mở đầu (AI giả) chạy bình thường.
- [ ] Frontend unit:
  - chỉ hiện CV đã lưu;
  - gửi `resumeId`;
  - không có CV thì có link `/cv`;
  - danh sách lỗi thì ẩn mục;
  - vòng code không hiện mục.
- [ ] Playwright (mock): chọn CV ở thiết lập → POST có `resumeId`.
- [ ] Toàn bộ test, lint, typecheck xanh. Migration theo quy trình.

## Câu hỏi mở
Không.
