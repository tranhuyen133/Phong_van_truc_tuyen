# CV của tôi: hoàn thiện 5 màn theo thiết kế
Trạng thái: **Đã duyệt** (2026-12-30; người dùng: "Duyệt, làm GĐ 1", gồm 4 đề xuất ở mục Câu hỏi mở).

Nguồn: 5 ảnh người dùng gửi 2026-12-30, trùng màn Stitch 16–20 (`docs/thiet-ke/cv/`). Nối tiếp `tai-cv` (FR-38), `gop-y-cv` (FR-40),
`thu-xin-viec` (FR-41). Mở lại FR-42 (soạn CV) đang hoãn.

## Mục tiêu
Người tìm việc làm trọn một vòng ở một chỗ: tải CV, sửa phần AI tách sai, biết CV yếu ở đâu so với việc muốn ứng tuyển, viết lại
câu yếu, rồi xuất CV và thư để gửi đi.

## Hiện trạng (đối chiếu code 2026-12-30)
| Màn | Đã có | Còn thiếu so với ảnh |
|---|---|---|
| CV của tôi | Tải PDF/DOCX 2 MB, danh sách, xóa, sửa, góp ý | Kéo thả, JD đã lưu, gắn JD, điểm trên thẻ, tạo từ đầu, tải PDF |
| Kiểm tra thông tin AI tách | Chữ CV cạnh các ô, thêm/xóa dòng, lưu | Mỗi việc là một dòng chữ, chưa tách công ty/vị trí/thời gian; chưa có liên hệ, chứng chỉ, chỗ "cần kiểm tra lại" |
| Chấm CV | Góp ý từng câu, tô màu, dán JD, xem lần cũ | Điểm, 5 tiêu chí, so khớp JD, kỹ năng còn thiếu |
| Tạo thư xin việc | Chọn CV, giọng văn, độ dài, ngôn ngữ, sửa, sao chép | Chọn JD đã lưu, viết lại một đoạn, tải DOCX |
| Soạn CV | Chưa có | Toàn bộ |

## Khái niệm
- **JD đã lưu**: mô tả công việc lưu một lần, dùng lại khi chấm CV, viết thư và tạo buổi luyện.
- **CV có cấu trúc**: thay vì một dòng "FinTech Việt, Backend, 03/2024, làm API…", lưu riêng công ty, vị trí, thời gian, từng gạch đầu dòng.
  Giống tờ khai có ô riêng thay cho một tờ giấy trắng.

## Phạm vi
Mỗi giai đoạn một nhánh, một PR.

### Giai đoạn 1: CV của tôi, Kiểm tra thông tin, JD đã lưu (có migration)
**CV của tôi**
1. Khung kéo thả tệp, vẫn bấm chọn được bằng bàn phím. Nhận PDF, DOCX tối đa 5 MB.
2. Khi đang xử lý, hiện các bước: 1 Đọc tệp và tách thông tin, 2 Kiểm tra, 3 Chấm điểm. Không hiện phần trăm vì không đo được thật.
3. Thẻ CV: tên, JD đang gắn hoặc "Chưa gắn JD", ngày cập nhật, nút Chấm (từ giai đoạn 2 hiện điểm), Sửa, Xóa.
4. Cột "Mô tả công việc đã lưu": thêm, sửa, xóa; tên vị trí, công ty, 2 dòng đầu, số CV đã gắn, nút "Đối chiếu CV" mở trang chấm
   chọn sẵn JD. Tối đa 10 JD mỗi người, mỗi JD 5.000 ký tự.
5. Ở Thiết lập buổi luyện, chọn được JD đã lưu thay vì dán lại.

**Kiểm tra thông tin AI tách**
6. Phần tách có cấu trúc: học vấn (trường, ngành, thời gian, GPA), kinh nghiệm (công ty, vị trí, thời gian, gạch đầu dòng), dự án
   (tên, công nghệ, kết quả), kỹ năng dạng nhãn thêm/xóa, chứng chỉ (tên, năm), ngoại ngữ.
7. CV cũ vẫn mở được: mỗi dòng cũ thành một mục với phần mô tả là dòng đó. Buổi luyện hỏi theo CV vẫn chạy như trước.
8. Thẻ liên hệ: họ tên, email, điện thoại, địa điểm, link. Máy chủ tự tìm email và điện thoại bằng quy tắc; **không gửi AI** (câu hỏi 2).
9. AI đánh dấu mục không chắc (thiếu năm, thời gian mâu thuẫn). Mục đó nền vàng "Kiểm tra lại giúp mình", có nút "Xác nhận đúng",
   và câu gốc được tô vàng ở cột trái. Đầu trang đếm "N mục cần kiểm tra lại". Vẫn lưu được khi chưa xác nhận hết.
10. Cột trái là chữ trong CV, có nút phóng to/thu nhỏ. Không phải ảnh trang gốc vì hệ thống không lưu file gốc.
11. Nút "Lưu" và "Lưu và chấm điểm".

### Giai đoạn 2: Chấm CV, Thư xin việc
**Chấm CV** (thay trang góp ý hiện tại, giữ đường dẫn và các lần góp ý cũ)
12. Điểm tổng và 5 tiêu chí, thang 1–4, mỗi tiêu chí có lý do (câu hỏi 1): Cấu trúc, Kinh nghiệm, Kỹ năng, Chính tả, Dễ đọc bằng máy.
    Bốn tiêu chí đầu do AI chấm. "Dễ đọc bằng máy" tính bằng quy tắc: đủ mục, có liên hệ, có mốc thời gian, chữ đọc được.
    Ghi rõ đây không phải điểm của phần mềm tuyển dụng thật.
13. Rê chuột, chạm hoặc focus vào câu tô màu thì hiện góp ý. Danh sách góp ý vẫn còn để dùng bằng bàn phím và trên điện thoại.
14. So khớp JD: "Đạt 5/8 yêu cầu", kỹ năng còn thiếu, từ khóa nên thêm. AI rút danh sách yêu cầu từ JD; mã nguồn tự đối chiếu với chữ CV,
    nên số này kiểm lại được. Nhắc "chỉ thêm nếu bạn thật sự biết".
15. Vẫn một lần gọi AI cho mỗi lần chấm, tính một lượt như hiện nay. Lần góp ý cũ không có điểm thì hiện "Chưa có điểm".

**Thư xin việc**
16. Chọn JD đã lưu, hoặc dán JD mới (có ô "Lưu JD này").
17. Bản thảo chia theo đoạn. Chọn một đoạn rồi "Viết lại đoạn này": AI chỉ viết lại đoạn đó.
18. Họ tên và liên hệ do trình duyệt điền vào `[Họ và tên]` sau khi AI trả thư, không gửi AI. Vẫn không lưu thư.

### Giai đoạn 3: Soạn CV, xuất PDF và DOCX (có migration)
19. Trang Soạn CV: bên trái là các mục gập/mở, bên phải là bản xem trước A4. Tự lưu sau khi ngừng gõ. Điện thoại: hai thẻ "Sửa" / "Xem trước".
20. Một mẫu "Chuẩn ATS (1 cột)". Nút VI/EN chỉ đổi tên các mục, không dịch nội dung.
21. "Tạo từ đầu": tạo CV trống, không cần tệp, không gọi AI.
22. "AI viết lại" từng câu: hiện câu gốc và câu mới, Chấp nhận hoặc Bỏ qua. AI không được tự thêm số: thiếu số liệu thì để chỗ trống
    như `[số người dùng]` kèm câu hỏi, điền xong mới chấp nhận được. Mã nguồn loại câu có con số không nằm trong câu gốc.
23. Lịch sử: giữ 10 bản gần nhất, xem và khôi phục. Tạo bản mới khi bấm Lưu, khi chấp nhận câu AI viết, khi khôi phục.
24. Xuất PDF bằng hộp in của trình duyệt (chữ chọn được, đủ dấu tiếng Việt, không cần thư viện). Xuất DOCX bằng thư viện `docx`
    chạy ở trình duyệt (câu hỏi 3). Nút "Tải DOCX" của thư dùng chung.

Không làm:
- Điểm /100 và "% phù hợp" (xem câu hỏi 1), phần trăm tiến độ xử lý.
- Ảnh chụp CV: ảnh phải gửi nguyên cho AI nên không ẩn được email, điện thoại trước (quyết định D2 cũ).
- Nhập từ GitHub/LinkedIn: LinkedIn không cho lấy hồ sơ tự động; GitHub ít thông tin cho CV.
- Link chia sẻ công khai (câu hỏi 4). Ô tìm kiếm trên thanh đầu trang. Nhiều mẫu CV.

## Backend
| Phương thức | Đường dẫn | GĐ | Mô tả |
|---|---|---|---|
| GET, POST | `/saved-jobs` | 1 | Danh sách, thêm JD |
| PATCH, DELETE | `/saved-jobs/:id` | 1 | Sửa, xóa. Xóa JD thì CV đang gắn trở về chưa gắn |
| PATCH | `/resumes/:id` | 1 | Thêm `contact`, `savedJobId`; `extracted` theo khuôn mới, vẫn nhận khuôn cũ |
| POST | `/resumes/:id/reviews` | 2 | Thêm `savedJobId`; kết quả thêm `scores`, `jobMatch` |
| POST | `/resumes/:id/cover-letter/paragraph` | 2 | Viết lại một đoạn thư |
| POST | `/resumes/blank` | 3 | Tạo CV trống |
| POST | `/resumes/:id/rewrite` | 3 | Viết lại một câu |
| GET, POST | `/resumes/:id/versions`, `/versions/:versionId/restore` | 3 | Lịch sử, khôi phục |

Mọi API: vai trò JOB_SEEKER, lọc theo người đăng nhập, dữ liệu của người khác trả 404. Chữ CV, JD, thư là dữ liệu trong prompt, không phải lệnh.

**DB**, migration theo quy trình (diff, pg_dump, chạy thử `interview_thu`, không DELETE):
- GĐ 1: bảng `saved_jobs` (`id`, `user_id`, `title`, `company` null được, `jd_text`, ngày tạo/sửa); `resumes` thêm `contact` jsonb null,
  `saved_job_id` null (xóa JD thì về null).
- GĐ 2: `resume_ai_daily_usage` thêm `rewrite_count` mặc định 0; `AiPurpose` thêm `CV_REWRITE`.
- GĐ 3: bảng `resume_versions` (`resume_id`, `title`, `extracted`, `contact`, `created_at`), xóa theo CV.

**Xóa dữ liệu**: "Xóa dữ liệu luyện tập", xóa tài khoản và job 180 ngày xóa cả JD, liên hệ, lịch sử CV. Trang `/chinh-sach-du-lieu` và hộp
đồng ý CV sửa theo ở giai đoạn 1.

## Giới hạn
- Lượt AI cho CV (chấm và tạo thư) giữ nguyên: miễn phí 2/ngày, Pro 10/ngày.
- Lượt viết lại câu hoặc đoạn, đếm riêng: miễn phí 10/ngày, Pro 50/ngày. Dùng mô hình nhẹ. Lỗi AI thì trả lượt.
- Mọi lời gọi AI vẫn qua AI Service, ghi chi phí, dừng khi chạm trần tháng.
- 5 CV mỗi người như cũ; mỗi mục tối đa 20 dòng.

## Tiêu chí nghiệm thu
Giai đoạn 1:
- [x] Thêm, sửa, xóa JD; JD thứ 11 → 409; JD người khác → 404; gắn JD của người khác vào CV → 404.
- [x] CV khuôn cũ mở, lưu, tạo buổi hỏi theo CV đều chạy; không mất dòng nào.
- [x] Email, điện thoại được điền vào thẻ liên hệ nhưng không có trong nội dung gửi AI (kiểm trên đầu vào của AI giả).
- [x] Mục không chắc được tô vàng hai bên, xác nhận thì hết. Kéo thả và chọn tệp cùng ra kết quả; tệp quá 5 MB báo lỗi.
- [x] Xóa dữ liệu luyện tập, xóa tài khoản, job 180 ngày xóa đủ JD và liên hệ.

Giai đoạn 2:
- [ ] Đủ 5 tiêu chí 1–4 có lý do; AI trả điểm ngoài 1–4 thì thử lại rồi 502 và không mất lượt. Lần góp ý cũ vẫn mở được.
- [ ] So khớp JD: yêu cầu có trong CV không bị báo thiếu, kể cả khác hoa/thường và dấu.
- [ ] Viết lại một đoạn thư không đổi đoạn khác; họ tên không nằm trong nội dung gửi AI.

Giai đoạn 3:
- [ ] Câu viết lại có số lạ bị loại; còn chỗ `[...]` thì không chấp nhận được.
- [ ] Khôi phục bản cũ đúng nội dung, bản hiện tại không bị mất; bản thứ 11 đẩy bản cũ nhất ra.
- [ ] PDF có chữ tìm được, đủ dấu; DOCX mở được và đọc lại bằng `mammoth` ra đúng nội dung.

Mỗi giai đoạn: test, lint, typecheck xanh; Playwright 1366 và 390px không cuộn ngang; không gọi AI thật.

## Câu hỏi mở
1. **Chấm điểm CV theo thang nào?** Trước đây mình chọn không chấm điểm CV vì không có chuẩn thật cho "điểm ATS /100"; ảnh mới thì có điểm.
   Đề xuất: **thang 1–4 có lý do**, cùng thang với buổi luyện. Điểm /100 trông chính xác nhưng AI không phân biệt được 72 với 74.
2. **Có lưu email, điện thoại trong CV không?** Hiện hệ thống ẩn và không lưu. Muốn xuất CV gửi đi thì cần có.
   Đề xuất: **lưu riêng ở thẻ liên hệ, không gửi AI**, sửa chính sách dữ liệu và hộp đồng ý.
3. **Thêm thư viện `docx`** để xuất DOCX (giai đoạn 3)? Đề xuất: **có**. Không thêm thì chỉ có PDF.
4. **Link chia sẻ CV công khai?** Đề xuất: **chưa làm**. Ai có link đều xem được số điện thoại; người dùng tải PDF rồi tự gửi.
