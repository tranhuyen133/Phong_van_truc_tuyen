import { FakeAiProvider } from './fake-ai.provider.js';
import type { ScoreContext, TurnContext } from './ai.types.js';
import { parseScore, parseTurn } from './validate.js';

const base: TurnContext = {
  language: 'vi',
  trackName: 'Backend',
  level: 'fresher',
  jdText: null,
  mainQuestionCount: 2,
  questionIndex: 0,
  followUpsOnCurrent: 0,
  allowedActions: ['NEXT_QUESTION'],
  transcript: [],
};

const req = (context: TurnContext | ScoreContext) =>
  ({ purpose: 'TURN', system: '', user: '', schema: {}, maxTokens: 1, context }) as const;

describe('FakeAiProvider', () => {
  const fake = new FakeAiProvider();

  it('luôn trả lượt hợp lệ theo hành động được phép', async () => {
    const first = await fake.complete(req(base));
    expect(parseTurn(first.json, base)?.action).toBe('NEXT_QUESTION');

    const shortAnswer: TurnContext = {
      ...base,
      questionIndex: 1,
      allowedActions: ['FOLLOW_UP', 'NEXT_QUESTION'],
      transcript: [{ speaker: 'USER', kind: 'ANSWER', text: 'Ngắn' }],
    };
    expect(parseTurn((await fake.complete(req(shortAnswer))).json, shortAnswer)?.action).toBe('FOLLOW_UP');

    const last: TurnContext = { ...shortAnswer, questionIndex: 2, followUpsOnCurrent: 2, allowedActions: ['CLOSE'] };
    expect(parseTurn((await fake.complete(req(last))).json, last)?.action).toBe('CLOSE');
  });

  it('nhận xét giả luôn đúng khuôn, có chi phí token', async () => {
    const ctx: ScoreContext = {
      language: 'vi',
      trackName: 'Backend',
      level: 'fresher',
      jdText: null,
      criteria: [{ key: 'a', name: 'A', description: '' }, { key: 'b', name: 'B', description: '' }],
      transcript: [{ speaker: 'USER', kind: 'ANSWER', text: 'Một câu trả lời đủ dài để được điểm cao hơn hẳn mức tối thiểu.' }],
    };
    const res = await fake.complete({ ...req(ctx), purpose: 'FEEDBACK' });
    expect(parseScore(res.json, ctx)).not.toBeNull();
    expect(res.inputTokens).toBeGreaterThan(0);
  });
});
