import {
  Body,
  Controller,
  Delete,
  Get,
  Headers,
  HttpCode,
  HttpStatus,
  Logger,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Res,
} from '@nestjs/common';
import type { Response } from 'express';
import { CurrentUser, Roles } from '../auth/decorators.js';
import type { AuthUser } from '../auth/role.js';
import { AnswerDto, CreateSessionDto } from './practice.dto.js';
import { abortOnClose, writeTurnStream } from './sse.js';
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
  private readonly log = new Logger(PracticeController.name);

  constructor(private readonly practice: PracticeService) {}

  /** `?opening=later` (FR-07): không gọi AI, phòng luyện gọi `/opening`. TAM-FR07: xóa ở PR C — tham số và luồng cũ. */
  @Post('practice-sessions')
  create(
    @CurrentUser() user: AuthUser,
    @Body() dto: CreateSessionDto,
    @Query('opening') opening?: string,
  ): Promise<SessionDetail> {
    return this.practice.create(user.id, dto, { deferOpening: opening === 'later' });
  }

  /**
   * FR-07 spec Q2, Q3: stream câu hỏi đầu (SSE trên POST, nên ghi thẳng vào response). Lỗi trước stream (404, 409, 503)
   * ném từ service, exception filter trả JSON như mọi route khác.
   */
  @Post('practice-sessions/:id/opening')
  async opening(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Res() res: Response,
  ): Promise<void> {
    const receivedAt = Date.now();
    const signal = abortOnClose(res);
    const turn = await this.practice.openingStream(user.id, id, { signal, receivedAt });
    await writeTurnStream(res, turn, this.log);
  }

  @Get('practice-sessions')
  list(@CurrentUser() user: AuthUser): Promise<SessionSummary[]> {
    return this.practice.list(user.id);
  }

  @Get('practice-sessions/:id')
  detail(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string): Promise<SessionDetail> {
    return this.practice.detail(user.id, id);
  }

  /**
   * FR-07: `Accept: text/event-stream` → stream lượt AI tiếp theo (SSE); không có → JSON như cũ.
   * TAM-FR07: xóa ở PR C — nhánh JSON (giao diện cũ) và việc phân nhánh theo `Accept`.
   */
  @Post('practice-sessions/:id/answers')
  async answer(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AnswerDto,
    @Headers('accept') accept: string | undefined,
    @Res() res: Response,
  ): Promise<void> {
    const receivedAt = Date.now();
    if (!accept?.includes('text/event-stream')) {
      // TAM-FR07: xóa ở PR C.
      res.status(HttpStatus.OK).json(await this.practice.answer(user.id, id, dto));
      return;
    }
    const signal = abortOnClose(res);
    const turn = await this.practice.answerStream(user.id, id, dto, { signal, receivedAt });
    await writeTurnStream(res, turn, this.log);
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
