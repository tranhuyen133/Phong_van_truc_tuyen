/** Chuyển sang trang ngoài (trang thanh toán payOS). Tách riêng để test thay được (jsdom không điều hướng thật). */
export function goToExternal(url: string): void {
  window.location.assign(url);
}
