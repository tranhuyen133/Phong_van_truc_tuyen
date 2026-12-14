/**
 * Tên sản phẩm hiển thị: nguồn duy nhất cho logo, tiêu đề tab, chân trang, ảnh chia sẻ (thay cho tên cũ thời hướng doanh nghiệp).
 * Muốn đổi tên chỉ sửa ở đây.
 */
export const TEN_SAN_PHAM = 'Luyện phỏng vấn với AI';

/**
 * Tiêu đề tab cho root layout (`metadata.title`): trang con chỉ ghi phần riêng ("Đăng nhập"),
 * Next ghép thành "Đăng nhập — Luyện phỏng vấn với AI". Trang không đặt title thì dùng `default`.
 */
export const tieuDeTrang = {
  default: TEN_SAN_PHAM,
  template: `%s — ${TEN_SAN_PHAM}`,
} as const;
