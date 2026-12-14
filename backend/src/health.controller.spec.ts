import { HttpException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import { HealthController } from './health.controller.js';
import type { PrismaService } from './prisma/prisma.service.js';

// Spec don-dep-huong-cu T10 (tiêu chí 40, 41): /health không lộ số người dùng; DB lỗi → 503, không trả lỗi gốc.
function dung(queryRaw: () => Promise<unknown>) {
  const count = vi.fn().mockResolvedValue(4);
  const prisma = { $queryRaw: vi.fn(queryRaw), user: { count } } as unknown as PrismaService;
  return { controller: new HealthController(prisma), count };
}

describe('HealthController', () => {
  it('40. DB trả lời: body đúng { status: ok, db: connected }, không đếm người dùng', async () => {
    const { controller, count } = dung(() => Promise.resolve([{ '?column?': 1 }]));
    await expect(controller.check()).resolves.toEqual({ status: 'ok', db: 'connected' });
    expect(count).not.toHaveBeenCalled();
  });

  it('41. SELECT 1 lỗi: 503 "DB không kết nối được", không chứa thông báo lỗi gốc', async () => {
    const { controller } = dung(() =>
      Promise.reject(new Error("Can't reach database server at db-bi-mat:5432 postgres://u:matkhau@h/db")),
    );
    const err = await controller.check().then(
      () => null,
      (e: unknown) => e,
    );
    expect(err).toBeInstanceOf(HttpException);
    const http = err as HttpException;
    expect(http.getStatus()).toBe(503);
    expect(http.getResponse()).toEqual({ statusCode: 503, message: 'DB không kết nối được' });
    expect(JSON.stringify(http.getResponse())).not.toContain('db-bi-mat');
  });
});
