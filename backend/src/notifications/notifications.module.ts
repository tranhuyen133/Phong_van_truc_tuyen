import { Module } from '@nestjs/common';
import { NotificationsController } from './notifications.controller.js';
import { NotificationsService } from './notifications.service.js';

/** FR-43: thông báo trong ứng dụng. Module tạo sự kiện (luyện tập, gói, job xóa) import module này để gọi notify(). */
@Module({
  controllers: [NotificationsController],
  providers: [NotificationsService],
  exports: [NotificationsService],
})
export class NotificationsModule {}
