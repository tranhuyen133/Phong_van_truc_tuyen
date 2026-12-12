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

  constructor(status: number, messages: string[]) {
    super(messages.join('. '));
    this.name = 'ApiError';
    this.status = status;
    this.messages = messages;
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
  if (!res.ok) throw new ApiError(res.status, readMessages(data));
  return data as T;
}

/* ---------- Tài khoản (khớp backend/src/auth) ---------- */

export type Role = 'ADMIN' | 'INTERVIEWER' | 'CANDIDATE';

export interface PublicUser {
  id: string;
  email: string;
  name: string;
  role: Role;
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
}

export const NOT_READY_MESSAGE = 'Tính năng này đang được hoàn thiện.';

/** API backend chưa có: báo 501 ngay, không gọi mạng (xem specs/giao-dien-tai-khoan/spec.md). */
function notReady<T>(): Promise<T> {
  return Promise.reject(new ApiError(501, [NOT_READY_MESSAGE]));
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

/* eslint-disable @typescript-eslint/no-unused-vars -- tham số giữ sẵn cho lúc nối backend */
export const authApi = {
  login: (input: LoginInput) => request<AuthResult>('/auth/login', { method: 'POST', body: input }),
  register: (input: RegisterInput) => request<AuthResult>('/auth/register', { method: 'POST', body: input }),
  me: (token: string) => request<PublicUser>('/auth/me', { token }),
  /** Chưa có: POST /auth/verify-email { token } (FR-01b) */
  verifyEmail: (_token: string) => notReady<{ email: string }>(),
  /** Chưa có: POST /auth/resend-verification { email } (FR-01b) */
  resendVerification: (_email: string) => notReady<void>(),
  /** Chưa có: POST /auth/forgot-password { email } */
  forgotPassword: (_email: string) => notReady<void>(),
  /** Chưa có: POST /auth/reset-password { token, password } */
  resetPassword: (_input: ResetPasswordInput) => notReady<void>(),
  /** Chưa có: POST /me/password */
  changePassword: (_token: string, _input: ChangePasswordInput) => notReady<void>(),
  /** Chưa có: PATCH /me { name } */
  updateProfile: (_token: string, _input: UpdateProfileInput) => notReady<PublicUser>(),
  /** Chưa có: DELETE /me { password } (FR-22) */
  deleteAccount: (_token: string, _input: DeleteAccountInput) => notReady<void>(),
  /** Chưa có: DELETE /me/practice-data (FR-14) */
  deletePracticeData: (_token: string) => notReady<void>(),
};
/* eslint-enable @typescript-eslint/no-unused-vars */
