import { AiInvalidOutputError } from './ai.provider.js';
import { ActionLineParser, type StreamAction } from './turn-protocol.js';

// FR-07 T3, spec Q1 giao thức (b): dòng đầu "ACTION: <...>", sau đó chữ thuần.
const ALL: StreamAction[] = ['ASK', 'FOLLOW_UP', 'NEXT', 'CLOSE'];

/** Đẩy từng mẩu, trả phần chữ được chuyển ra và hành động cuối. */
function run(chunks: string[], allowed: readonly StreamAction[] = ALL): { text: string; action: StreamAction } {
  const p = new ActionLineParser(allowed);
  let text = '';
  for (const c of chunks) text += p.push(c);
  return { text, action: p.finish() };
}

function invalid(chunks: string[], allowed: readonly StreamAction[] = ALL): AiInvalidOutputError {
  try {
    run(chunks, allowed);
  } catch (e) {
    expect(e).toBeInstanceOf(AiInvalidOutputError);
    return e as AiInvalidOutputError;
  }
  throw new Error('không ném AiInvalidOutputError');
}

/** Mọi cách cắt chuỗi thành 2 và 3 mẩu. */
function splits(s: string): string[][] {
  const out: string[][] = [];
  for (let i = 0; i <= s.length; i++) {
    out.push([s.slice(0, i), s.slice(i)]);
    for (let j = i; j <= s.length; j++) out.push([s.slice(0, i), s.slice(i, j), s.slice(j)]);
  }
  return out;
}

describe('ActionLineParser', () => {
  it('cắt ở mọi vị trí (kể cả giữa "ACTION:" và giữa \\r\\n): cùng hành động, cùng chữ, dòng ACTION không lọt ra', () => {
    const raw = 'ACTION: FOLLOW_UP\r\nBạn cho ví dụ cụ thể được không?';
    for (const chunks of splits(raw)) {
      const r = run(chunks);
      expect(r.action, JSON.stringify(chunks)).toBe('FOLLOW_UP');
      expect(r.text, JSON.stringify(chunks)).toBe('Bạn cho ví dụ cụ thể được không?');
    }
  });

  it('từng ký tự một vẫn đúng', () => {
    const r = run('ACTION:NEXT\nCâu 2: REST là gì?'.split(''));
    expect(r).toEqual({ action: 'NEXT', text: 'Câu 2: REST là gì?' });
  });

  it('khoảng trắng quanh dấu ":" và cuối dòng không quan trọng', () => {
    for (const head of ['ACTION:ASK', 'ACTION : ASK', 'ACTION:\tASK ', 'ACTION  :  ASK\t']) {
      expect(run([`${head}\nXin chào`]).action, head).toBe('ASK');
    }
  });

  it('bỏ khoảng trắng/xuống dòng ở đầu phần chữ; giữ nguyên phần sau (kể cả xuống dòng giữa câu)', () => {
    const r = run(['ACTION: CLOSE\n', '\n  ', '  Cảm ơn bạn.\n', 'Hẹn gặp lại. ']);
    expect(r.text).toBe('Cảm ơn bạn.\nHẹn gặp lại. ');
  });

  it('push trả chữ ngay khi có, không chờ hết lượt', () => {
    const p = new ActionLineParser(ALL);
    expect(p.push('ACTION: NE')).toBe('');
    expect(p.push('XT\nCâu')).toBe('Câu');
    expect(p.push(' hai')).toBe(' hai');
    expect(p.action).toBe('NEXT');
  });

  it('chuỗi "ACTION: CLOSE" trong phần chữ không đổi hành động', () => {
    const r = run(['ACTION: FOLLOW_UP\nBạn vừa nói "ACTION: CLOSE\n" nghĩa là gì?'], ['FOLLOW_UP', 'NEXT']);
    expect(r.action).toBe('FOLLOW_UP');
    expect(r.text).toBe('Bạn vừa nói "ACTION: CLOSE\n" nghĩa là gì?');
  });

  describe('sai khuôn → AiInvalidOutputError', () => {
    it('chữ trước dòng ACTION (kể cả dòng trống hay khoảng trắng đầu)', () => {
      invalid(['Chào bạn!\nACTION: ASK\nCâu 1']);
      invalid(['\nACTION: ASK\nCâu 1']);
      invalid([' ACTION: ASK\nCâu 1']);
    });

    it('định dạng lệch: chữ thường, markdown, thiếu dấu ":", chữ thừa sau hành động', () => {
      for (const head of ['action: ASK', '**ACTION:** ASK', 'ACTION ASK', 'ACTION: ASK rồi', 'ACTION: ask']) {
        invalid([`${head}\nCâu 1`]);
      }
    });

    it('quá 40 ký tự mà chưa có \\n → lỗi ngay khi đẩy (không chờ hết lượt)', () => {
      const p = new ActionLineParser(ALL);
      expect(p.push('A'.repeat(40))).toBe('');
      expect(() => p.push('A')).toThrow(AiInvalidOutputError);
    });

    it('dòng đầu dài hơn 40 ký tự dù có \\n', () => {
      invalid([`ACTION: ASK${' '.repeat(30)}\nCâu 1`]);
    });

    it('hành động lạ, hoặc không có trong danh sách của lượt', () => {
      invalid(['ACTION: NEXT_QUESTION\nCâu 2']);
      invalid(['ACTION: CLOSE\nCảm ơn'], ['FOLLOW_UP', 'NEXT']);
      invalid(['ACTION: NEXT\nCâu 2'], ['ASK']);
    });

    it('không có chữ nào sau dòng đầu (rỗng hoặc chỉ khoảng trắng), hoặc hết lượt chưa có dòng đầu', () => {
      invalid(['ACTION: ASK\n']);
      invalid(['ACTION: ASK\n', '  \n\t']);
      invalid(['ACTION: ASK']);
      invalid([]);
    });

    it('lỗi không chứa chữ AI viết (không lộ nội dung vào log)', () => {
      const e = invalid(['Bí mật-xyz\nACTION: ASK\nCâu']);
      expect(e.message).not.toContain('Bí mật-xyz');
    });
  });
});
