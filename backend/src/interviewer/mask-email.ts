/** Che email cho trang quản trị (NFR-14): 'lan.moi@devmail.vn' → 'la***@devmail.vn'; phần trước @ quá ngắn thì chỉ còn 1 ký tự. */
export function maskEmail(email: string): string {
  const at = email.lastIndexOf('@');
  if (at < 1) return '***';
  return `${email.slice(0, at > 3 ? 2 : 1)}***${email.slice(at)}`;
}
