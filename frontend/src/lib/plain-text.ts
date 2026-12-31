/** Bỏ dấu và hoa thường để tìm "tong hai" ra "Tổng hai số". */
export function plain(s: string): string {
  return s
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[đĐ]/g, 'd')
    .toLowerCase();
}
