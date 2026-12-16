import { NotificationsService } from './notifications.service.js';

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
