import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, authApi } from '@/lib/api';
import { ForgotPasswordForm } from './forgot-password-form';

beforeEach(() => {
  vi.restoreAllMocks();
});

describe('ForgotPasswordForm', () => {
  it('email sai: báo lỗi, không gọi API', async () => {
    const forgot = vi.spyOn(authApi, 'forgotPassword');
    render(<ForgotPasswordForm />);
    await userEvent.type(screen.getByLabelText('Email'), 'abc');
    await userEvent.click(screen.getByRole('button', { name: 'Gửi link đặt lại' }));
    expect(screen.getByLabelText('Email')).toHaveAccessibleDescription('Email không hợp lệ');
    expect(forgot).not.toHaveBeenCalled();
  });

  it('gửi được: hiện thẻ "Đã gửi hướng dẫn", không tiết lộ email có tồn tại hay không', async () => {
    vi.spyOn(authApi, 'forgotPassword').mockResolvedValue(undefined);
    render(<ForgotPasswordForm />);
    await userEvent.type(screen.getByLabelText('Email'), 'lan@devmail.vn');
    await userEvent.click(screen.getByRole('button', { name: 'Gửi link đặt lại' }));

    expect(await screen.findByRole('heading', { name: 'Đã gửi hướng dẫn đặt lại' })).toBeInTheDocument();
    expect(screen.getByText(/Nếu email tồn tại/)).toBeInTheDocument();
  });

  it('backend chưa có API: hiện câu báo đang hoàn thiện', async () => {
    vi.spyOn(authApi, 'forgotPassword').mockRejectedValue(new ApiError(501, ['Tính năng này đang được hoàn thiện.']));
    render(<ForgotPasswordForm />);
    await userEvent.type(screen.getByLabelText('Email'), 'lan@devmail.vn');
    await userEvent.click(screen.getByRole('button', { name: 'Gửi link đặt lại' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Tính năng này đang được hoàn thiện.');
  });
});
