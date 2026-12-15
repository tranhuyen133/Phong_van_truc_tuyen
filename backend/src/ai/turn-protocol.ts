import { AiInvalidOutputError } from './ai.provider.js';

/**
 * FR-07, spec Q1 giao thức (b): AI viết dòng đầu `ACTION: <HÀNH_ĐỘNG>`, sau dấu xuống dòng đầu tiên là chữ thuần.
 * ASK = câu hỏi đầu (chỉ ở /opening), FOLLOW_UP = hỏi tiếp, NEXT = sang câu chính kế, CLOSE = lời kết.
 */
export type StreamAction = 'ASK' | 'FOLLOW_UP' | 'NEXT' | 'CLOSE';

/** Dòng đầu dài nhất được chấp nhận (không tính `\n`). "ACTION: FOLLOW_UP" chỉ 17 ký tự. */
export const ACTION_LINE_MAX = 40;

const ACTION_LINE = /^ACTION[ \t]*:[ \t]*([A-Z_]+)[ \t]*$/;
const ACTIONS: readonly string[] = ['ASK', 'FOLLOW_UP', 'NEXT', 'CLOSE'];

function isStreamAction(s: string): s is StreamAction {
  return ACTIONS.includes(s);
}

/**
 * Đọc dần chữ AI stream ra. `push` trả phần chữ được chuyển cho người dùng (rỗng khi chưa có), ném AiInvalidOutputError
 * ngay khi biết sai khuôn; `finish` kiểm phần còn lại khi hết lượt và trả hành động. Dòng `ACTION` không bao giờ lọt ra.
 *
 * Ví dụ: push("ACTION: NE") → "", push("XT\nCâu") → "Câu", push(" hai") → " hai", finish() → "NEXT".
 */
export class ActionLineParser {
  private head = '';
  private parsed: StreamAction | null = null;
  /** Đã chuyển ra chữ thật (không phải khoảng trắng) chưa. Trước đó bỏ khoảng trắng/xuống dòng ở đầu. */
  private started = false;

  constructor(private readonly allowed: readonly StreamAction[]) {}

  get action(): StreamAction | null {
    return this.parsed;
  }

  push(chunk: string): string {
    if (this.parsed === null) {
      this.head += chunk;
      const nl = this.head.indexOf('\n');
      if (nl < 0) {
        if (this.head.length > ACTION_LINE_MAX) throw new AiInvalidOutputError('dòng đầu quá dài hoặc không có ACTION');
        return '';
      }
      this.parsed = this.parseLine(this.head.slice(0, nl).replace(/\r$/, ''));
      const rest = this.head.slice(nl + 1);
      this.head = '';
      return this.body(rest);
    }
    return this.body(chunk);
  }

  finish(): StreamAction {
    if (this.parsed === null) throw new AiInvalidOutputError('không có dòng ACTION');
    if (!this.started) throw new AiInvalidOutputError('không có chữ sau dòng ACTION');
    return this.parsed;
  }

  private parseLine(line: string): StreamAction {
    if (line.length > ACTION_LINE_MAX) throw new AiInvalidOutputError('dòng đầu quá dài');
    const m = ACTION_LINE.exec(line);
    if (!m) throw new AiInvalidOutputError('dòng đầu không đúng dạng ACTION');
    const action = m[1]!;
    if (!isStreamAction(action)) throw new AiInvalidOutputError('hành động không tồn tại');
    if (!this.allowed.includes(action)) throw new AiInvalidOutputError('hành động không được phép ở lượt này');
    return action;
  }

  private body(text: string): string {
    if (this.started) return text;
    const trimmed = text.trimStart();
    if (trimmed) this.started = true;
    return trimmed;
  }
}
