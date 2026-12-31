/**
 * Cổng duy nhất để frontend gọi backend.
 * Trình duyệt gọi `/api/...`; next.config.ts chuyển tiếp sang backend (cổng 4000),
 * nên không cần bật CORS ở backend.
 */

const API_BASE = '/api';
const NETWORK_ERROR = 'Không kết nối được máy chủ. Vui lòng thử lại.';
const GENERIC_ERROR = 'Đã có lỗi xảy ra. Vui lòng thử lại.';

export class ApiError extends Error {
  readonly status: number;
  readonly messages: string[];
  /** Mã lỗi riêng backend gửi kèm (ví dụ `EMAIL_NOT_VERIFIED`) để phân biệt các lỗi cùng mã HTTP. */
  readonly code?: string;

  constructor(status: number, messages: string[], code?: string) {
    super(messages.join('. '));
    this.name = 'ApiError';
    this.status = status;
    this.messages = messages;
    this.code = code;
  }
}

type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

export interface RequestOptions {
  method?: HttpMethod;
  body?: unknown;
  token?: string | null;
}

function readMessages(body: unknown): string[] {
  if (typeof body !== 'object' || body === null || !('message' in body)) return [GENERIC_ERROR];
  const { message } = body as { message: unknown };
  if (typeof message === 'string' && message.length > 0) return [message];
  if (Array.isArray(message)) {
    const texts = message.filter((m): m is string => typeof m === 'string');
    if (texts.length > 0) return texts;
  }
  return [GENERIC_ERROR];
}

function readCode(body: unknown): string | undefined {
  if (typeof body !== 'object' || body === null || !('code' in body)) return undefined;
  const { code } = body as { code: unknown };
  return typeof code === 'string' ? code : undefined;
}

async function parseJson(res: Response): Promise<unknown> {
  const text = await res.text();
  if (text.length === 0) return undefined;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return undefined;
  }
}

async function send(path: string, options: RequestOptions): Promise<Response> {
  const { method = 'GET', body, token } = options;
  const headers = new Headers({ Accept: 'application/json' });
  // FormData (tải file): trình duyệt tự đặt Content-Type multipart kèm boundary.
  const form = typeof FormData !== 'undefined' && body instanceof FormData;
  if (body !== undefined && !form) headers.set('Content-Type', 'application/json');
  if (token) headers.set('Authorization', `Bearer ${token}`);

  try {
    return await fetch(`${API_BASE}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : form ? (body as FormData) : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, [NETWORK_ERROR]);
  }
}

export async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const res = await send(path, options);
  const data = await parseJson(res);
  if (!res.ok) throw new ApiError(res.status, readMessages(data), readCode(data));
  return data as T;
}

/** Tải file (không phải JSON). Lỗi thì backend vẫn trả JSON như thường. */
async function requestBlob(path: string, token: string): Promise<Blob> {
  const res = await send(path, { token });
  if (!res.ok) {
    const data = await parseJson(res);
    throw new ApiError(res.status, readMessages(data), readCode(data));
  }
  return res.blob();
}

/** Bỏ trường rỗng; không còn trường nào thì chuỗi rỗng. */
function query(q: object): string {
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(q)) if (v) params.set(k, v);
  const qs = params.toString();
  return qs ? `?${qs}` : '';
}

/* ---------- Tài khoản (khớp backend/src/auth) ---------- */

/** Khớp enum UserRole của backend (cột users.role): người tìm việc hoặc quản trị. */
export type Role = 'JOB_SEEKER' | 'ADMIN' | 'INTERVIEWER';

export interface PublicUser {
  id: string;
  email: string;
  name: string;
  role: Role;
  /** FR-01b: chưa xác minh thì không tạo được buổi luyện. */
  emailVerified: boolean;
  /** FR-37: đã bật xác thực 2 lớp. Backend luôn gửi; thiếu (bản cũ) thì coi như không biết. */
  twoFactorEnabled?: boolean;
}

export interface AuthResult {
  accessToken: string;
  user: PublicUser;
}

/** FR-37: mật khẩu đúng nhưng tài khoản đã bật 2FA: cần bước 2 với vé (hạn 5 phút). */
export interface TwoFactorChallenge {
  twoFactorRequired: true;
  ticket: string;
  email: string;
}

export type LoginResult = AuthResult | TwoFactorChallenge;

export function isTwoFactorChallenge(result: LoginResult): result is TwoFactorChallenge {
  return 'twoFactorRequired' in result && result.twoFactorRequired === true;
}

/** Bước 2 của đăng nhập: đúng một trong hai loại mã. */
export type LoginTwoFactorInput = { ticket: string } & ({ code: string } | { backupCode: string });

export interface TwoFactorSetup {
  secret: string;
  otpauthUrl: string;
}

export interface LoginInput {
  email: string;
  password: string;
}

export interface RegisterInput {
  name: string;
  email: string;
  password: string;
  /** FR-01a: backend bắt buộc `true`. */
  ageConfirmed: true;
}

export interface ResetPasswordInput {
  token: string;
  password: string;
}

export interface ChangePasswordInput {
  currentPassword: string;
  newPassword: string;
}

export interface UpdateProfileInput {
  name: string;
}

export interface DeleteAccountInput {
  password: string;
}

export const authApi = {
  /** FR-37: tài khoản đã bật 2FA thì nhận TwoFactorChallenge thay cho token. */
  login: (input: LoginInput) => request<LoginResult>('/auth/login', { method: 'POST', body: input }),
  /** FR-37: vé + mã 6 số hoặc mã dự phòng. Sai → 401; sai 5 lần → 429; vé hết hạn → 401. */
  loginTwoFactor: (input: LoginTwoFactorInput) => request<AuthResult>('/auth/login/2fa', { method: 'POST', body: input }),
  register: (input: RegisterInput) => request<AuthResult>('/auth/register', { method: 'POST', body: input }),
  me: (token: string) => request<PublicUser>('/auth/me', { token }),
  /** FR-01b: bấm link trong email. */
  verifyEmail: (token: string) => request<{ email: string }>('/auth/verify-email', { method: 'POST', body: { token } }),
  /** Luôn 204 (không lộ email nào đã đăng ký); gửi quá nhanh → 429. */
  resendVerification: (email: string) => request<void>('/auth/resend-verification', { method: 'POST', body: { email } }),
  /** Luôn 204, kể cả email không có tài khoản. */
  forgotPassword: (email: string) => request<void>('/auth/forgot-password', { method: 'POST', body: { email } }),
  /** Đổi mật khẩu bằng link email; mọi phiên đăng nhập cũ hết hiệu lực. */
  resetPassword: (input: ResetPasswordInput) => request<void>('/auth/reset-password', { method: 'POST', body: input }),
  /** Đổi mật khẩu khi đang đăng nhập; trả token mới, token cũ (thiết bị khác) hết hiệu lực. Sai mật khẩu hiện tại → 401. */
  changePassword: (token: string, input: ChangePasswordInput) =>
    request<{ accessToken: string }>('/me/password', { method: 'POST', body: input, token }),
  /** Sửa họ tên. */
  updateProfile: (token: string, input: UpdateProfileInput) =>
    request<PublicUser>('/me', { method: 'PATCH', body: input, token }),
  /** FR-22: xóa thật tài khoản; sai mật khẩu → 401. */
  deleteAccount: (token: string, input: DeleteAccountInput) => request<void>('/me', { method: 'DELETE', body: input, token }),
  /** DELETE /me/practice-data (FR-14) */
  deletePracticeData: (token: string) => request<void>('/me/practice-data', { method: 'DELETE', token }),
};

/** FR-37: bật/tắt xác thực 2 lớp (specs/xac-thuc-2-lop). */
export const twoFactorApi = {
  /** Khóa mới (lần duy nhất khóa được trả ra). Đã bật → 409. */
  setup: (token: string) => request<TwoFactorSetup>('/me/2fa/setup', { method: 'POST', token }),
  /** Mã đúng → bật, trả 10 mã dự phòng (hiện một lần). Mã sai → 400. */
  enable: (token: string, code: string) =>
    request<{ backupCodes: string[] }>('/me/2fa/enable', { method: 'POST', body: { code }, token }),
  /** Mật khẩu + mã 6 số hoặc mã dự phòng. Sai → 401. */
  disable: (token: string, input: { password: string; code: string }) =>
    request<void>('/me/2fa/disable', { method: 'POST', body: input, token }),
};

/* ---------- Luyện phỏng vấn (khớp backend/src/practice) ---------- */

export type PracticeLanguage = 'vi' | 'en';
export type PracticeStatus = 'IN_PROGRESS' | 'COMPLETED' | 'ABANDONED';
export type TurnKind = 'QUESTION' | 'FOLLOW_UP' | 'ANSWER' | 'CLOSING';
/** Spec vong-code: buổi hỏi đáp (mặc định) hay vòng code. */
export type PracticeMode = 'VERBAL' | 'CODE';
export type CodeLanguage = 'python' | 'javascript';

export interface Track {
  id: string;
  industry: string;
  slug: string;
  nameVi: string;
  nameEn: string;
  levels: string[];
  /** FR-48: có đề vòng code cho vị trí này; false thì màn chọn buổi không hiện "Vòng code". */
  codeRound: boolean;
  criteria: { key: string; nameVi: string; nameEn: string; description: string }[];
}

export interface Turn {
  seq: number;
  speaker: 'AI' | 'USER';
  kind: TurnKind;
  questionIndex: number;
  text: string;
  createdAt: string;
}

export interface SessionDetail {
  id: string;
  mode: PracticeMode;
  /** Chỉ có ở buổi vòng code. */
  codeLanguage: CodeLanguage | null;
  track: { id: string; slug: string; nameVi: string; nameEn: string };
  level: string;
  language: PracticeLanguage;
  mainQuestionCount: number;
  hasJd: boolean;
  /** FR-39: buổi có dùng CV. */
  hasResume: boolean;
  status: PracticeStatus;
  currentQuestion: number;
  startedAt: string;
  endedAt: string | null;
  turns: Turn[];
}

export interface SessionSummary {
  id: string;
  mode: PracticeMode;
  trackName: string;
  level: string;
  language: PracticeLanguage;
  mainQuestionCount: number;
  status: PracticeStatus;
  startedAt: string;
  endedAt: string | null;
  averageScore: number | null;
}

export type Score = 1 | 2 | 3 | 4;

export interface Feedback {
  sessionId: string;
  mode: PracticeMode;
  /** Vòng code: bài đã nộp và kết quả chấm; buổi hỏi đáp: null. */
  submission: { language: CodeLanguage; code: string; passed: number; total: number; results: TestResult[] } | null;
  /** Vòng code: tên đề. */
  problemTitle: string | null;
  /** Đáp án mẫu, chỉ có khi buổi code đã xong và đáp án đã qua kiểm. */
  referenceSolution: { language: CodeLanguage; code: string } | null;
  trackName: string;
  level: string;
  durationSec: number | null;
  ratings: {
    criterionKey: string;
    name: string;
    description: string;
    score: Score;
    reason: string;
    evidence: string;
    /** Lượt trả lời có chứa câu trích; null = không tìm thấy. */
    turnSeq: number | null;
  }[];
  /** `offsetSec`: số giây từ đầu buổi. */
  turns: { seq: number; speaker: 'AI' | 'USER'; kind: TurnKind; text: string; offsetSec: number }[];
  averageScore: number;
  strengths: string[];
  improvements: string[];
  createdAt: string;
}

export interface Quota {
  limit: number;
  usedToday: number;
  remaining: number;
}

export interface CreateSessionInput {
  trackId: string;
  level: string;
  language: PracticeLanguage;
  mainQuestionCount: number;
  jdText?: string;
  /** FR-39: CV đã lưu dùng cho buổi hỏi đáp. */
  resumeId?: string;
  mode?: PracticeMode;
  /** Bắt buộc khi `mode` là CODE. */
  codeLanguage?: CodeLanguage;
}

/** Lượt AI đã lưu, gửi ở sự kiện `done` cuối stream (khớp backend TurnDone). */
export interface TurnDone {
  turnId: string;
  kind: TurnKind;
  questionIndex: number;
  sessionStatus: PracticeStatus;
  text: string;
}

/** Tách một sự kiện SSE: dòng `event:` và các dòng `data:`. */
function parseSseEvent(block: string): { event: string; data: string } {
  let event = 'message';
  const data: string[] = [];
  for (const line of block.split('\n')) {
    if (line.startsWith('event:')) event = line.slice(6).trim();
    else if (line.startsWith('data:')) data.push(line.slice(5).trimStart());
  }
  return { event, data: data.join('\n') };
}

/** Mã của ApiError khi bên gọi tự hủy stream (bấm "Kết thúc", rời trang): giao diện không báo lỗi. */
export const ABORTED = 'ABORTED';

function abortedError(): ApiError {
  return new ApiError(0, ['Đã hủy.'], ABORTED);
}

/**
 * FR-07: một lượt AI qua SSE trên POST. `onDelta` nhận từng mẩu chữ; trả lượt đã lưu ở `done`.
 * Lỗi trước stream (JSON 4xx/5xx), sự kiện `error`, hay stream đứt khi chưa có `done` đều thành ApiError.
 */
async function streamTurn(
  path: string,
  token: string,
  body: unknown,
  onDelta: (text: string) => void,
  signal?: AbortSignal,
): Promise<TurnDone> {
  if (signal?.aborted) throw abortedError();
  const headers = new Headers({ Accept: 'text/event-stream', Authorization: `Bearer ${token}` });
  if (body !== undefined) headers.set('Content-Type', 'application/json');
  let res: Response;
  try {
    res = await fetch(`${API_BASE}${path}`, {
      method: 'POST',
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal,
    });
  } catch {
    throw signal?.aborted ? abortedError() : new ApiError(0, [NETWORK_ERROR]);
  }
  if (!res.ok || !res.body) {
    const data = await parseJson(res);
    throw new ApiError(res.status, readMessages(data), readCode(data));
  }

  const reader = res.body.getReader();
  // Hủy thì dừng bộ đọc ngay (không trông vào việc fetch tự làm lỗi stream): read() đang chờ trả done.
  const onAbort = () => void reader.cancel().catch(() => undefined);
  signal?.addEventListener('abort', onAbort, { once: true });
  const decoder = new TextDecoder();
  let buffer = '';
  try {
    for (;;) {
      const { value, done } = await reader.read();
      buffer += value ? decoder.decode(value, { stream: !done }) : '';
      buffer = buffer.replace(/\r\n/g, '\n');
      let cut = buffer.indexOf('\n\n');
      while (cut >= 0) {
        const { event, data } = parseSseEvent(buffer.slice(0, cut));
        buffer = buffer.slice(cut + 2);
        cut = buffer.indexOf('\n\n');
        if (event === 'delta') {
          const d = JSON.parse(data) as { text?: unknown };
          if (typeof d.text === 'string') onDelta(d.text);
        } else if (event === 'done') {
          return JSON.parse(data) as TurnDone;
        } else if (event === 'error') {
          const e = JSON.parse(data) as unknown;
          throw new ApiError(503, readMessages(e), readCode(e));
        }
      }
      if (done) break;
    }
  } catch (err) {
    if (signal?.aborted) throw abortedError();
    if (err instanceof ApiError) throw err;
    throw new ApiError(0, [NETWORK_ERROR]);
  } finally {
    signal?.removeEventListener('abort', onAbort);
    reader.releaseLock();
  }
  throw signal?.aborted ? abortedError() : new ApiError(0, [NETWORK_ERROR]);
}

export const practiceApi = {
  tracks: (token: string) => request<Track[]>('/tracks', { token }),
  consent: (token: string) => request<{ dataConsentAt: string }>('/me/consent', { method: 'POST', token }),
  quota: (token: string) => request<Quota>('/me/practice-quota', { token }),
  create: (token: string, input: CreateSessionInput) =>
    request<SessionDetail>('/practice-sessions', { method: 'POST', body: input, token }),
  list: (token: string) => request<SessionSummary[]>('/practice-sessions', { token }),
  get: (token: string, id: string) => request<SessionDetail>(`/practice-sessions/${encodeURIComponent(id)}`, { token }),
  end: (token: string, id: string) =>
    request<SessionDetail>(`/practice-sessions/${encodeURIComponent(id)}/end`, { method: 'POST', token }),
  feedback: (token: string, id: string) =>
    request<Feedback>(`/practice-sessions/${encodeURIComponent(id)}/feedback`, { token }),
  /** Buổi mới cùng thiết lập (vòng code: cùng đề); tính một lượt. Đề hoặc vị trí đã tắt → 422. */
  retry: (token: string, id: string) =>
    request<SessionDetail>(`/practice-sessions/${encodeURIComponent(id)}/retry`, { method: 'POST', token }),
  remove: (token: string, id: string) =>
    request<void>(`/practice-sessions/${encodeURIComponent(id)}`, { method: 'DELETE', token }),
  /** FR-07: câu hỏi đầu qua stream. Vòng code: gọi sau khi nộp bài (trước đó → 409). */
  opening: (token: string, id: string, onDelta: (text: string) => void, signal?: AbortSignal) =>
    streamTurn(`/practice-sessions/${encodeURIComponent(id)}/opening`, token, undefined, onDelta, signal),
  /** FR-07: trả lời, nhận lượt AI tiếp theo qua stream. `signal`: hủy giữa chừng (lỗi mã `ABORTED`). */
  answerStream: (token: string, id: string, text: string, onDelta: (text: string) => void, signal?: AbortSignal) =>
    streamTurn(`/practice-sessions/${encodeURIComponent(id)}/answers`, token, { text }, onDelta, signal),
};

/* ---------- Vòng code (khớp backend/src/code-round, spec vong-code) ---------- */

export type TestStatus = 'PASSED' | 'WRONG_ANSWER' | 'RUNTIME_ERROR' | 'TIMEOUT' | 'MEMORY_LIMIT' | 'OUTPUT_LIMIT';

export interface PublicTestResult {
  hidden: false;
  input: string;
  expectedOutput: string;
  /** Cắt ở 2 KB (`truncated`). */
  stdout: string;
  stderr: string;
  status: TestStatus;
  timeMs: number;
  truncated: boolean;
}

/** Test ẩn: chỉ trạng thái, không có input, đáp án hay output. */
export interface HiddenTestResult {
  hidden: true;
  status: TestStatus;
  timeMs: number;
}

export type TestResult = PublicTestResult | HiddenTestResult;

export interface RunOutcome {
  kind: 'RUN' | 'SUBMIT';
  passed: number;
  total: number;
  results: TestResult[];
  createdAt: string;
}

export interface CodeProblem {
  title: string;
  bodyMd: string;
  difficulty: 'EASY' | 'MEDIUM' | 'HARD';
  language: CodeLanguage;
  starterCode: string;
  publicTests: { input: string; expectedOutput: string }[];
  hiddenTestCount: number;
  runsUsed: number;
  runsLimit: number;
  /** Giờ bắt đầu + 45 phút. */
  deadlineAt: string;
  submission: (RunOutcome & { code: string }) | null;
  /** Code của lần chạy thử gần nhất (khôi phục khi mất bản nháp). */
  lastRunCode: string | null;
  /** Kết quả lần chạy thử gần nhất (chỉ test công khai), để tải lại trang vẫn thấy. */
  lastRun: RunOutcome | null;
}

export const codeApi = {
  problem: (token: string, id: string) => request<CodeProblem>(`/practice-sessions/${encodeURIComponent(id)}/problem`, { token }),
  /** Chạy test công khai. Hết 30 lượt → 429; đã nộp → 409; máy chấm bận → 503. */
  run: (token: string, id: string, code: string) =>
    request<RunOutcome>(`/practice-sessions/${encodeURIComponent(id)}/runs`, { method: 'POST', body: { code }, token }),
  /** Nộp một lần: chạy cả test ẩn, khóa code. Nộp lần hai → 409. */
  submit: (token: string, id: string, code: string) =>
    request<RunOutcome>(`/practice-sessions/${encodeURIComponent(id)}/submit`, { method: 'POST', body: { code }, token }),
};

// ===== Tiến bộ (backend/src/progress, spec tien-bo) =====

export interface ProgressPoint {
  sessionId: string;
  /** Ngày giờ VN, "YYYY-MM-DD". */
  date: string;
  level: string;
  averageScore: number;
  durationSec: number | null;
  scores: Record<string, Score | null>;
}

export interface Progress {
  track: { id: string; slug: string; nameVi: string; nameEn: string } | null;
  practicedTracks: { id: string; slug: string; nameVi: string; sessions: number }[];
  criteria: { key: string; name: string }[];
  /** Cũ → mới. */
  points: ProgressPoint[];
  summary: {
    latestAverage: number | null;
    firstAverage: number | null;
    perCriterion: { key: string; latest: number | null; change: number | null }[];
    strongest: string | null;
    weakest: string | null;
    latestStrengths: string[];
    latestImprovements: string[];
  };
}

export interface Activity {
  days: { date: string; count: number }[];
  totalSessions: number;
  currentStreak: number;
  longestStreak: number;
}

export const progressApi = {
  get: (token: string, q: { trackId?: string; limit?: number; mode?: PracticeMode } = {}) => {
    const params = new URLSearchParams();
    if (q.trackId) params.set('trackId', q.trackId);
    if (q.limit) params.set('limit', String(q.limit));
    if (q.mode) params.set('mode', q.mode);
    const qs = params.toString();
    return request<Progress>(`/progress${qs ? `?${qs}` : ''}`, { token });
  },
  activity: (token: string) => request<Activity>('/progress/activity', { token }),
};

/* ---------- Quản trị (khớp backend/src/admin, spec quan-tri-chi-phi) ---------- */

/** FR-47 (specs/bao-cao-quan-tri): chỉ số tổng, không có thông tin cá nhân. */
export interface AdminReportDay {
  day: string;
  sessions: number;
  completed: number;
  aiCostUsd: number;
  activeUsers: number;
}

export interface AdminReport {
  from: string;
  to: string;
  /** completionRate: phần trăm, 1 chữ số thập phân. activeUsers: người khác nhau trong cả khoảng. */
  totals: { sessions: number; completed: number; completionRate: number; aiCostUsd: number; activeUsers: number };
  days: AdminReportDay[];
}

export interface UsageReport {
  /** 'YYYY-MM' theo giờ Việt Nam. */
  month: string;
  budgetUsd: number;
  spentUsd: number;
  /** Phần trăm đã dùng so với trần (1 chữ số thập phân). */
  percent: number;
  aiEnabled: boolean;
  byPurpose: Array<{ purpose: 'TURN' | 'FEEDBACK'; spentUsd: number; calls: number }>;
  /** Số buổi được tạo mỗi ngày (buổi đã xóa vẫn tính). */
  sessionsByDay: Array<{ day: string; count: number }>;
}

/** Đơn trong trang quản trị (không có email/tên người mua, spec goi-tra-phi quyết định 4). */
export interface AdminOrder {
  orderCode: number;
  planCode: string;
  amountVnd: number;
  status: 'PENDING' | 'PAID' | 'CANCELLED' | 'EXPIRED' | 'FAILED' | 'AMOUNT_MISMATCH';
  createdAt: string;
  paidAt: string | null;
}

export interface AdminOrdersReport {
  /** 'YYYY-MM' theo giờ Việt Nam. */
  month: string;
  /** Tổng đơn PAID có ngày trả trong tháng. */
  revenueVnd: number;
  paidCount: number;
  /** Đơn tạo trong tháng, mới trước, tối đa 500. */
  orders: AdminOrder[];
}

export interface GrantProInput {
  email: string;
  days: number;
  reason: string;
}

export const adminApi = {
  /** FR-47: báo cáo theo khoảng ngày giờ VN (hai đầu đều tính, tối đa 366 ngày). */
  report: (token: string, from: string, to: string) =>
    request<AdminReport>(`/admin/report?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`, { token }),
  /** FR-20: chỉ ADMIN; không gửi tháng = tháng hiện tại. */
  usage: (token: string, month?: string) =>
    request<UsageReport>(month ? `/admin/usage?month=${encodeURIComponent(month)}` : '/admin/usage', { token }),
  /** Spec quan-tri-don: đơn và doanh thu tháng; không gửi tháng = tháng hiện tại. */
  orders: (token: string, month?: string) =>
    request<AdminOrdersReport>(month ? `/admin/billing/orders?month=${encodeURIComponent(month)}` : '/admin/billing/orders', { token }),
  /** Cấp Pro tay, cộng dồn như mua; ghi sổ ADMIN kèm lý do. */
  grantPro: (token: string, input: GrantProInput) =>
    request<{ proUntil: string }>('/admin/billing/grants', { method: 'POST', token, body: input }),
  /** Spec cai-dat-phong-van: cài đặt không gian phỏng vấn. */
  workspace: (token: string) => request<Workspace>('/admin/workspace', { token }),
  updateWorkspace: (token: string, input: WorkspaceInput) => request<Workspace>('/admin/workspace', { method: 'PATCH', token, body: input }),
  uploadLogo: (token: string, file: File) => {
    const body = new FormData();
    body.append('file', file);
    return request<Workspace>('/admin/workspace/logo', { method: 'PUT', token, body });
  },
  removeLogo: (token: string) => request<Workspace>('/admin/workspace/logo', { method: 'DELETE', token }),
  members: (token: string) => request<MemberList>('/admin/members', { token }),
  /** Tối đa 10 email; mỗi email một kết quả riêng. */
  inviteMembers: (token: string, emails: string[]) =>
    request<{ results: InviteResult[] }>('/admin/members/invites', { method: 'POST', token, body: { emails } }),
  /** Tạo link mới, link trong thư cũ hết dùng được. */
  resendInvite: (token: string, id: string) =>
    request<{ sent: boolean }>(`/admin/members/invites/${encodeURIComponent(id)}/resend`, { method: 'POST', token }),
  cancelInvite: (token: string, id: string) =>
    request<void>(`/admin/members/invites/${encodeURIComponent(id)}`, { method: 'DELETE', token }),
  scorecardTemplates: (token: string) => request<ScorecardTemplate[]>('/admin/scorecard-templates', { token }),
  createScorecardTemplate: (token: string, input: ScorecardInput) =>
    request<ScorecardTemplate>('/admin/scorecard-templates', { method: 'POST', token, body: input }),
  replaceScorecardTemplate: (token: string, id: string, input: ScorecardInput) =>
    request<ScorecardTemplate>(`/admin/scorecard-templates/${encodeURIComponent(id)}`, { method: 'PUT', token, body: input }),
  duplicateScorecardTemplate: (token: string, id: string) =>
    request<ScorecardTemplate>(`/admin/scorecard-templates/${encodeURIComponent(id)}/duplicate`, { method: 'POST', token }),
  setDefaultScorecardTemplate: (token: string, id: string) =>
    request<ScorecardTemplate>(`/admin/scorecard-templates/${encodeURIComponent(id)}/default`, { method: 'POST', token }),
  deleteScorecardTemplate: (token: string, id: string) =>
    request<void>(`/admin/scorecard-templates/${encodeURIComponent(id)}`, { method: 'DELETE', token }),
  /** Thu hồi vai trò phỏng vấn viên (spec khong-gian-phong-van-vien). */
  revokeInterviewer: (token: string, id: string) =>
    request<void>(`/admin/interviewers/${encodeURIComponent(id)}`, { method: 'DELETE', token }),
  /** FR-46: nhật ký thao tác quản trị, mới nhất trước, 50 dòng một trang. */
  auditLogs: (token: string, q: AuditLogQuery) => request<AuditLogPage>(`/admin/audit-logs${query(q)}`, { token }),
  /** Những người có dòng nhật ký (cho ô lọc). */
  auditActors: (token: string) => request<{ id: string; name: string }[]>('/admin/audit-logs/actors', { token }),
  exportAuditLogs: (token: string, q: Omit<AuditLogQuery, 'cursor'>) => requestBlob(`/admin/audit-logs/export${query(q)}`, token),
  /** FR-21: mọi vị trí, cả đã tắt, kèm tiêu chí và số buổi. */
  tracks: (token: string) => request<AdminTrack[]>('/admin/tracks', { token }),
  /** FR-21: vị trí mới luôn tắt cho tới khi có đủ tiêu chí. */
  createTrack: (token: string, input: CreateTrackInput) =>
    request<AdminTrack>('/admin/tracks', { method: 'POST', token, body: input }),
  updateTrack: (token: string, id: string, input: UpdateTrackInput) =>
    request<AdminTrack>(`/admin/tracks/${encodeURIComponent(id)}`, { method: 'PATCH', token, body: input }),
  createCriterion: (token: string, trackId: string, input: CreateCriterionInput) =>
    request<AdminCriterion>(`/admin/tracks/${encodeURIComponent(trackId)}/criteria`, { method: 'POST', token, body: input }),
  /** Không gửi `key`, `appliesTo`: server không cho đổi. */
  updateCriterion: (token: string, trackId: string, id: string, input: UpdateCriterionInput) =>
    request<AdminCriterion>(`/admin/tracks/${encodeURIComponent(trackId)}/criteria/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      token,
      body: input,
    }),
  /** `ids`: đủ mọi tiêu chí của vị trí theo thứ tự mới. */
  reorderCriteria: (token: string, trackId: string, ids: string[]) =>
    request<AdminTrack>(`/admin/tracks/${encodeURIComponent(trackId)}/criteria/order`, { method: 'PUT', token, body: { ids } }),
  /** FR-45: danh sách đề vòng code, lọc loại và độ khó. */
  questions: (token: string, q: QuestionListQuery) => {
    const params = new URLSearchParams();
    for (const [k, v] of Object.entries(q)) if (v) params.set(k, v);
    const qs = params.toString();
    return request<AdminQuestionSummary[]>(`/admin/questions${qs ? `?${qs}` : ''}`, { token });
  },
  /** FR-45: đủ đề, gồm test ẩn và đáp án mẫu (chỉ ADMIN). */
  question: (token: string, id: string) => request<AdminQuestion>(`/admin/questions/${encodeURIComponent(id)}`, { token }),
  /** Đề mới luôn tắt và chưa kiểm. */
  createQuestion: (token: string, input: QuestionContent) =>
    request<AdminQuestion>('/admin/questions', { method: 'POST', token, body: input }),
  /** Thay toàn bộ nội dung; đề có buổi làm dở → 409. Sửa xong mất trạng thái đã kiểm. */
  replaceQuestion: (token: string, id: string, input: QuestionContent) =>
    request<AdminQuestion>(`/admin/questions/${encodeURIComponent(id)}`, { method: 'PUT', token, body: input }),
  setQuestionActive: (token: string, id: string, active: boolean) =>
    request<AdminQuestion>(`/admin/questions/${encodeURIComponent(id)}/active`, { method: 'PATCH', token, body: { active } }),
  /** Chạy đáp án mẫu qua mọi test bằng runner (không gọi AI). */
  verifyQuestion: (token: string, id: string) =>
    request<VerifyOutcome>(`/admin/questions/${encodeURIComponent(id)}/verify`, { method: 'POST', token }),
};

/* ---------- Phỏng vấn viên (specs/khong-gian-phong-van-vien). Chỉ vai trò INTERVIEWER. ---------- */

export const interviewerApi = {
  questions: (token: string) => request<InterviewerQuestionSummary[]>('/interviewer/questions', { token }),
  question: (token: string, id: string) => request<AdminQuestion>(`/interviewer/questions/${encodeURIComponent(id)}`, { token }),
  /** Câu hỏi mới luôn tắt; chỉ quản trị viên bật. */
  createQuestion: (token: string, input: QuestionContent) =>
    request<AdminQuestion>('/interviewer/questions', { method: 'POST', token, body: input }),
  /** Đề đang bật → 403. */
  replaceQuestion: (token: string, id: string, input: QuestionContent) =>
    request<AdminQuestion>(`/interviewer/questions/${encodeURIComponent(id)}`, { method: 'PUT', token, body: input }),
  verifyQuestion: (token: string, id: string) =>
    request<VerifyOutcome>(`/interviewer/questions/${encodeURIComponent(id)}/verify`, { method: 'POST', token }),

  /** 20 người mỗi trang; `from`, `to` lọc theo ngày của buổi, giờ Việt Nam. */
  candidates: (token: string, q: CandidateQuery) => request<CandidatePage>(`/interviewer/candidates${query({ ...q, page: q.page && String(q.page) })}`, { token }),
  createCandidate: (token: string, input: CandidateInput) =>
    request<Candidate>('/interviewer/candidates', { method: 'POST', token, body: input }),
  updateCandidate: (token: string, id: string, input: CandidateInput) =>
    request<Candidate>(`/interviewer/candidates/${encodeURIComponent(id)}`, { method: 'PATCH', token, body: input }),
  /** Xóa hẳn, gồm mọi buổi của người này. */
  deleteCandidate: (token: string, id: string) =>
    request<void>(`/interviewer/candidates/${encodeURIComponent(id)}`, { method: 'DELETE', token }),
  colleagues: (token: string) => request<{ id: string; name: string }[]>('/interviewer/colleagues', { token }),
  scorecardTemplates: (token: string) => request<ScorecardOption[]>('/interviewer/scorecard-templates', { token }),
  /** Trùng lịch → 409, mã SCHEDULE_CONFLICT. `emailSent: false`: buổi đã tạo nhưng chưa gửi được email. */
  createInterview: (token: string, input: InterviewInput) =>
    request<{ id: string; emailSent: boolean }>('/interviewer/interviews', { method: 'POST', token, body: input }),
  /** Theo giờ bắt đầu; tối đa 31 ngày; `userId`: chỉ buổi người đó tham gia. */
  interviews: (token: string, q: { from: string; to: string; userId?: string }) =>
    request<InterviewListItem[]>(`/interviewer/interviews${query(q)}`, { token }),
  interview: (token: string, id: string) => request<InterviewDetail>(`/interviewer/interviews/${encodeURIComponent(id)}`, { token }),
  resendInterviewInvite: (token: string, id: string) =>
    request<{ emailSent: boolean }>(`/interviewer/interviews/${encodeURIComponent(id)}/resend-invite`, { method: 'POST', token }),
};

export interface Candidate {
  id: string;
  name: string;
  email: string;
  position: string;
  yearsExperience: number | null;
  skills: string[];
  note: string | null;
  interviewCount: number;
  /** Buổi có giờ muộn nhất, có thể ở tương lai. */
  lastInterview: { id: string; startsAt: string } | null;
}
export interface CandidatePage {
  items: Candidate[];
  total: number;
  positions: string[];
}
export interface CandidateQuery {
  q?: string;
  position?: string;
  from?: string;
  to?: string;
  page?: number;
}
/** `note` rỗng = xóa ghi chú. */
export type CandidateInput = Pick<Candidate, 'name' | 'email' | 'position' | 'yearsExperience' | 'skills'> & { note: string };

export interface ScorecardOption {
  id: string;
  name: string;
  isDefault: boolean;
  criteriaCount: number;
}
export type InterviewDuration = 30 | 45 | 60 | 90;
export interface InterviewInput {
  title: string;
  position: string;
  /** ISO kèm múi giờ. */
  startsAt: string;
  durationMin: InterviewDuration;
  meetingUrl: string;
  note: string;
  scorecardTemplateId: string;
  candidate: { name: string; email: string };
  interviewerIds: string[];
  observerIds: string[];
  /** Theo thứ tự hỏi. */
  questionIds: string[];
}
export type InterviewStatus = 'SCHEDULED' | 'ONGOING' | 'ENDED';
export type InterviewRole = 'HOST' | 'INTERVIEWER' | 'OBSERVER';
export type InterviewInviteState = 'PENDING' | 'ACCEPTED' | 'DECLINED';
export interface InterviewListItem {
  id: string;
  title: string;
  position: string;
  startsAt: string;
  durationMin: number;
  status: InterviewStatus;
  candidateName: string;
  meetingUrl: string;
  questionCount: number;
  inviteState: InterviewInviteState | null;
  participants: { id: string; name: string; role: InterviewRole }[];
}
export interface InterviewDetail {
  id: string;
  title: string;
  position: string;
  startsAt: string;
  durationMin: number;
  status: InterviewStatus;
  meetingUrl: string;
  note: string | null;
  scorecardName: string;
  criteria: { name: string; required: boolean; levels: string[] }[];
  candidate: Pick<Candidate, 'id' | 'name' | 'email' | 'position' | 'yearsExperience' | 'skills'>;
  participants: { id: string; name: string; role: InterviewRole }[];
  questions: { id: string; title: string; difficulty: Difficulty; tags: string[] }[];
  /** `sentAt` null = chưa gửi được email. */
  invite: { state: InterviewInviteState; sentAt: string | null; respondedAt: string | null } | null;
  /** Buổi khác của cùng ứng viên. */
  others: { id: string; title: string; startsAt: string; status: InterviewStatus }[];
}

/** Trang lời mời của ứng viên (không đăng nhập): token trong link là chìa khóa. */
export interface CandidateInvite {
  workspaceName: string;
  hasLogo: boolean;
  retentionDays: number;
  candidateName: string;
  title: string;
  startsAt: string;
  durationMin: number;
  meetingUrl: string;
  interviewers: string[];
  state: InterviewInviteState;
  /** false khi buổi đã bắt đầu. */
  canRespond: boolean;
}
export const candidateInviteApi = {
  info: (inviteToken: string) => request<CandidateInvite>(`/invites/${encodeURIComponent(inviteToken)}`),
  respond: (inviteToken: string, answer: 'ACCEPTED' | 'DECLINED') =>
    request<{ state: InterviewInviteState }>(`/invites/${encodeURIComponent(inviteToken)}/respond`, { method: 'POST', body: { answer } }),
  calendarUrl: (inviteToken: string) => `${API_BASE}/invites/${encodeURIComponent(inviteToken)}/calendar`,
};

export interface InterviewerQuestionSummary extends AdminQuestionSummary {
  /** % buổi có lần nộp cuối qua mọi test; null khi chưa ai nộp. */
  correctRate: number | null;
}

/* ---------- Cài đặt không gian phỏng vấn (specs/cai-dat-phong-van). ---------- */

export interface Workspace {
  name: string;
  /** Không có '@'; null = mời được mọi tên miền. */
  emailDomain: string | null;
  language: 'vi' | 'en';
  retentionDays: 30 | 90 | 180;
  logoUpdatedAt: string | null;
}
export type WorkspaceInput = Partial<Pick<Workspace, 'name' | 'language' | 'retentionDays'> & { emailDomain: string }>;

export interface Member {
  id: string;
  name: string;
  emailMasked: string;
  role: 'ADMIN' | 'INTERVIEWER';
  joinedAt: string | null;
}
export interface PendingInvite {
  id: string;
  emailMasked: string;
  expiresAt: string;
  expired: boolean;
  /** false = email chưa gửi được. */
  sent: boolean;
}
export interface MemberList {
  members: Member[];
  invites: PendingInvite[];
}
export interface InviteResult {
  email: string;
  status: 'INVITED' | 'ALREADY_MEMBER' | 'ALREADY_INVITED' | 'WRONG_DOMAIN' | 'SEND_FAILED';
}

export interface ScorecardCriterion {
  name: string;
  required: boolean;
  /** Mô tả mức 1 đến 4. */
  levels: string[];
}
export interface ScorecardInput {
  name: string;
  criteria: ScorecardCriterion[];
}
export interface ScorecardTemplate extends ScorecardInput {
  id: string;
  isDefault: boolean;
}

export interface InviteInfo {
  workspaceName: string;
  hasLogo: boolean;
  emailMasked: string;
  expiresAt: string;
}

/** Lời mời làm phỏng vấn viên: xem không cần đăng nhập, nhận thì cần. */
export const inviteApi = {
  info: (inviteToken: string) => request<InviteInfo>(`/member-invites/${encodeURIComponent(inviteToken)}`),
  accept: (token: string, inviteToken: string) =>
    request<{ ok: true }>(`/member-invites/${encodeURIComponent(inviteToken)}/accept`, { method: 'POST', token }),
};

/** Địa chỉ ảnh logo; `version` đổi khi thay logo để trình duyệt không dùng ảnh cũ. */
export const workspaceLogoUrl = (version = '') => `${API_BASE}/workspace/logo${version && `?v=${encodeURIComponent(version)}`}`;

/* ---------- Đề vòng code (FR-45, specs/de-vong-code). Đáp án mẫu chỉ ADMIN và INTERVIEWER thấy. ---------- */

export type QuestionType = 'ALGORITHM' | 'DEBUG' | 'SQL' | 'SYSTEM_DESIGN';
export type Difficulty = 'EASY' | 'MEDIUM' | 'HARD';
export type QuestionLanguage = 'python' | 'javascript';

export interface QuestionListQuery {
  type?: QuestionType;
  difficulty?: Difficulty;
}

export interface AdminQuestionSummary {
  id: string;
  title: string;
  type: QuestionType;
  difficulty: Difficulty;
  tags: string[];
  trackSlugs: string[];
  levels: string[];
  languages: string[];
  publicTests: number;
  hiddenTests: number;
  sessionCount: number;
  active: boolean;
  verifiedAt: string | null;
  updatedAt: string;
  /** Có buổi đang làm dở dùng đề này: không sửa nội dung được. */
  inUse: boolean;
}

export interface QuestionLanguageContent {
  language: QuestionLanguage;
  starterCode: string;
  referenceCode: string;
}

export interface QuestionTest {
  input: string;
  expectedOutput: string;
  isHidden: boolean;
}

export interface QuestionContent {
  title: string;
  bodyMd: string;
  type: QuestionType;
  difficulty: Difficulty;
  tags: string[];
  solutionMd: string;
  trackSlugs: string[];
  levels: string[];
  languages: QuestionLanguageContent[];
  tests: QuestionTest[];
}

export interface AdminQuestion extends Omit<QuestionContent, 'solutionMd'> {
  id: string;
  solutionMd: string | null;
  active: boolean;
  verifiedAt: string | null;
  updatedAt: string;
  inUse: boolean;
}

export interface VerifyTestResult {
  input: string;
  expectedOutput: string;
  isHidden: boolean;
  status: TestStatus;
  stdout: string;
  stderr: string;
  timeMs: number;
}

export interface VerifyOutcome {
  ok: boolean;
  verifiedAt: string | null;
  languages: { language: string; passed: number; total: number; results: VerifyTestResult[] }[];
}

/* ---------- Cấu hình vị trí và tiêu chí (FR-21, specs/quan-tri-cau-hinh) ---------- */

export type CriterionScope = 'ALL' | 'VERBAL' | 'VOICE' | 'CODE';
export type TrackLevel = 'intern' | 'fresher' | 'junior' | 'middle' | 'senior';

export interface AdminCriterion {
  id: string;
  key: string;
  nameVi: string;
  nameEn: string;
  description: string;
  appliesTo: CriterionScope;
  sortOrder: number;
  active: boolean;
}

export interface AdminTrack {
  id: string;
  industry: string;
  slug: string;
  nameVi: string;
  nameEn: string;
  levels: string[];
  active: boolean;
  /** FR-48: hướng dẫn riêng cho người phỏng vấn AI; null = không dùng. */
  interviewerBrief: string | null;
  sessionCount: number;
  criteria: AdminCriterion[];
}

export interface CreateTrackInput {
  industry: string;
  slug: string;
  nameVi: string;
  nameEn: string;
  levels: TrackLevel[];
}

export interface UpdateTrackInput {
  nameVi?: string;
  nameEn?: string;
  levels?: TrackLevel[];
  active?: boolean;
  /** null hoặc chuỗi trống: xóa hướng dẫn. */
  interviewerBrief?: string | null;
}

export interface CreateCriterionInput {
  key: string;
  nameVi: string;
  nameEn: string;
  description: string;
  appliesTo: CriterionScope;
}

export interface UpdateCriterionInput {
  nameVi?: string;
  nameEn?: string;
  description?: string;
  active?: boolean;
}

/* ---------- Nhật ký quản trị (FR-46, specs/nhat-ky-quan-tri). Không có email. ---------- */

export type AdminAction =
  | 'PRO_GRANT'
  | 'TRACK_CREATE'
  | 'TRACK_UPDATE'
  | 'CRITERION_CREATE'
  | 'CRITERION_UPDATE'
  | 'CRITERIA_REORDER'
  | 'QUESTION_CREATE'
  | 'QUESTION_UPDATE'
  | 'USER_ROLE_CHANGE'
  | 'WORKSPACE_UPDATE'
  | 'MEMBER_INVITE'
  | 'MEMBER_INVITE_CANCEL'
  | 'SCORECARD_CREATE'
  | 'SCORECARD_UPDATE'
  | 'SCORECARD_DELETE'
  | 'AUDIT_EXPORT';
export type AdminTargetType = 'USER' | 'TRACK' | 'CRITERION' | 'QUESTION' | 'WORKSPACE' | 'INVITE' | 'SCORECARD';

export interface AuditLogEntry {
  id: string;
  action: AdminAction;
  targetType: AdminTargetType;
  targetId: string;
  createdAt: string;
  /** null khi tài khoản người làm đã bị xóa. */
  actor: { id: string; name: string } | null;
}

export interface AuditLogPage {
  items: AuditLogEntry[];
  nextCursor: string | null;
}

export interface AuditLogQuery {
  action?: AdminAction;
  actorId?: string;
  /** 'YYYY-MM-DD' giờ VN, tính cả hai đầu. */
  from?: string;
  to?: string;
  cursor?: string;
}

/* ---------- Gói trả phí (khớp backend/src/billing, spec goi-tra-phi) ---------- */

export type PlanCode = 'FREE' | 'PRO_30';
export type PaymentStatus = 'PENDING' | 'PAID' | 'CANCELLED' | 'EXPIRED' | 'FAILED' | 'AMOUNT_MISMATCH';

export interface Plan {
  code: PlanCode;
  name: string;
  priceVnd: number;
  days: number;
  /** Số buổi mỗi ngày. */
  dailyLimit: number;
  /** Lượt chấm CV và tạo thư mỗi ngày (dùng chung). */
  cvAiDaily: number;
  /** Lượt viết lại một đoạn thư mỗi ngày. */
  cvRewriteDaily: number;
}

export interface PlansResponse {
  /** false: chưa mở bán (production chưa cấu hình payOS). */
  purchasable: boolean;
  plans: Plan[];
}

export interface PaymentOrder {
  orderCode: number;
  planCode: PlanCode;
  amountVnd: number;
  status: PaymentStatus;
  paidAt: string | null;
  createdAt: string;
}

export interface BillingMe {
  plan: PlanCode;
  /** Chỉ có khi đang Pro. */
  proUntil: string | null;
  orders: PaymentOrder[];
}

export interface OrderStatus {
  orderCode: number;
  planCode: PlanCode;
  amountVnd: number;
  status: PaymentStatus;
  paidAt: string | null;
  proUntil: string | null;
}

export const billingApi = {
  plans: () => request<PlansResponse>('/billing/plans'),
  me: (token: string) => request<BillingMe>('/billing/me', { token }),
  createOrder: (token: string, planCode: PlanCode) =>
    request<PaymentOrder & { checkoutUrl: string }>('/billing/orders', { method: 'POST', token, body: { planCode } }),
  order: (token: string, orderCode: string) => request<OrderStatus>(`/billing/orders/${encodeURIComponent(orderCode)}`, { token }),
  cancel: (token: string, orderCode: string) =>
    request<OrderStatus>(`/billing/orders/${encodeURIComponent(orderCode)}/cancel`, { method: 'POST', token }),
  /** Chỉ khi backend dùng nhà cung cấp giả (dev/test). */
  fakePay: (token: string, orderCode: string) =>
    request<OrderStatus>(`/billing/fake/pay/${encodeURIComponent(orderCode)}`, { method: 'POST', token }),
};

/* ---------- CV (khớp backend/src/resume, spec tai-cv) ---------- */

export interface ExtractedResume {
  /** Ba ô thêm sau (spec tai-cv, "Sửa lỗi tách CV 2 cột"): CV lưu trước đó có thể không có. */
  fullName?: string;
  targetRole?: string;
  summary: string;
  experience: string[];
  projects: string[];
  skills: string[];
  education: string[];
  languages?: string[];
}

export interface ResumeSummary {
  id: string;
  title: string;
  /** null = chưa kiểm tra (chưa bấm Lưu). */
  confirmedAt: string | null;
  createdAt: string;
  updatedAt: string;
  /** JD đang gắn; null = chưa gắn. */
  savedJob: { id: string; title: string; company: string | null } | null;
  /** Điểm tổng 1–4 của lần chấm gần nhất; null = chưa có điểm. */
  latestScore: number | null;
}

export interface ResumeDetail extends ResumeSummary {
  /** Chữ CV đã ẩn email, số điện thoại. */
  text: string;
  /** Các dòng chữ server ghép từ `details`. */
  extracted: ExtractedResume;
  details: ResumeDetails;
  contact: ResumeContact;
}

/* ---------- JD đã lưu và CV có cấu trúc (spec cv-day-du; khớp backend/src/resume/resume-details.ts). ---------- */

/** Chỗ AI không chắc; `quote` là câu gốc trong chữ CV (rỗng = không tìm thấy). null = không cần kiểm. */
export type ResumeCheck = { reason: string; quote: string };
export type ResumeJob = { company: string; role: string; period: string; bullets: string[]; check: ResumeCheck | null };
export type ResumeProject = { name: string; tech: string; result: string; check: ResumeCheck | null };
export type ResumeSchool = { school: string; major: string; period: string; gpa: string; check: ResumeCheck | null };
export type ResumeCertificate = { name: string; year: string; check: ResumeCheck | null };

export interface ResumeDetails {
  fullName: string;
  targetRole: string;
  summary: string;
  experience: ResumeJob[];
  projects: ResumeProject[];
  education: ResumeSchool[];
  certificates: ResumeCertificate[];
  skills: string[];
  languages: string[];
}

/** Lưu riêng với chữ CV; không gửi AI. */
export interface ResumeContact {
  email: string;
  phone: string;
  location: string;
  link: string;
}

export interface UpdateResumeInput {
  title?: string;
  /** Khuôn cũ (các dòng chữ); có `details` thì server bỏ qua. */
  extracted?: ExtractedResume;
  details?: ResumeDetails;
  contact?: ResumeContact;
  /** null = bỏ gắn JD. */
  savedJobId?: string | null;
}

export interface SavedJobInput {
  title: string;
  company: string;
  jdText: string;
}

export interface SavedJob {
  id: string;
  title: string;
  company: string | null;
  jdText: string;
  updatedAt: string;
  resumeCount: number;
}

export const savedJobApi = {
  list: (token: string) => request<SavedJob[]>('/saved-jobs', { token }),
  create: (token: string, input: SavedJobInput) => request<SavedJob>('/saved-jobs', { method: 'POST', token, body: input }),
  update: (token: string, id: string, input: SavedJobInput) =>
    request<SavedJob>(`/saved-jobs/${encodeURIComponent(id)}`, { method: 'PATCH', token, body: input }),
  remove: (token: string, id: string) => request<void>(`/saved-jobs/${encodeURIComponent(id)}`, { method: 'DELETE', token }),
};

export const resumeApi = {
  consent: (token: string) => request<{ resumeConsentAt: string }>('/me/resume-consent', { method: 'POST', token }),
  list: (token: string) => request<ResumeSummary[]>('/resumes', { token }),
  get: (token: string, id: string) => request<ResumeDetail>(`/resumes/${encodeURIComponent(id)}`, { token }),
  upload: (token: string, file: File) => {
    const body = new FormData();
    body.append('file', file);
    return request<ResumeDetail>('/resumes', { method: 'POST', token, body });
  },
  save: (token: string, id: string, input: UpdateResumeInput) =>
    request<ResumeDetail>(`/resumes/${encodeURIComponent(id)}`, { method: 'PATCH', token, body: input }),
  remove: (token: string, id: string) => request<void>(`/resumes/${encodeURIComponent(id)}`, { method: 'DELETE', token }),
  /** FR-40: các lần góp ý (mới nhất trước) và lượt AI cho CV còn lại hôm nay. */
  reviews: (token: string, id: string) => request<ResumeReviewList>(`/resumes/${encodeURIComponent(id)}/reviews`, { token }),
  /** FR-40: nhờ AI chấm và góp ý; JD rỗng thì không gửi. */
  createReview: (token: string, id: string, jdText?: string) =>
    request<ResumeReview>(`/resumes/${encodeURIComponent(id)}/reviews`, {
      method: 'POST',
      token,
      body: jdText?.trim() ? { jdText: jdText.trim() } : {},
    }),
  /** FR-40, FR-41: lượt AI cho CV còn lại hôm nay (góp ý CV và thư xin việc dùng chung). */
  aiQuota: (token: string) => request<CvAiQuota>('/me/cv-ai-quota', { token }),
  /** FR-41: AI viết nháp thư xin việc từ CV đã lưu và JD. Thư trả một lần, server không lưu. */
  coverLetter: (token: string, id: string, input: CoverLetterInput) =>
    request<CoverLetterResult>(`/resumes/${encodeURIComponent(id)}/cover-letter`, { method: 'POST', token, body: input }),
  /** Spec cv-day-du: viết lại một đoạn thư. Server che họ tên, liên hệ trước khi gửi AI rồi điền lại. */
  rewriteParagraph: (token: string, id: string, input: RewriteParagraphInput) =>
    request<RewriteParagraphResult>(`/resumes/${encodeURIComponent(id)}/cover-letter/paragraph`, { method: 'POST', token, body: input }),
};

/* ---------- Thư xin việc (FR-41, specs/thu-xin-viec). ---------- */

export type CoverLanguage = 'vi' | 'en';
export type CoverTone = 'FORMAL' | 'FRIENDLY' | 'CONCISE';
export type CoverLength = 'SHORT' | 'MEDIUM' | 'LONG';

export interface CoverLetterInput {
  jdText: string;
  language: CoverLanguage;
  tone: CoverTone;
  length: CoverLength;
}

export interface RewriteParagraphInput {
  paragraph: string;
  jdText: string;
  language: CoverLanguage;
  tone: CoverTone;
}

export interface RewriteParagraphResult {
  paragraph: string;
  /** Lượt viết lại, đếm riêng với lượt chấm CV và tạo thư. */
  quota: CvAiQuota;
}

export interface CoverLetterResult {
  letter: string;
  quota: CvAiQuota;
}

/* ---------- Chấm và góp ý CV (FR-40, specs/gop-y-cv, specs/cv-day-du GĐ 2). ---------- */

export type ReviewCategory = 'VAGUE' | 'TYPO' | 'MISSING_METRIC' | 'JD_MISMATCH';

export interface ReviewItem {
  category: ReviewCategory;
  /** Đoạn có thật trong chữ CV (backend đã lọc). */
  quote: string;
  problem: string;
  suggestion: string;
}

export type CvCriterion = 'STRUCTURE' | 'EXPERIENCE' | 'SKILLS' | 'SPELLING' | 'MACHINE';

export interface CvScores {
  /** Trung bình 5 tiêu chí, một chữ số sau dấu phẩy. */
  overall: number;
  criteria: { key: CvCriterion; score: Score; reason: string }[];
}

/** Yêu cầu trong JD đã có, còn thiếu trong CV, và từ khóa phụ nên thêm. */
export interface JobMatch {
  matched: string[];
  missing: string[];
  keywords: string[];
}

export interface ResumeReview {
  id: string;
  jdText: string | null;
  createdAt: string;
  summary: string;
  items: ReviewItem[];
  /** null = lần góp ý cũ, chưa có điểm. */
  scores: CvScores | null;
  /** null = không có JD, hoặc lần góp ý cũ. */
  jobMatch: JobMatch | null;
}

export interface CvAiQuota {
  limit: number;
  usedToday: number;
  remaining: number;
}

export interface ResumeReviewList {
  items: ResumeReview[];
  quota: CvAiQuota;
}

// ===== Thông báo (FR-43, specs/thong-bao) =====

export type NotificationType =
  | 'FEEDBACK_READY'
  | 'SESSION_ABANDONED'
  | 'PAYMENT_SUCCEEDED'
  | 'PRO_EXPIRING'
  | 'PRO_EXPIRED'
  // Bốn loại của phỏng vấn viên, targetId là id buổi phỏng vấn.
  | 'INTERVIEW_ASSIGNED'
  | 'INVITE_ACCEPTED'
  | 'INVITE_DECLINED'
  | 'INTERVIEW_SOON';

/** Thông báo chỉ có loại và id đối tượng; chữ hiển thị do frontend dựng (features/thong-bao/format.ts). */
export interface AppNotification {
  id: string;
  type: NotificationType;
  targetId: string;
  readAt: string | null;
  createdAt: string;
  /** Chỉ có ở loại của phỏng vấn viên; null khi buổi vừa bị xóa. */
  interview?: { candidateName: string; title: string; startsAt: string } | null;
}

export const notificationsApi = {
  list: (token: string, filter: 'all' | 'unread' = 'all') =>
    request<{ items: AppNotification[]; unreadCount: number }>(`/notifications?filter=${filter}`, { token }),
  unreadCount: (token: string) => request<{ count: number }>('/notifications/unread-count', { token }),
  markRead: (token: string, id: string) =>
    request<void>(`/notifications/${encodeURIComponent(id)}/read`, { method: 'POST', token }),
  markAllRead: (token: string) => request<{ count: number }>('/notifications/read-all', { method: 'POST', token }),
};
