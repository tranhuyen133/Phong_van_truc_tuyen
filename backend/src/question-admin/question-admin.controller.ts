import { Body, Controller, Get, HttpCode, HttpStatus, Param, ParseUUIDPipe, Patch, Post, Put, Query } from '@nestjs/common';
import { CurrentUser, Roles } from '../auth/decorators.js';
import type { AuthUser } from '../auth/role.js';
import { QuestionActiveDto, QuestionContentDto, QuestionListQueryDto } from './question-admin.dto.js';
import {
  QuestionAdminService,
  type AdminQuestionDetail,
  type AdminQuestionSummary,
  type VerifyOutcome,
} from './question-admin.service.js';

/** FR-45 (specs/de-vong-code): chỉ ADMIN. Không có xóa hẳn: chỉ tắt. */
@Roles('ADMIN')
@Controller('admin/questions')
export class QuestionAdminController {
  constructor(private readonly questions: QuestionAdminService) {}

  @Get()
  list(@Query() q: QuestionListQueryDto): Promise<AdminQuestionSummary[]> {
    return this.questions.list(q);
  }

  @Get(':id')
  detail(@Param('id', ParseUUIDPipe) id: string): Promise<AdminQuestionDetail> {
    return this.questions.detail(id);
  }

  @Post()
  create(@CurrentUser() admin: AuthUser, @Body() dto: QuestionContentDto): Promise<AdminQuestionDetail> {
    return this.questions.create(admin.id, dto);
  }

  @Put(':id')
  replace(
    @CurrentUser() admin: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: QuestionContentDto,
  ): Promise<AdminQuestionDetail> {
    return this.questions.replace(admin.id, id, dto);
  }

  @Patch(':id/active')
  setActive(
    @CurrentUser() admin: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: QuestionActiveDto,
  ): Promise<AdminQuestionDetail> {
    return this.questions.setActive(admin.id, id, dto.active);
  }

  @Post(':id/verify')
  @HttpCode(HttpStatus.OK)
  verify(@CurrentUser() admin: AuthUser, @Param('id', ParseUUIDPipe) id: string): Promise<VerifyOutcome> {
    return this.questions.verify(admin.id, id);
  }
}
