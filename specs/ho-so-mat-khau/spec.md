# Sửa họ tên và đổi mật khẩu khi đang đăng nhập
Trạng thái: **Đã duyệt** (2026-12-15; người dùng: "Duyệt, làm đi"; 2 câu hỏi mở theo đề xuất)

Nguồn: màn 08 "Tài khoản của tôi" (`docs/thiet-ke/danh-sach.md`); `specs/giao-dien-tai-khoan/spec.md` D23, D24, API `POST /me/password`
(đánh dấu "Thiếu"); `specs/tai-khoan/spec.md` mục Không ("Đổi email, đổi mật khẩu khi đang đăng nhập… để sau").
Trang `/tai-khoan` đã có form đổi mật khẩu nhưng `authApi.changePassword` và `authApi.updateProfile` vẫn là `notReady`.

## Mục tiêu
Người dùng đang đăng nhập tự sửa họ tên của mình và đổi mật khẩu mà không phải đi đường "Quên mật khẩu".
Đổi mật khẩu đăng xuất mọi thiết bị khác (đề phòng mật khẩu cũ đã lộ), nhưng máy đang dùng vẫn ở lại.

## Phạm vi
Có:
- `PATCH /me { name }`: sửa họ tên.
- `POST /me/password { currentPassword, newPassword }`: đổi mật khẩu, trả token mới cho máy đang dùng.
- Trang `/tai-khoan`: ô Họ tên sửa được + nút "Lưu hồ sơ"; form đổi mật khẩu gọi API thật.

Không:
- Đổi email (cần xác minh email mới; để sau).
- Ảnh đại diện, số điện thoại, chức danh (màn Stitch có; Nghị định 13: chỉ thu dữ liệu cần thiết; D23 đã bỏ).
- Email báo "mật khẩu vừa được đổi" (xem Câu hỏi mở 1).
- Danh sách phiên đăng nhập, đăng xuất từng thiết bị.

## Đã chốt (2026-12-15)
- Đổi mật khẩu thì **đăng xuất mọi nơi khác**: token cũ hết hiệu lực; máy đang dùng nhận token mới nên không bị văng ra.
- Chỉ làm phần này trong đợt "giao diện chức năng" (không làm trang quản trị FR-20, FR-21).

## Backend
Cả hai route cần đăng nhập, mọi vai trò (như `DELETE /me`), nằm trong `AccountController` (`@Controller('me')`).

| Method | Route | Body | Thành công | Lỗi |
|---|---|---|---|---|
| PATCH | `/me` | `{ name }` | 200 `PublicUser` (tên mới) | 400 tên rỗng/quá 120 ký tự/trường lạ; 401 |
| POST | `/me/password` | `{ currentPassword, newPassword }` | 200 `{ accessToken }` | 400 mật khẩu mới < 8 hoặc > 128 ký tự, trùng mật khẩu hiện tại, trường lạ; 401 sai mật khẩu hiện tại hoặc chưa đăng nhập; 429 |

- **Tên**: cùng luật với đăng ký (`RegisterDto.name`): cắt khoảng trắng hai đầu, 1–120 ký tự.
- **Đổi mật khẩu**, theo thứ tự:
  1. Kiểm mật khẩu hiện tại bằng `verifyPassword` (hash hỏng → coi như sai, không 500). Sai → 401 "Mật khẩu hiện tại không đúng"
     (cùng kiểu với `DELETE /me`).
  2. Mật khẩu mới giống mật khẩu hiện tại → 400 "Mật khẩu mới phải khác mật khẩu hiện tại".
  3. Một transaction: ghi `passwordHash` mới, `passwordChangedAt = now`; đánh dấu đã dùng mọi token `RESET_PASSWORD` chưa dùng của
     người này (link đặt lại gửi trước đó không còn đổi được mật khẩu).
  4. Ký token mới **sau** khi ghi `passwordChangedAt` và trả về. Guard đã có (`assertSessionAlive`) từ chối token có
     `iat < floor(passwordChangedAt / 1000)`, nên mọi token cũ bị từ chối, token mới thì không.
- **Chống dò mật khẩu hiện tại** (ai cầm được token bị lộ có thể thử): `ThrottlerGuard` như các route tài khoản khác
  (`AUTH_RATE_LIMIT`, cửa sổ 15 phút).
- Log không ghi mật khẩu (NFR-22).

## Frontend
- `src/lib/api.ts`:
  - `changePassword(token, input)` → `POST /me/password`, trả `{ accessToken }`.
  - `updateProfile(token, input)` → `PATCH /me`, trả `PublicUser`.
  - Danh sách `notReady` còn 0 hàm (xóa luôn hàm `notReady` nếu không còn ai dùng).
- `src/lib/session.ts`: thêm `replaceToken(token)`: thay token nhưng giữ nguyên nơi lưu cũ (đang "ghi nhớ" thì vẫn localStorage,
  không thì sessionStorage).
- `/tai-khoan`, mục **Hồ sơ** (theo màn 08, đã lược theo D23):
  - Ô "Họ tên" sửa được; Email chỉ đọc như hiện tại.
  - Nút "Lưu hồ sơ" (khóa khi tên chưa đổi hoặc đang gửi). Kiểm tra phía client bằng `validateName` có sẵn.
  - Thành công → thông báo "Đã lưu hồ sơ."; tên ở khung ứng dụng (thanh bên, góc trên) đổi ngay, không cần tải lại trang.
  - Lỗi → `Alert` lỗi trong mục Hồ sơ.
- `/tai-khoan`, mục **Đổi mật khẩu** (form đã có):
  - Thành công → `replaceToken(accessToken)`, xóa 3 ô, thông báo "Đã cập nhật mật khẩu. Các thiết bị khác đã được đăng xuất."
  - 401 sai mật khẩu hiện tại → lỗi hiện dưới ô "Mật khẩu hiện tại" (không đăng xuất người dùng).
  - 400 → thông báo từ máy chủ trong `Alert`; 429 → "Bạn thử quá nhiều lần. Đợi 15 phút rồi thử lại."
- Chỉ dùng component `ui/` và design tokens. Chụp Playwright 1366px và 390px, đặt cạnh ảnh Stitch màn 08, liệt kê khác biệt.

## Giới hạn
- Token mới và token cũ ký trong **cùng một giây** với lúc đổi mật khẩu đều qua guard (JWT `iat` tính bằng giây). Token cũ
  phải được phát đúng trong giây đó mới lọt, nên chấp nhận.
- Không có xác nhận qua email cho việc đổi tên hay đổi mật khẩu.

## Tiêu chí nghiệm thu
Backend (e2e trừ khi ghi khác):
- [ ] `PATCH /me { name: "  Lan  " }` → 200, `name = "Lan"`; `GET /auth/me` trả tên mới.
- [ ] `PATCH /me` với tên rỗng, tên 121 ký tự, hoặc thêm trường `email` → 400; tên trong DB không đổi.
- [ ] `PATCH /me`, `POST /me/password` không có token → 401.
- [ ] Đổi mật khẩu đúng → 200 `{ accessToken }`; đăng nhập bằng mật khẩu mới được, mật khẩu cũ 401.
- [ ] Sau khi đổi: token cũ gọi `GET /auth/me` → 401; token mới → 200.
- [ ] Sai mật khẩu hiện tại → 401; mật khẩu trong DB không đổi; token cũ vẫn dùng được.
- [ ] Mật khẩu mới 7 ký tự, 129 ký tự, hoặc giống mật khẩu hiện tại → 400; mật khẩu không đổi.
- [ ] Link đặt lại mật khẩu xin trước khi đổi → `POST /auth/reset-password` trả 400 sau khi đổi.
- [ ] Gọi `POST /me/password` quá `AUTH_RATE_LIMIT` lần trong 15 phút → 429 (test trong `gioi-han.e2e-spec.ts`).
- [ ] Người dùng có hash hỏng gọi đổi mật khẩu → 401, không 500 (e2e: tạo người dùng thẳng bằng Prisma, chưa có file unit cho
      `AuthService`).

Frontend (unit, Testing Library):
- [ ] Sửa tên rồi bấm "Lưu hồ sơ" → gọi `PATCH /me` đúng body; thấy "Đã lưu hồ sơ."; tên ở khung ứng dụng đổi.
- [ ] Tên rỗng → lỗi dưới ô, không gọi API; tên không đổi → nút khóa.
- [ ] Đổi mật khẩu thành công → `replaceToken` được gọi với token mới, giữ nơi lưu cũ; 3 ô trống; thấy thông báo.
- [ ] 401 → lỗi dưới ô "Mật khẩu hiện tại", người dùng vẫn ở trang, token không bị xóa.
- [ ] `api.spec.ts`: hai hàm gọi đúng method, đường dẫn, body; không còn hàm `notReady`.

Playwright (API giả bằng `page.route`):
- [ ] Sửa tên → thấy tên mới ở khung ứng dụng.
- [ ] Đổi mật khẩu → thông báo thành công; tải lại trang vẫn đăng nhập (token mới đã lưu).
- [ ] Ảnh 1366px và 390px của `/tai-khoan`, so với màn 08.

## Câu hỏi mở (đã chốt theo đề xuất, 2026-12-15)
1. Có gửi email "Mật khẩu của bạn vừa được đổi" không? Đề xuất: **chưa làm** ở đợt này. Có ích khi tài khoản bị chiếm, nhưng thêm
   một loại thư và thêm test; ghi vào lộ trình "trước khi ra mắt" để quyết sau.
2. Sai mật khẩu hiện tại trả 401 (giống `DELETE /me`) hay 400? Đề xuất: **401** cho thống nhất; frontend phân biệt bằng việc lỗi
   đến từ chính form này (không xóa token như 401 ở các trang khác).
