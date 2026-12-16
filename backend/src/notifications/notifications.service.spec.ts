import { notifyMany, NotificationsService } from './notifications.service.js';

describe('NotificationsService.notify', () => {
  it('ghi bằng createMany skipDuplicates (gọi lại không nhân đôi), dùng transaction nếu được truyền', async () => {
    const prisma = { notification: { createMany: vi.fn().mockResolvedValue({ count: 1 }) } };
    const tx = { notification: { createMany: vi.fn().mockResolvedValue({ count: 0 }) } };
    const svc = new NotificationsService(prisma as never);
    await svc.notify('u1', 'FEEDBACK_READY', 's1');
    await svc.notify('u1', 'FEEDBACK_READY', 's1', tx as never);
    const arg = { data: [{ userId: 'u1', type: 'FEEDBACK_READY', targetId: 's1' }], skipDuplicates: true };
    expect(prisma.notification.createMany).toHaveBeenCalledWith(arg);
    expect(tx.notification.createMany).toHaveBeenCalledWith(arg);
  });
});

describe('notifyMany (FR-43: job hằng ngày, có thể chạy cùng lúc người dùng xóa tài khoản)', () => {
  const fk = Object.assign(new Error('Foreign key constraint violated'), { code: 'P2003' });
  const rows = [
    { userId: 'u1', type: 'PRO_EXPIRED' as const, targetId: 'a' },
    { userId: 'da-xoa', type: 'PRO_EXPIRED' as const, targetId: 'b' },
  ];

  it('bình thường: một lệnh createMany skipDuplicates; danh sách rỗng thì không gọi', async () => {
    const createMany = vi.fn().mockResolvedValue({ count: 2 });
    await notifyMany({ notification: { createMany } } as never, []);
    expect(createMany).not.toHaveBeenCalled();
    await notifyMany({ notification: { createMany } } as never, rows);
    expect(createMany).toHaveBeenCalledWith({ data: rows, skipDuplicates: true });
  });

  it('có người vừa xóa tài khoản (P2003): ghi lại từng dòng, bỏ qua dòng lỗi khóa ngoại, không ném lỗi', async () => {
    const createMany = vi.fn(async ({ data }: { data: typeof rows }) => {
      if (data.some((r) => r.userId === 'da-xoa')) throw fk;
      return { count: data.length };
    });
    await expect(notifyMany({ notification: { createMany } } as never, rows)).resolves.toBe(1);
    expect(createMany).toHaveBeenCalledWith({ data: [rows[0]], skipDuplicates: true });
  });

  it('lỗi khác thì ném ra', async () => {
    const createMany = vi.fn().mockRejectedValue(new Error('mất kết nối'));
    await expect(notifyMany({ notification: { createMany } } as never, rows)).rejects.toThrow('mất kết nối');
  });
});
