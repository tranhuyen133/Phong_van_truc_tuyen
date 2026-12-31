import { Body, Controller, Get, HttpCode, HttpStatus, Param, ParseUUIDPipe, Post, Put } from '@nestjs/common';
import { CurrentUser, Roles } from '../auth/decorators.js';
import type { AuthUser } from '../auth/role.js';
import { InterviewsService } from '../interviews/interviews.service.js';
import { QuestionContentDto } from '../question-admin/question-admin.dto.js';
import {
  QuestionAdminService,
  type AdminQuestionDetail,
  type AdminQuestionSummary,
  type VerifyOutcome,
} from '../question-admin/question-admin.service.js';

export interface InterviewerQuestionSummary extends AdminQuestionSummary {
  /** % buổi vòng code có lần nộp cuối qua mọi test; null khi chưa ai nộp. */
  correctRate: number | null;
}

/**
 * Spec khong-gian-phong-van-vien, giai đoạn 1: phỏng vấn viên xem và soạn đề. Không bật/tắt và không sửa đề đang bật,
 * vì người tìm việc đang luyện bằng đề đó.
 */
@Roles('INTERVIEWER')
@Controller('interviewer/questions')
export class InterviewerQuestionsController {
  constructor(
    private readonly questions: QuestionAdminService,
    private readonly interviews: InterviewsService,
  ) {}

  @Get()
  async list(): Promise<InterviewerQuestionSummary[]> {
    const [items, rates, uses] = await Promise.all([this.questions.list({}), this.questions.correctRates(), this.interviews.questionUses()]);
    // "Số lần dùng" ở trang này = buổi luyện + buổi phỏng vấn.
    return items.map((q) => ({ ...q, sessionCount: q.sessionCount + (uses.get(q.id) ?? 0), correctRate: rates.get(q.id) ?? null }));
  }

  @Get(':id')
  detail(@Param('id', ParseUUIDPipe) id: string): Promise<AdminQuestionDetail> {
    return this.questions.detail(id);
  }

  @Post()
  create(@CurrentUser() user: AuthUser, @Body() dto: QuestionContentDto): Promise<AdminQuestionDetail> {
    return this.questions.create(user.id, dto);
  }

  @Put(':id')
  replace(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() dto: QuestionContentDto): Promise<AdminQuestionDetail> {
    return this.questions.replace(user.id, id, dto, { allowActive: false });
  }

  @Post(':id/verify')
  @HttpCode(HttpStatus.OK)
  verify(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string): Promise<VerifyOutcome> {
    return this.questions.verify(user.id, id);
  }
}
