# FR-21 Quản trị cấu hình: ngành, vị trí, tiêu chí chấm

Trạng thái: **Đã duyệt** (2026-12-16; người dùng: "Duyệt theo đề xuất"; câu hỏi mở chốt theo đề xuất, xem cuối file).
Làm code từ 2026-12-16 theo thứ tự đã duyệt ở `docs/srs-v2-bo-sung.md` (mục 8 "Giao diện FR-21"). Xem "Bổ sung 2026-12-16".

## Mục tiêu
Quản trị viên (`ADMIN`) thêm vị trí luyện tập mới (ví dụ "Kế toán", "Nhân sự"), sửa tên, cấp độ và tiêu chí chấm, hoặc tạm
tắt một vị trí, mà không phải sửa `prisma/seed.ts` và chạy seed lại. Đây là bước để "ngành khác thêm sau bằng dữ liệu cấu
hình" (CLAUDE.md) thành việc làm được trên giao diện.

Ví dụ đời thường: thực đơn của quán. Hiện muốn thêm món phải gọi thợ in lại thực đơn (sửa seed, deploy). FR-21 là tấm
bảng phấn: chủ quán tự viết thêm món, gạch món hết hàng; nhưng hóa đơn cũ đã in thì giữ nguyên tên món lúc bán.

## Bối cảnh (code hiện có)
- Bảng `interview_tracks` (`industry`, `slug`, `name_vi`, `name_en`, `levels[]`, `active`) và `rubric_criteria` (`track_id`,
  `key`, `name_vi`, `name_en`, `description`, `sort_order`, `applies_to` ALL/VERBAL/VOICE/CODE). Chưa cần bảng mới.
- `GET /tracks` (người tìm việc) chỉ trả vị trí `active`, tiêu chí ALL/VERBAL.
- Nhận xét lưu `ratings` theo `criterionKey`; trang nhận xét và tiến bộ (`progress.service.ts`) **tra tên tiêu chí theo cấu
  hình hiện tại** → đổi `key` hay xóa tiêu chí làm buổi cũ mất tên / mất cột tiến bộ.
- `prisma/seed.ts` dùng `upsert` với `update` ghi đè tên và tiêu chí → chạy seed lại sẽ xóa mất chỉnh sửa của quản trị.
- Quyết định trước đó (spec `quan-tri-chi-phi`): bản đầu FR-21 "chỉ dùng seed". Spec này là bước sau, làm khi bạn duyệt.

## Phạm vi
Có:
- API quản trị cho vị trí và tiêu chí (thêm, sửa, bật/tắt, đổi thứ tự tiêu chí).
- Trang `/quan-tri/cau-hinh` (danh sách vị trí) và `/quan-tri/cau-hinh/[id]` (sửa một vị trí và tiêu chí của nó).
- Seed thôi ghi đè dữ liệu đã có (chỉ tạo khi chưa có).

Không:
- Xóa hẳn vị trí hoặc tiêu chí (chỉ tắt) — để buổi cũ, nhận xét cũ và tiến bộ không hỏng.
- Ngân hàng câu hỏi vòng code (bảng `questions`), gói trả phí, người dùng.
- Đa ngôn ngữ ngoài vi/en; lịch sử sửa đổi (audit log) — xem câu hỏi mở 3.
- Màn Stitch "Cài đặt › Mẫu scorecard" (hướng cũ, doanh nghiệp): chỉ tham khảo bố cục bảng, không lấy nội dung.

## Backend
Mọi route `@Roles('ADMIN')`; người tìm việc 403; chưa đăng nhập 401. Validate bằng DTO (class-validator) như các module khác.

| Phương thức | Đường dẫn | Việc |
|---|---|---|
| GET | `/admin/tracks` | Mọi vị trí, cả đã tắt, kèm số tiêu chí và số buổi đã tạo |
| POST | `/admin/tracks` | Thêm vị trí: `industry`, `slug`, `nameVi`, `nameEn`, `levels` (≥ 1, trong `intern/fresher/junior/middle/senior`); mặc định **tắt** cho tới khi có ≥ 3 tiêu chí VERBAL/ALL |
| PATCH | `/admin/tracks/:id` | Sửa `nameVi`, `nameEn`, `levels`, `active`. **Không** sửa `industry`, `slug` (400) |
| POST | `/admin/tracks/:id/criteria` | Thêm tiêu chí: `key` (a-z, số, gạch dưới, ≤ 60), tên vi/en, `description` (≤ 1000), `appliesTo` |
| PATCH | `/admin/tracks/:id/criteria/:criterionId` | Sửa tên, mô tả, `active`. **Không** đổi `key`, `appliesTo` (400) |
| PUT | `/admin/tracks/:id/criteria/order` | Đổi thứ tự: mảng đủ mọi id tiêu chí của vị trí |

Quy tắc:
- Trùng `(industry, slug)` hoặc `(track, key)` → 409.
- Bật vị trí (`active: true`) khi có < 3 tiêu chí đang bật thuộc VERBAL/ALL → 400 "Cần ít nhất 3 tiêu chí". Lý do: buổi hỏi
  đáp chấm theo tiêu chí; ít quá thì nhận xét vô nghĩa (con số 3 là đề xuất, câu hỏi mở 2).
- Tắt tiêu chí làm vị trí đang bật còn < 3 → 400.
- Cần cột mới `rubric_criteria.active boolean default true` (migration thêm cột, không xóa dữ liệu; quy trình migrate diff →
  pg_dump → chạy thử trên `interview_thu` → migrate deploy). Tiêu chí tắt: không dùng để chấm buổi mới, không hiện ở `GET /tracks`.
- Buổi đang dở dùng cấu hình lúc chấm (như hiện nay). Tắt vị trí không ảnh hưởng buổi đang dở; chỉ chặn tạo buổi mới (đã có:
  tạo buổi kiểm `active`).
- **Nhận xét cũ giữ tên tiêu chí lúc chấm**: khi chấm, lưu thêm `name`/`description` vào từng phần tử `ratings` (JSON, không cần
  migration). Trang nhận xét ưu tiên tên đã lưu; buổi cũ chưa có thì tra cấu hình như hiện nay. Tiến bộ vẫn theo `key`
  (key không đổi được nên không gãy).
- Văn bản quản trị nhập (tên, mô tả tiêu chí) đi vào prompt chấm: đặt trong phần hệ thống như hiện nay (do quản trị viên tin
  cậy viết), giới hạn độ dài để không phình chi phí token.
- Seed: đổi `update` của vị trí và tiêu chí thành `{}` (chỉ tạo nếu chưa có). Ghi rõ trong `docs/deploy.md`.

## Frontend
- Mục "Cấu hình" trong khu quản trị, chỉ `ADMIN` thấy (giống `/quan-tri`, `/quan-tri/thanh-toan`).
- `/quan-tri/cau-hinh`: bảng vị trí (ngành, tên, cấp độ, số tiêu chí, số buổi, trạng thái bật/tắt), nút "Thêm vị trí".
  Điện thoại: thẻ thay bảng, không cuộn ngang trang.
- `/quan-tri/cau-hinh/[id]`: form tên/cấp độ; danh sách tiêu chí có nút lên/xuống (không kéo thả, khỏi thêm thư viện), sửa
  tại chỗ, nút bật/tắt; nút "Bật vị trí" bị khóa kèm lý do khi chưa đủ 3 tiêu chí.
- Lỗi 400/409 hiện đúng thông báo server. Dùng component `ui/` và design tokens; Playwright chụp 1366/390.

## Giới hạn
- Không có xóa hẳn; dữ liệu cấu hình thử nghiệm sai thì tắt đi.
- Không có xem trước "AI sẽ hỏi gì" với cấu hình mới (cần gọi AI, tốn tiền).

## Tiêu chí nghiệm thu
- [x] E2e: mọi route `/admin/tracks*` — ADMIN thành công; JOB_SEEKER 403; không token 401.
- [x] E2e: thêm vị trí → mặc định tắt, không có trong `GET /tracks`; thêm 3 tiêu chí rồi bật → có trong `GET /tracks`, tạo buổi được.
- [x] E2e: bật khi < 3 tiêu chí → 400; tắt tiêu chí làm còn < 3 khi đang bật → 400; thêm/bật tiêu chí thứ 9 → 400; trùng slug/key → 409;
      sửa `slug`/`key` → 400.
- [x] E2e: mỗi lần thêm/sửa/bật/tắt/đổi thứ tự ghi đúng 1 dòng `admin_audit_logs` (FR-46) có id, không có tên hay mô tả.
- [x] E2e: tắt vị trí → tạo buổi mới 400/404 như hiện nay, buổi đang dở vẫn trả lời và chấm được.
- [x] E2e: đổi tên tiêu chí sau khi chấm → trang nhận xét buổi cũ vẫn hiện tên cũ; tiến bộ vẫn đủ cột.
- [x] E2e: tiêu chí đã tắt không có trong `ScoreContext` của buổi chấm sau đó (AI giả ghi lại context).
- [x] Seed chạy lại không đổi tên vị trí/tiêu chí đã sửa (test seed trên DB test).
- [x] Unit frontend: mục "Cấu hình" chỉ ADMIN thấy; nút "Bật vị trí" khóa khi < 3 tiêu chí; hiện thông báo 400/409.
- [x] Không gọi AI thật ở mọi test.

## Câu hỏi mở (đã chốt 2026-12-16 theo đề xuất trong ngoặc)
1. Làm FR-21 ngay hay giữ "chỉ dùng seed" cho bản ra mắt? **Chốt:** giữ seed cho tới khi có ngành thứ hai cần thêm; spec để sẵn.
2. Số tiêu chí tối thiểu để bật vị trí: 3? **Chốt:** tối thiểu 3, tối đa 8 tiêu chí đang bật mỗi vị trí (thêm hoặc bật tiêu chí thứ 9 → 400).
3. Có cần nhật ký ai sửa gì lúc nào? **Chốt:** chưa có bảng nhật ký (một quản trị viên); ghi log có cấu trúc `admin.config.changed` với id quản trị, id vị trí/tiêu chí, không ghi nội dung.
   **Thay bằng (2026-12-16):** FR-46 đã có bảng `admin_audit_logs`; ghi vào đó, xem mục "Bổ sung".
4. Cho sửa tiêu chí vòng code (`CODE`) ở đây không? **Chốt:** có, cùng màn, lọc theo `appliesTo`. Luật tối thiểu 3 / tối đa 8 chỉ tính tiêu chí VERBAL/ALL; tiêu chí CODE không chặn việc bật vị trí.

## Bổ sung 2026-12-16 (khi làm code, sau FR-46)
- Nhật ký: mỗi thao tác ghi một dòng `admin_audit_logs` trong cùng transaction (`recordAdminAction`), loại
  `TRACK_CREATE`, `TRACK_UPDATE` (cả bật/tắt), `CRITERION_CREATE`, `CRITERION_UPDATE` (cả bật/tắt), `CRITERIA_REORDER`
  (đối tượng là vị trí). Không ghi tên hay mô tả. Thay cho log `admin.config.changed`.
- **[mình chốt]** Giới hạn ô nhập: `industry`, `slug` chỉ a-z, số, gạch ngang (industry ≤ 40, slug ≤ 60); tên ≤ 120;
  mô tả ≤ 1000. `PATCH` gửi trường không cho sửa (`industry`, `slug`, `key`, `appliesTo`) → 400 (ValidationPipe chặn trường lạ).
- **[mình chốt]** Tiến bộ vẫn hiện cột của tiêu chí đã tắt (buổi cũ có điểm); chỉ chấm buổi mới và `GET /tracks` bỏ tiêu chí tắt.
- **[mình chốt]** Giao diện theo bố cục màn 44 (danh sách bên trái, sửa bên phải trên máy tính), nhưng bỏ "Nhân bản mẫu", mô tả
  4 mức cho từng tiêu chí (hệ thống dùng một mô tả chung), công tắc "Bắt buộc", kéo thả.
