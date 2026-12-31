/** Bỏ dấu tiếng Việt và viết thường, để tìm "nguyen lan" ra "Nguyễn Lan". */
export function plain(s: string): string {
  return s
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[đĐ]/g, 'd')
    .toLowerCase();
}
