import { vi } from 'vitest';

/** Router giả cho next/navigation trong test. */
export const router = {
  push: vi.fn(),
  replace: vi.fn(),
  back: vi.fn(),
  refresh: vi.fn(),
  prefetch: vi.fn(),
};

export let searchParams = new URLSearchParams();

export let params: Record<string, string> = {};

export function setParams(next: Record<string, string>) {
  params = next;
}

export function setSearchParams(query: string) {
  searchParams = new URLSearchParams(query);
}

export function resetNavigation() {
  Object.values(router).forEach((fn) => fn.mockReset());
  searchParams = new URLSearchParams();
  params = {};
}
