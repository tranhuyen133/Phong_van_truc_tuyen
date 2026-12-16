# FR-37 Xác thực 2 lớp bằng ứng dụng xác thực (màn 6, 7)

Trạng thái: **Đã duyệt** qua `docs/srs-v2-bo-sung.md` FR-37, D5, D6, D7 (người dùng: "Duyệt theo đề xuất", 2026-12-16;
thư viện `qrcode` đã duyệt). Spec chỉ cụ thể hóa. Chỗ mình tự chốt ghi **[mình chốt]**.

## Mục tiêu
Lộ mật khẩu chưa đủ để vào tài khoản: cần thêm mã 6 số từ ứng dụng trên điện thoại (Google Authenticator, Authy,
1Password). Người tìm việc tự chọn bật; quản trị viên bắt buộc bật.

## Khái niệm
- **TOTP** (RFC 6238): máy chủ và điện thoại cùng giữ một khóa bí mật. Mỗi 30 giây, cả hai tính ra cùng một mã 6 số từ
  khóa đó và giờ hiện tại. Mã tự viết bằng `node:crypto` (HMAC-SHA1, khóa 20 byte, base32), test bằng vector chuẩn của RFC.
- **Vé chờ 2FA**: JWT riêng, hạn 5 phút, chỉ dùng để gửi mã. Không dùng được như token đăng nhập.

## DB (migration mới `..._xac_thuc_2_lop`)
- `users`:
  - `totp_secret_enc` TEXT NULL: khóa TOTP đã mã hóa AES-256-GCM (`iv.tag.ciphertext`, base64url).
  - `totp_enabled_at` TIMESTAMP NULL: khác NULL là đã bật. Có khóa mà NULL là đang bật dở (chưa xác nhận).
  - `totp_last_step` INTEGER NULL: chu kỳ 30 giây của mã dùng gần nhất, để chặn dùng lại mã **[mình chốt]**.
- Bảng mới `totp_backup_codes`: `id` uuid, `user_id` FK → users ON DELETE CASCADE, `code_hash` varchar(64) (SHA-256 hex),
  `used_at` NULL, `created_at`. Chỉ mục `(user_id)`.
  - Mã dự phòng ngẫu nhiên 40 bit nên băm SHA-256 là đủ (không cần argon2 như mật khẩu) **[mình chốt]**.

## Khóa mã hóa `TOTP_ENC_KEY` (D7)
- Giá trị: 32 byte ngẫu nhiên viết dạng base64 (`openssl rand -base64 32`). Thêm vào `.env.example` (để trống).
- Production: bắt buộc (thêm vào `REQUIRED_IN_PRODUCTION`); sai định dạng thì không khởi động.
- Dev/test để trống: dùng khóa cố định chỉ dành cho dev và cảnh báo khi khởi động **[mình chốt]**, để `.env` hiện tại của
  bạn không phải sửa. Đặt sai định dạng thì báo lỗi ở mọi môi trường.

## Backend
- `GET /auth/me` và kết quả đăng nhập: `user.twoFactorEnabled` (boolean).
- `POST /me/2fa/setup` (đăng nhập): tạo khóa mới, lưu đã mã hóa với `totp_enabled_at = NULL`, trả `{ secret, otpauthUrl }`.
  - Đã bật rồi → 409. Gọi lại khi đang bật dở → thay khóa cũ.
  - Đây là lần duy nhất khóa được trả ra API.
- `POST /me/2fa/enable` `{ code }`: đúng mã của khóa đang bật dở → đặt `totp_enabled_at`, tạo 10 mã dự phòng, trả
  `{ backupCodes: string[] }` (dạng `XXXX-XXXX`, bảng chữ không có 0/O/1/I).
  - Mã sai → 400, 2FA vẫn tắt. Chưa gọi setup → 400. Đã bật → 409.
- `POST /me/2fa/disable` `{ password, code }`: đúng mật khẩu **và** đúng mã (6 số hoặc mã dự phòng) → xóa khóa, `totp_*`,
  mọi mã dự phòng. Sai một trong hai → 401. Chưa bật → 400.
- `POST /auth/login`: khi đã bật 2FA và đúng mật khẩu, trả `{ twoFactorRequired: true, ticket, email }`, **không** có
  `accessToken`.
  - Vé: JWT ký bằng khóa khác khóa đăng nhập (dẫn ra từ `JWT_SECRET`) và mang `purpose: '2fa'`; RolesGuard từ chối.
- `POST /auth/login/2fa` `{ ticket, code? , backupCode? }` (công khai, có ThrottlerGuard): đúng → `{ accessToken, user }`.
  - Vé hết hạn, sai chữ ký, hoặc phát trước lần đổi mật khẩu → 401.
  - Sai mã → 401. Sai 5 lần trong 15 phút theo **tài khoản** → 429 tới hết 15 phút **[mình chốt]**: ThrottlerGuard có sẵn
    chỉ đếm theo IP, kẻ dò đổi IP thì lọt; đếm theo tài khoản dùng lại `LoginAttempts` (thêm tham số số lần).
  - Mã 6 số nhận lệch ±1 chu kỳ. Mã có chu kỳ ≤ `totp_last_step` → 401 (không dùng lại được).
  - Mã dự phòng: không phân biệt hoa thường, bỏ khoảng trắng và gạch; đã dùng → 401.
- Không ghi khóa, mã, vé vào log. Đặt lại mật khẩu qua email không đụng tới 2FA.

## Frontend
- `lib/api.ts`: `PublicUser.twoFactorEnabled?`, `LoginResult = AuthResult | TwoFactorChallenge`, `twoFactorApi`.
- Đăng nhập (`login-form.tsx`): nhận `twoFactorRequired` thì chuyển sang bước 2 **ngay trong form** **[mình chốt]**
  (Stitch dùng trang `/dang-nhap/2fa`; giữ vé trong bộ nhớ trang thì tải lại trang là phải nhập lại mật khẩu, vé không nằm
  trong URL hay storage).
  - Bước 2 (màn 7): biểu tượng khiên, "Nhập mã xác thực 2 lớp", email, ô mã 6 số (`inputMode=numeric`,
    `autocomplete=one-time-code`), dòng "Mã hiện tại đổi sau N giây", nút "Xác nhận", link "Dùng mã dự phòng" (đổi sang ô
    nhập mã dự phòng và ngược lại), "Quay lại đăng nhập".
  - Một ô nhập thay cho 6 ô rời của Stitch **[mình chốt]**: dán mã được, trình đọc màn hình đọc đúng.
- Trang Tài khoản: thêm mục "Xác thực 2 lớp" (cả hai vai trò).
  - Chưa bật: mô tả và nút "Bật xác thực 2 lớp" → `/tai-khoan/2fa`.
  - Đã bật: trạng thái "Đang bật" và form tắt (mật khẩu + mã).
- Trang `/tai-khoan/2fa` (màn 6), 3 thẻ theo thứ tự, trên điện thoại xếp dọc:
  1. Quét mã QR (thư viện `qrcode`, vẽ ở trình duyệt) và khóa nhập tay chia nhóm 4 ký tự.
  2. Nhập mã 6 số, "Xác nhận mã".
  3. Sau khi xác nhận: 10 mã dự phòng, "Sao chép", "Tải xuống" (file .txt), nút "Xong" về trang Tài khoản. Hiện một lần.
  - Đã bật rồi thì trang báo "Xác thực 2 lớp đang bật" và link về Tài khoản.
- Quản trị viên bắt buộc (D6): `ProtectedPage` vai trò ADMIN thấy `twoFactorEnabled === false` thì chuyển tới
  `/tai-khoan/2fa`. Trang này có dòng nhắc "Tài khoản quản trị phải bật xác thực 2 lớp".

## Tiêu chí nghiệm thu
- [ ] TOTP đúng vector RFC 6238 (SHA-1) và nhận lệch ±1 chu kỳ, không nhận ±2.
- [ ] Mã hóa rồi giải mã ra đúng khóa; đổi một byte thì giải mã lỗi; khóa sai định dạng bị từ chối.
- [ ] Bật 2FA: mã sai → 400, vẫn tắt; mã đúng → bật, trả 10 mã dự phòng; gọi setup lần nữa → 409.
- [ ] Sau khi bật, không API nào trả khóa; `GET /auth/me` có `twoFactorEnabled: true`.
- [ ] Đăng nhập khi đã bật: đúng mật khẩu → chỉ có vé, không có `accessToken`; vé dùng làm Bearer → 401.
- [ ] Mã đúng → JWT dùng được; mã sai → 401; sai 5 lần → 429 kể cả khi sau đó nhập đúng.
- [ ] Mã vừa dùng không dùng lại được; mã dự phòng dùng một lần, lần hai → 401.
- [ ] Vé hết hạn (quá 5 phút) → 401; đổi mật khẩu sau khi phát vé → vé hết hiệu lực.
- [ ] Tắt 2FA cần đúng mật khẩu và đúng mã; xong thì đăng nhập lại chỉ cần mật khẩu.
- [ ] Đặt lại mật khẩu qua email không tắt 2FA. Xóa tài khoản xóa cả mã dự phòng.
- [ ] Production thiếu hoặc sai `TOTP_ENC_KEY` → không khởi động.
- [ ] Giao diện: đăng nhập 2 bước, dùng mã dự phòng, bật 2FA 3 bước, tắt 2FA, quản trị viên chưa bật bị chuyển trang.
      Playwright chụp 1366px và 390px.

## Ngoài phạm vi
- Tạo lại bộ mã dự phòng khi còn bật (muốn có bộ mới: tắt rồi bật lại).
- "Ghi nhớ thiết bị này 30 ngày", 2FA qua email/SMS, khóa bảo mật phần cứng.
- Chặn API quản trị ở backend khi admin chưa bật 2FA (D6 chỉ nói chuyển trang; khi đã bật thì đăng nhập đã cần mã).
