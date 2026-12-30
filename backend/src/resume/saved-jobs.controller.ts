import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, ParseUUIDPipe, Patch, Post } from '@nestjs/common';
import { CurrentUser, Roles } from '../auth/decorators.js';
import type { AuthUser } from '../auth/role.js';
import { SaveJobDto } from './saved-job.dto.js';
import { SavedJobsService, type SavedJobView } from './saved-jobs.service.js';

/** Spec cv-day-du: JD đã lưu, dùng lại khi góp ý CV, viết thư và tạo buổi luyện. */
@Roles('JOB_SEEKER')
@Controller('saved-jobs')
export class SavedJobsController {
  constructor(private readonly jobs: SavedJobsService) {}

  @Get()
  list(@CurrentUser() user: AuthUser): Promise<SavedJobView[]> {
    return this.jobs.list(user.id);
  }

  /** Quá 10 mục → 409. */
  @Post()
  create(@CurrentUser() user: AuthUser, @Body() dto: SaveJobDto): Promise<SavedJobView> {
    return this.jobs.create(user.id, dto);
  }

  @Patch(':id')
  update(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() dto: SaveJobDto): Promise<SavedJobView> {
    return this.jobs.update(user.id, id, dto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string): Promise<void> {
    return this.jobs.remove(user.id, id);
  }
}
