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
