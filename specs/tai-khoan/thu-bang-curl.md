# Tự thử API tài khoản bằng curl

Đã chạy thử toàn bộ ngày 2026-12-14. Cần: hạ tầng đang chạy, DB đã migrate, backend chạy bằng `pnpm dev:be` (cổng 4000).
Không đặt `SMTP_HOST` thì email không được gửi thật mà in ra log của backend (cửa sổ đang chạy `pnpm dev:be`).

```bash
API=http://localhost:4000
EMAIL="thu-$(date +%s)@test.vn"     # email mới mỗi lần chạy
PW='Matkhau@123'
```

## 1. Đăng ký (201)
```bash
curl -s -X POST $API/auth/register -H 'Content-Type: application/json' \
  -d "{\"email\":\"$EMAIL\",\"name\":\"Người Thử\",\"password\":\"$PW\",\"ageConfirmed\":true}"
```
Trả `accessToken` và `user` có `"emailVerified":false`.

## 2. Lỗi kiểm tra bằng tiếng Việt (400)
```bash
curl -s -X POST $API/auth/register -H 'Content-Type: application/json' -d '{"email":"sai","name":"","password":"abc"}'
```
Mong đợi: `["Email không hợp lệ","Tên không được để trống","Mật khẩu tối thiểu 8 ký tự","Bạn cần xác nhận đã đủ 16 tuổi"]`.
Đăng ký lại cùng `$EMAIL` → 409 "Email đã được sử dụng".

## 3. Xác minh email (200)
Trong log backend tìm dòng có `xac-thuc-email?token=...`, chép phần sau `token=`:
```bash
VT='dán-token-vào-đây'
curl -s -X POST $API/auth/verify-email -H 'Content-Type: application/json' -d "{\"token\":\"$VT\"}"
```
Trả `{"email":"..."}`. Gửi lại đúng lệnh đó → 400 (token chỉ dùng một lần).

## 4. Đăng nhập (200) và lấy token
```bash
TOKEN=$(curl -s -X POST $API/auth/login -H 'Content-Type: application/json' \
  -d "{\"email\":\"$EMAIL\",\"password\":\"$PW\"}" | python3 -c 'import sys,json;print(json.load(sys.stdin)["accessToken"])')
echo $TOKEN
```
Sai mật khẩu và email không tồn tại trả **cùng** một lỗi 401 "Email hoặc mật khẩu không đúng".

## 5. Xem tài khoản hiện tại
```bash
curl -s $API/auth/me -H "Authorization: Bearer $TOKEN"   # 200, "emailVerified":true
curl -s $API/auth/me                                      # 401 "Chưa đăng nhập"
```

## 6. Xóa tài khoản
```bash
# Sai mật khẩu → 401, không xóa gì
curl -s -o /dev/null -w '%{http_code}\n' -X DELETE $API/me -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' -d '{"password":"sai"}'
# Đúng mật khẩu → 204
curl -s -o /dev/null -w '%{http_code}\n' -X DELETE $API/me -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' -d "{\"password\":\"$PW\"}"
# Token cũ không còn dùng được → 401 "Tài khoản không còn tồn tại"
curl -s $API/auth/me -H "Authorization: Bearer $TOKEN"
```

## 7. Giới hạn tần suất (429)
```bash
for i in $(seq 1 22); do
  curl -s -o /dev/null -w '%{http_code} ' -X POST $API/auth/login -H 'Content-Type: application/json' \
    -d '{"email":"khong-co@test.vn","password":"sai12345"}'
done; echo
```
Mong đợi: 10 lần `401`, từ lần thứ 11 là `429` (sai quá 10 lần/15 phút cho cùng email). Quá `AUTH_RATE_LIMIT`
(mặc định 20) request/15 phút từ cùng IP → 429 "Bạn thao tác quá nhiều lần. Thử lại sau ít phút.".
Bộ đếm nằm trong bộ nhớ: khởi động lại backend thì đếm lại từ đầu.

## Đăng xuất
Không có API đăng xuất (xem "Hạn chế đã biết" trong `spec.md`). Phía trình duyệt, nút "Đăng xuất" chỉ xóa token đã lưu.
