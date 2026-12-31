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
  type UploadedResumeFile,
} from './resume.service.js';

/** FR-38: CV của người tìm việc. Mọi truy vấn lọc theo người đang đăng nhập (CV người khác → 404). */
@Roles('JOB_SEEKER')
@Controller()
export class ResumeController {
  constructor(private readonly resumes: ResumeService) {}

  /** D8: đồng ý riêng cho việc gửi nội dung CV tới AI. */
  @Post('me/resume-consent')
  @HttpCode(HttpStatus.OK)
  consent(@CurrentUser() user: AuthUser): Promise<{ resumeConsentAt: Date }> {
    return this.resumes.consent(user.id);
  }

  /** multipart: trường `file` (PDF/DOCX ≤ 2 MB), `title` tùy chọn. File chỉ nằm trong bộ nhớ, không lưu (D1). */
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
  confirm(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: { title?: unknown; extracted?: unknown },
  ): Promise<ResumeDetail> {
    return this.resumes.confirm(user.id, id, body ?? {});
  }

  @Delete('resumes/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string): Promise<void> {
    return this.resumes.remove(user.id, id);
  }
}
