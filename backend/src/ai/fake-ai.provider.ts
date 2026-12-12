import { Injectable } from '@nestjs/common';
import { AiProvider, type AiRequest, type AiResponse } from './ai.provider.js';
import type { ScoreContext, TurnContext, TurnResult } from './ai.types.js';

const QUESTIONS = {
  vi: [
    'Bạn giới thiệu ngắn về một dự án gần đây nhất và vai trò của bạn trong đó nhé.',
    'Khi một API phản hồi chậm, bạn sẽ tìm nguyên nhân theo những bước nào?',
    'Bạn giải thích sự khác nhau giữa xác thực (authentication) và phân quyền (authorization).',
    'Kể về một lỗi khó bạn từng sửa: bạn phát hiện, khoanh vùng và xử lý ra sao?',
    'Nếu được giao một tính năng mà yêu cầu chưa rõ, bạn sẽ làm gì trước khi viết code?',
    'Bạn đảm bảo chất lượng code của mình bằng những cách nào?',
    'Bạn đã từng tối ưu hiệu năng ở đâu chưa? Đo trước và sau thế nào?',
    'Vì sao bạn muốn làm vị trí này, và bạn muốn học thêm gì trong 6 tháng tới?',
  ],
  en: [
    'Tell me briefly about your most recent project and your role in it.',
    'When an API responds slowly, what steps would you take to find the cause?',
    'Explain the difference between authentication and authorization.',
    'Tell me about a hard bug you fixed: how did you find, isolate and solve it?',
    'If a feature request is unclear, what do you do before writing code?',
    'How do you make sure your code is good quality?',
    'Have you ever optimized performance? How did you measure before and after?',
    'Why do you want this role, and what do you want to learn in the next 6 months?',
  ],
};

/**
 * AI giả có kịch bản cố định: dùng cho test và máy dev chưa có AI_API_KEY.
 * Không tốn tiền, nhưng vẫn báo số token giả để luồng ghi chi phí chạy như thật.
 */
@Injectable()
export class FakeAiProvider extends AiProvider {
  complete(req: AiRequest): Promise<AiResponse> {
    const json = 'criteria' in req.context ? this.score(req.context) : this.turn(req.context);
    return Promise.resolve({ json, model: 'fake', inputTokens: 500, outputTokens: 100 });
  }

  private turn(ctx: TurnContext): TurnResult {
    const lastAnswer = [...ctx.transcript].reverse().find((l) => l.speaker === 'USER')?.text ?? '';
    const vi = ctx.language === 'vi';
    if (ctx.allowedActions.includes('FOLLOW_UP') && ctx.followUpsOnCurrent === 0 && lastAnswer.length < 80) {
      return {
        action: 'FOLLOW_UP',
        text: vi ? 'Bạn nói cụ thể hơn được không? Cho mình một ví dụ thật.' : 'Could you be more specific? Give me a real example.',
      };
    }
    if (ctx.allowedActions.includes('NEXT_QUESTION')) {
      const q = QUESTIONS[ctx.language][ctx.questionIndex % QUESTIONS.vi.length];
      const hello = ctx.questionIndex === 0 ? (vi ? 'Chào bạn, mình bắt đầu nhé. ' : "Hi, let's begin. ") : '';
      return { action: 'NEXT_QUESTION', text: hello + q };
    }
    return {
      action: 'CLOSE',
      text: vi ? 'Cảm ơn bạn, buổi luyện đến đây là hết. Mình đang chấm điểm.' : "Thanks, that's the end. Scoring now.",
    };
  }

  private score(ctx: ScoreContext) {
    const answers = ctx.transcript.filter((l) => l.speaker === 'USER').map((l) => l.text);
    const avg = answers.length ? answers.reduce((n, a) => n + a.length, 0) / answers.length : 0;
    const score = avg >= 200 ? 4 : avg >= 60 ? 3 : avg >= 20 ? 2 : 1;
    const evidence = (answers[0] ?? '').slice(0, 160);
    const vi = ctx.language === 'vi';
    return {
      ratings: ctx.criteria.map((c) => ({
        criterionKey: c.key,
        score,
        reason: vi ? `(Nhận xét mẫu) ${c.name}: câu trả lời trung bình ${Math.round(avg)} ký tự.` : `(Sample) ${c.name}.`,
        evidence,
      })),
      strengths: [vi ? 'Trả lời đủ các câu hỏi.' : 'Answered every question.'],
      improvements: vi
        ? ['Nêu ví dụ cụ thể từ dự án thật.', 'Trả lời theo cấu trúc: bối cảnh, việc làm, kết quả.', 'Nói rõ vì sao chọn cách làm đó.']
        : ['Give concrete examples.', 'Structure answers: situation, action, result.', 'Explain why you chose that approach.'],
    };
  }
}
