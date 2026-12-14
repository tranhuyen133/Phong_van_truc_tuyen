import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Alert } from './alert';

describe('Alert', () => {
  it('loại lỗi dùng role="alert" để trình đọc màn hình đọc ngay', () => {
    render(<Alert tone="error">Email hoặc mật khẩu không đúng</Alert>);
    expect(screen.getByRole('alert')).toHaveTextContent('Email hoặc mật khẩu không đúng');
  });

  it('loại thông tin/thành công dùng role="status"', () => {
    render(<Alert tone="success">Đã gửi email</Alert>);
    expect(screen.getByRole('status')).toHaveTextContent('Đã gửi email');
  });
});
