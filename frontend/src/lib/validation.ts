/** Kiểm tra form phía trình duyệt, khớp giới hạn của backend (backend/src/auth/auth.dto.ts). */
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateEmail(value: string): string | undefined {
  const v = value.trim();
  if (!v) return 'Vui lòng nhập email';
  if (!EMAIL_RE.test(v)) return 'Email không hợp lệ';
  return undefined;
}

export function validateName(value: string): string | undefined {
  const v = value.trim();
  if (!v) return 'Vui lòng nhập họ tên';
  if (v.length > 120) return 'Họ tên tối đa 120 ký tự';
  return undefined;
}

export function validateNewPassword(value: string): string | undefined {
  if (!value) return 'Vui lòng nhập mật khẩu';
  if (value.length < 8) return 'Mật khẩu tối thiểu 8 ký tự';
  if (value.length > 128) return 'Mật khẩu tối đa 128 ký tự';
  return undefined;
}

export function validatePasswordRequired(value: string): string | undefined {
  return value ? undefined : 'Vui lòng nhập mật khẩu';
}

/** 0: trống, 1: yếu, 2: trung bình, 3: mạnh (đủ 8 ký tự, có chữ hoa và số). */
export function passwordStrength(value: string): 0 | 1 | 2 | 3 {
  if (!value) return 0;
  const hasDigit = /\d/.test(value);
  const hasUpper = /[A-ZÀ-Ỹ]/.test(value);
  if (value.length >= 8 && hasDigit && hasUpper) return 3;
  if (value.length >= 8 && (hasDigit || hasUpper)) return 2;
  return 1;
}
