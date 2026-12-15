# Kế hoạch: Sửa họ tên và đổi mật khẩu

Spec: `specs/ho-so-mat-khau/spec.md` (đã duyệt 2026-12-15). Mỗi task: test trước (đỏ) → code (xanh) → chạy toàn bộ test → commit → nhật ký.
Làm trên nhánh `feat/doi-mat-khau-ho-so` (worktree riêng `../interview-app-ho-so`, vì nhánh FR-07 đang được làm ở thư mục chính).

- [x] T1. Backend: `UpdateProfileDto`, `ChangePasswordDto`; `AuthService.updateProfile`, `AuthService.changePassword` (kiểm mật khẩu
      hiện tại, chặn trùng, ghi hash + `passwordChangedAt`, vô hiệu link đặt lại chưa dùng, ký token mới); `PATCH /me`,
      `POST /me/password` (ThrottlerGuard) trong `AccountController`. E2E mới `ho-so-mat-khau.e2e-spec.ts`, thêm ca 429 vào
      `gioi-han.e2e-spec.ts`.
- [x] T2. Frontend: `api.ts` gọi thật 2 hàm, bỏ `notReady`; `replaceToken` trong `session.ts`; mục Hồ sơ sửa được tên + "Lưu hồ sơ",
      tên ở khung ứng dụng đổi ngay; form đổi mật khẩu lưu token mới, 401 hiện dưới ô mật khẩu hiện tại. Unit + Playwright,
      ảnh 1366px và 390px so với màn 08.
