import { act, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { setOnline } from '@/test/mang';
import { useOnline } from './use-online';

function Probe() {
  return <p>{useOnline() ? 'có mạng' : 'mất mạng'}</p>;
}

afterEach(() => setOnline(true, false));

describe('useOnline (FR-44)', () => {
  it('đọc trạng thái ban đầu từ navigator.onLine', () => {
    setOnline(false, false);
    render(<Probe />);
    expect(screen.getByText('mất mạng')).toBeInTheDocument();
  });

  it('đổi theo sự kiện offline / online', () => {
    render(<Probe />);
    expect(screen.getByText('có mạng')).toBeInTheDocument();
    act(() => setOnline(false));
    expect(screen.getByText('mất mạng')).toBeInTheDocument();
    act(() => setOnline(true));
    expect(screen.getByText('có mạng')).toBeInTheDocument();
  });
});
