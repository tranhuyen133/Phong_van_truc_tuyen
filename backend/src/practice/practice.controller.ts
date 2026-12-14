import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import { CurrentUser, Roles } from '../auth/decorators.js';
import type { AuthUser } from '../auth/role.js';
import { AnswerDto, CreateSessionDto } from './practice.dto.js';
import {
  PracticeService,
  type FeedbackDto,
  type Quota,
  type SessionDetail,
  type SessionSummary,
} from './practice.service.js';

/** Buổi luyện của người tìm việc. Mọi truy vấn đều lọc theo người đang đăng nhập (buổi người khác → 404). */
@Roles('JOB_SEEKER')
@Controller()
export class PracticeController {
  constructor(private readonly practice: PracticeService) {}

  @Post('practice-sessions')
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateSessionDto): Promise<SessionDetail> {
    return this.practice.create(user.id, dto);
  }

  @Get('practice-sessions')
  list(@CurrentUser() user: AuthUser): Promise<SessionSummary[]> {
    return this.practice.list(user.id);
  }

  @Get('practice-sessions/:id')
  detail(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string): Promise<SessionDetail> {
    return this.practice.detail(user.id, id);
  }

  @Post('practice-sessions/:id/answers')
  @HttpCode(HttpStatus.OK)
  answer(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AnswerDto,
  ): Promise<SessionDetail> {
    return this.practice.answer(user.id, id, dto);
  }

  @Post('practice-sessions/:id/end')
  @HttpCode(HttpStatus.OK)
  end(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string): Promise<SessionDetail> {
    return this.practice.end(user.id, id);
  }

  @Get('practice-sessions/:id/feedback')
  feedback(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string): Promise<FeedbackDto> {
    return this.practice.feedback(user.id, id);
  }

  @Delete('practice-sessions/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string): Promise<void> {
    return this.practice.remove(user.id, id);
  }

  @Get('me/practice-quota')
  quota(@CurrentUser() user: AuthUser): Promise<Quota> {
    return this.practice.quota(user.id);
  }

  @Delete('me/practice-data')
  @HttpCode(HttpStatus.NO_CONTENT)
  removeAll(@CurrentUser() user: AuthUser): Promise<void> {
    return this.practice.removeAll(user.id);
  }
}
