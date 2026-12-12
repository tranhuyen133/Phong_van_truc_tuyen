# Kế hoạch: Tài khoản (backend)

Spec: `specs/tai-khoan/spec.md` (đã duyệt 2026-12-13). Mỗi task: test trước (đỏ) → code (xanh) → chạy toàn bộ test → commit → nhật ký.

- [x] T1. Backend: migration (`age_confirmed_at`, `email_verified_at`, `password_changed_at`, bảng `email_tokens`, đánh dấu tài khoản cũ);
      `MailService` (SMTP qua nodemailer / bản dev in log / hộp thư giả cho test); `EmailTokenService` (băm SHA-256, một lần, hết hạn,
      đếm tần suất theo email); route verify/resend/forgot/reset, `DELETE /me`; guard từ chối JWT cũ hơn `password_changed_at`
      hoặc người dùng đã xóa; tạo buổi 403 `EMAIL_NOT_VERIFIED`; `@nestjs/throttler` cho đăng nhập/đăng ký/xóa. Unit + e2e.
      E2E có sẵn (luyện tập, tiến bộ): người dùng tạo qua đăng ký giờ phải gửi `ageConfirmed` và xác minh email (yêu cầu mới).
- [ ] T2. Frontend: 5 hàm thật trong `api.ts`, `ageConfirmed` khi đăng ký, `emailVerified` ở `/auth/me`, thông báo
      `EMAIL_NOT_VERIFIED` ở trang thiết lập, dải nhắc ở trang chủ, xóa tài khoản về trang giới thiệu. Unit + Playwright.
