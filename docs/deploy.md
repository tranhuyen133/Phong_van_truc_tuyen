# Hướng dẫn deploy

Tài liệu đang viết dần; hiện chưa có máy chủ production. Mục nào có thì ghi ở đây.

## Biến môi trường
Khi `NODE_ENV=production`, backend kiểm tra các biến bắt buộc lúc khởi động và dừng nếu thiếu hoặc sai
(xem `.env.example` và `specs/kiem-tra-bien-moi-truong/spec.md`). Phải đặt đúng `NODE_ENV=production`.

## Cấp quyền quản trị (ADMIN)
Không có API nào đổi vai trò; đăng ký công khai luôn là `JOB_SEEKER`. Cấp `ADMIN` bằng SQL tay trên DB
(spec `specs/don-dep-huong-cu/spec.md`, mục "Bảo mật và Nghị định 13"):

```sql
UPDATE "users" SET "role" = 'ADMIN' WHERE "email" = '<email>';
```

Kiểm lại:

```sql
SELECT "email", "role" FROM "users" WHERE "role" = 'ADMIN';
```

- Có hiệu lực ngay ở request kế tiếp, không cần đăng nhập lại: vai trò đọc từ DB ở mỗi request, không nằm trong token.
- Thu hồi: `UPDATE "users" SET "role" = 'JOB_SEEKER' WHERE "email" = '<email>';` (cũng có hiệu lực ngay).
- Tài khoản `ADMIN` không tự xóa được qua `DELETE /me` (403), để hệ thống không mất quản trị viên. Muốn xóa thì chuyển quyền cho
  tài khoản khác trước, rồi thu hồi `ADMIN` của tài khoản này.
