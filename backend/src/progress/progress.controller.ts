import { Controller, Get, Query } from '@nestjs/common';
import { CurrentUser, Roles } from '../auth/decorators.js';
import type { AuthUser } from '../auth/role.js';
import { ProgressQueryDto } from './progress.dto.js';
import { ProgressService, type ActivityDto, type ProgressDto } from './progress.service.js';

/** Tiến bộ của người tìm việc: chỉ đọc dữ liệu của chính mình (lọc theo JWT). */
@Roles('JOB_SEEKER')
@Controller('progress')
export class ProgressController {
  constructor(private readonly progress: ProgressService) {}

  @Get()
  get(@CurrentUser() user: AuthUser, @Query() q: ProgressQueryDto): Promise<ProgressDto> {
    return this.progress.progress(user.id, q.trackId, q.limit, q.mode);
  }

  @Get('activity')
  activity(@CurrentUser() user: AuthUser): Promise<ActivityDto> {
    return this.progress.activity(user.id);
  }
}
