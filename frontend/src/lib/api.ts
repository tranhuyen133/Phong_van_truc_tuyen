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

export async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = 'GET', body, token } = options;
  const headers = new Headers({ Accept: 'application/json' });
  if (body !== undefined) headers.set('Content-Type', 'application/json');
  if (token) headers.set('Authorization', `Bearer ${token}`);

  let res: Response;
  try {
    res = await fetch(`${API_BASE}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, [NETWORK_ERROR]);
  }

  const data = await parseJson(res);
  if (!res.ok) throw new ApiError(res.status, readMessages(data), readCode(data));
  return data as T;
}

/* ---------- Tài khoản (khớp backend/src/auth) ---------- */

/** Khớp enum UserRole của backend (cột users.role): người tìm việc hoặc quản trị. */
export type Role = 'JOB_SEEKER' | 'ADMIN';

export interface PublicUser {
  id: string;
  email: string;
  name: string;
  role: Role;
  /** FR-01b: chưa xác minh thì không tạo được buổi luyện. */
  emailVerified: boolean;
}

export interface AuthResult {
  accessToken: string;
  user: PublicUser;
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
  login: (input: LoginInput) => request<AuthResult>('/auth/login', { method: 'POST', body: input }),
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

/* ---------- Luyện phỏng vấn (khớp backend/src/practice) ---------- */

export type PracticeLanguage = 'vi' | 'en';
export type PracticeStatus = 'IN_PROGRESS' | 'COMPLETED' | 'ABANDONED';
export type TurnKind = 'QUESTION' | 'FOLLOW_UP' | 'ANSWER' | 'CLOSING';

export interface Track {
  id: string;
  industry: string;
  slug: string;
  nameVi: string;
  nameEn: string;
  levels: string[];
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
  track: { id: string; slug: string; nameVi: string; nameEn: string };
  level: string;
  language: PracticeLanguage;
  mainQuestionCount: number;
  hasJd: boolean;
  status: PracticeStatus;
  currentQuestion: number;
  startedAt: string;
  endedAt: string | null;
  turns: Turn[];
}

export interface SessionSummary {
  id: string;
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
  trackName: string;
  level: string;
  ratings: { criterionKey: string; name: string; description: string; score: Score; reason: string; evidence: string }[];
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
}

export const practiceApi = {
  tracks: (token: string) => request<Track[]>('/tracks', { token }),
  consent: (token: string) => request<{ dataConsentAt: string }>('/me/consent', { method: 'POST', token }),
  quota: (token: string) => request<Quota>('/me/practice-quota', { token }),
  create: (token: string, input: CreateSessionInput) =>
    request<SessionDetail>('/practice-sessions', { method: 'POST', body: input, token }),
  list: (token: string) => request<SessionSummary[]>('/practice-sessions', { token }),
  get: (token: string, id: string) => request<SessionDetail>(`/practice-sessions/${encodeURIComponent(id)}`, { token }),
  answer: (token: string, id: string, text: string) =>
    request<SessionDetail>(`/practice-sessions/${encodeURIComponent(id)}/answers`, { method: 'POST', body: { text }, token }),
  end: (token: string, id: string) =>
    request<SessionDetail>(`/practice-sessions/${encodeURIComponent(id)}/end`, { method: 'POST', token }),
  feedback: (token: string, id: string) =>
    request<Feedback>(`/practice-sessions/${encodeURIComponent(id)}/feedback`, { token }),
  remove: (token: string, id: string) =>
    request<void>(`/practice-sessions/${encodeURIComponent(id)}`, { method: 'DELETE', token }),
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
  track: { id: string; nameVi: string; nameEn: string } | null;
  practicedTracks: { id: string; nameVi: string; sessions: number }[];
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
  get: (token: string, q: { trackId?: string; limit?: number } = {}) => {
    const params = new URLSearchParams();
    if (q.trackId) params.set('trackId', q.trackId);
    if (q.limit) params.set('limit', String(q.limit));
    const qs = params.toString();
    return request<Progress>(`/progress${qs ? `?${qs}` : ''}`, { token });
  },
  activity: (token: string) => request<Activity>('/progress/activity', { token }),
};

/* ---------- Quản trị (khớp backend/src/admin, spec quan-tri-chi-phi) ---------- */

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

export const adminApi = {
  /** FR-20: chỉ ADMIN; không gửi tháng = tháng hiện tại. */
  usage: (token: string, month?: string) =>
    request<UsageReport>(month ? `/admin/usage?month=${encodeURIComponent(month)}` : '/admin/usage', { token }),
};
