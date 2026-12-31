'use client';

import { TextField } from '@/components/ui/text-field';
import { Icon } from '@/components/ui/icon';

export interface EmailDraft {
  emails: string[];
  /** Phần đang gõ, chưa thành thẻ. */
  text: string;
  error?: string;
}

const SEPARATOR = /[\s,;]+/;
const VALID = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Tách phần đang gõ thành thẻ; email sai ở lại trong ô kèm câu lỗi. */
export function commit(draft: EmailDraft): EmailDraft {
  const parts = draft.text.toLowerCase().split(SEPARATOR).filter(Boolean);
  const bad = parts.filter((p) => !VALID.test(p));
  return {
    emails: [...new Set([...draft.emails, ...parts.filter((p) => VALID.test(p))])],
    text: bad.join(' '),
    error: bad.length > 0 ? `Email không hợp lệ: ${bad.join(', ')}` : undefined,
  };
}

/** Ô nhập nhiều email: dấu phẩy, Enter hoặc dán cả danh sách. */
export function EmailChips({ draft, onChange }: { draft: EmailDraft; onChange: (d: EmailDraft) => void }) {
  return (
    <div className="flex flex-col gap-gutter-sm">
      <TextField
        label="Địa chỉ email"
        type="text"
        inputMode="email"
        autoComplete="off"
        value={draft.text}
        error={draft.error}
        hint="Nhập nhiều email, cách nhau bằng dấu phẩy hoặc Enter. Tối đa 10 email mỗi lần."
        onChange={(e) => {
          const next = { ...draft, text: e.target.value, error: undefined };
          onChange(/[,;]/.test(next.text) ? commit(next) : next);
        }}
        onKeyDown={(e) => {
          if (e.key !== 'Enter') return;
          e.preventDefault();
          onChange(commit(draft));
        }}
        onPaste={(e) => {
          const text = e.clipboardData.getData('text');
          if (!SEPARATOR.test(text.trim())) return;
          // Ô một dòng bỏ mất dấu xuống dòng khi dán, nên tự tách.
          e.preventDefault();
          onChange(commit({ ...draft, text: `${draft.text} ${text}` }));
        }}
      />
      {draft.emails.length > 0 && (
        <ul aria-label="Email sẽ mời" className="flex flex-wrap gap-2">
          {draft.emails.map((email) => (
            <li key={email} className="inline-flex max-w-full items-center gap-1 rounded-sm bg-primary-container pl-2 font-mono text-mono-sm text-on-primary-container">
              <span className="truncate">{email}</span>
              <button
                type="button"
                aria-label={`Bỏ ${email}`}
                onClick={() => onChange({ ...draft, emails: draft.emails.filter((x) => x !== email) })}
                className="inline-flex size-8 shrink-0 items-center justify-center rounded-sm hover:bg-surface-container focus-visible:outline-2 focus-visible:outline-primary"
              >
                <Icon name="close" className="text-title-md" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
