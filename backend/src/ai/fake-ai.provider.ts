import { Injectable, Optional } from '@nestjs/common';
import { AiProvider, type AiRequest, type AiResponse, type AiStreamRequest, type TurnStreamEvent } from './ai.provider.js';
import type { CoverLetterContext, ResumeContext, ResumeReviewContext, ScoreContext } from './ai.types.js';
import type { StreamAction } from './turn-protocol.js';
import { mentions } from '../resume/cv-score.js';
import { resumeHighlight } from '../resume/resume-text.js';
import { headingOf, inlineHeading, type SectionKey } from '../resume/resume-sections.js';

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

/** Kịch bản stream của bản giả (FR-07, spec Q8). Mặc định: mẩu 8 ký tự, không trễ, không lỗi. */
export interface FakeStreamOptions {
  /** Số ký tự mỗi mẩu (cắt cả giữa dòng ACTION). */
  chunkSize?: number;
  /** Chờ trước mỗi mẩu (ms). */
  delayMs?: number;
  /** Ném lỗi sau khi đã phát đúng n mẩu chữ. */
  failAfterChunks?: number;
  /** Thay dòng đầu (để thử sai khuôn), ví dụ "Chào bạn!". */
  firstLine?: string;
  /** Treo tới khi bị hủy: trước mẩu chữ đầu, hoặc sau vài mẩu. */
  hang?: 'before-first' | 'mid';
}

function abortError(): Error {
  const e = new Error('Lời gọi AI đã bị hủy.');
  e.name = 'AbortError';
  return e;
}

/** Chờ `ms` (hoặc mãi mãi nếu null), nhưng dừng ngay khi bị hủy. */
function wait(ms: number | null, signal: AbortSignal): Promise<void> {
  if (signal.aborted) return Promise.reject(abortError());
  return new Promise((resolve, reject) => {
    const timer = ms === null ? undefined : setTimeout(done, ms);
    function done() {
      signal.removeEventListener('abort', onAbort);
      resolve();
    }
    function onAbort() {
      clearTimeout(timer);
      reject(abortError());
    }
    signal.addEventListener('abort', onAbort, { once: true });
  });
}

/**
 * AI giả có kịch bản cố định: dùng cho test và máy dev chưa có AI_API_KEY.
 * Không tốn tiền, nhưng vẫn báo số token giả để luồng ghi chi phí chạy như thật.
 */
@Injectable()
export class FakeAiProvider extends AiProvider {
  constructor(@Optional() private readonly streamOptions: FakeStreamOptions = {}) {
    super();
  }

  async *streamTurn(req: AiStreamRequest, signal: AbortSignal): AsyncGenerator<TurnStreamEvent> {
    const { chunkSize = 8, delayMs = 0, failAfterChunks, firstLine, hang } = this.streamOptions;
    if (signal.aborted) throw abortError();
    const { action, text } = this.streamScript(req);
    const raw = `${firstLine ?? `ACTION: ${action}`}\n${text}`;
    yield { type: 'start', model: 'fake', inputTokens: 500 };
    if (hang === 'before-first') await wait(null, signal);
    let sent = 0;
    for (let i = 0; i < raw.length; i += chunkSize) {
      if (failAfterChunks !== undefined && sent >= failAfterChunks) throw new Error('AI giả: lỗi theo kịch bản');
      if (hang === 'mid' && sent >= 2) await wait(null, signal);
      if (delayMs > 0) await wait(delayMs, signal);
      if (signal.aborted) throw abortError();
      yield { type: 'text', text: raw.slice(i, i + chunkSize) };
      sent++;
    }
    yield { type: 'usage', outputTokens: 100 };
  }

  /** Kịch bản lượt hỏi giả theo hành động được phép (giao thức b): trả lời ngắn → hỏi tiếp; còn câu → hỏi câu mới; hết → chào. */
  private streamScript(req: AiStreamRequest): { action: StreamAction; text: string } {
    const ctx = req.context;
    const a = req.allowed;
    const lastAnswer = [...ctx.transcript].reverse().find((l) => l.speaker === 'USER')?.text ?? '';
    const vi = ctx.language === 'vi';
    if (a.includes('FOLLOW_UP') && ctx.followUpsOnCurrent === 0 && lastAnswer.length < 80) {
      return {
        action: 'FOLLOW_UP',
        text: vi ? 'Bạn nói cụ thể hơn được không? Cho mình một ví dụ thật.' : 'Could you be more specific? Give me a real example.',
      };
    }
    const ask = a.includes('ASK') ? 'ASK' : a.includes('NEXT') ? 'NEXT' : null;
    if (ask) {
      // FR-39: có CV thì câu chính số 2 hỏi về một dòng trong CV (để thử bằng tay thấy được).
      const highlight = ask === 'NEXT' && ctx.questionIndex === 1 && ctx.resumeSnapshot ? resumeHighlight(ctx.resumeSnapshot) : null;
      if (highlight) {
        return {
          action: ask,
          text: vi
            ? `Trong CV bạn có ghi: "${highlight}". Bạn kể cụ thể vai trò của bạn và một khó khăn đã gặp nhé.`
            : `Your CV mentions: "${highlight}". Tell me your role there and one problem you solved.`,
        };
      }
      const q = QUESTIONS[ctx.language][ctx.questionIndex % QUESTIONS.vi.length];
      const hello = ctx.questionIndex === 0 ? (vi ? 'Chào bạn, mình bắt đầu nhé. ' : "Hi, let's begin. ") : '';
      return { action: ask, text: hello + q };
    }
    return {
      action: 'CLOSE',
      text: vi ? 'Cảm ơn bạn, buổi luyện đến đây là hết. Mình đang chấm điểm.' : "Thanks, that's the end. Scoring now.",
    };
  }

  complete(req: AiRequest): Promise<AiResponse> {
    // Lời gọi JSON: chấm buổi, tách CV (lượt hỏi đi qua streamTurn).
    const c = req.context;
    const json =
      'criteria' in c
        ? this.score(c)
        : 'kind' in c && c.kind === 'cv'
          ? fakeExtract(c)
          : 'kind' in c && c.kind === 'cv-review'
            ? fakeReview(c)
            : 'kind' in c && c.kind === 'cover-letter'
              ? fakeLetter(c)
              : 'kind' in c && c.kind === 'cv-rewrite'
                ? { paragraph: `${c.language === 'vi' ? '(Viết lại mẫu)' : '(Sample rewrite)'} ${c.paragraph}` }
                : null;
    return Promise.resolve({ json, model: 'fake', inputTokens: 500, outputTokens: 100 });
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

/** Kỹ năng AI giả nhận ra được (đủ cho dữ liệu mẫu và test). */
const FAKE_SKILLS = ['TypeScript', 'JavaScript', 'Node.js', 'NestJS', 'React', 'Next.js', 'Java', 'Spring', 'Python', 'Go',
  'PostgreSQL', 'MySQL', 'MongoDB', 'Redis', 'Docker', 'Kubernetes', 'Git', 'AWS', 'SQL', 'HTML', 'CSS'];

/** Dòng đầu CV không phải họ tên/vị trí: ngày tháng, liên hệ (đã ẩn), đường dẫn. */
const NOT_NAME = /\d{1,2}[/.-]\d{1,2}[/.-]\d{2,4}|@|:\/\/|\[đã ẩn\]|^www\.|\.(com|vn|io|dev|net|org)\b/i;
const NO_EXPERIENCE = /^(chưa có kinh nghiệm|no (work )?experience)/i;

/**
 * FR-38 (specs/tai-cv, "Sửa lỗi tách CV 2 cột"): tách CV theo tiêu đề mục, không gọi mạng; luôn đúng khuôn.
 * - Phần trước tiêu đề mục đầu tiên: họ tên và vị trí (bỏ dòng ngày tháng, liên hệ). "Tên – Vị trí" trên một dòng cũng nhận.
 * - Mỗi dòng trong mục là một phần tử; dòng tiêu đề không lấy; "Học vấn: …" (tiêu đề kèm nội dung) cũng nhận.
 * - Tóm tắt chỉ lấy từ mục Mục tiêu/Giới thiệu; không có thì rỗng. Mục Kinh nghiệm chỉ ghi "chưa có kinh nghiệm" → rỗng.
 * - Kinh nghiệm "Vai trò tại Nơi làm (thời gian): việc", dự án "Tên: việc", học vấn "Trường, ngành …" tách thành ô; không khớp mẫu
 *   thì giữ cả dòng. Thiếu thời gian hoặc năm cấp → đánh dấu cần kiểm tra lại.
 * - Kỹ năng: tách theo dấu phẩy, thêm tên công nghệ quen thuộc có trong CV.
 */
function fakeExtract(ctx: ResumeContext) {
  const lines = ctx.text.split('\n').map((l) => l.trim()).filter(Boolean);
  const sections: Record<SectionKey, string[]> = { summary: [], experience: [], projects: [], skills: [], education: [], languages: [] };
  const header: string[] = [];
  let current: SectionKey | null = null;
  for (const line of lines) {
    const heading = headingOf(line);
    if (heading) {
      current = heading;
      continue;
    }
    const inline = inlineHeading(line);
    if (inline) {
      current = inline.key;
      sections[inline.key].push(inline.rest);
    } else if (current) {
      sections[current].push(line);
    } else {
      header.push(line);
    }
  }

  const named = header.filter((l) => !NOT_NAME.test(l) && l.length <= 120);
  const split = named[0]?.split(/\s+[–|-]\s+/);
  const [fullName, targetRole] = split && split.length >= 2 ? [split[0], split.slice(1).join(' – ')] : [named[0] ?? '', named[1] ?? ''];

  const lower = ctx.text.toLowerCase();
  const skills: string[] = [];
  const addSkill = (k: string) => {
    if (k && !skills.some((x) => x.toLowerCase() === k.toLowerCase())) skills.push(k);
  };
  for (const line of sections.skills) line.split(/[,;]/).map((x) => x.trim()).forEach(addSkill);
  FAKE_SKILLS.filter((k) => new RegExp(`(^|[^a-z])${k.toLowerCase().replace(/\./g, '\\.')}($|[^a-z])`).test(lower)).forEach(addSkill);

  const sure = { reason: '', quote: '' };
  const experience = sections.experience
    .filter((l) => !NO_EXPERIENCE.test(l))
    .map((line) => {
      const m = /^(.+?) tại (.+?)(?: \(([^)]*)\))?(?:: (.+))?$/.exec(line);
      const period = m?.[3] ?? '';
      return {
        role: m?.[1] ?? '',
        company: m?.[2] ?? '',
        period,
        bullets: m ? (m[4] ? [m[4]] : []) : [line],
        check: period ? sure : { reason: 'Chưa thấy mốc thời gian của công việc này', quote: line },
      };
    });
  const projects = sections.projects.map((line) => {
    const m = /^(.{2,60}?): (.+)$/.exec(line);
    return m ? { name: m[1], tech: '', result: m[2], check: sure } : line;
  });
  const isCertificate = (l: string) => /TOEIC|IELTS|certified|certificate|chứng chỉ/i.test(l);
  const education = sections.education
    .filter((l) => !isCertificate(l))
    .map((line) => {
      const m = /^(.+?), ngành ([^,]+)(?:, (.+))?$/.exec(line);
      return m ? { school: m[1], major: m[2], period: m[3] ?? '', gpa: '', check: sure } : line;
    });
  const certificates = sections.education.filter(isCertificate).map((line) => {
    const year = /\b(?:19|20)\d{2}\b/.exec(line)?.[0] ?? '';
    return { name: line, year, check: year ? sure : { reason: 'Chưa thấy năm cấp', quote: line } };
  });
  return {
    fullName,
    targetRole,
    summary: sections.summary.join(' '),
    experience,
    projects,
    skills,
    education,
    certificates,
    languages: sections.languages,
  };
}

const FAKE_SCORES = [
  { key: 'STRUCTURE', score: 3, reason: '(Nhận xét mẫu) Các mục rõ ràng, dễ tìm.' },
  { key: 'EXPERIENCE', score: 2, reason: '(Nhận xét mẫu) Chưa nói rõ phần việc bạn tự làm và kết quả.' },
  { key: 'SKILLS', score: 3, reason: '(Nhận xét mẫu) Kỹ năng cụ thể, nên gắn với dự án.' },
  { key: 'SPELLING', score: 3, reason: '(Nhận xét mẫu) Ít lỗi, kiểm tra lại tên công nghệ.' },
];

/** Yêu cầu mẫu: tên công nghệ quen thuộc có trong JD; nằm sau chữ "ưu tiên" thì chỉ là từ khóa phụ. */
function fakeRequirements(jd: string) {
  const at = jd.toLowerCase().indexOf('ưu tiên');
  const must = at < 0 ? jd : jd.slice(0, at);
  return FAKE_SKILLS.filter((k) => mentions(jd, k)).map((name) => ({
    name,
    kind: mentions(must, name) ? 'REQUIRED' : 'KEYWORD',
    aliases: name === 'Go' ? ['Golang'] : [],
  }));
}

/** FR-40: góp ý mẫu, trích các dòng có thật trong CV (bỏ dòng đầu là họ tên/vị trí). Có JD thì thêm một mục không khớp JD. */
function fakeReview(ctx: ResumeReviewContext) {
  const lines = ctx.text.split('\n').map((l) => l.trim()).filter((l) => l.length >= 20 && l.length <= 300).slice(1);
  const kinds = [
    { category: 'VAGUE', problem: '(Góp ý mẫu) Câu chưa nói rõ phần việc của bạn.', suggestion: 'Bắt đầu bằng động từ và nêu phần bạn tự làm.' },
    { category: 'MISSING_METRIC', problem: '(Góp ý mẫu) Chưa có số liệu cho kết quả.', suggestion: 'Thêm con số, ví dụ: giảm [X%] thời gian phản hồi.' },
    { category: 'TYPO', problem: '(Góp ý mẫu) Kiểm tra lại chính tả và tên công nghệ.', suggestion: 'Viết đúng tên công nghệ, ví dụ: PostgreSQL.' },
  ];
  const items = lines.slice(0, 3).map((quote, i) => ({ ...kinds[i], quote }));
  if (ctx.jdText && lines[0]) {
    items.push({ category: 'JD_MISMATCH', quote: lines[0], problem: '(Góp ý mẫu) JD có yêu cầu mà CV chưa nhắc tới.', suggestion: 'Thêm kinh nghiệm liên quan tới yêu cầu trong JD nếu bạn có.' });
  }
  return { summary: '(Góp ý mẫu của AI giả) CV đọc được, nên thêm số liệu và nói rõ phần việc của bạn.', items, scores: FAKE_SCORES, requirements: ctx.jdText ? fakeRequirements(ctx.jdText) : [] };
}

/** FR-41: thư mẫu dựng từ dòng dự án/kinh nghiệm đầu tiên của bản chép (không bịa thêm), có chỗ trống cho họ tên. */
function fakeLetter(ctx: CoverLetterContext) {
  const highlight = resumeHighlight(ctx.snapshot) ?? (ctx.language === 'vi' ? 'các dự án trong CV' : 'the projects in my CV');
  const letter =
    ctx.language === 'vi'
      ? [
          'Kính gửi Bộ phận Tuyển dụng [Tên công ty],',
          `(Thư mẫu của AI giả) Tôi xin ứng tuyển vị trí trong mô tả công việc. Kinh nghiệm gần nhất của tôi: ${highlight}.`,
          'Tôi mong có dịp trao đổi thêm trong buổi phỏng vấn.',
          'Trân trọng,\n[Họ và tên]',
        ].join('\n\n')
      : [
          'Dear [Tên công ty] Hiring Team,',
          `(Sample letter from the fake AI) I am applying for the role in your job description. My most relevant work: ${highlight}.`,
          'I look forward to discussing it in an interview.',
          'Sincerely,\n[Họ và tên]',
        ].join('\n\n');
  return { letter };
}
