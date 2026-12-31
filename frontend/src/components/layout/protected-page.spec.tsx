import { render } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { authApi } from '@/lib/api';
import { saveToken } from '@/lib/session';
import { resetNavigation, router } from '@/test/mocks';
import { ProtectedPage } from './protected-page';

vi.mock('next/navigation', async () => {
  const m = await import('@/test/mocks');
  return { useRouter: () => m.router, usePathname: () => '/trang-chu' };
});

const admin = { id: '9', email: 'admin@demo.vn', name: 'Quản trị', role: 'ADMIN' as const, emailVerified: true };
const seeker = { ...admin, id: '1', role: 'JOB_SEEKER' as const };

beforeEach(() => {
  resetNavigation();
  vi.restoreAllMocks();
  localStorage.clear();
});

describe('ProtectedPage: đúng vai trò mới xem được (spec quan-tri-chi-phi)', () => {
  it('ADMIN mở trang người tìm việc → về /quan-tri', async () => {
    saveToken('tok');
    vi.spyOn(authApi, 'me').mockResolvedValue(admin);
    render(<ProtectedPage>{() => 'noi dung'}</ProtectedPage>);
    await vi.waitFor(() => expect(router.replace).toHaveBeenCalledWith('/quan-tri'));
  });

  it('người tìm việc mở trang quản trị → về /trang-chu', async () => {
    saveToken('tok');
    vi.spyOn(authApi, 'me').mockResolvedValue(seeker);
    render(<ProtectedPage role="ADMIN">{() => 'noi dung'}</ProtectedPage>);
    await vi.waitFor(() => expect(router.replace).toHaveBeenCalledWith('/trang-chu'));
  });

  it('đúng vai trò: không chuyển trang', async () => {
    saveToken('tok');
    vi.spyOn(authApi, 'me').mockResolvedValue(admin);
    const { findByText } = render(<ProtectedPage role="ADMIN">{() => 'noi dung'}</ProtectedPage>);
    await findByText('noi dung');
    expect(router.replace).not.toHaveBeenCalled();
  });
});

describe('ProtectedPage: trang dùng chung cho vài vai trò (/thong-bao)', () => {
  const READERS = ['JOB_SEEKER' as const, 'INTERVIEWER' as const];
  it('vai trò trong danh sách thì vào, ngoài danh sách thì về trang chính của mình', async () => {
    saveToken('tok');
    const me = vi.spyOn(authApi, 'me').mockResolvedValue({ ...admin, role: 'INTERVIEWER' });
    const a = render(<ProtectedPage role={READERS}>{() => 'thong bao'}</ProtectedPage>);
    await a.findByText('thong bao');
    expect(router.replace).not.toHaveBeenCalled();
    a.unmount();
    me.mockResolvedValue(admin);
    render(<ProtectedPage role={READERS}>{() => 'thong bao'}</ProtectedPage>);
    await vi.waitFor(() => expect(router.replace).toHaveBeenCalledWith('/quan-tri'));
  });
});

describe('ProtectedPage: quản trị viên bắt buộc bật 2FA (FR-37, D6)', () => {
  it('ADMIN chưa bật 2FA → chuyển tới /tai-khoan/2fa, không hiện nội dung', async () => {
    saveToken('tok');
    vi.spyOn(authApi, 'me').mockResolvedValue({ ...admin, twoFactorEnabled: false });
    const { queryByText } = render(<ProtectedPage role="ADMIN">{() => 'noi dung'}</ProtectedPage>);
    await vi.waitFor(() => expect(router.replace).toHaveBeenCalledWith('/tai-khoan/2fa'));
    expect(queryByText('noi dung')).toBeNull();
  });

  it('ADMIN đã bật 2FA → vào bình thường; người tìm việc chưa bật cũng vào bình thường', async () => {
    saveToken('tok');
    vi.spyOn(authApi, 'me').mockResolvedValue({ ...admin, twoFactorEnabled: true });
    const a = render(<ProtectedPage role="ADMIN">{() => 'trang quan tri'}</ProtectedPage>);
    await a.findByText('trang quan tri');
    a.unmount();
    vi.spyOn(authApi, 'me').mockResolvedValue({ ...seeker, twoFactorEnabled: false });
    const b = render(<ProtectedPage>{() => 'trang chu'}</ProtectedPage>);
    await b.findByText('trang chu');
    expect(router.replace).not.toHaveBeenCalled();
  });

  it('role="ANY": mọi vai trò đều vào, kể cả ADMIN chưa bật 2FA (trang bật 2FA dùng cách này)', async () => {
    saveToken('tok');
    vi.spyOn(authApi, 'me').mockResolvedValue({ ...admin, twoFactorEnabled: false });
    const { findByText } = render(<ProtectedPage role="ANY">{() => 'bat 2fa'}</ProtectedPage>);
    await findByText('bat 2fa');
    expect(router.replace).not.toHaveBeenCalled();
  });
});
