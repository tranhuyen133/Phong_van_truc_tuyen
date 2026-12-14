# Tài khoản: xác minh email, quên mật khẩu, xóa tài khoản (backend)
Trạng thái: **Đã duyệt** (2026-12-13; người dùng: "Duyệt, làm đi")

## Mục tiêu
Các màn tài khoản đã dựng (`specs/giao-dien-tai-khoan/`) nhưng bốn chức năng vẫn chạy bằng API giả (`notReady` trong
`frontend/src/lib/api.ts`): xác minh email, gửi lại email xác minh, quên/đặt lại mật khẩu, xóa tài khoản. Ô "đủ 16 tuổi" mới chỉ
kiểm tra trên trình duyệt. Đây là các yêu cầu **bắt buộc để ra mắt**:
- Chống một người tạo nhiều tài khoản để đốt trần chi phí AI (email phải thật).
- Người quên mật khẩu tự lấy lại được.
- Nghị định 13: xóa tài khoản và mọi dữ liệu.
- Chỉ phục vụ người từ 16 tuổi.

Trang chính sách dữ liệu vừa làm đã hứa "xóa tài khoản" và "lưu thời điểm xác nhận 16 tuổi"; spec này làm cho các câu đó thành thật.
Đáp ứng SRS v2 FR-01a, FR-01b, FR-22, NFR-15 và mục API 7.

## Phạm vi
Có:
- **16 tuổi (FR-01a):** `POST /auth/register` nhận `ageConfirmed: true` (bắt buộc; thiếu/false → 400), lưu `users.age_confirmed_at`.
  Frontend gửi trường này (bỏ chú thích "backend chưa nhận").
- **Xác minh email (FR-01b):** đăng ký xong gửi email có link `/xac-thuc-email?token=…` (hết hạn 24 giờ). `POST /auth/verify-email`
  đặt `users.email_verified_at`. `POST /auth/resend-verification` gửi lại. Chưa xác minh: đăng nhập **được**, xem trang được,
  nhưng **tạo buổi trả 403** với mã riêng `EMAIL_NOT_VERIFIED`. `GET /auth/me` trả thêm `emailVerified`.
- **Quên mật khẩu:** `POST /auth/forgot-password { email }` luôn trả 204 (không lộ email nào đã đăng ký); nếu email có tài khoản
  thì gửi link `/dat-lai-mat-khau?token=…` (hết hạn 1 giờ). `POST /auth/reset-password { token, password }` đổi mật khẩu.
- **Đặt lại mật khẩu làm mất hiệu lực mọi phiên đăng nhập cũ** (JWT phát trước lúc đổi bị từ chối).
- **Xóa tài khoản (FR-22):** `DELETE /me { password }`. Sai mật khẩu → 401. Đúng → xóa thật người dùng, buổi, lượt, nhận xét, token
  email; `ai_usage` giữ lại với `user_id = null`.
- **Token trong link:** ngẫu nhiên 32 byte, **chỉ lưu bản băm** (SHA-256), dùng một lần, có hạn. Bảng mới `email_tokens`.
- **Giới hạn tần suất (NFR-15):** đăng ký, đăng nhập, gửi lại xác minh, quên mật khẩu, đặt lại mật khẩu, xóa tài khoản →
  quá mức trả 429.
- **Gửi email:** lớp `MailService` riêng (giống `AiService`): bản thật: `nodemailer` qua SMTP; bản dev in link ra log, để chạy và test không
  cần tài khoản dịch vụ email. Nội dung email tiếng Việt, chữ thuần + HTML đơn giản.
- **Frontend:** thay 5 hàm `notReady` bằng lời gọi thật; tạo buổi gặp `EMAIL_NOT_VERIFIED` → hiện thông báo "Xác minh email để bắt đầu"
  + nút gửi lại (khác hộp đồng ý dữ liệu, cũng là 403); trang chủ hiện dải nhắc xác minh khi `emailVerified = false`.

Không:
- Đổi tên vai trò `CANDIDATE` → `JOB_SEEKER`, bỏ bảng hướng doanh nghiệp (spec dọn dẹp).
- Xác thực 2 lớp (giai đoạn sau), đăng nhập Google/GitHub (N3).
- Đổi email, đổi mật khẩu khi đang đăng nhập (chưa có màn; để sau).
- Email cảnh báo chi phí 80% cho quản trị (FR-23): dùng lại `MailService` nhưng làm ở spec dọn dẹp/job.
- Làm mới JWT (refresh token): giữ JWT 12 giờ như hiện tại.

## Luồng người dùng
1. Đăng ký (tích 16 tuổi) → `/xac-thuc-email` ("Kiểm tra hộp thư") → bấm link trong email → `/xac-thuc-email?token=…` → "Đã xác minh"
   → đăng nhập / vào trang chủ.
2. Không thấy email → "Gửi lại" (tối đa 1 lần mỗi 60 giây, 5 lần mỗi giờ). Link cũ vẫn dùng được tới khi hết hạn; dùng một link thì các
   link xác minh khác hết hiệu lực.
3. Đăng nhập khi chưa xác minh → vào được; trang chủ có dải nhắc; bấm "Bắt đầu buổi luyện" → thông báo cần xác minh, nút gửi lại.
4. Quên mật khẩu → nhập email → luôn thấy "Nếu email đã đăng ký, bạn sẽ nhận được link" → link → đặt mật khẩu mới → đăng nhập lại
   trên mọi thiết bị.
5. Trang Tài khoản → "Xóa tài khoản" → nhập mật khẩu → xóa → về trang giới thiệu, token bị xóa khỏi trình duyệt.

Trường hợp lỗi:
- Link sai, đã dùng, hết hạn → 400 với thông báo rõ; trang cho gửi lại link mới.
- Xác minh lại email đã xác minh → 200 (không báo lỗi).
- Gửi email thất bại (dịch vụ lỗi) → đăng ký vẫn thành công; người dùng bấm "Gửi lại" sau. Quên mật khẩu vẫn trả 204, ghi log lỗi
  (không ghi token).
- Xóa tài khoản đang có buổi chấm dở → xóa luôn, lời gọi AI đang chạy (nếu có) không ghi được vào buổi đã xóa, không lỗi 500.

## Dữ liệu
Migration mới (không sửa migration cũ):
- `users.age_confirmed_at` timestamptz null; `users.email_verified_at` timestamptz null;
  `users.password_changed_at` timestamptz null
- Người dùng có sẵn (seed, dữ liệu thử): migration đặt `email_verified_at = created_at` và `age_confirmed_at = created_at`
  để không bị khóa.
- Bảng `email_tokens`: `id`, `user_id` (xóa theo người dùng), `purpose` (`VERIFY_EMAIL | RESET_PASSWORD`), `token_hash` (duy nhất),
  `expires_at`, `used_at` null, `created_at`. Index `(user_id, purpose)`.
- Không lưu token gốc ở đâu (DB, log). Không log nội dung email.

## API
| Method | Đường dẫn | Quyền | Body | Kết quả | Lỗi |
|---|---|---|---|---|---|
| POST | `/auth/register` | @Public | + `ageConfirmed: true` | như cũ + gửi email xác minh | 400, 409, 429 |
| POST | `/auth/verify-email` | @Public | `{ token }` | `{ email }` | 400 |
| POST | `/auth/resend-verification` | @Public | `{ email }` | 204 (luôn, không lộ email) | 429 |
| POST | `/auth/forgot-password` | @Public | `{ email }` | 204 (luôn) | 429 |
| POST | `/auth/reset-password` | @Public | `{ token, password }` | 204 | 400, 429 |
| DELETE | `/me` | đăng nhập | `{ password }` | 204 | 401, 429 |
| GET | `/auth/me` | đăng nhập | | + `emailVerified` | 401 |
| POST | `/practice-sessions` | CANDIDATE | | | + 403 `EMAIL_NOT_VERIFIED` |

`resend-verification` nhận email thay vì JWT để dùng được cả ở trang "Kiểm tra hộp thư" ngay sau đăng ký (chưa đăng nhập).
Mật khẩu mới theo đúng quy tắc đăng ký (8–128 ký tự).

## Giới hạn
- Hạn mức gửi email: mỗi địa chỉ tối đa 1 email/60 giây và 5 email/giờ cho mỗi loại; vượt → 429 (hoặc 204 im lặng với
  quên mật khẩu để không lộ email).
- Đăng nhập: tối đa 10 lần sai/15 phút cho mỗi email + IP → 429.
- Một máy chủ (NFR-23): bộ đếm tần suất trong bộ nhớ là đủ; khởi động lại thì đếm lại từ đầu (chấp nhận được).
- Link trong email dùng `APP_URL` (biến môi trường), không lấy từ header của request (chống giả mạo Host).

## Tiêu chí nghiệm thu
- [x] Đăng ký thiếu `ageConfirmed` hoặc `false` → 400; có → lưu `age_confirmed_at`.
- [x] Đăng ký → `MailService` nhận đúng 1 email xác minh có link chứa token; DB chỉ có bản băm.
- [x] Token xác minh đúng → `email_verified_at` có giá trị; dùng lại → 400; quá 24 giờ → 400; token loại RESET dùng để xác minh → 400.
- [x] Chưa xác minh: đăng nhập 200, `GET /auth/me` có `emailVerified: false`, tạo buổi 403 `EMAIL_NOT_VERIFIED` (trước kiểm tra đồng ý dữ liệu).
- [x] Gửi lại xác minh: email lạ/đã xác minh → 204 không gửi gì; gửi 2 lần trong 60 giây → lần 2 bị chặn.
- [x] Quên mật khẩu: email có hay không đều 204 với cùng thời gian phản hồi gần nhau; chỉ email có tài khoản mới nhận thư.
- [x] Đặt lại mật khẩu: đăng nhập được bằng mật khẩu mới, không bằng mật khẩu cũ; token dùng lần hai → 400; JWT cũ → 401.
- [x] Xóa tài khoản: sai mật khẩu 401 và không xóa gì; đúng → người dùng, buổi, lượt, nhận xét, token biến mất; `ai_usage` còn,
  `user_id = null`; JWT cũ → 401; người dùng khác không đổi.
- [x] Vượt giới hạn tần suất → 429 ở từng route trong bảng.
- [x] Log không chứa token, mật khẩu, nội dung email.
- [x] Không có khóa dịch vụ email → bản dev in link ra log; e2e chạy được không cần mạng.
- [x] Frontend: 5 hàm `notReady` thành lời gọi thật (test bảng `api.spec.ts`); thông báo `EMAIL_NOT_VERIFIED` ở trang thiết lập;
  dải nhắc ở trang chủ; Playwright luồng đăng ký → xác minh → tạo buổi và xóa tài khoản ở 1366/390.

## Đã chốt (2026-12-13, người dùng chọn theo đề xuất)
1. Gửi email bằng `nodemailer` qua SMTP (biến `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM`); không có `SMTP_HOST`
   → bản dev in link ra log. Người dùng đồng ý thêm thư viện `nodemailer` (+ `@types/nodemailer`).
2. Giới hạn tần suất bằng `@nestjs/throttler` (đồng ý thêm thư viện), cộng bộ đếm theo email cho việc gửi thư.
3. Tài khoản có sẵn: migration đặt `email_verified_at` và `age_confirmed_at` = `created_at`.
4. Đặt lại mật khẩu → đăng xuất mọi nơi (`password_changed_at`; xóa tài khoản cũng làm JWT cũ thành 401 vì người dùng không còn).

## Hạn chế đã biết (ghi 2026-12-14)
- **Đăng xuất chỉ ở phía trình duyệt.** Nút "Đăng xuất" xóa token trong `localStorage`/`sessionStorage` rồi về `/dang-nhap`;
  server không biết. Token đã bị lộ (ví dụ bị chép ra ngoài) vẫn dùng được tới khi hết 12 giờ. Chấp nhận cho bản đầu
  (không làm refresh token, không sửa `frontend/src/lib/api.ts`, quyết định 2026-12-14). Cách khắc phục nhẹ nếu cần sau này:
  `POST /auth/logout` cập nhật một cột thời điểm trên `users` để guard từ chối token phát trước đó (cùng cơ chế `password_changed_at`).

## Đối chiếu yêu cầu SRS v2 với test (ghi 2026-12-14)
| Yêu cầu | Test (file › tên test) |
|---|---|
| FR-01 đăng ký, đăng nhập, argon2, không tự gán vai trò | `backend/test/auth.e2e-spec.ts` › POST /auth/register (tạo tài khoản…, 409, 400 email, 400 mật khẩu < 8 hoặc > 128, 400 họ tên trống hoặc > 120, 400 trường lạ); POST /auth/login (200, cùng lỗi 401); GET /auth/me |
| FR-01a đủ 16 tuổi | `backend/test/tai-khoan.e2e-spec.ts` › Đăng ký: 16 tuổi + gửi email xác minh |
| FR-01b xác minh email | `tai-khoan.e2e-spec.ts` › Chưa xác minh; POST /auth/verify-email; POST /auth/resend-verification; `frontend/e2e/tai-khoan.e2e.ts` › Đăng ký mới → … → trang chủ hết dải nhắc |
| Đặt lại mật khẩu = đăng xuất mọi nơi | `tai-khoan.e2e-spec.ts` › Quên / đặt lại mật khẩu; `backend/src/auth/roles.guard.spec.ts` › token phát trước lần đổi mật khẩu |
| FR-22 xóa tài khoản | `tai-khoan.e2e-spec.ts` › DELETE /me; `frontend/e2e/tai-khoan.e2e.ts` › Xóa tài khoản |
| NFR-15 giới hạn tần suất | `backend/test/gioi-han.e2e-spec.ts` (6 route `/auth/*` và `DELETE /me` → 429); `tai-khoan.e2e-spec.ts` › đăng nhập sai quá 10 lần; `backend/src/auth/login-attempts.spec.ts` |
| Đăng xuất phía trình duyệt | `frontend/src/features/tai-khoan/account-page.spec.tsx` (bấm "Đăng xuất" → xóa token, về `/dang-nhap`) |
