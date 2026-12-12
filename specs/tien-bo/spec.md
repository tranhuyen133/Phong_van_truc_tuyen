# Lịch sử và tiến bộ qua các buổi
Trạng thái: **Đã duyệt** (2026-12-12; người dùng: "làm cho tôi"; câu hỏi thời lượng theo đề xuất)

## Mục tiêu
Sau vài buổi luyện, người tìm việc cần thấy mình có tiến bộ không và nên tập trung vào kỹ năng nào. Đây là lý do để quay lại
luyện tiếp (lộ trình #3). Trang "Tiến bộ" vẽ điểm từng tiêu chí qua các buổi đã chấm, cho biết nhịp luyện tập, và gom các
việc cần cải thiện gần nhất. Mọi số liệu lấy từ dữ liệu tính năng 1 (`practice_feedback`, `practice_sessions`), **không gọi AI,
không tốn chi phí**. Đáp ứng SRS v2 FR-17 (bắt buộc) và FR-18 (nên có).

## Phạm vi
Có:
- Trang `/tien-bo` (màn Stitch #15 "Tiến bộ"), mở khóa mục "Tiến bộ" trên menu.
- Biểu đồ đường: điểm từng tiêu chí (1–4) theo từng buổi đã chấm của **một vị trí** (Backend hoặc Frontend), chọn vị trí bằng nút
  chuyển; chú thích ghi điểm buổi gần nhất của mỗi tiêu chí và mức tăng/giảm so với buổi đầu trong khoảng đang xem.
- Lịch nhiệt các ngày đã luyện (khoảng 20 tuần gần nhất, theo giờ Việt Nam), tổng số buổi, chuỗi ngày luyện liên tục.
- Khối "Cần cải thiện": tiêu chí có điểm trung bình thấp nhất ở 3 buổi gần nhất, kèm 3 việc cần cải thiện của buổi gần nhất.
  Khối "Điểm mạnh": tiêu chí cao nhất, kèm điểm mạnh của buổi gần nhất.
- Bảng lịch sử buổi đã chấm của vị trí đang xem (ngày, cấp độ, điểm, thời lượng, nút "Xem" mở nhận xét).
- Trang chủ: thêm thẻ "Tiến bộ" nhỏ (điểm trung bình các buổi gần nhất dạng đường đơn + link "Xem tiến bộ").
- Trạng thái trống: chưa có buổi đã chấm → lời mời luyện buổi đầu; mới 1 buổi → hiện điểm, nhắc "cần ít nhất 2 buổi để thấy xu hướng".

Không:
- Tóm tắt điểm mạnh/yếu qua nhiều buổi bằng AI (tốn tiền; có thể làm sau nếu cần).
- Lọc theo "Loại" (viết code, thiết kế hệ thống, hành vi) như Stitch: sản phẩm chưa có loại buổi; lọc theo vị trí thay thế.
- Mục tiêu tuần (thẻ "Mục tiêu tuần này 3/4" ở thanh bên Stitch), huy hiệu, thông báo nhắc luyện.
- Điểm giọng nói, điểm code (tính năng 4, 5) — khi có, chỉ thêm tiêu chí vào cấu hình, biểu đồ tự hiện thêm đường.
- Xuất báo cáo, chia sẻ kết quả.
- Bảng hay migration mới.

## Luồng người dùng
1. Từ menu hoặc thẻ "Tiến bộ" ở trang chủ → `/tien-bo`.
2. Trang mở vị trí của buổi đã chấm gần nhất. Có buổi ở cả Backend và Frontend → hiện nút chuyển vị trí.
3. Biểu đồ: trục ngang là các buổi (ghi ngày), trục dọc 1–4, mỗi tiêu chí một đường. Rê chuột hoặc chạm một điểm → hiện ngày,
   tên tiêu chí, điểm. Có bảng số liệu ẩn cho trình đọc màn hình (biểu đồ không chỉ dựa vào hình).
4. Lịch nhiệt: mỗi ô một ngày; màu theo số buổi trong ngày (0, 1, 2, 3+). Dòng tóm tắt: "N buổi trong 20 tuần · Chuỗi hiện tại K ngày".
5. Bảng lịch sử: bấm "Xem" → `/luyen-tap/[id]/nhan-xet` (đã có).
6. Xóa một buổi hoặc toàn bộ dữ liệu ở tính năng 1 → buổi đó biến mất khỏi mọi số liệu tiến bộ ngay lần tải sau.

Trường hợp lỗi:
- `trackId` không phải UUID hợp lệ hoặc không tồn tại → 400.
- Vị trí hợp lệ nhưng chưa có buổi đã chấm → 200 với danh sách rỗng (trang hiện trạng thái trống).
- Chưa đăng nhập → 401 (khung trang đưa về `/dang-nhap`, đã có `ProtectedPage`).

## Dữ liệu
Không có bảng, cột hay migration mới (SRS v2 mục dữ liệu: tiến bộ tính từ `practice_feedback.ratings` + `practice_sessions.track_id`).
- Chỉ tính buổi `COMPLETED` có `practice_feedback`, của chính người dùng (lọc `user_id` từ JWT, NFR-14).
- Tiêu chí lấy theo cấu hình hiện tại của vị trí (`rubric_criteria`, theo `sort_order`). Điểm của tiêu chí đã bị bỏ khỏi cấu hình
  thì bỏ qua; buổi cũ thiếu tiêu chí mới thì điểm đó để trống (đường bị ngắt, không vẽ 0).
- Ngày và chuỗi tính theo giờ Việt Nam (UTC+7), dùng `started_at`. Chuỗi = số ngày liên tục có ít nhất 1 buổi (mọi trạng thái trừ
  buổi đã xóa), tính lùi từ hôm nay; hôm nay chưa luyện thì tính lùi từ hôm qua (chưa đứt chuỗi đến hết ngày).
- Index `(user_id, started_at)` trên `practice_sessions` đã có, đủ cho các truy vấn này.

## API
Tất cả cần JWT, vai trò `CANDIDATE`. Module mới `backend/src/progress/` (controller + service), dùng `PrismaService` có sẵn.

| Method | Đường dẫn | Mô tả | Lỗi |
|---|---|---|---|
| GET | `/progress?trackId=&limit=` | Điểm theo tiêu chí qua các buổi đã chấm của một vị trí | 400 |
| GET | `/progress/activity` | Lịch nhiệt + chuỗi ngày | |

`GET /progress`
- `trackId` không bắt buộc: thiếu thì lấy vị trí của buổi đã chấm gần nhất. `limit` 2–30, mặc định 8 (số buổi gần nhất).
- Trả về:
  ```
  {
    track: { id, nameVi, nameEn } | null,          // null khi chưa có buổi đã chấm nào
    practicedTracks: [{ id, nameVi, sessions }],   // các vị trí đã có buổi chấm, để làm nút chuyển
    criteria: [{ key, name }],                     // theo sort_order
    points: [{ sessionId, date, level, averageScore, durationSec, scores: { [key]: 1|2|3|4 | null } }],  // cũ → mới
    summary: {
      latestAverage, firstAverage,                 // để ghi "tăng 0,6 điểm"
      perCriterion: [{ key, latest, change }],     // change = latest − điểm buổi đầu trong khoảng
      strongest: key | null, weakest: key | null,  // theo trung bình 3 buổi gần nhất
      latestStrengths: string[], latestImprovements: string[]
    }
  }
  ```
- `durationSec` = `ended_at − started_at`.

`GET /progress/activity`
- Trả về `{ days: [{ date: "2026-12-12", count }], totalSessions, currentStreak, longestStreak }`, `days` gồm 140 ngày gần nhất
  (20 tuần, kể cả ngày 0 buổi), theo giờ Việt Nam.

## Frontend
- Gọi qua `frontend/src/lib/api.ts`: thêm `progressApi.get(token, { trackId?, limit? })`, `progressApi.activity(token)`.
- Trang `/tien-bo` trong `app/(ung-dung)/`, bọc bằng `ProtectedPage` (đã có, `frontend/src/components/layout/protected-page.tsx`).
- Nút "Xem 30 buổi" / "Xem 8 buổi" dưới biểu đồ.
- Thành phần mới trong `components/ui/`:
  - `LineChart`: SVG tự vẽ (không thêm thư viện biểu đồ), trục 1–4, nhiều đường, điểm có tooltip, kèm bảng số liệu `sr-only`.
  - `Heatmap`: lưới ô ngày (7 hàng × 20 cột), 4 mức màu từ token, có `aria-label` từng ô ("12/12: 2 buổi").
  - `SegmentedControl` (nút chuyển vị trí) nếu có từ 2 vị trí.
- Dùng lại: `Card`, `Badge`, `ScoreBadge`, `Skeleton`, `Alert`, định dạng điểm/ngày ở `features/luyen-tap/format.ts`.
- Màu đường theo tiêu chí lấy từ token có sẵn (primary, success, accent, on-surface-variant nét đứt), không tự đặt màu.
- Mobile 390px: biểu đồ co theo bề ngang, lịch nhiệt cuộn ngang trong khung (trang không cuộn ngang), bảng lịch sử thành danh sách thẻ.
- Trang chủ: thẻ "Tiến bộ" dùng `GET /progress?limit=8`; chưa có buổi chấm thì ẩn thẻ.
- Menu `app-shell.tsx`: mục "Tiến bộ" `ready: true`.

## Ràng buộc
- Chi phí AI: không có lời gọi AI nào; không đụng hạn mức hay trần ngân sách.
- Nghị định 13: chỉ đọc dữ liệu của chính mình; buổi đã xóa không còn trong số liệu (không lưu bản tổng hợp riêng); không log nội dung.
- Bảo mật: `trackId` qua `ParseUUIDPipe`/DTO; không lộ `jd_text` hay nội dung câu trả lời qua API tiến bộ (chỉ điểm, ngày,
  điểm mạnh/cần cải thiện vốn đã hiện ở trang nhận xét).
- Hiệu năng: mỗi API một truy vấn đọc có giới hạn số buổi (tối đa 30 cho biểu đồ, 140 ngày cho lịch nhiệt).

## Tiêu chí nghiệm thu
Backend (`test/progress.e2e-spec.ts` + unit cho hàm tính chuỗi):
- [ ] `GET /progress` không có JWT trả 401; vai trò khác `CANDIDATE` trả 403.
- [ ] `GET /progress?trackId=abc` trả 400; `trackId` là UUID không tồn tại trả 400.
- [ ] Người chưa có buổi đã chấm: `GET /progress` trả 200, `track: null`, `points: []`.
- [ ] Có 3 buổi Backend đã chấm: `points` có 3 phần tử theo thứ tự cũ → mới, `scores` đủ 4 tiêu chí theo `sort_order`.
- [ ] Buổi `IN_PROGRESS` và `ABANDONED` không có trong `points`.
- [ ] Không có `trackId`: trả vị trí của buổi đã chấm gần nhất; `practicedTracks` liệt kê đủ các vị trí đã có buổi chấm.
- [ ] `limit=2` chỉ trả 2 buổi gần nhất; `limit=1` hoặc `limit=31` trả 400.
- [ ] `summary.perCriterion[].change` = điểm buổi mới nhất − điểm buổi cũ nhất trong khoảng; `weakest` là tiêu chí có trung bình
      3 buổi gần nhất thấp nhất.
- [ ] Dữ liệu người dùng A không xuất hiện trong `/progress` và `/progress/activity` của người dùng B.
- [ ] Xóa một buổi (`DELETE /practice-sessions/:id`) → buổi đó không còn trong `points` và `activity`.
- [ ] `GET /progress/activity` trả đúng 140 ngày, `count` theo ngày giờ Việt Nam (buổi lúc 23:30 giờ VN tính vào ngày đó).
- [ ] Chuỗi: luyện hôm qua và hôm kia, hôm nay chưa → `currentStreak = 2`; nghỉ 1 ngày ở giữa → chuỗi bắt đầu lại.

Frontend (Vitest + Testing Library, Playwright):
- [ ] `/tien-bo` hiện tiêu đề, biểu đồ có bảng số liệu ẩn đọc được từng điểm, chú thích mỗi tiêu chí với điểm gần nhất.
- [ ] Có 2 vị trí: bấm nút chuyển gọi lại `GET /progress?trackId=` và vẽ lại.
- [ ] Mặc định gọi `limit=8`; bấm "Xem 30 buổi" gọi lại với `limit=30`.
- [ ] Chưa có buổi chấm: hiện "Bạn chưa có buổi luyện nào được chấm" và link tới `/luyen-tap/thiet-lap`.
- [ ] Mới 1 buổi: hiện điểm và câu nhắc cần ít nhất 2 buổi.
- [ ] Lịch nhiệt có 140 ô, ô có buổi mang nhãn "dd/mm: N buổi"; dòng tóm tắt hiện chuỗi hiện tại.
- [ ] Bảng lịch sử: nút "Xem" trỏ `/luyen-tap/[id]/nhan-xet`.
- [ ] Trang chủ hiện thẻ "Tiến bộ" khi có buổi chấm, ẩn khi chưa có.
- [ ] Menu: mục "Tiến bộ" bấm được và sáng khi ở `/tien-bo`.
- [ ] Playwright 1366px và 390px: không cuộn ngang trang, console sạch; ảnh so với Stitch `luyen-ai/tien-bo.png`.

## Đã chốt (2026-12-12)
1. Biểu đồ tự vẽ bằng SVG, không thêm thư viện.
2. Có lịch nhiệt + chuỗi ngày ở bản này.
3. Biểu đồ mặc định 8 buổi gần nhất, có nút "Xem 30 buổi" (gọi `limit=30`).
4. "Điểm mạnh / Cần cải thiện" lấy từ buổi gần nhất + tiêu chí cao/thấp nhất 3 buổi gần đây; không gọi AI.

5. Thời lượng: giữ cột; quá 90 phút hiện "> 90 phút" (theo đề xuất, người dùng giao làm luôn).

## Câu hỏi mở
Không còn.
