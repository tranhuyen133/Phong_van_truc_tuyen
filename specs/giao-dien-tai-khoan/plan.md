# Plan: giao-dien-tai-khoan

Spec: `specs/giao-dien-tai-khoan/spec.md` (Nháp; người dùng cho bỏ qua bước duyệt lần này, mọi điểm lệch D1–D31 chọn theo SRS/khuyến nghị).

Lệch spec đã biết:
- Đăng ký chưa gửi `ageConfirmed` (spec yêu cầu gửi): backend đang `forbidNonWhitelisted`, gửi sẽ bị 400. Ô 16 tuổi chỉ kiểm tra ở frontend tới khi backend làm FR-01a.
- Proxy `/api` bằng `rewrites` trong `next.config.ts` (Q8); token ở `localStorage`/`sessionStorage` (Q10); icon tải font Material Symbols từ Google (Q12).
- Sau đăng nhập đi `/tai-khoan` (`TRANG_SAU_DANG_NHAP`, Q3) vì `/trang-chu` chưa có.

## Task

- [x] T1. Nền: token trong `globals.css`, font, rewrite `/api`; `ui/` Button, TextField, PasswordField, Checkbox, Alert, Icon; `lib/api.ts`, `lib/session.ts`, `lib/validation.ts`; cài Vitest + Testing Library + jsdom.
- [x] T2. Đăng nhập + Đăng ký: `Logo`, `Card`, `PasswordStrength`, `AuthSplitLayout`; `safeNext`, `TRANG_SAU_DANG_NHAP`; `LoginForm`, `RegisterForm`; route `/dang-nhap`, `/dang-ky`; `/` chuyển về `/dang-nhap`.
- [x] T3. Xác thực email, Quên mật khẩu, Đặt lại mật khẩu: `AuthStatusLayout`, `StatusIcon`, `Badge`; 3 route.
- [x] T4. Tài khoản: `AppShell` (thanh bên, thanh trên, thanh dưới mobile), `Dialog`, chặn trang cần đăng nhập; route `/tai-khoan`.
- [x] T5. Test quét (chỉ token, chỉ `api.ts` gọi `fetch`); Playwright chụp 1366px và 390px, so với Stitch, ghi khác biệt.
- [ ] T6. Tài liệu: cập nhật `docs/he-thong-thiet-ke.md` theo bộ ảnh/HTML mới trong `docs/thiet-ke/<nhom>/`, xóa 14 ảnh cũ (đã được đồng ý).
