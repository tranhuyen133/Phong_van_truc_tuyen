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
import { Prisma } from '@prisma/client';
import { AiService } from '../ai/ai.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { EMPTY_CONTACT, findContact, parseContact, type ResumeContact } from './resume-contact.js';
import { detailsFromFlat, detailsOf, flattenDetails, parseDetails, type ResumeDetails } from './resume-details.js';
import type { StoredReview } from './resume-review.service.js';
import { readResumeText } from './resume-reader.js';
import { EMPTY_EXTRACTED, parseExtracted, redactContacts, sniffKind, usableText, type ExtractedResume } from './resume-text.js';
import { ResumeUploadLimiter } from './resume-upload-limiter.js';

export const MAX_RESUMES = 5;
export const MAX_FILE_BYTES = 5 * 1024 * 1024;
export const MAX_TITLE = 120;
/**
 * Spec cv-day-du: từ mốc này hộp đồng ý CV nói rõ email, điện thoại được lưu riêng trong CV. Ai đồng ý trước đó (khi còn hứa
 * không lưu) phải đồng ý lại trước lần tải tiếp theo.
 */
export const RESUME_CONSENT_FROM = new Date('2026-12-30T00:00:00+07:00');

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
  /** JD đang gắn; null = chưa gắn. */
  savedJob: { id: string; title: string; company: string | null } | null;
  /** Điểm tổng 1–4 của lần chấm gần nhất; null = chưa chấm, hoặc lần gần nhất là góp ý kiểu cũ không có điểm. */
  latestScore: number | null;
}

export interface ResumeDetail extends ResumeSummary {
  text: string;
  /** Các dòng chữ ghép từ `details` (khuôn cũ). */
  extracted: ExtractedResume;
  details: ResumeDetails;
  contact: ResumeContact;
}

/** Thân PATCH /resumes/:id. Có `details` thì bỏ qua `extracted`. */
export interface UpdateResumeBody {
  title?: unknown;
  extracted?: unknown;
  details?: unknown;
  contact?: unknown;
  savedJobId?: unknown;
}

const SUMMARY_SELECT = {
  id: true,
  title: true,
  confirmedAt: true,
  createdAt: true,
  updatedAt: true,
  savedJob: { select: { id: true, title: true, company: true } },
  reviews: { orderBy: { createdAt: 'desc' }, take: 1, select: { result: true } },
} satisfies Prisma.ResumeSelect;
const DETAIL_SELECT = { ...SUMMARY_SELECT, text: true, extracted: true, contact: true } satisfies Prisma.ResumeSelect;

type SummaryRow = Prisma.ResumeGetPayload<{ select: typeof SUMMARY_SELECT }>;
type DetailRow = Prisma.ResumeGetPayload<{ select: typeof DETAIL_SELECT }>;

function toSummary<T extends SummaryRow>({ reviews, ...row }: T): Omit<T, 'reviews'> & { latestScore: number | null } {
  const latest = reviews[0]?.result as unknown as StoredReview | undefined;
  return { ...row, latestScore: latest?.scores?.overall ?? null };
}

/** Cột jsonb đọc ra là JsonValue: kiểm khuôn lại (dòng cũ hỏng thì coi như rỗng, không làm vỡ trang). */
function toDetail(row: DetailRow): ResumeDetail {
  return {
    ...toSummary(row),
    extracted: parseExtracted(row.extracted) ?? EMPTY_EXTRACTED,
    details: detailsOf(row.extracted),
    contact: parseContact(row.contact) ?? EMPTY_CONTACT,
  };
}

/** Giá trị cột resumes.extracted: các dòng chữ và bản có cấu trúc đi cùng nhau. */
function columnOf(details: ResumeDetails): Prisma.InputJsonValue {
  return { ...flattenDetails(details), details } as unknown as Prisma.InputJsonValue;
}

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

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
    if (!user.resumeConsentAt || user.resumeConsentAt < RESUME_CONSENT_FROM) {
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
      raw = await readResumeText(kind, file.buffer);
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
    // Liên hệ lấy ra bằng quy tắc, để riêng; phần gửi AI là chữ đã ẩn email và số điện thoại.
    const contact = findContact(usable);
    const text = redactContacts(usable);
    const details = await this.ai.extractResume(text, { userId, sessionId: null });
    const row = await this.prisma.resume.create({
      data: { userId, title: titleOf(title, file.originalname), text, extracted: columnOf(details), contact: { ...contact } },
      select: DETAIL_SELECT,
    });
    return toDetail(row);
  }

  async list(userId: string): Promise<ResumeSummary[]> {
    const rows = await this.prisma.resume.findMany({ where: { userId }, orderBy: { createdAt: 'desc' }, select: SUMMARY_SELECT });
    return rows.map((r) => toSummary(r));
  }

  async get(userId: string, id: string): Promise<ResumeDetail> {
    const row = await this.prisma.resume.findFirst({ where: { id, userId }, select: DETAIL_SELECT });
    if (!row) throw new NotFoundException('Không tìm thấy CV.');
    return toDetail(row);
  }

  /**
   * Người dùng kiểm tra xong: lưu phần tách đã sửa, đánh dấu đã lưu. Chỉ gửi `savedJobId` (gắn/bỏ gắn JD từ danh sách) thì
   * không đổi nội dung và không tính là đã kiểm tra.
   */
  async update(userId: string, id: string, body: UpdateResumeBody): Promise<ResumeDetail> {
    const data: Prisma.ResumeUncheckedUpdateManyInput = {};
    if (body.savedJobId !== undefined) data.savedJobId = await this.ownJobId(userId, body.savedJobId);
    const onlyJob = body.savedJobId !== undefined && [body.title, body.extracted, body.details, body.contact].every((x) => x === undefined);
    if (!onlyJob) {
      const old = body.details === undefined ? parseExtracted(body.extracted) : null;
      const details = old ? detailsFromFlat(old) : parseDetails(body.details);
      if (!details) throw new BadRequestException('Nội dung CV không hợp lệ (mỗi dòng 1–400 ký tự, tối đa 20 dòng mỗi mục).');
      data.extracted = columnOf(details);
      data.confirmedAt = new Date();
    }
    if (body.contact !== undefined) {
      const contact = parseContact(body.contact);
      if (!contact) throw new BadRequestException('Thông tin liên hệ không hợp lệ (mỗi ô tối đa 200 ký tự).');
      data.contact = { ...contact };
    }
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
      data: { ...data, ...(title ? { title } : {}) },
    });
    if (count === 0) throw new NotFoundException('Không tìm thấy CV.');
    return this.get(userId, id);
  }

  /** null = bỏ gắn. JD của người khác hoặc đã xóa → 404. */
  private async ownJobId(userId: string, jobId: unknown): Promise<string | null> {
    if (jobId === null) return null;
    if (typeof jobId !== 'string' || !UUID.test(jobId)) throw new BadRequestException('Mô tả công việc không hợp lệ.');
    const job = await this.prisma.savedJob.findFirst({ where: { id: jobId, userId }, select: { id: true } });
    if (!job) throw new NotFoundException('Không tìm thấy mô tả công việc.');
    return job.id;
  }

  async remove(userId: string, id: string): Promise<void> {
    const { count } = await this.prisma.resume.deleteMany({ where: { id, userId } });
    if (count === 0) throw new NotFoundException('Không tìm thấy CV.');
  }
}
