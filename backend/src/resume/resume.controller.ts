import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { CurrentUser, Roles } from '../auth/decorators.js';
import type { AuthUser } from '../auth/role.js';
import {
  MAX_FILE_BYTES,
  ResumeService,
  type ResumeDetail,
  type ResumeSummary,
  type UpdateResumeBody,
  type UploadedResumeFile,
} from './resume.service.js';
import { CreateCoverLetterDto, RewriteParagraphDto } from './cover-letter.dto.js';
import { CoverLetterService, type CoverLetterDto, type RewrittenParagraphDto } from './cover-letter.service.js';
import { CvAiQuotaService, type CvAiQuota } from './cv-ai-quota.service.js';
import { ResumeReviewService, type ResumeReviewDto } from './resume-review.service.js';
import { CreateReviewDto } from './review.dto.js';

/** FR-38: CV của người tìm việc. Mọi truy vấn lọc theo người đang đăng nhập (CV người khác → 404). */
@Roles('JOB_SEEKER')
@Controller()
export class ResumeController {
  constructor(
    private readonly resumes: ResumeService,
    private readonly reviews: ResumeReviewService,
    private readonly letters: CoverLetterService,
    private readonly quotas: CvAiQuotaService,
  ) {}

  /** D8: đồng ý riêng cho việc gửi nội dung CV tới AI. */
  @Post('me/resume-consent')
  @HttpCode(HttpStatus.OK)
  consent(@CurrentUser() user: AuthUser): Promise<{ resumeConsentAt: Date }> {
    return this.resumes.consent(user.id);
  }

  /** multipart: trường `file` (PDF/DOCX ≤ 5 MB), `title` tùy chọn. File chỉ nằm trong bộ nhớ, không lưu (D1). */
  @Post('resumes')
  // defParamCharset utf8: tên file tiếng Việt (trình duyệt gửi UTF-8 thô) không bị đọc thành latin1.
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: MAX_FILE_BYTES, files: 1 }, defParamCharset: 'utf8' }))
  upload(
    @CurrentUser() user: AuthUser,
    @UploadedFile() file: UploadedResumeFile | undefined,
    @Body() body: { title?: unknown },
  ): Promise<ResumeDetail> {
    return this.resumes.upload(user.id, file, typeof body?.title === 'string' ? body.title : undefined);
  }

  @Get('resumes')
  list(@CurrentUser() user: AuthUser): Promise<ResumeSummary[]> {
    return this.resumes.list(user.id);
  }

  @Get('resumes/:id')
  get(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string): Promise<ResumeDetail> {
    return this.resumes.get(user.id, id);
  }

  @Patch('resumes/:id')
  update(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: UpdateResumeBody,
  ): Promise<ResumeDetail> {
    return this.resumes.update(user.id, id, body ?? {});
  }

  /** FR-40: AI chấm và góp ý CV (JD tùy chọn, dán hoặc chọn JD đã lưu). Hạn mức riêng theo ngày (429), AI tắt/chạm trần → 503. */
  @Post('resumes/:id/reviews')
  createReview(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: CreateReviewDto,
  ): Promise<ResumeReviewDto> {
    return this.reviews.create(user.id, id, body);
  }

  @Get('resumes/:id/reviews')
  listReviews(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<{ items: ResumeReviewDto[]; quota: CvAiQuota }> {
    return this.reviews.list(user.id, id);
  }

  /** FR-41: AI viết nháp thư xin việc từ CV đã lưu và JD. Trả một lần, không lưu. Hạn mức chung với góp ý CV. */
  @Post('resumes/:id/cover-letter')
  @HttpCode(HttpStatus.OK)
  createCoverLetter(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: CreateCoverLetterDto,
  ): Promise<CoverLetterDto> {
    return this.letters.create(user.id, id, body.jdText, { language: body.language, tone: body.tone, length: body.length });
  }

  /** Spec cv-day-du: AI viết lại một đoạn của thư. Hạn mức riêng (miễn phí 10, Pro 50 mỗi ngày). */
  @Post('resumes/:id/cover-letter/paragraph')
  @HttpCode(HttpStatus.OK)
  rewriteParagraph(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: RewriteParagraphDto,
  ): Promise<RewrittenParagraphDto> {
    return this.letters.rewriteParagraph(user.id, id, body);
  }

  /** FR-40, FR-41: lượt AI cho CV còn lại hôm nay. */
  @Get('me/cv-ai-quota')
  cvAiQuota(@CurrentUser() user: AuthUser): Promise<CvAiQuota> {
    return this.quotas.quota(user.id);
  }

  @Delete('resumes/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string): Promise<void> {
    return this.resumes.remove(user.id, id);
  }
}
