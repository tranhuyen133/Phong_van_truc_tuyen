-- Spec don-dep-huong-cu, M1: vai trò lưu trên users.role (chỉ thêm, không xóa dữ liệu).

-- CreateEnum
CREATE TYPE "UserRole" AS ENUM ('JOB_SEEKER', 'ADMIN');

-- AlterTable
ALTER TABLE "users" ADD COLUMN     "role" "UserRole" NOT NULL DEFAULT 'JOB_SEEKER';

-- Chép dữ liệu (thêm tay): ai có membership ADMIN ở bất kỳ tổ chức nào thành ADMIN; còn lại (kể cả INTERVIEWER) giữ mặc định JOB_SEEKER.
-- DB trống (CI, máy mới): memberships chưa có dòng nên không đổi gì; seed tự đặt role cho admin@demo.vn.
UPDATE "users" SET "role" = 'ADMIN'
WHERE "id" IN (SELECT "user_id" FROM "memberships" WHERE "role" = 'ADMIN');
