import { FakeAiProvider } from './fake-ai.provider.js';
import type { ScoreContext } from './ai.types.js';
import { parseScore } from './validate.js';

const req = (context: ScoreContext) => ({ purpose: 'FEEDBACK', system: '', user: '', schema: {}, maxTokens: 1, context }) as const;

describe('FakeAiProvider', () => {
  const fake = new FakeAiProvider();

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
