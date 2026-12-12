import { redirect } from 'next/navigation';

/** Chưa có trang giới thiệu cho bản đầu: vào thẳng đăng nhập (spec Q3). Đã đăng nhập thì trang đăng nhập tự chuyển tiếp. */
export default function Home() {
  redirect('/dang-nhap');
}
