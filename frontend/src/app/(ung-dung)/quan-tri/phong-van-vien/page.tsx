import { redirect } from 'next/navigation';

/** Đường dẫn cũ (giai đoạn 1): nay là Cài đặt › Thành viên. */
export default function Page() {
  redirect('/quan-tri/cai-dat/thanh-vien');
}
