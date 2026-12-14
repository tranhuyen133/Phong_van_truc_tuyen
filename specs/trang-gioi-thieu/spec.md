# Trang giới thiệu
Trạng thái: **Đã duyệt** (2026-12-13; người dùng: "Duyệt, làm đi"; email liên hệ: cấu hình `NEXT_PUBLIC_LIEN_HE_EMAIL`, điền sau)

## Mục tiêu
Người lạ mở địa chỉ trang web (từ link bạn bè gửi, nhóm Facebook tìm việc, kết quả tìm kiếm) hiện bị đẩy thẳng sang trang đăng
nhập, không biết sản phẩm làm gì. Trang giới thiệu `/` trả lời trong vài giây: đây là gì (luyện phỏng vấn với AI), cho ai
(người tìm việc, bản đầu dân IT Intern/Fresher/Junior), luyện thế nào (AI hỏi, hỏi tiếp, chấm 1–4 có lý do), miễn phí bao nhiêu
(3 buổi/ngày), dữ liệu được xử lý ra sao; rồi mời đăng ký. Đây là màn cuối còn thiếu của bản đầu (`he-thong-thiet-ke.md` mục 9).

## Phạm vi
Có:
- Trang `/` công khai (không cần đăng nhập), thay cho lệnh chuyển thẳng sang `/dang-nhap` hiện tại.
- Thanh trên: logo, liên kết cuộn tới các mục (Cách hoạt động, Câu hỏi thường gặp), nút "Đăng nhập" và "Bắt đầu miễn phí"
  (→ `/dang-ky`). Mobile: logo + hai nút, không có menu liên kết.
- Phần đầu (hero): tiêu đề, một câu mô tả, nút "Bắt đầu miễn phí" và "Đăng nhập", ba con số **đúng với sản phẩm**
  (ví dụ "3 buổi miễn phí mỗi ngày" · "Thang 1–4 có lý do" · "Tiếng Việt & English"). Bên phải: khung "phòng luyện" tĩnh dựng bằng
  component thật (bong bóng câu hỏi AI, câu trả lời, nhãn "Hỏi tiếp", vài `ScoreBadge`), không ảnh người.
- Mục "Luyện tập cùng AI" (3 thẻ, theo khối "Dành cho người tìm việc" của Stitch, nội dung viết lại):
  AI hỏi và hỏi vặn như người thật · Nhận xét 1–4 có lý do và trích câu trả lời · Theo dõi tiến bộ qua các buổi.
- Mục "Cách hoạt động trong 3 bước": Chọn vị trí và cấp độ → Trả lời từng câu → Nhận nhận xét và 3 việc cần cải thiện.
- Mục "Dữ liệu của bạn" (ngắn): chỉ lưu nội dung buổi luyện để chấm và xem lại; xóa từng buổi hoặc toàn bộ bất kỳ lúc nào;
  tự xóa sau 180 ngày; chỉ dành cho người từ 16 tuổi.
- Câu hỏi thường gặp (4–6 câu, dạng mở/đóng): có mất phí không, ngành nào, AI có thay người phỏng vấn thật không,
  dữ liệu đi đâu, có luyện bằng giọng nói không (trả lời: đang làm, sắp có).
- Khối kêu gọi cuối trang + chân trang (© năm, liên kết "Chính sách dữ liệu cá nhân", email liên hệ).
- Trang `/chinh-sach-du-lieu` công khai: một trang chữ, soạn từ SRS v2 — thu dữ liệu gì (email, tên, nội dung buổi luyện,
  chi phí AI ẩn danh), để làm gì, bên xử lý (Anthropic — AI; sau này bên giọng nói), lưu bao lâu (180 ngày; chi phí 12 tháng),
  cách xóa từng buổi / toàn bộ / tài khoản, chỉ từ 16 tuổi, email liên hệ, ngày cập nhật. Hộp đồng ý dữ liệu và trang đăng ký
  thêm link tới trang này. **Người dùng tự đọc lại nội dung trước khi ra mắt** (văn bản pháp lý).
- Người **đã đăng nhập** mở `/` → vẫn xem trang; sau khi tải, nút trên thanh trên đổi thành "Vào trang chủ" (→ `/trang-chu`).
  Kiểm tra token ở trình duyệt, trang vẫn dựng tĩnh.
- Thẻ meta cho chia sẻ link (tiêu đề, mô tả, ảnh xem trước 1200×630) và tìm kiếm.

Không (khác Stitch có chủ đích, theo SRS v2 và `he-thong-thiet-ke.md` mục 8):
- Toàn bộ nội dung hướng doanh nghiệp: "Tôi là nhà tuyển dụng", gọi video, cùng viết code, ngân hàng câu hỏi, scorecard,
  "Dành cho doanh nghiệp", "Bảng giá", 3 bước "Đặt lịch → Phỏng vấn → Đánh giá" cho nhà tuyển dụng.
- Chấm điểm CV, viết CV theo JD, thang /100 (giai đoạn sau, N1).
- Con số không đúng: "12+ ngôn ngữ", "24/7 AI luyện nói & sửa CV".
- Ảnh người thật lấy từ link ngoài (Stitch dùng ảnh ngoài; không dán HTML/ảnh Stitch vào dự án).
- Gói trả phí, bảng giá (tính năng 6), đăng nhập Google/GitHub (N3).
- Trang điều khoản sử dụng (để sau; chân trang chưa có link này).
- Blog, nhiều ngôn ngữ giao diện (trang tiếng Việt; tiếng Anh là ngôn ngữ buổi luyện, không phải giao diện).

## Luồng người dùng
1. Khách mở `/` → đọc → "Bắt đầu miễn phí" → `/dang-ky` (đã có) → xác minh email → đăng nhập → `/trang-chu`.
2. Khách đã có tài khoản → "Đăng nhập" → `/dang-nhap`.
3. Bấm liên kết trên thanh trên → cuộn mượt tới mục (tôn trọng cài đặt giảm chuyển động của máy).
4. Câu hỏi thường gặp: bấm câu hỏi → mở câu trả lời (dùng `<details>`, chạy cả khi chưa tải JavaScript).

## Dữ liệu và backend
Không có. Trang tĩnh, không gọi API, không đọc token. Danh sách vị trí ghi trong nội dung ("Backend, Frontend"), không gọi
`GET /tracks` (trang công khai không nên phụ thuộc backend còn sống). Khi thêm ngành, sửa câu chữ trang này.

## Frontend
- `frontend/src/app/page.tsx`: Server Component, dựng tĩnh lúc build (nhanh, tốt cho tìm kiếm), không dùng `ProtectedPage`.
- `frontend/src/app/chinh-sach-du-lieu/page.tsx` (tĩnh), nội dung trong `features/gioi-thieu/chinh-sach.ts`.
- `frontend/src/features/gioi-thieu/`: các khối của trang; nội dung chữ để trong một file `noi-dung.ts` cho dễ sửa câu chữ.
- Chỉ dùng token và component có sẵn (`Button`/link kiểu nút, `Card`, `Badge`, `Icon`, `Logo`, `ScoreBadge`).
  Khối nền vàng nhạt của Stitch dùng token `accent-container`.
- Thứ tự tiêu đề đúng (`h1` một lần, các mục `h2`), liên kết bỏ qua tới nội dung, tương phản đạt WCAG AA.
- Mobile 390px: một cột, nút đầy chiều ngang, không cuộn ngang.

## Giới hạn
- Câu chữ không hứa điều sản phẩm chưa làm (giọng nói, code, CV); chỉ câu hỏi thường gặp nhắc "giọng nói sắp có".
- Trang không tải font, ảnh hay script từ bên thứ ba ngoài những gì app đã dùng (không theo dõi người xem, không cookie quảng cáo).
- Ảnh xem trước khi chia sẻ link tạo bằng Next (`opengraph-image`), không cần file thiết kế riêng.

## Tiêu chí nghiệm thu
- [ ] Chưa đăng nhập, mở `/` thấy trang giới thiệu (không bị chuyển sang `/dang-nhap`).
- [ ] Có đúng một `h1`; các mục có `h2`; liên kết bỏ qua tới nội dung hoạt động.
- [ ] "Bắt đầu miễn phí" (mọi chỗ) → `/dang-ky`; "Đăng nhập" → `/dang-nhap`.
- [ ] Liên kết thanh trên cuộn tới đúng mục.
- [ ] Câu hỏi thường gặp mở/đóng bằng chuột và bàn phím.
- [ ] Không có chữ nào của hướng doanh nghiệp, không có "/100", không có Google/GitHub, không có số liệu sai.
- [ ] Người đã đăng nhập mở `/` → vẫn thấy trang, nút thanh trên là "Vào trang chủ" → `/trang-chu`; chưa đăng nhập là "Đăng nhập".
- [ ] `/chinh-sach-du-lieu` mở được khi chưa đăng nhập; có link từ chân trang, trang đăng ký và hộp đồng ý dữ liệu.
- [ ] Nội dung chính sách khớp SRS: 180 ngày, bên xử lý, cách xóa, từ 16 tuổi, ngày cập nhật.
- [ ] Trang không gọi API backend (test: tắt backend vẫn hiện đủ).
- [ ] Thẻ meta tiêu đề, mô tả, ảnh xem trước có mặt.
- [ ] Playwright 1366/390: không cuộn ngang, console sạch; so ảnh Stitch `luyen-ai/trang-gioi-thieu.png`, ghi khác biệt có chủ đích.
- [ ] Test quét token (`quy-uoc.spec.ts`) vẫn xanh.

## Đã chốt (2026-12-13)
1. Thêm trang `/chinh-sach-du-lieu` trong spec này, mình soạn từ SRS, người dùng tự đọc lại; điều khoản sử dụng để sau.
2. Hình phần đầu: khung phòng luyện tĩnh dựng bằng component thật, không ảnh người.
3. Chỉ nói điều đang dùng được; tính năng chưa có chỉ nhắc trong câu hỏi thường gặp ("giọng nói đang làm, sắp có").
4. Đã đăng nhập vẫn xem trang giới thiệu; nút thanh trên đổi thành "Vào trang chủ".

## Câu hỏi mở
- Email liên hệ ở chân trang và trang chính sách: dùng địa chỉ nào? (Mình sẽ để chỗ trống `LIEN_HE_EMAIL` trong cấu hình cho tới khi bạn điền.)
