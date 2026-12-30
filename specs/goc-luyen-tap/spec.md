# Góc luyện tập: hoàn thiện 5 màn theo thiết kế
Trạng thái: **Đã duyệt** (2026-12-30; người dùng: "Duyệt, làm GĐ 1", gồm 4 đề xuất ở mục Câu hỏi mở).

Nguồn: 5 ảnh người dùng gửi 2026-12-30, trùng 5 màn Stitch 11–15 (`docs/thiet-ke/luyen-ai/`).

## Mục tiêu
Năm màn đã chạy được nhưng còn thiếu phần so với thiết kế. Người luyện cần: biết hôm nay nên luyện gì, xin được gợi ý khi bí,
và sau buổi thấy rõ mình yếu ở đâu, đoạn nào.

## Hiện trạng (đối chiếu code 2026-12-30)
| Màn | Đã có | Còn thiếu so với ảnh |
|---|---|---|
| Trang chủ | Lời chào, nút bắt đầu, hạn mức, biểu đồ 1 đường, buổi gần đây | Hình minh họa, 4 đường tiêu chí, chuỗi ngày, thẻ CV, thẻ gợi ý, mục tiêu tuần |
| Thiết lập | Vị trí, cấp độ, loại, ngôn ngữ, số câu, JD, chọn CV | Bố cục thẻ, chọn theo thời lượng, loại "Phỏng vấn hành vi" |
| Phòng luyện (code) | Đề, editor, chạy thử, nộp, hỏi sâu, giữ bản nháp, đồng hồ 45 phút | Thanh bước, khung người phỏng vấn, gợi ý 3 mức, tạm dừng |
| Nhận xét | Điểm, từng tiêu chí kèm trích dẫn, điểm mạnh, 3 việc cần cải thiện, bài nộp | Biểu đồ mạng nhện, lời giải tham khảo, hội thoại có mốc giờ, luyện lại, chia sẻ |
| Tiến bộ | Biểu đồ 4 đường, lịch nhiệt, điểm mạnh/yếu, bảng lịch sử | Lọc theo loại buổi, cột Loại, nhãn tháng; buổi code hiện không được tính |

## Phạm vi
Mỗi giai đoạn một nhánh, một PR.

### Giai đoạn 1: Trang chủ, Thiết lập, Nhận xét, Tiến bộ (không đổi DB, không gọi thêm AI)

**Trang chủ**
1. Hình minh họa ở khối chào: SVG tự vẽ, ẩn ở điện thoại.
2. Biểu đồ hiện từng tiêu chí của 8 buổi gần nhất, kèm nhãn "N ngày liên tục" (ẩn khi N = 0).
3. Thẻ "CV của tôi": tên CV mới nhất đã lưu, số góp ý ở lần góp ý gần nhất, nút "Xem góp ý". Chưa có CV: nút "Tải CV lên".
4. Thẻ "Gợi ý cho bạn": tiêu chí thấp nhất 3 buổi gần đây và việc cần cải thiện của buổi gần nhất; nút mở Thiết lập chọn sẵn
   vị trí đó. Tính từ dữ liệu có sẵn. Dưới 2 buổi đã chấm thì ẩn.
5. Thẻ "Mục tiêu tuần này x/4" ở thanh bên: số buổi đã tạo từ thứ Hai, giờ Việt Nam. Vượt 4 thì hiện số thật, thanh đầy.

**Thiết lập**
6. Chia thẻ theo ảnh; nút "Bắt đầu luyện" và số buổi còn lại nằm ở thanh dưới, dính đáy màn hình.
7. "Thời lượng" thay ô chọn số câu: khoảng 15 phút (3 câu), 30 phút (5 câu), 45 phút (8 câu). Là ước lượng, không tự cắt buổi.
   Vòng code cố định 45 phút.
8. "Loại": Hỏi đáp, Viết code, Thiết kế hệ thống. Chọn Thiết kế hệ thống thì dùng vị trí `thiet-ke-he-thong` có sẵn; vị trí này
   không còn nằm lẫn trong hàng "Vị trí".
9. Chỉ hiện vị trí và cấp độ đang bật trong cấu hình.

**Nhận xét**
10. Thẻ điểm tổng có biểu đồ mạng nhện (SVG tự vẽ, kèm bảng `sr-only`). Dưới 3 tiêu chí thì không vẽ.
11. Mỗi tiêu chí có mốc mm:ss tính từ đầu buổi. Bấm mốc thì cuộn tới lượt đó trong hội thoại. Mốc lấy từ lượt có chứa câu trích;
    không khớp lượt nào thì không hiện mốc.
12. "3 việc cần cải thiện" thành 3 thẻ đánh số.
13. "Xem lại hội thoại": đủ các lượt, người nói, mốc mm:ss.
14. "So sánh code" (buổi code): bài của bạn cạnh lời giải tham khảo cùng ngôn ngữ.
15. "Luyện lại câu này": tạo buổi mới cùng thiết lập (buổi code: cùng đề). Tính vào hạn mức như buổi thường; hỏi lại trước khi tạo.
16. "Chia sẻ kết quả": chia sẻ hoặc sao chép đoạn chữ gồm vị trí, điểm tổng và điểm từng tiêu chí. Không tạo link công khai,
    không kèm câu trả lời, code hay CV.

**Tiến bộ**
17. Lọc theo loại: Hỏi đáp, Viết code, Thiết kế hệ thống. Mỗi loại một biểu đồ riêng vì tiêu chí khác nhau, nên không có "Tất cả".
18. Buổi code đã chấm được đưa vào tiến bộ. Bảng lịch sử có cột Loại; lịch nhiệt có nhãn tháng và giãn hết chiều ngang.

### Giai đoạn 2: Phòng luyện code, gợi ý, tạm dừng, phỏng vấn hành vi (có migration)
19. Bố cục theo ảnh: trái là khung người phỏng vấn (hình SVG, trạng thái Đang hỏi / Đang chờ bạn), câu AI vừa hỏi, câu bạn vừa
    trả lời; phải là đề và editor; dưới là thanh điều khiển.
20. Thanh bước: 1 Đề bài → 2 Làm bài → 3 Hỏi sâu → 4 Kết thúc, theo trạng thái thật của buổi.
21. Gợi ý 3 mức cho mỗi đề, mở lần lượt từ mức 1: hướng nghĩ, cấu trúc dữ liệu nên dùng, các bước làm. Gợi ý soạn sẵn theo đề,
    không gọi AI. AI chấm được biết đã mở mức mấy và nhận xét phải nhắc tới. Quản trị sửa gợi ý ở màn soạn đề.
22. Tạm dừng: một lần mỗi buổi code, tối đa 10 phút, trước khi nộp. Khi dừng thì đề và code bị che, đồng hồ đứng; hết 10 phút tự
    chạy tiếp. Máy chủ giữ giờ.
23. Loại "Phỏng vấn hành vi": thêm bằng dữ liệu cấu hình như Thiết kế hệ thống, 4 tiêu chí: Tình huống, Việc bạn làm, Kết quả,
    Cách trình bày. Dùng cho cả ba cấp độ.
24. Dòng "Đã tự động lưu" khi bản nháp đã ghi trong trình duyệt (chức năng này đã có).

### Giai đoạn 3: Giọng nói (chưa làm được)
Micro, sóng âm, AI đọc câu hỏi, "Phân tích giọng nói" (từ/phút, từ đệm, khoảng lặng) thuộc `specs/giong-noi/spec.md`, còn chờ bài đo
chất lượng nghe tiếng Việt (cần khóa dịch vụ và bản ghi âm của chủ dự án). Tới lúc đó giao diện **không** hiện nút hay số liệu giả.

## Không làm, và vì sao
- **Nghe lại đoạn ghi âm:** không lưu audio (Nghị định 13, FR-33). Bấm mốc giờ thì mở đúng đoạn chữ.
- **Điểm CV 72/100:** đã chốt ở FR-40 là không chấm điểm CV vì không có chuẩn thật.
- **Thang 100 ở trang chủ:** giữ thang 1–4 cho khớp cách chấm.
- **Middle, Senior; Fullstack, Data, Mobile:** bản đầu chỉ Intern/Fresher/Junior, Backend và Frontend. Chưa có đề và tiêu chí;
  thêm sau bằng dữ liệu.
- **60 phút:** tối đa 8 câu chính mỗi buổi (NFR-08).
- **"2/3 buổi miễn phí tháng này":** hạn mức thật tính theo ngày, giữ câu chữ đúng theo ngày.
- **Ô tìm kiếm trên cùng:** chưa có kho đề hay bài viết cho người luyện để tìm.
- **Tên "InterviewHub" và ảnh chân dung:** giữ tên sản phẩm đã đổi và chữ cái đầu tên.

## Backend
Giai đoạn 1 (đều `JOB_SEEKER`, lọc theo `user_id`; của người khác trả 404):
| Method | Path | Thay đổi |
|---|---|---|
| GET | `/practice-sessions/:id/feedback` | Thêm `turns` (kèm `offsetSec`), `ratings[].turnSeq`, `referenceSolution` |
| POST | `/practice-sessions/:id/retry` | Mới: tạo buổi cùng thiết lập; đi chung đường tạo buổi (đồng ý, email, hạn mức, ngân sách) |
| GET | `/progress` | Thêm `mode=VERBAL\|CODE`, mặc định `VERBAL` như cũ |

- **Đổi quy tắc cần bạn đồng ý:** lời giải mẫu hiện không bao giờ trả cho người luyện (spec `vong-code`, FR-45). Spec này cho trả
  **chỉ khi** buổi code đã `COMPLETED`, chỉ của đề trong buổi đó, chỉ đúng ngôn ngữ đã dùng, và đáp án đã qua kiểm (`verified_at`).
  Test ẩn vẫn không trả.
- `retry` chép JD và bản tóm tắt CV của buổi cũ. Vị trí hoặc đề đã tắt thì trả 422.

Giai đoạn 2, migration chỉ thêm, làm theo quy trình cũ:
- `question_hints (question_id, level 1–3, body)`; `practice_sessions` thêm `hint_level`, `paused_at`, `paused_seconds`.
- `POST /practice-sessions/:id/hints` mở mức kế tiếp; đã nộp hoặc hết 3 mức thì 409. Trả đề không kèm nội dung mức chưa mở.
- `POST /practice-sessions/:id/pause` và `/resume`. Hạn giờ bằng lúc bắt đầu + 45 phút + thời gian đã dừng. Đang dừng thì chạy thử
  và nộp trả 409.
- Đề của quản trị chưa soạn gợi ý thì phòng luyện không hiện nút gợi ý.

## Giới hạn
- Giai đoạn 1 không thêm lời gọi AI nào, trừ buổi mới do "Luyện lại" tạo ra. Giai đoạn 2 chỉ thêm một câu ngắn vào lời nhắc chấm.
- Không thêm thư viện. Chỉ dùng design token. Không ghi log câu trả lời, code hay lời giải.
- Hội thoại, gợi ý đã mở và mốc dừng bị xóa cùng buổi như dữ liệu luyện tập khác.

## Tiêu chí nghiệm thu
Giai đoạn 1
- [ ] Trang chủ: số buổi trong tuần tính đúng ở mốc 0h thứ Hai giờ Việt Nam; chưa có CV hoặc dưới 2 buổi thì đúng trạng thái trống.
- [ ] Một thẻ phụ ở trang chủ lỗi thì chỉ ẩn thẻ đó.
- [ ] Thiết lập: 15/30/45 phút gửi 3/5/8 câu; chọn Thiết kế hệ thống gửi đúng vị trí; Frontend không chọn được loại này.
- [ ] Lời giải: buổi chưa xong, buổi hỏi đáp, đáp án chưa kiểm → `null`; buổi của người khác → 404; không lộ test ẩn.
- [ ] Mốc giờ: câu trích khớp thì cuộn đúng lượt; không khớp thì không có mốc.
- [ ] Luyện lại: hết hạn mức 429, quá ngân sách 503, đề đã tắt 422; bấm đúp chỉ tạo một buổi.
- [ ] Đoạn chia sẻ không chứa câu trả lời, code, JD hay email.
- [ ] `/progress?mode=CODE` chỉ có buổi code; gọi không kèm `mode` thì kết quả như cũ.
Giai đoạn 2
- [ ] Gợi ý mở theo thứ tự; hai yêu cầu cùng lúc chỉ mở một mức; API không lộ mức chưa mở; lời nhắc chấm có mức đã mở.
- [ ] Tạm dừng lần hai trả 409; quá 10 phút tự chạy tiếp; hạn giờ cộng đúng; không dùng được để kéo dài quá 10 phút.
- [ ] Phỏng vấn hành vi đi hết một buổi với `FakeAi`, chấm đủ 4 tiêu chí.
Cả hai
- [ ] Ảnh 1366px và 390px đặt cạnh ảnh Stitch, có danh sách khác biệt; 390px không tràn ngang; dùng được bằng bàn phím.
- [ ] Toàn bộ test, lint và typecheck qua; test cũ phải đổi thì có bảng "test cũ / test mới / điều kiểm" trong commit.

## Câu hỏi mở (đề xuất in đậm)
1. Cho xem lời giải tham khảo sau khi buổi code kết thúc? **Có**, theo giới hạn ở mục Backend.
2. Tạm dừng? **Có**, một lần, tối đa 10 phút.
3. Mục tiêu tuần? **Cố định 4 buổi**; tự chỉnh thì cần thêm cột trong DB, để sau.
4. Chia sẻ? **Chỉ đoạn chữ có điểm**, không có link công khai.
