import { BadGatewayException, Inject, Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { AiProvider, type AiRequest } from './ai.provider.js';
import { BudgetAlertService } from './budget-alert.service.js';
import type { ScoreContext, ScoreResult, TurnContext, TurnResult, UsageOwner } from './ai.types.js';
import { buildScorePrompt, buildTurnPrompt, SCORE_SCHEMA, TURN_SCHEMA } from './prompts.js';
import { parseScore, parseTurn } from './validate.js';

export interface AiConfig {
  model: string;
  monthlyBudgetUsd: number;
  /** USD trên 1 triệu token. */
  prices: Record<string, { inputPerMTok: number; outputPerMTok: number }>;
}

export const AI_CONFIG = Symbol('AI_CONFIG');

const VN_OFFSET_MS = 7 * 60 * 60 * 1000;

/** Đầu tháng hiện tại theo giờ Việt Nam, đổi về UTC. */
export function startOfMonthVn(now = new Date()): Date {
  const vn = new Date(now.getTime() + VN_OFFSET_MS);
  return new Date(Date.UTC(vn.getUTCFullYear(), vn.getUTCMonth(), 1) - VN_OFFSET_MS);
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
  ) {}

  nextTurn(ctx: TurnContext, owner: UsageOwner): Promise<TurnResult> {
    const { system, user } = buildTurnPrompt(ctx);
    return this.call(
      { purpose: 'TURN', system, user, schema: TURN_SCHEMA, maxTokens: 1024, context: ctx },
      owner,
      (json) => parseTurn(json, ctx),
    );
  }

  scoreSession(ctx: ScoreContext, owner: UsageOwner): Promise<ScoreResult> {
    const { system, user } = buildScorePrompt(ctx);
    return this.call(
      { purpose: 'FEEDBACK', system, user, schema: SCORE_SCHEMA, maxTokens: 8000, context: ctx },
      owner,
      (json) => parseScore(json, ctx),
    );
  }

  /** Tổng chi phí tháng này (micro-USD) đã chạm trần chưa. */
  async isOverBudget(): Promise<boolean> {
    const agg = await this.prisma.aiUsage.aggregate({
      _sum: { costUsdMicros: true },
      where: { createdAt: { gte: startOfMonthVn() } },
    });
    const spent = agg._sum.costUsdMicros ?? 0n;
    return spent >= BigInt(Math.round(this.config.monthlyBudgetUsd * 1_000_000));
  }

  private async call<T>(req: AiRequest, owner: UsageOwner, parse: (json: unknown) => T | null): Promise<T> {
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

  private async record(
    purpose: 'TURN' | 'FEEDBACK',
    owner: UsageOwner,
    model: string,
    inputTokens: number,
    outputTokens: number,
  ): Promise<void> {
    const price = this.config.prices[model] ?? { inputPerMTok: 0, outputPerMTok: 0 };
    // token × USD/1M token = micro-USD.
    const costUsdMicros = BigInt(Math.round(inputTokens * price.inputPerMTok + outputTokens * price.outputPerMTok));
    await this.prisma.aiUsage.create({
      data: { userId: owner.userId, sessionId: owner.sessionId, purpose, model, inputTokens, outputTokens, costUsdMicros },
    });
  }
}
