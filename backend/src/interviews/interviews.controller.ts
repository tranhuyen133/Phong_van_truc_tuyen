import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, ParseUUIDPipe, Patch, Post, Query } from '@nestjs/common';
import { CurrentUser, Roles } from '../auth/decorators.js';
import type { AuthUser } from '../auth/role.js';
import { CandidatesService } from './candidates.service.js';
import { CandidateQueryDto, CreateCandidateDto, CreateInterviewDto, InterviewQueryDto, UpdateCandidateDto } from './interviews.dto.js';
import { InterviewsService } from './interviews.service.js';

/** Spec khong-gian-phong-van-vien, giai đoạn 2. Một nhóm dùng chung: mọi phỏng vấn viên thấy mọi ứng viên và buổi. */
@Roles('INTERVIEWER')
@Controller('interviewer')
export class InterviewsController {
  constructor(
    private readonly interviews: InterviewsService,
    private readonly candidates: CandidatesService,
  ) {}

  @Get('colleagues')
  colleagues(@CurrentUser() user: AuthUser) {
    return this.interviews.colleagues(user.id);
  }

  @Get('scorecard-templates')
  templates() {
    return this.interviews.templates();
  }

  @Get('candidates')
  listCandidates(@Query() q: CandidateQueryDto) {
    return this.candidates.list(q);
  }

  @Post('candidates')
  createCandidate(@CurrentUser() user: AuthUser, @Body() dto: CreateCandidateDto) {
    return this.candidates.create(user.id, dto);
  }

  @Patch('candidates/:id')
  updateCandidate(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateCandidateDto) {
    return this.candidates.update(id, dto);
  }

  @Delete('candidates/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  removeCandidate(@Param('id', ParseUUIDPipe) id: string): Promise<void> {
    return this.candidates.remove(id);
  }

  @Get('interviews')
  list(@Query() q: InterviewQueryDto) {
    return this.interviews.list(q);
  }

  @Post('interviews')
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateInterviewDto) {
    return this.interviews.create(user.id, dto);
  }

  @Get('interviews/:id')
  detail(@Param('id', ParseUUIDPipe) id: string) {
    return this.interviews.detail(id);
  }

  @Post('interviews/:id/resend-invite')
  @HttpCode(HttpStatus.OK)
  resend(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.interviews.resend(user.id, id);
  }
}
