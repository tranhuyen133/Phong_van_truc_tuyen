# Cài đặt không gian phỏng vấn (3 màn Stitch: 42, 43, 44)
Trạng thái: **Đã duyệt, đã làm xong** (2026-12-29, người dùng: "Duyệt spec Cài đặt"; câu hỏi mở theo đề xuất). Người dùng gửi 3 ảnh và yêu cầu "làm hết giao diện này cho tôi và chức năng".
Là giai đoạn **1B** của `specs/khong-gian-phong-van-vien/spec.md`, làm ngay sau giai đoạn 1 vì không cần dữ liệu ứng viên hay buổi.

## Mục tiêu
Quản trị viên đặt thông tin tổ chức, mời đồng nghiệp làm phỏng vấn viên và soạn mẫu phiếu chấm dùng chung.
Ví dụ đời thường: như phần cài đặt của một phòng khám. Tên và logo in trên giấy hẹn, danh sách bác sĩ, mẫu phiếu khám.

## Đối chiếu ảnh với code
| Màn | Đã có | Việc |
|---|---|---|
| Cài đặt (Tổ chức, Lưu trữ, Tích hợp) | Việc tự xóa dữ liệu luyện sau 180 ngày | Thêm trang, bảng cài đặt |
| Thành viên | `/quan-tri/phong-van-vien` (giai đoạn 1): cấp, thu hồi | Nâng thành trang Thành viên, thêm lời mời qua email |
| Mẫu scorecard | Chưa. `/quan-tri/cau-hinh` là tiêu chí AI chấm buổi luyện | Thêm trang mới, giữ trang cũ |
| Nhật ký thao tác (mục menu) | `/quan-tri/nhat-ky` (FR-46) | Chỉ dẫn link tới |

## Ai dùng
**[đề xuất]** Chỉ `ADMIN`, tại `/quan-tri/cai-dat`. Trong ảnh menu Cài đặt nằm ở phía phỏng vấn viên, nhưng ở đây có quyền mời người và đổi thời
hạn lưu dữ liệu. Phỏng vấn viên chỉ đọc mẫu phiếu chấm khi tạo buổi (giai đoạn 2); mục "Tài khoản" của họ giữ nguyên.

## Chỗ làm khác ảnh, kèm lý do
| Trong ảnh | Làm | Lý do |
|---|---|---|
| Kết nối Google Calendar, Outlook | Hiện thẻ "Sắp có", không có nút kết nối | Cần đăng ký ứng dụng với Google và Microsoft bằng tài khoản của bạn, và lưu khóa truy cập lịch. File `.ics` ở giai đoạn 2 đã thêm được lịch vào cả hai. Nếu cần thì làm spec riêng |
| Thời gian giữ **bản ghi video** 30/90/180 ngày | Thời gian giữ **hồ sơ ứng viên và phiếu chấm**: 30/90/180 ngày, mặc định 180 | Không có ghi hình; 180 là mức đã duyệt ở spec chính |
| Công tắc "Cho phép ứng viên yêu cầu xóa dữ liệu" | Luôn bật, chỉ hiện dòng giải thích | Quyền xóa thuộc về ứng viên theo Nghị định 13, không để tắt |
| "Mọi bản ghi tự động mã hóa" | Bỏ câu này, chỉ nêu việc tự xóa khi hết hạn | Hệ thống chưa mã hóa riêng từng bản ghi, không ghi điều chưa có |
| Logo PNG, SVG | Chỉ PNG, tối đa 2 MB | SVG chứa được mã chạy trong trình duyệt |
| Chọn múi giờ | Hiện cố định UTC+7 | Mọi ngày giờ trong hệ thống đang tính theo giờ Việt Nam |
| Mời với vai trò tùy chọn | Chỉ mời làm phỏng vấn viên | Không cấp quyền quản trị qua email |
| Email đầy đủ của thành viên, ảnh chân dung | Email che bớt, chữ cái đầu tên | Giống trang quản trị hiện có |
| Kéo thả tiêu chí | Nút lên/xuống | Dùng được bằng bàn phím và điện thoại, không cần thư viện mới |
| Menu đang chọn nền xanh | Nền vàng viền đậm | Quy tắc L3 |

## Frontend
| Đường dẫn | Nội dung |
|---|---|
| `/quan-tri/cai-dat` | Tổ chức (logo, tên, tên miền email, ngôn ngữ email mời), Lưu trữ dữ liệu, Tích hợp ("Sắp có") |
| `/quan-tri/cai-dat/thanh-vien` | Bảng: tên, vai trò, trạng thái, ngày tham gia; mời nhiều email; gửi lại, hủy lời mời, thu hồi |
| `/quan-tri/cai-dat/mau-scorecard` | Danh sách mẫu; sửa tên, tiêu chí, mô tả 4 mức, bắt buộc; thêm, nhân bản, đặt mặc định, xóa mẫu |
| `/tham-gia/[token]` | Trang nhận lời mời |

- Menu con 6 mục như ảnh; 390px đổi thành hàng cuộn ngang trong khung riêng. Vào từ `/quan-tri`, vì thanh dưới điện thoại đã đủ 5 mục.
- `/quan-tri/phong-van-vien` chuyển hướng sang trang Thành viên. Rời trang khi chưa lưu thì hỏi lại.

## Backend
### DB (migration mới, chỉ thêm)
- `workspace_settings`: đúng một dòng; tên, tên miền, ngôn ngữ (`vi`/`en`), số ngày lưu, logo (nhị phân), người sửa cuối.
- `member_invites`: email, băm token, hạn 7 ngày, người mời, lúc nhận, lúc hủy. Một lời mời đang chờ cho mỗi email.
- `users.interviewer_since`: ngày tham gia.
- `scorecard_templates`, `scorecard_criteria`: thứ tự, tên, bắt buộc, mô tả 4 mức. Đúng một mẫu mặc định.
  Migration thêm 3 mẫu: Backend chuẩn, Frontend, Thực tập sinh.
- Nhật ký thêm loại: sửa cài đặt, mời, hủy lời mời, sửa mẫu.

### API (`ADMIN`, trừ nơi ghi khác)
- `GET|PATCH /admin/workspace`, `PUT|DELETE /admin/workspace/logo`; công khai `GET /workspace/logo`.
- `GET /admin/members`; `POST /admin/members/invites` (tối đa 10 email); `POST …/:id/resend`; `DELETE …/:id`.
- `GET|POST /admin/scorecard-templates`; `PUT|DELETE …/:id`; `POST …/:id/duplicate|default`.
- `GET /member-invites/:token` (công khai, giới hạn tần suất); `POST …/accept` (đã đăng nhập).

### Quy tắc
- Nhận lời mời phải đăng nhập bằng **đúng email được mời** và đã xác minh; sai email → 403. Chưa có tài khoản thì đăng ký rồi mở lại link.
  Token dùng một lần. Cấp quyền và ghi nhật ký trong cùng transaction.
- Trang nhận lời mời nói rõ: trong lúc là phỏng vấn viên thì không luyện tập được.
- Có đặt tên miền thì chỉ mời được email thuộc tên miền đó. Mỗi email trả kết quả riêng: đã mời, đã là thành viên, sai tên miền.
- Tối đa 30 email mời mỗi giờ. Gửi lỗi thì lời mời vẫn còn, có nút gửi lại.
- Mẫu có 1–10 tiêu chí, ít nhất 1 bắt buộc, đủ mô tả 4 mức. Không xóa được mẫu mặc định.
- Tạo buổi (giai đoạn 2) thì **chép** mẫu vào buổi: sửa mẫu không làm đổi phiếu cũ. Thay `interviews.track_id` trong spec chính bằng mẫu này.
- Giảm số ngày lưu làm dữ liệu cũ bị xóa ở lần dọn kế tiếp: hộp xác nhận nêu rõ. Có tác dụng từ giai đoạn 2, khi có ứng viên.
- Logo kiểm bằng byte đầu file, trả về đúng `image/png` và `nosniff`.

## Tiêu chí nghiệm thu
- [ ] `JOB_SEEKER`, `INTERVIEWER` gọi các API quản trị trên → 403.
- [ ] Token sai, hết hạn, đã hủy, đã dùng → 404; sai email → 403; hai lần nhận cùng lúc chỉ cấp và ghi nhật ký một lần.
- [ ] Mời 3 email (1 đúng, 1 đã là thành viên, 1 sai tên miền) trả đúng 3 kết quả, chỉ gửi 1 email.
- [ ] File SVG đổi đuôi thành `.png` bị từ chối.
- [ ] Luôn có đúng một mẫu mặc định, kể cả hai yêu cầu đồng thời.
- [ ] Test cũ vẫn xanh; Playwright 1366 và 390px đặt cạnh ảnh Stitch, liệt kê khác biệt.

## Câu hỏi mở (duyệt không ghi gì thêm = theo đề xuất)
1. Ai được vào Cài đặt? Đề xuất: chỉ quản trị viên.
2. Google Calendar và Outlook? Đề xuất: để "Sắp có", dùng `.ics` trước.

## Khác với bản nháp khi làm
- `member_invites` không có cột "lúc nhận", "lúc hủy": nhận hoặc hủy thì xóa dòng, để không giữ email thừa. Nhật ký quản trị vẫn ghi.
- Lời mời hết hạn quá 30 ngày bị việc dọn dữ liệu xóa; người dùng xóa tài khoản thì lời mời của email đó cũng bị xóa.
- Mời lại email đang có lời mời chờ: trả kết quả "đã có lời mời", không gửi thêm email; muốn gửi thì bấm "Gửi lại".
- Tối đa 20 mẫu phiếu chấm.
- Sau khi xem ảnh lần hai (2026-12-29), trang Mẫu scorecard theo sát ảnh: danh sách mẫu bên trái, không có menu con, công tắc "Bắt buộc",
  ô mức có màu, kéo thả bằng chuột. Giữ nút mũi tên cho bàn phím và điện thoại. Chữ "Mẫu phiếu chấm" đổi thành "Mẫu scorecard".
- Trang Nhật ký thao tác nằm trong khung Cài đặt. Lọc theo người, xuất CSV: `specs/nhat-ky-loc-xuat/spec.md` (chờ duyệt).
