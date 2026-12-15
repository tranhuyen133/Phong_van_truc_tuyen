/** Giả lập mất/có mạng trong jsdom: đổi navigator.onLine rồi (tùy chọn) phát sự kiện offline/online. */
export function setOnline(online: boolean, dispatch = true) {
  Object.defineProperty(window.navigator, 'onLine', { configurable: true, get: () => online });
  if (dispatch) window.dispatchEvent(new Event(online ? 'online' : 'offline'));
}
