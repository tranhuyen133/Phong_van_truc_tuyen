import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  HttpException,
  HttpStatus,
  Injectable,
  Logger,
  NotFoundException,
  UnprocessableEntityException,
  UnsupportedMediaTypeException,
} from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { AiService } from '../ai/ai.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { readPdfWithGemini } from '../ai/gemini-ai.provider.js';
import { readResumeText } from './resume-reader.js';
import { EMPTY_EXTRACTED, parseExtracted, redactContacts, sniffKind, usableText, type ExtractedResume } from './resume-text.js';
import { ResumeUploadLimiter } from './resume-upload-limiter.js';

export const MAX_RESUMES = 5;
export const MAX_FILE_BYTES = 2 * 1024 * 1024;
export const MAX_TITLE = 120;

/** Phần của file multer cần dùng (không cần @types/multer). */
export interface UploadedResumeFile {
  buffer: Buffer;
  originalname: string;
  size: number;
}

export interface ResumeSummary {
  id: string;
  title: string;
  confirmedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface ResumeDetail extends ResumeSummary {
  text: string;
  extracted: ExtractedResume;
}

const SUMMARY_SELECT = { id: true, title: true, confirmedAt: true, createdAt: true, updatedAt: true } as const;
const DETAIL_SELECT = { ...SUMMARY_SELECT, text: true, extracted: true } as const;

/** Cột jsonb đọc ra là JsonValue: kiểm khuôn lại (dòng cũ hỏng thì coi như rỗng, không làm vỡ trang). */
function toDetail(row: Omit<ResumeDetail, 'extracted'> & { extracted: Prisma.JsonValue }): ResumeDetail {
  return { ...row, extracted: parseExtracted(row.extracted) ?? EMPTY_EXTRACTED };
}

/** Tên CV từ trường title, hoặc tên file bỏ đuôi; rỗng thì "CV của tôi". */
function titleOf(title: string | undefined, filename: string): string {
  const fromFile = filename.replace(/\.[^.]+$/, '');
  const t = (title?.trim() || fromFile.trim()).slice(0, MAX_TITLE);
  return t || 'CV của tôi';
}

@Injectable()
export class ResumeService {
  private readonly log = new Logger(ResumeService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly ai: AiService,
    private readonly limiter: ResumeUploadLimiter,
  ) {}

  async consent(userId: string): Promise<{ resumeConsentAt: Date }> {
    const saved = await this.prisma.user.update({
      where: { id: userId },
      data: { resumeConsentAt: new Date() },
      select: { resumeConsentAt: true },
    });
    return { resumeConsentAt: saved.resumeConsentAt ?? new Date() };
  }

  /** Thứ tự kiểm theo spec tai-cv: quyền → file → số CV → tần suất → đọc chữ → ẩn liên hệ → AI → lưu. */
  async upload(userId: string, file: UploadedResumeFile | undefined, title?: string): Promise<ResumeDetail> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { emailVerifiedAt: true, resumeConsentAt: true },
    });
    if (!user?.emailVerifiedAt) {
      throw new ForbiddenException({
        statusCode: 403,
        code: 'EMAIL_NOT_VERIFIED',
        message: 'Bạn cần xác minh email trước khi tải CV.',
      });
    }
    if (!user.resumeConsentAt) {
      throw new ForbiddenException({
        statusCode: 403,
        code: 'RESUME_CONSENT_REQUIRED',
        message: 'Bạn cần đồng ý cho gửi nội dung CV tới AI trước khi tải CV.',
      });
    }
    if (!file || file.size === 0) throw new BadRequestException('Bạn chưa chọn file CV.');
    const kind = sniffKind(file.buffer);
    if (!kind) throw new UnsupportedMediaTypeException('Chỉ nhận file PDF hoặc DOCX.');
    if ((await this.prisma.resume.count({ where: { userId } })) >= MAX_RESUMES) {
      throw new ConflictException(`Bạn đã có ${MAX_RESUMES} CV. Xóa bớt một CV trước khi tải thêm.`);
    }
    if (!this.limiter.take(userId)) {
      throw new HttpException('Bạn tải CV quá nhiều lần trong một giờ. Thử lại sau nhé.', HttpStatus.TOO_MANY_REQUESTS);
    }

    let raw: string;
    try {
      const geminiText = kind === 'pdf' ? await readPdfWithGemini(file.buffer) : null;
      raw = geminiText ?? (await readResumeText(kind, file.buffer));
    } catch (e) {
      // Không ghi nội dung file vào log (NFR-22).
      this.log.warn(`Không đọc được CV ${kind}: ${e instanceof Error ? e.name : 'unknown'}`);
      raw = '';
    }
    const usable = usableText(raw);
    if (!usable) {
      throw new UnprocessableEntityException(
        'CV là ảnh hoặc không đọc được chữ. Bạn xuất lại CV dạng PDF có chữ (không phải ảnh chụp) hoặc DOCX nhé.',
      );
    }
    const text = redactContacts(usable);
    const extracted = await this.ai.extractResume(text, { userId, sessionId: null });
    const row = await this.prisma.resume.create({
      data: { userId, title: titleOf(title, file.originalname), text, extracted: { ...extracted } },
      select: DETAIL_SELECT,
    });
    return toDetail(row);
  }

  list(userId: string): Promise<ResumeSummary[]> {
    return this.prisma.resume.findMany({ where: { userId }, orderBy: { createdAt: 'desc' }, select: SUMMARY_SELECT });
  }

  async get(userId: string, id: string): Promise<ResumeDetail> {
    const row = await this.prisma.resume.findFirst({ where: { id, userId }, select: DETAIL_SELECT });
    if (!row) throw new NotFoundException('Không tìm thấy CV.');
    return toDetail(row);
  }

  /** Người dùng kiểm tra xong: lưu phần tách đã sửa, đánh dấu đã lưu. */
  async confirm(userId: string, id: string, body: { title?: unknown; extracted?: unknown }): Promise<ResumeDetail> {
    const extracted = parseExtracted(body.extracted);
    if (!extracted) throw new BadRequestException('Nội dung CV không hợp lệ (mỗi dòng 1–400 ký tự, tối đa 20 dòng mỗi mục).');
    let title: string | undefined;
    if (body.title !== undefined) {
      if (typeof body.title !== 'string' || !body.title.trim() || body.title.trim().length > MAX_TITLE) {
        throw new BadRequestException(`Tên CV cần 1–${MAX_TITLE} ký tự.`);
      }
      title = body.title.trim();
    }
    // Lọc cả userId khi cập nhật: CV người khác hoặc vừa bị xóa → 0 dòng → 404 (không 500 vì update không thấy dòng).
    const { count } = await this.prisma.resume.updateMany({
      where: { id, userId },
      data: { extracted: { ...extracted }, confirmedAt: new Date(), ...(title ? { title } : {}) },
    });
    if (count === 0) throw new NotFoundException('Không tìm thấy CV.');
    return this.get(userId, id);
  }

  async remove(userId: string, id: string): Promise<void> {
    const { count } = await this.prisma.resume.deleteMany({ where: { id, userId } });
    if (count === 0) throw new NotFoundException('Không tìm thấy CV.');
  }
}
