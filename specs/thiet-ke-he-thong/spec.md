# FR-48 Buổi "Thiết kế hệ thống" với AI

Nguồn: `docs/srs-v2-bo-sung.md` mục FR-48 (đã duyệt 2026-12-16, "Duyệt theo đề xuất"). Màn 36 của Stitch thuộc hướng cũ
(doanh nghiệp, có bảng vẽ), không làm.

## Mục tiêu
Người tìm việc (Backend, cấp Junior) luyện một buổi thiết kế hệ thống: AI đưa một bài (ví dụ rút gọn link), hỏi tiếp, hỏi
vặn như buổi hỏi đáp bằng lời. Nhận xét chấm 4 tiêu chí riêng của thiết kế hệ thống.

## Phạm vi
Có:
- Vị trí mới bằng dữ liệu cấu hình (seed, chỉ tạo khi chưa có):
  - `industry = 'it'`, `slug = 'thiet-ke-he-thong'`;
  - tên "Thiết kế hệ thống (Backend)" / "System Design (Backend)";
  - cấp độ `['junior']`.
- 4 tiêu chí `VERBAL`, theo thứ tự:
  1. `sd_requirements` Làm rõ yêu cầu;
  2. `sd_estimation` Ước lượng quy mô;
  3. `sd_components` Chọn thành phần và đánh đổi;
  4. `sd_bottlenecks` Xử lý điểm nghẽn.
- **[mình chốt, lệch SRS "chỉ thêm dữ liệu"]** cột cấu hình mới `interview_tracks.interviewer_brief` (TEXT, có thể null).
  - Đây là hướng dẫn riêng của vị trí cho người phỏng vấn AI. Có giá trị thì thêm vào phần system của lời nhắc lượt hỏi.
  - Lý do: lời nhắc hiện chỉ biết tên vị trí, nên AI không chắc sẽ đưa một bài thiết kế rồi hỏi quanh bài đó.
  - Hai vị trí cũ để null, nên lời nhắc của chúng giữ nguyên từng chữ.
  - Ngành khác sau này cũng dùng ô này được (ví dụ vai khách hàng cho vị trí bán hàng), không phải viết code riêng.
- Hướng dẫn của vị trí mới (seed): đưa **một** bài thiết kế phù hợp Junior; nói đề ngắn gọn. Mỗi câu chính đi sâu một khía
  cạnh của cùng bài, theo thứ tự yêu cầu → quy mô → thành phần → điểm nghẽn. Không đòi vẽ, ứng viên mô tả bằng lời.
- Quản trị viên sửa được hướng dẫn ở trang Cấu hình vị trí (FR-21):
  - ô "Hướng dẫn cho người phỏng vấn AI", tối đa 2.000 ký tự, để trống = không dùng;
  - `POST`/`PATCH /admin/tracks` nhận `interviewerBrief?: string | null`; ghi nhật ký TRACK_UPDATE như các trường khác.
- **[mình chốt]** `GET /tracks` trả thêm `codeRound: boolean`, true khi có ít nhất một đề vòng code đang bật gắn vị trí đó.
  - Trang thiết lập buổi chỉ hiện lựa chọn "Vòng code" khi `codeRound` true (trước: mọi vị trí ngành IT).
  - Lý do: vị trí mới không có đề code, chọn vòng code sẽ gặp lỗi 422 "Chưa có đề".

Không:
- Bảng vẽ, sơ đồ.
- Đề thiết kế soạn sẵn (AI tự chọn bài theo hướng dẫn).
- Thay đổi luồng buổi, giới hạn câu, chấm điểm, hạn mức.

## Backend (API, DB)
- Migration `interview_tracks ADD COLUMN interviewer_brief TEXT` (null), theo quy trình pg_dump + `interview_thu`.
- `TurnContext.trackBrief?: string | null`. Khi có giá trị, `buildStreamTurnPrompt` thêm vào system:
  - dòng "Hướng dẫn riêng của vị trí này:", rồi nội dung hướng dẫn;
  - vị trí là sau các luật hỏi và trước DATA_RULE/định dạng, để luật định dạng vẫn đứng cuối.
  - Hướng dẫn do quản trị viên đặt (tin cậy), không bọc trong `<du_lieu>`.
- `practice.service` đọc `interviewerBrief` của vị trí ở mỗi lượt (giá trị hiện tại; sửa hướng dẫn thì áp ngay lượt sau).
- `GET /tracks`: `codeRound` = tồn tại `question` có `active` và `trackSlugs` chứa slug.
- `GET /admin/tracks` trả `interviewerBrief`.
- Seed: thêm vị trí và 4 tiêu chí theo kiểu chỉ tạo khi chưa có (`update: {}`), giống FR-21.

## Frontend
- `setup-form`: `canCode = track.codeRound`.
- Trang sửa vị trí (FR-21): TextArea "Hướng dẫn cho người phỏng vấn AI" và nút "Lưu" của khối thông tin vị trí.
- Không có màn mới. Buổi dùng phòng luyện hỏi đáp có sẵn.

## Giới hạn
- Hướng dẫn ≤ 2.000 ký tự (lời nhắc dài thêm khoảng 500 token mỗi lượt khi đầy; chi phí theo SRS ≈ 0,031–0,04 USD/buổi).
- DB dev chỉ có vị trí mới sau khi chạy seed (`pnpm --filter backend db:seed`).

## Tiêu chí nghiệm thu
- [x] Seed tạo vị trí `thiet-ke-he-thong` (junior) với đúng 4 tiêu chí theo thứ tự, có hướng dẫn. Chạy lại seed không ghi
      đè chỉnh sửa của quản trị viên.
- [x] Unit: lời nhắc lượt hỏi có hướng dẫn khi `trackBrief` có giá trị; không có thì system giống hệt trước.
- [x] E2e: buổi hỏi đáp của vị trí mới chạy trọn luồng sẵn có (FakeAi). Lời nhắc gửi AI chứa hướng dẫn. Nhận xét có
      đúng 4 tiêu chí mới, đúng thứ tự.
- [x] E2e: `GET /tracks` trả `codeRound` (backend true, vị trí mới false). Tạo buổi CODE cho vị trí mới → 422 (như cũ).
- [x] E2e: quản trị viên sửa và xóa hướng dẫn (null); quá 2.000 ký tự → 400; có dòng nhật ký TRACK_UPDATE.
- [x] Unit frontend: không hiện "Vòng code" khi `codeRound` false. Trang sửa vị trí lưu được hướng dẫn và xóa được.
- [x] Không gọi AI thật.

## Câu hỏi mở
- Không có. Hai chỗ [mình chốt] ở trên bạn đổi được.
