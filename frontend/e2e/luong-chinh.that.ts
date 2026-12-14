import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { expect, test } from '@playwright/test';

/**
 * Luồng chính (FR-19) trên trình duyệt thật với backend THẬT + Postgres (playwright.that.config.ts), AI giả của backend.
 * Mỗi lần chạy tạo một người dùng mới (tiền tố that-e2e-) nên không đụng hạn mức 3 buổi/ngày của tài khoản khác,
 * và tự xóa tài khoản qua giao diện ở cuối. Nếu test dừng giữa chừng, afterAll xóa người dùng that-e2e- còn sót.
 *
 * Bước duy nhất không qua giao diện: đánh dấu email đã xác minh bằng SQL (link xác minh chỉ nằm trong email,
 * backend test không gửi email thật). Chạy bằng Prisma CLI của backend (không thêm thư viện).
 */

const THU_MUC_BACKEND = path.resolve(__dirname, '..', '..', 'backend');
const PASSWORD = 'Matkhau123';
const email = `that-e2e-${Date.now()}@test.vn`;

/** Chạy SQL trên DB của backend (DATABASE_URL từ môi trường hoặc backend/.env qua prisma.config.ts). Chỉ dùng chuỗi do test tự sinh. */
function sql(query: string): void {
  execFileSync('pnpm', ['exec', 'prisma', 'db', 'execute', '--stdin', '--schema', 'prisma/schema.prisma'], {
    cwd: THU_MUC_BACKEND,
    input: query,
    stdio: ['pipe', 'ignore', 'pipe'],
  });
}

test.afterAll(() => {
  sql(`DELETE FROM users WHERE email LIKE 'that-e2e-%@test.vn';`);
});

test('Luồng chính với backend thật: đăng ký → xác minh → thiết lập → đồng ý → trả lời → kết thúc → nhận xét → danh sách → xóa tài khoản', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));

  // Đăng ký
  await page.goto('/dang-ky');
  await page.getByLabel('Họ tên').fill('Kiểm Thử');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Mật khẩu', { exact: true }).fill(PASSWORD);
  await page.getByRole('checkbox', { name: /đủ 16 tuổi/ }).check();
  await page.getByRole('button', { name: 'Tạo tài khoản' }).click();
  await expect(page).toHaveURL(/\/xac-thuc-email\?email=/);

  // Xác minh email (thay cho bấm link trong hộp thư)
  sql(`UPDATE users SET email_verified_at = now() WHERE email = '${email}';`);

  // Trang chủ
  await page.goto('/trang-chu');
  await expect(page.getByRole('heading', { name: /Chào/ })).toBeVisible();
  await expect(page.getByText('Còn 3/3 buổi hôm nay')).toBeVisible();
  await expect(page.getByRole('region', { name: 'Xác minh email' })).toHaveCount(0);

  // Thiết lập + đồng ý dữ liệu
  await page.getByRole('link', { name: 'Bắt đầu buổi luyện mới' }).click();
  await expect(page).toHaveURL(/\/luyen-tap\/thiet-lap$/);
  await page.getByRole('radio', { name: /Fresher/ }).check();
  await page.getByRole('radio', { name: '3 câu' }).check();
  await page.getByRole('button', { name: 'Bắt đầu buổi luyện' }).click();
  const consent = page.getByRole('dialog', { name: 'Đồng ý xử lý dữ liệu' });
  await expect(consent).toContainText('180 ngày');
  await consent.getByRole('button', { name: 'Đồng ý và bắt đầu' }).click();

  // Phòng luyện: câu đầu, hỏi tiếp khi trả lời ngắn, sang câu 2 khi trả lời đủ
  await expect(page).toHaveURL(/\/luyen-tap\/[0-9a-f-]{36}$/);
  await expect(page.getByText('Câu 1/3')).toBeVisible();
  await expect(page.getByText(/Chào bạn, mình bắt đầu nhé/)).toBeVisible();
  const box = page.getByLabel('Câu trả lời của bạn');
  await box.fill('Mình làm phần backend.');
  await page.getByRole('button', { name: 'Gửi' }).click();
  await expect(page.getByText('Hỏi tiếp', { exact: true })).toBeVisible();
  await box.fill(
    'Mình làm API đặt hàng bằng NestJS, thêm Redis cache cho danh sách sản phẩm nên thời gian phản hồi giảm từ 800ms xuống 120ms.',
  );
  await page.getByRole('button', { name: 'Gửi' }).click();
  await expect(page.getByText('Câu 2/3')).toBeVisible();

  // Kết thúc sớm → nhận xét
  await page.getByRole('button', { name: 'Kết thúc buổi' }).click();
  await page.getByRole('button', { name: 'Kết thúc và chấm điểm' }).click();
  await expect(page).toHaveURL(/\/luyen-tap\/[0-9a-f-]{36}\/nhan-xet$/);
  await expect(page.getByRole('article')).toHaveCount(4);
  await expect(page.getByRole('list', { name: 'Việc cần cải thiện' }).getByRole('listitem')).toHaveCount(3);

  // Danh sách buổi, trang chủ trừ hạn mức
  await page.getByRole('link', { name: 'Về danh sách buổi' }).click();
  await expect(page).toHaveURL(/\/luyen-tap$/);
  await expect(page.getByText('Đã chấm')).toBeVisible();
  await page.goto('/trang-chu');
  await expect(page.getByText('Còn 2/3 buổi hôm nay')).toBeVisible();

  // Xóa tài khoản (FR-22) → đăng xuất; đăng nhập lại thất bại
  await page.goto('/tai-khoan');
  await page.getByRole('button', { name: 'Xóa tài khoản' }).click();
  const dialog = page.getByRole('dialog', { name: 'Xóa tài khoản?' });
  await dialog.getByLabel('Nhập mật khẩu để xác nhận').fill(PASSWORD);
  await dialog.getByRole('button', { name: 'Xóa vĩnh viễn' }).click();
  await expect(page).toHaveURL(/\/$/);
  await page.goto('/dang-nhap');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Mật khẩu', { exact: true }).fill(PASSWORD);
  await page.getByRole('button', { name: 'Đăng nhập' }).click();
  await expect(page.getByRole('alert')).toBeVisible();
  await expect(page).toHaveURL(/\/dang-nhap/);

  expect(errors, 'trang không có lỗi JavaScript').toEqual([]);
});
