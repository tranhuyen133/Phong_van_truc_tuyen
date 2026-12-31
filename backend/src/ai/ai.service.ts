import { BadGatewayException, Inject, Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import { monthRangeVn } from '../common/vn-time.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { TURN_FIRST_TOKEN_TIMEOUT_MS, TURN_TIMEOUT_MS, type AiConfig, type ModelPrice } from './ai-config.js';
import { AiInvalidOutputError, AiProvider, type AiRequest, type AiStreamRequest, type TurnStreamEvent } from './ai.provider.js';
import { BudgetAlertService } from './budget-alert.service.js';
import type { AiPurposeName, CoverLetterContext, CvRewriteContext, ScoreContext, ScoreResult, TurnContext, UsageOwner } from './ai.types.js';
import {
  buildCoverLetterPrompt,
  buildExtractResumePrompt,
  buildReviewResumePrompt,
  buildRewriteParagraphPrompt,
  buildScorePrompt,
  buildStreamTurnPrompt,
  SCORE_SCHEMA,
} from './prompts.js';
import { COVER_LETTER_SCHEMA, normalizeLetter } from '../resume/cover-letter.js';
import { normalizeParagraph, PARAGRAPH_SCHEMA, type Hidden } from '../resume/cover-paragraph.js';
import { normalizeAiReview, REVIEW_SCHEMA, type AiReview } from '../resume/review-result.js';
import { DETAILS_SCHEMA, normalizeDetails, type ResumeDetails } from '../resume/resume-details.js';
import { ActionLineParser, type StreamAction } from './turn-protocol.js';
import { parseScore } from './validate.js';

/** Kiểu cấu hình nằm ở ai-config.ts (hàm thuần, env-check dùng lại); xuất lại ở đây cho các chỗ import cũ. */
export type { AiConfig } from './ai-config.js';

export const AI_CONFIG = Symbol('AI_CONFIG');

/** R3: thông báo khi AI_ENABLED=false (người dùng thấy nguyên câu này). */
export const AI_DISABLED_MESSAGE = 'Hệ thống đang tạm dừng luyện tập. Bạn quay lại sau nhé.';

/**
 * FR-07, spec Q3: mã lỗi của lượt hỏi stream (T5 gửi thành sự kiện `error`).
 * AI_UNAVAILABLE: nhà cung cấp lỗi, quá 10 giây chưa có chữ đầu, quá 30 giây cả lượt. AI_INVALID: sai khuôn.
 * CANCELLED: bên gọi hủy (client ngắt kết nối); không gửi cho ai.
 */
export type AiTurnErrorCode = 'AI_UNAVAILABLE' | 'AI_INVALID' | 'CANCELLED';

/** Câu tiếng Việt cố định, không chứa lỗi thô của nhà cung cấp. */
const TURN_ERROR_MESSAGES: Record<AiTurnErrorCode, string> = {
  AI_UNAVAILABLE: 'AI đang bận hoặc phản hồi quá lâu. Bạn thử lại nhé.',
  AI_INVALID: 'AI trả kết quả không hợp lệ. Bạn thử lại nhé.',
  CANCELLED: 'Lượt hỏi đã bị hủy.',
};

export class AiTurnError extends Error {
  constructor(readonly code: AiTurnErrorCode) {
    super(TURN_ERROR_MESSAGES[code]);
    this.name = 'AiTurnError';
  }
}

export interface StreamTurnOptions {
  /** Hủy từ bên ngoài (client ngắt kết nối). */
  signal?: AbortSignal;
  /** Lúc server nhận yêu cầu (Date.now()); mốc đầu của latency_first_token_ms. Mặc định: lúc gọi streamTurn. */
  receivedAt?: number;
}

export interface StreamTurnResult {
  action: StreamAction;
  /** Ghép các mẩu đã phát, bỏ khoảng trắng cuối: đúng chữ được lưu (spec Q1). */
  text: string;
}

/** Số liệu một lời gọi stream, để ghi đúng một dòng ai_usage. */
interface TurnUsage {
  model: string;
  inputTokens: number;
  outputTokens: number;
}

/**
 * Cửa duy nhất để gọi AI: chặn khi chạm trần tháng, ghi chi phí từng lời gọi,
 * kiểm tra khuôn JSON (sai thì thử lại 1 lần, vẫn sai thì 502).
 */
@Injectable()
export class AiService {
  private readonly log = new Logger(AiService.name);

  constructor(
    private readonly provider: AiProvider,
    private readonly prisma: PrismaService,
    @Inject(AI_CONFIG) private readonly config: AiConfig,
    private readonly alerts: BudgetAlertService,
  ) {
    if (config.enabled === false) this.log.log('AI đang tắt (AI_ENABLED=false)');
  }

  /**
   * R3: AI_ENABLED=false → 503 `AI_DISABLED`. Gọi trước mọi chỗ kiểm trần tháng (tạo buổi, lượt hỏi, chấm): không gọi
   * nhà cung cấp, không ghi ai_usage, không trừ lượt ngày.
   */
  assertEnabled(): void {
    if (this.config.enabled === false) {
      throw new ServiceUnavailableException({ statusCode: 503, code: 'AI_DISABLED', message: AI_DISABLED_MESSAGE });
    }
  }

  /**
   * FR-07: lượt hỏi stream theo giao thức (b). Kiểm trần trước (503, chưa gọi AI) rồi trả về các mẩu chữ cho client
   * (không có dòng ACTION); hết lượt trả { action, text }. Lỗi: AiTurnError. Không tự thử lại (spec Q4).
   * Mỗi lời gọi nhà cung cấp đã nhận ghi đúng một dòng ai_usage, kể cả khi lỗi, quá giờ hay bị hủy (spec Q7).
   */
  async streamTurn(
    ctx: TurnContext,
    allowed: readonly StreamAction[],
    owner: UsageOwner,
    opts: StreamTurnOptions = {},
  ): Promise<AsyncGenerator<string, StreamTurnResult, undefined>> {
    const receivedAt = opts.receivedAt ?? Date.now();
    this.assertEnabled();
    if (await this.isOverBudget()) {
      throw new ServiceUnavailableException('Hệ thống tạm ngưng luyện tập vì đã dùng hết ngân sách AI tháng này.');
    }
    const { system, user } = buildStreamTurnPrompt(ctx, allowed);
    return this.runTurn({ system, user, maxTokens: 1024, context: ctx, allowed }, owner, receivedAt, opts.signal);
  }

  private async *runTurn(
    req: AiStreamRequest,
    owner: UsageOwner,
    receivedAt: number,
    external: AbortSignal | undefined,
  ): AsyncGenerator<string, StreamTurnResult, undefined> {
    // Client đã ngắt trước khi tới lượt gọi AI: không gọi nhà cung cấp, không có gì để ghi.
    if (external?.aborted) throw new AiTurnError('CANCELLED');
    // Một bộ hủy cho lời gọi: client ngắt, quá 10 giây chưa có chữ đầu, quá 30 giây cả lượt, sai khuôn, bên gọi dừng đọc.
    const ac = new AbortController();
    let stopReason: 'timeout' | 'cancel' | null = null;
    const stop = (why: 'timeout' | 'cancel') => {
      if (ac.signal.aborted) return;
      stopReason = why;
      ac.abort();
    };
    const onExternal = () => stop('cancel');
    external?.addEventListener('abort', onExternal, { once: true });
    const limits = this.config.turnTimeouts ?? { firstTokenMs: TURN_FIRST_TOKEN_TIMEOUT_MS, totalMs: TURN_TIMEOUT_MS };
    const firstTokenTimer = setTimeout(() => stop('timeout'), limits.firstTokenMs);
    const totalTimer = setTimeout(() => stop('timeout'), limits.totalMs);
    // Không tin nhà cung cấp tự dừng khi bị hủy: mỗi lần chờ mẩu kế đều đua với tín hiệu hủy.
    const aborted = new Promise<never>((_, reject) => {
      const fail = () => reject(new Error('Lời gọi AI đã bị hủy.'));
      if (ac.signal.aborted) fail();
      else ac.signal.addEventListener('abort', fail, { once: true });
    });
    aborted.catch(() => undefined);

    const parser = new ActionLineParser(req.allowed);
    let usage: TurnUsage | null = null;
    let latencyFirstTokenMs: number | null = null;
    let gotRawText = false;
    let rawChars = 0; // gồm cả dòng ACTION: để ước lượng token ra khi chưa có usage cuối
    let finalUsage = false;
    let body = '';
    let outcome: AiTurnErrorCode | 'OK' | 'STOPPED' = 'STOPPED';
    const events = this.provider.streamTurn(req, ac.signal)[Symbol.asyncIterator]();

    try {
      for (;;) {
        const next = events.next();
        next.catch(() => undefined);
        const r: IteratorResult<TurnStreamEvent> = await Promise.race([next, aborted]);
        if (r.done) break;
        const ev = r.value;
        if (ev.type === 'start') {
          usage = { model: ev.model, inputTokens: ev.inputTokens, outputTokens: 0 };
        } else if (ev.type === 'usage') {
          if (usage) {
            finalUsage = true;
            usage.outputTokens = ev.outputTokens;
            if (ev.inputTokens !== undefined) usage.inputTokens = ev.inputTokens;
          }
        } else {
          if (!gotRawText) {
            gotRawText = true;
            clearTimeout(firstTokenTimer);
          }
          rawChars += ev.text.length;
          const out = parser.push(ev.text);
          if (out) {
            // Spec Q7: từ lúc server nhận yêu cầu tới lúc gửi delta đầu tiên cho client.
            latencyFirstTokenMs ??= Date.now() - receivedAt;
            body += out;
            yield out;
          }
        }
      }
      const action = parser.finish();
      outcome = 'OK';
      return { action, text: body.trimEnd() };
    } catch (e) {
      outcome = stopReason === 'cancel' ? 'CANCELLED' : stopReason === 'timeout' ? 'AI_UNAVAILABLE' : e instanceof AiInvalidOutputError ? 'AI_INVALID' : 'AI_UNAVAILABLE';
      // Không ghi nội dung (Nghị định 13): chỉ mã lỗi và tên lỗi.
      this.log.warn(`Lượt hỏi lỗi (${owner.sessionId ?? '-'}, TURN): ${outcome}, ${e instanceof Error ? e.name : 'unknown'}`);
      throw new AiTurnError(outcome);
    } finally {
      clearTimeout(firstTokenTimer);
      clearTimeout(totalTimer);
      external?.removeEventListener('abort', onExternal);
      ac.abort(); // xong, lỗi hay bên gọi dừng đọc: không để lời gọi chạy tiếp
      // Cho nhà cung cấp dọn tài nguyên (finally của nó). Không await: nó có thể đang treo ở một await không nghe signal.
      void events.return?.(undefined)?.catch(() => undefined);
      if (usage && !finalUsage) {
        // Spec Q7: nhà cung cấp thường chỉ báo token ra ở cuối; dừng giữa chừng thì ước lượng, thà đếm dư.
        usage.outputTokens = Math.max(usage.outputTokens, Math.ceil(rawChars / 2));
      }
      if (usage) await this.recordTurnUsage(owner, usage, latencyFirstTokenMs);
      this.log.log(
        JSON.stringify({
          sessionId: owner.sessionId,
          purpose: 'TURN',
          outcome,
          latencyFirstTokenMs,
          inputTokens: usage?.inputTokens ?? null,
          outputTokens: usage?.outputTokens ?? null,
        }),
      );
    }
  }

  /** Ghi chi phí lượt stream; lỗi ghi không được che lỗi lượt hay làm treo stream. */
  private async recordTurnUsage(owner: UsageOwner, usage: TurnUsage, latencyFirstTokenMs: number | null): Promise<void> {
    try {
      await this.record('TURN', owner, usage.model, usage.inputTokens, usage.outputTokens, latencyFirstTokenMs);
      void this.alerts.checkAfterUsage().catch(() => undefined);
    } catch (e) {
      this.log.error(`Ghi ai_usage lượt hỏi thất bại: ${e instanceof Error ? e.name : 'unknown'}`);
    }
  }

  scoreSession(ctx: ScoreContext, owner: UsageOwner): Promise<ScoreResult> {
    const { system, user } = buildScorePrompt(ctx);
    return this.call(
      { purpose: 'FEEDBACK', system, user, schema: SCORE_SCHEMA, maxTokens: 8000, context: ctx },
      owner,
      (json) => parseScore(json, ctx),
    );
  }

  /** FR-38: tách CV thành mục (model nhẹ). Lố khuôn thì cắt bớt; sai khung thử lại 1 lần rồi 502; AI tắt hoặc chạm trần → 503. */
  extractResume(text: string, owner: UsageOwner): Promise<ResumeDetails> {
    const { system, user } = buildExtractResumePrompt(text);
    return this.call(
      { purpose: 'CV_EXTRACT', system, user, schema: DETAILS_SCHEMA, maxTokens: 4000, context: { kind: 'cv', text } },
      owner,
      (json) => normalizeDetails(json, text),
    );
  }

  /**
   * FR-40: chấm và góp ý CV (model chấm, D4): 4 điểm 1–4, góp ý, yêu cầu trong JD. Chỉ giữ góp ý trích câu có thật trong CV. Sai khung thử lại 1 lần rồi 502;
   * AI tắt hoặc chạm trần → 503.
   */
  reviewResume(text: string, jdText: string | null, owner: UsageOwner): Promise<AiReview> {
    const { system, user } = buildReviewResumePrompt(text, jdText);
    return this.call(
      { purpose: 'CV_REVIEW', system, user, schema: REVIEW_SCHEMA, maxTokens: 6000, context: { kind: 'cv-review', text, jdText } },
      owner,
      (json) => normalizeAiReview(json, text, jdText),
    );
  }

  /**
   * FR-41: viết nháp thư xin việc (model nhẹ). Sai khung thử lại 1 lần rồi 502; AI tắt hoặc chạm trần → 503.
   * Thư không được ghi log hay lưu.
   */
  writeCoverLetter(ctx: Omit<CoverLetterContext, 'kind'>, owner: UsageOwner): Promise<string> {
    const { system, user } = buildCoverLetterPrompt(ctx.snapshot, ctx.jdText, ctx);
    return this.call(
      {
        purpose: 'COVER_LETTER',
        system,
        user,
        schema: COVER_LETTER_SCHEMA,
        maxTokens: 1500,
        context: { kind: 'cover-letter', ...ctx },
      },
      owner,
      normalizeLetter,
    );
  }

  /** Spec cv-day-du: viết lại một đoạn thư (model nhẹ). `hidden` là các chỗ trống AI phải giữ nguyên. Không ghi log, không lưu. */
  rewriteParagraph(ctx: Omit<CvRewriteContext, 'kind'>, hidden: Hidden[], owner: UsageOwner): Promise<string> {
    const { system, user } = buildRewriteParagraphPrompt(ctx);
    return this.call(
      { purpose: 'CV_REWRITE', system, user, schema: PARAGRAPH_SCHEMA, maxTokens: 1000, context: { kind: 'cv-rewrite', ...ctx } },
      owner,
      (json) => normalizeParagraph(json, hidden),
    );
  }

  /** Tổng chi phí tháng này (giờ VN, micro-USD) đã chạm trần chưa. Có cận trên: dòng mang ngày tương lai không tính vào tháng này. */
  async isOverBudget(now: Date = new Date()): Promise<boolean> {
    const { gte, lt } = monthRangeVn(now);
    const agg = await this.prisma.aiUsage.aggregate({
      _sum: { costUsdMicros: true },
      where: { createdAt: { gte, lt } },
    });
    const spent = agg._sum.costUsdMicros ?? 0n;
    return spent >= BigInt(Math.round(this.config.monthlyBudgetUsd * 1_000_000));
  }

  private async call<T>(req: AiRequest, owner: UsageOwner, parse: (json: unknown) => T | null): Promise<T> {
    this.assertEnabled();
    if (await this.isOverBudget()) {
      throw new ServiceUnavailableException('Hệ thống tạm ngưng luyện tập vì đã dùng hết ngân sách AI tháng này.');
    }
    for (let attempt = 1; attempt <= 2; attempt++) {
      let res;
      try {
        res = await this.provider.complete(req);
      } catch (e) {
        // Không ghi nội dung câu trả lời vào log (Nghị định 13).
        this.log.warn(`AI lỗi (${req.purpose}): ${e instanceof Error ? e.name : 'unknown'}`);
        throw new BadGatewayException('AI đang bận hoặc phản hồi quá lâu. Bạn thử lại nhé.');
      }
      await this.record(req.purpose, owner, res.model, res.inputTokens, res.outputTokens);
      // FR-23: kiểm tra 80% trần, không chờ: lượt AI không chậm hơn. checkAfterUsage tự bắt lỗi; .catch là lớp chặn cuối.
      void this.alerts.checkAfterUsage().catch(() => undefined);
      const parsed = parse(res.json);
      if (parsed !== null) return parsed;
      this.log.warn(`AI trả sai khuôn (${req.purpose}), lần ${attempt}`);
    }
    throw new BadGatewayException('AI trả kết quả không hợp lệ. Bạn thử lại nhé.');
  }

  /**
   * Giá của model API trả về. Model này có thể khác model đã cấu hình (dự phòng khi bị từ chối), nên env-check không
   * bảo đảm được. Không có giá thì tính theo giá đắt nhất trong bảng (thà đếm dư còn hơn để trần tháng đếm thiếu) và
   * cảnh báo, chỉ nêu tên model.
   */
  private priceOf(model: string): ModelPrice {
    const known = this.config.prices[model];
    if (known) return known;
    this.log.warn(`Model "${model}" không có trong bảng giá: tính chi phí theo giá đắt nhất`);
    const all = Object.values(this.config.prices);
    return {
      inputPerMTok: Math.max(0, ...all.map((p) => p.inputPerMTok)),
      outputPerMTok: Math.max(0, ...all.map((p) => p.outputPerMTok)),
    };
  }

  private async record(
    purpose: AiPurposeName,
    owner: UsageOwner,
    model: string,
    inputTokens: number,
    outputTokens: number,
    /** Chỉ lượt hỏi stream (FR-07); không truyền thì cột để null (lượt chấm, lượt kiểu cũ). */
    latencyFirstTokenMs?: number | null,
  ): Promise<void> {
    const price = this.priceOf(model);
    // token × USD/1M token = micro-USD.
    const costUsdMicros = BigInt(Math.round(inputTokens * price.inputPerMTok + outputTokens * price.outputPerMTok));
    const data = { userId: owner.userId, sessionId: owner.sessionId, purpose, model, inputTokens, outputTokens, costUsdMicros };
    await this.prisma.aiUsage.create({
      data: latencyFirstTokenMs === undefined ? data : { ...data, latencyFirstTokenMs },
    });
  }
}
