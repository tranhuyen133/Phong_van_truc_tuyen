import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import { CurrentUser, Roles } from '../auth/decorators.js';
import type { AuthUser } from '../auth/role.js';
import { GrantInterviewerDto } from './interviewer-admin.dto.js';
import { InterviewerAdminService, type InterviewerDto } from './interviewer-admin.service.js';

/** Spec khong-gian-phong-van-vien, giai đoạn 1: chỉ ADMIN cấp và thu hồi vai trò phỏng vấn viên. */
@Roles('ADMIN')
@Controller('admin/interviewers')
export class InterviewerAdminController {
  constructor(private readonly interviewers: InterviewerAdminService) {}

  @Get()
  list(): Promise<InterviewerDto[]> {
    return this.interviewers.list();
  }

  @Post()
  grant(@CurrentUser() admin: AuthUser, @Body() dto: GrantInterviewerDto): Promise<InterviewerDto> {
    return this.interviewers.grant(admin.id, dto.email);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  revoke(@CurrentUser() admin: AuthUser, @Param('id', ParseUUIDPipe) id: string): Promise<void> {
    return this.interviewers.revoke(admin.id, id);
  }
}
