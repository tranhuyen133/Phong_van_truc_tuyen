import { expect, test, type Page, type Route } from '@playwright/test';

/**
 * Spec vong-code T4: đi hết một buổi vòng code trên trình duyệt thật (CodeMirror thật), chụp ở 1366px và 390px
 * (e2e/anh/<project>/4x-*.png) để đặt cạnh Stitch màn 35. Backend giả có trạng thái; `/opening` và `/answers` trả SSE.
 */

const USER = { id: 'u1', email: 'lan.tran@devmail.vn', name: 'Trần Thị Lan', role: 'JOB_SEEKER', emailVerified: true };
const TRACK = { id: 't-be', slug: 'backend', nameVi: 'Lập trình viên Backend', nameEn: 'Backend Developer' };
const TRACKS = [{ ...TRACK, industry: 'it', levels: ['intern', 'fresher', 'junior'], codeRound: true, criteria: [] }];
const T0 = new Date().toISOString();
const STARTER = 'def two_sum(nums, target):\n    # Viết code ở đây\n    pass\n\nnums = list(map(int, input().split()))\ntarget = int(input())\nprint(*two_sum(nums, target))\n';
const REFERENCE = [
  'def two_sum(nums, target):',
  '    seen = {}',
  '    for i, num in enumerate(nums):',
  '        if target - num in seen:',
  '            return [seen[target - num], i]',
  '        seen[num] = i',
].join('\n');
const SOLUTION = [
  'def two_sum(nums, target):',
  'seen = {}',
  'for i, num in enumerate(nums):',
  'diff = target - num',
  'if diff in seen:',
  'return [seen[diff], i]',
].join('\n');
const QUESTIONS = [
  'Chào bạn. Bạn dùng dict `seen` để làm gì, và độ phức tạp thời gian của cách này là bao nhiêu?',
  'Nếu mảng có hai số trùng nhau, ví dụ [3, 3] với target 6, code của bạn xử lý thế nào?',
];

interface Turn {
  seq: number;
  speaker: 'AI' | 'USER';
  kind: 'QUESTION' | 'FOLLOW_UP' | 'ANSWER' | 'CLOSING';
  questionIndex: number;
  text: string;
  createdAt: string;
}

const pub = (input: string, expectedOutput: string, stdout: string, status: string) => ({
  hidden: false,
  input,
  expectedOutput,
  stdout,
  stderr: status === 'RUNTIME_ERROR' ? 'Traceback (most recent call last):\n  File "main.py", line 7\nTypeError: cannot unpack non-iterable NoneType object' : '',
  status,
  timeMs: 42,
  truncated: false,
});

function backend() {
  const s = { used: 0, status: 'IN_PROGRESS' as 'IN_PROGRESS' | 'COMPLETED', q: 0, runs: 0, turns: [] as Turn[], submission: null as unknown };
  const add = (speaker: Turn['speaker'], kind: Turn['kind'], text: string) =>
    s.turns.push({ seq: s.turns.length + 1, speaker, kind, questionIndex: s.q, text, createdAt: T0 });
  const detail = () => ({
    id: 's1',
    mode: 'CODE',
    codeLanguage: 'python',
    track: TRACK,
    level: 'fresher',
    language: 'vi',
    mainQuestionCount: 3,
    hasJd: false,
    status: s.status,
    currentQuestion: s.q,
    startedAt: T0,
    endedAt: null,
    turns: s.turns,
  });
  const problem = () => ({
    title: 'Tổng hai số (Two Sum)',
    bodyMd:
      'Dòng 1: dãy số nguyên nums, cách nhau một dấu cách. Dòng 2: số nguyên target.\n\nIn ra chỉ số (bắt đầu từ 0) của hai phần tử có tổng bằng target, cách nhau một dấu cách. Mỗi đầu vào chỉ có đúng một cặp nghiệm, không dùng một phần tử hai lần.',
    difficulty: 'EASY',
    language: 'python',
    starterCode: STARTER,
    publicTests: [
      { input: '2 7 11 15\n9', expectedOutput: '0 1' },
      { input: '3 2 4\n6', expectedOutput: '1 2' },
      { input: '3 3\n6', expectedOutput: '0 1' },
    ],
    hiddenTestCount: 5,
    runsUsed: s.runs,
    runsLimit: 30,
    deadlineAt: new Date(Date.now() + 24 * 60_000 + 13_000).toISOString(),
    submission: s.submission,
    lastRunCode: null,
  });
  const sse = (route: Route, text: string, kind: Turn['kind']) => {
    const half = Math.ceil(text.length / 2);
    const done = { turnId: `t${s.turns.length}`, kind, questionIndex: s.q, sessionStatus: s.status, text };
    return route.fulfill({
      status: 200,
      contentType: 'text/event-stream; charset=utf-8',
      body:
        `event: delta\ndata: ${JSON.stringify({ text: text.slice(0, half) })}\n\n` +
        `event: delta\ndata: ${JSON.stringify({ text: text.slice(half) })}\n\n` +
        `event: done\ndata: ${JSON.stringify(done)}\n\n`,
    });
  };

  return async (route: Route) => {
    const req = route.request();
    const path = new URL(req.url()).pathname.replace(/^\/api/, '');
    const json = (status: number, body?: unknown) =>
      route.fulfill({ status, contentType: 'application/json', body: body === undefined ? '' : JSON.stringify(body) });
    const m = req.method();

    if (path === '/auth/me') return json(200, USER);
    if (path === '/tracks') return json(200, TRACKS);
    if (path === '/me/practice-quota') return json(200, { limit: 3, usedToday: s.used, remaining: 3 - s.used });
    if (path === '/practice-sessions' && m === 'POST') {
      const body = req.postDataJSON() as { mode?: string; codeLanguage?: string; mainQuestionCount: number };
      expect(body).toMatchObject({ mode: 'CODE', codeLanguage: 'python', mainQuestionCount: 3 });
      s.used += 1;
      return json(201, detail());
    }
    if (path === '/practice-sessions/s1') return json(200, detail());
    if (path === '/practice-sessions/s1/problem') return json(200, problem());
    if (path === '/practice-sessions/s1/runs') {
      s.runs += 1;
      await new Promise((r) => setTimeout(r, 300));
      return json(200, {
        kind: 'RUN',
        passed: 2,
        total: 3,
        createdAt: T0,
        results: [pub('2 7 11 15\n9', '0 1', '0 1\n', 'PASSED'), pub('3 2 4\n6', '1 2', '1 2\n', 'PASSED'), pub('3 3\n6', '0 1', '', 'RUNTIME_ERROR')],
      });
    }
    if (path === '/practice-sessions/s1/submit') {
      const { code } = req.postDataJSON() as { code: string };
      const outcome = {
        kind: 'SUBMIT',
        passed: 7,
        total: 8,
        createdAt: T0,
        results: [
          pub('2 7 11 15\n9', '0 1', '0 1\n', 'PASSED'),
          pub('3 2 4\n6', '1 2', '1 2\n', 'PASSED'),
          pub('3 3\n6', '0 1', '0 1\n', 'PASSED'),
          ...['PASSED', 'PASSED', 'PASSED', 'PASSED', 'TIMEOUT'].map((status) => ({ hidden: true, status, timeMs: status === 'TIMEOUT' ? 5000 : 40 })),
        ],
      };
      s.submission = { ...outcome, code };
      return json(200, outcome);
    }
    if (path === '/practice-sessions/s1/opening') {
      s.q = 1;
      add('AI', 'QUESTION', QUESTIONS[0]);
      return sse(route, QUESTIONS[0], 'QUESTION');
    }
    if (path === '/practice-sessions/s1/answers') {
      const { text } = req.postDataJSON() as { text: string };
      add('USER', 'ANSWER', text);
      s.q = 2;
      add('AI', 'QUESTION', QUESTIONS[1]);
      return sse(route, QUESTIONS[1], 'QUESTION');
    }
    if (path === '/practice-sessions/s1/end') {
      s.status = 'COMPLETED';
      return json(200, detail());
    }
    if (path === '/practice-sessions/s1/feedback') {
      return json(200, {
        sessionId: 's1',
        mode: 'CODE',
        trackName: TRACK.nameVi,
        level: 'fresher',
        averageScore: 3,
        createdAt: T0,
        durationSec: 1574,
        problemTitle: 'Tổng hai số (Two Sum)',
        referenceSolution: { language: 'python', code: REFERENCE },
        turns: s.turns.map((t, i) => ({ ...t, offsetSec: 960 + i * 45 })),
        submission: { language: 'python', ...(s.submission as object) },
        ratings: [
          ['code_correctness', 'Độ đúng', 3, '7/8 test đạt; một test ẩn quá thời gian.', 'for i, num in enumerate(nums)'],
          ['code_problem_solving', 'Giải quyết vấn đề', 4, 'Chọn ngay cách dùng dict, giải thích được vì sao O(n).', 'seen = {}'],
          ['code_quality', 'Chất lượng code', 3, 'Tên biến rõ, nhưng chưa xử lý đầu vào rỗng.', ''],
          ['code_explanation', 'Giải thích', 3, 'Trả lời đúng về độ phức tạp, ví dụ còn ngắn.', 'tra cứu dict là O(1)'],
        ].map(([criterionKey, name, score, reason, evidence]) => ({
          criterionKey,
          name,
          description: '',
          score,
          reason,
          evidence,
          turnSeq: criterionKey === 'code_explanation' ? 2 : null,
        })),
        strengths: ['Chọn cấu trúc dữ liệu phù hợp', 'Nêu được độ phức tạp'],
        improvements: ['Thử trường hợp biên trước khi nộp.', 'Nói giả định về đầu vào.', 'Giải thích kèm một ví dụ chạy tay.'],
      });
    }
    if (path === '/practice-sessions' && m === 'GET') return json(200, []);
    return json(404, { statusCode: 404, message: 'Not Found' });
  };
}

const errors: string[] = [];

test.beforeEach(async ({ page }) => {
  errors.length = 0;
  page.on('console', (msg) => {
    if (msg.type() === 'error' && !msg.text().startsWith('Failed to load resource')) errors.push(msg.text());
  });
  page.on('pageerror', (e) => errors.push(e.message));
  await page.route('**/api/**', backend());
  await page.addInitScript(() => localStorage.setItem('interviewhub.token', 'tok'));
});

test.afterEach(async ({ page }) => {
  const width = page.viewportSize()?.width ?? 0;
  const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
  expect(scrollWidth, 'không được cuộn ngang').toBeLessThanOrEqual(width);
  expect(errors, 'console không có lỗi').toEqual([]);
});

async function shot(page: Page, name: string) {
  await page.evaluate(() => document.fonts.ready);
  // Tắt hiệu ứng chuyển màu: Chrome chạy ngầm có lúc chụp đúng giữa hiệu ứng (nút tab nửa xanh nửa trắng).
  await page.screenshot({ path: `e2e/anh/${test.info().project.name}/${name}.png`, fullPage: true, animations: 'disabled' });
}

test('Đi hết một buổi vòng code: thiết lập → đề + editor → chạy thử → nộp → AI hỏi → nhận xét', async ({ page }) => {
  const mobile = test.info().project.name === 'mobile';

  await page.goto('/luyen-tap/thiet-lap');
  await page.getByRole('radio', { name: 'Viết code' }).check();
  await expect(page.getByRole('radio', { name: 'Python' })).toBeChecked();
  await expect(page.getByLabel(/Mô tả công việc/)).toHaveCount(0);
  await shot(page, '40-thiet-lap-vong-code');
  await page.getByRole('button', { name: 'Bắt đầu luyện' }).click();

  await expect(page).toHaveURL(/\/luyen-tap\/s1$/);
  const editor = page.getByRole('textbox', { name: 'Code của bạn' });
  await expect(editor).toContainText('def two_sum');
  await expect(page.getByRole('timer')).toContainText(/24:1\d/);

  // Gõ lời giải thật trong CodeMirror (tự thụt dòng sau dấu hai chấm).
  await editor.click();
  await page.keyboard.press('ControlOrMeta+a');
  await page.keyboard.press('Backspace');
  await page.keyboard.type(SOLUTION);
  await expect(editor).toContainText('return [seen[diff], i]');

  if (mobile) {
    await expect(page.getByText('Nên dùng máy tính cho vòng code')).toBeVisible();
    await page.getByRole('radio', { name: 'Đề' }).click();
    await expect(page.getByRole('heading', { name: 'Tổng hai số (Two Sum)' })).toBeVisible();
    await shot(page, '41-phong-code-de');
    await page.getByRole('radio', { name: 'Code' }).click();
  }
  await shot(page, '42-phong-code');
  await page.context().setOffline(true);
  await expect(page.getByText('Code bạn đã gõ vẫn được giữ')).toBeVisible();
  await shot(page, '42b-phong-code-mat-mang');
  await page.context().setOffline(false);
  await expect(page.getByText(/Mất kết nối/)).toBeHidden();

  await page.getByRole('button', { name: 'Chạy thử' }).click();
  await expect(page.getByRole('button', { name: /Đang chạy/ })).toBeDisabled();
  const results = page.getByRole('region', { name: 'Kết quả' });
  await expect(results.getByText('2/3 test đạt')).toBeVisible();
  await expect(results.getByText(/TypeError/)).toBeVisible();
  await expect(page.getByText('Đã chạy 1/30 lần')).toBeVisible();
  await shot(page, '43-phong-code-chay-thu');

  await page.getByRole('button', { name: 'Nộp bài' }).click();
  const dialog = page.getByRole('dialog', { name: 'Nộp bài?' });
  await expect(dialog).toContainText('test ẩn');
  await shot(page, '44-phong-code-hop-nop');
  await dialog.getByRole('button', { name: 'Nộp bài' }).click();

  await expect(page.getByText(QUESTIONS[0])).toBeVisible();
  const answer = page.getByLabel('Câu trả lời của bạn');
  await answer.fill('seen lưu số đã gặp và chỉ số của nó; tra cứu dict là O(1) nên cả bài là O(n) thời gian, O(n) bộ nhớ.');
  await page.getByRole('button', { name: 'Gửi' }).click();
  await expect(page.getByText(QUESTIONS[1])).toBeVisible();
  await shot(page, '45-phong-code-trao-doi');

  if (mobile) {
    await page.getByRole('radio', { name: 'Code' }).click();
    await expect(page.getByText('Đã nộp, code bị khóa')).toBeVisible();
    await expect(page.getByRole('region', { name: 'Kết quả' }).getByText('7/8 test đạt')).toBeVisible();
    await shot(page, '46-phong-code-da-nop');
  } else {
    await expect(page.getByRole('region', { name: 'Kết quả' }).getByText('7/8 test đạt')).toBeVisible();
    await expect(editor).toHaveAttribute('contenteditable', 'false');
  }

  await page.getByRole('button', { name: 'Kết thúc buổi' }).click();
  await page.getByRole('button', { name: 'Kết thúc và chấm điểm' }).click();
  await expect(page).toHaveURL(/\/luyen-tap\/s1\/nhan-xet$/);
  const block = page.getByRole('region', { name: 'Bài nộp' });
  await expect(block).toContainText('7/8 test đạt');
  await expect(block).toContainText('Test ẩn 5');
  await expect(block.getByRole('figure', { name: 'Lời giải tham khảo' })).toBeVisible();
  await expect(page.getByRole('article')).toHaveCount(4);
  await shot(page, '47-nhan-xet-vong-code');
});

test('Khổ máy tính bảng (784px): nút trên đầu phòng code không bị xuống dòng', async ({ page }) => {
  // Lỗi thấy khi chạy thật ở 784px (800px trừ thanh cuộn): "Kết thúc buổi" xuống 3 dòng vì tiêu đề dài chiếm chỗ.
  await page.setViewportSize({ width: 784, height: 900 });
  await page.goto('/luyen-tap/s1');
  const end = page.getByRole('button', { name: 'Kết thúc buổi' });
  await expect(end).toBeVisible();
  // Nút cao cố định nên chữ xuống dòng không làm nút cao lên mà tràn ra ngoài: so chiều cao nội dung với khung.
  const overflow = (el: HTMLElement | SVGElement) => el.scrollHeight - el.clientHeight;
  expect(await end.evaluate(overflow), 'chữ trong nút không tràn').toBeLessThanOrEqual(1);
  expect(await page.getByRole('timer').evaluate(overflow), 'đồng hồ không tràn').toBeLessThanOrEqual(1);
});
