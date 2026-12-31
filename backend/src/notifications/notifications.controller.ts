import { BadRequestException, Controller, Get, HttpCode, HttpStatus, Param, ParseUUIDPipe, Post, Query } from '@nestjs/common';
import { CurrentUser, Roles } from '../auth/decorators.js';
import type { AuthUser } from '../auth/role.js';
import { NotificationsService, type NotificationDto } from './notifications.service.js';

/** FR-43: thông báo của người đang đăng nhập, gồm người tìm việc và phỏng vấn viên (của người khác → 404). Không realtime: frontend hỏi lại mỗi 60 giây. */
@Roles('JOB_SEEKER', 'INTERVIEWER')
@Controller('notifications')
export class NotificationsController {
  constructor(private readonly notifications: NotificationsService) {}

  @Get()
  list(
    @CurrentUser() user: AuthUser,
    @Query('filter') filter: string | undefined,
  ): Promise<{ items: NotificationDto[]; unreadCount: number }> {
    if (filter !== undefined && filter !== 'all' && filter !== 'unread') {
      throw new BadRequestException('Bộ lọc chỉ có all hoặc unread');
    }
    return this.notifications.list(user, filter === 'unread');
  }

  @Get('unread-count')
  async unreadCount(@CurrentUser() user: AuthUser): Promise<{ count: number }> {
    return { count: await this.notifications.unreadCount(user) };
  }

  @Post('read-all')
  @HttpCode(HttpStatus.OK)
  async readAll(@CurrentUser() user: AuthUser): Promise<{ count: number }> {
    return { count: await this.notifications.markAllRead(user) };
  }

  @Post(':id/read')
  @HttpCode(HttpStatus.NO_CONTENT)
  read(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string): Promise<void> {
    return this.notifications.markRead(user, id);
  }
}
