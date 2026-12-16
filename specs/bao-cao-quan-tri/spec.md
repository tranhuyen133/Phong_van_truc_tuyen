# FR-47 Báo cáo quản trị theo khoảng ngày

Nguồn: `docs/srs-v2-bo-sung.md` mục FR-47 (đã duyệt 2026-12-16, "Duyệt theo đề xuất"). Stitch màn 41 (`quan-tri/bao-cao`) là
hướng cũ (tỷ lệ tuyển, người phỏng vấn): chỉ mượn bố cục (chọn khoảng + "Xuất CSV" góc phải, ô số liệu, biểu đồ cột).

## Mục tiêu
Quản trị viên xem tình hình theo khoảng ngày tự chọn và tải CSV để lưu hoặc gửi đi:
- số buổi theo ngày;
- tỷ lệ hoàn thành;
- chi phí AI theo ngày;
- số người hoạt động.

## Phạm vi
Có:
- `GET /admin/report?from=YYYY-MM-DD&to=YYYY-MM-DD` (chỉ ADMIN), hai đầu đều tính, ngày theo giờ Việt Nam. Trả:
  - `from`, `to`;
  - `totals: { sessions, completed, completionRate, aiCostUsd, activeUsers }`;
  - `days: [{ day, sessions, completed, aiCostUsd, activeUsers }]`, đủ mọi ngày trong khoảng (ngày trống là 0).
- Định nghĩa:
  - buổi = buổi luyện (hỏi đáp và vòng code) **bắt đầu** trong ngày đó, giờ VN;
  - hoàn thành = buổi đó đang ở trạng thái COMPLETED;
  - `completionRate` = hoàn thành / số buổi × 100, làm tròn 1 chữ số; không có buổi thì 0;
  - chi phí AI = tổng `ai_usage` mọi mục đích (lượt hỏi, chấm, CV, thư) tạo trong ngày, USD;
  - người hoạt động = số người khác nhau có ít nhất một buổi bắt đầu trong ngày (cột ngày) hoặc trong cả khoảng (tổng).
    Tổng không phải cộng các ngày.
- Kiểm tra (400, câu tiếng Việt):
  - `from`, `to` bắt buộc, đúng dạng và là ngày có thật;
  - `from` ≤ `to`;
  - `to` không quá hôm nay (giờ VN);
  - khoảng tối đa 366 ngày.
- Không trả email, tên, id người dùng hay id buổi (như FR-20).
- **[mình chốt]** trang riêng `/quan-tri/bao-cao` (link "Báo cáo theo khoảng ngày" ở `/quan-tri`; menu "Quản trị" vẫn sáng).
  - Lý do: `/quan-tri` đang lọc theo tháng, gắn với trần ngân sách tháng; thêm bộ lọc khoảng ngày lên cùng trang thì có
    hai bộ lọc chọi nhau.
- Trang báo cáo:
  - chọn khoảng: "7 ngày qua", "30 ngày qua", "Tháng này", "Tự chọn" (hai ô ngày, bấm "Xem");
  - 4 ô số: số buổi, tỷ lệ hoàn thành, chi phí AI, người hoạt động;
  - biểu đồ cột số buổi theo ngày (cột hoàn thành tô đậm hơn) và bảng theo ngày (cuộn trong khung trên điện thoại);
  - nút "Xuất CSV".
- **[mình chốt]** CSV dựng ở trình duyệt từ chính số liệu API trả, không thêm API.
  - Tên file `bao-cao-<from>-<to>.csv`, mã UTF-8 có BOM để Excel đọc đúng tiếng Việt.
  - Cột: `Ngày,Số buổi,Hoàn thành,Tỷ lệ hoàn thành (%),Chi phí AI (USD),Người hoạt động`, dòng cuối "Tổng".
  - Không có email hay nội dung buổi, vì API không trả.
- "Hôm nay" cho các nút chọn nhanh: ngày giờ VN theo đồng hồ trình duyệt. Server vẫn chặn `to` quá hôm nay.

Không:
- so sánh với kỳ trước;
- tỷ lệ theo vị trí;
- thời lượng trung bình.

Stitch có các mục này nhưng SRS không yêu cầu.

## Giới hạn
- Tài khoản đã xóa thì buổi của họ không còn (xóa theo Nghị định 13), nên báo cáo quá khứ có thể giảm. Chi phí AI vẫn còn
  (`ai_usage` giữ, chỉ bỏ liên kết người dùng).
- Không có migration (truy vấn bảng có sẵn).

## Tiêu chí nghiệm thu
- [ ] E2e: khoảng có dữ liệu cố định, ra đúng các số.
  - Buổi lúc 23:30 giờ VN rơi vào đúng ngày đó; buổi lúc 00:30 giờ VN rơi vào ngày sau.
  - Đúng số hoàn thành và tỷ lệ; đúng chi phí theo ngày.
  - Người hoạt động: cột ngày và tổng khoảng không trùng người.
  - Ngày trống là 0.
- [ ] E2e: thiếu `from`/`to`, sai dạng, ngày không có thật, `from` > `to`, `to` quá hôm nay, khoảng 367 ngày → 400;
      đúng 366 ngày → 200.
- [ ] E2e: kết quả không có email, tên, id; người tìm việc 403; không token 401.
- [ ] Unit frontend:
  - các khoảng chọn nhanh ra đúng `from`/`to`;
  - CSV đúng cột, đúng dòng tổng, có BOM, dấu phẩy và dấu ngoặc trong chữ được bọc;
  - trang gọi API với khoảng đã chọn, hiện 4 ô số;
  - "Tự chọn" quá 366 ngày báo lỗi, không gọi API;
  - lỗi API hiện câu của server.
- [ ] Playwright: `/quan-tri` → "Báo cáo theo khoảng ngày" → đổi khoảng → "Xuất CSV" tải được file. Chụp ảnh 1366px và 390px.

## Câu hỏi mở
- Không có. Hai chỗ [mình chốt] ở trên bạn đổi được.
