'use client';

import { useId, useState, type KeyboardEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';

export interface TagInputProps {
  /** Nhãn ô nhập, ví dụ "Thêm kỹ năng". */
  label: string;
  placeholder: string;
  values: string[];
  max: number;
  onChange: (values: string[]) => void;
}

/** Danh sách nhãn thêm/xóa được. Enter, nút Thêm hoặc rời ô đều thêm (gõ dở rồi bấm Lưu không mất chữ); dấu phẩy tách nhiều nhãn. */
export function TagInput({ label, placeholder, values, max, onChange }: TagInputProps) {
  const id = useId();
  const [text, setText] = useState('');

  function commit() {
    const next = [...values];
    for (const raw of text.split(',')) {
      const v = raw.trim();
      if (v && next.length < max && !next.some((x) => x.toLowerCase() === v.toLowerCase())) next.push(v);
    }
    setText('');
    if (next.length > values.length) onChange(next);
  }

  function onKeyDown(e: KeyboardEvent) {
    // Đang gõ dấu tiếng Việt (IME) thì Enter là chốt chữ, chưa phải thêm nhãn.
    if (e.key !== 'Enter' || e.nativeEvent.isComposing) return;
    e.preventDefault();
    commit();
  }

  return (
    <div className="flex flex-col gap-gutter-sm">
      {values.length > 0 && (
        <ul className="flex flex-wrap gap-2">
          {values.map((v, i) => (
            <li
              key={`${v}-${i}`}
              className="flex min-w-0 items-center gap-1 rounded-sm border border-primary bg-primary-container pl-2 font-label text-label-sm text-on-primary-container"
            >
              <span className="min-w-0 break-words py-1">{v}</span>
              <button
                type="button"
                aria-label={`Xóa ${v}`}
                onClick={() => onChange(values.filter((_, j) => j !== i))}
                className="inline-flex size-7 shrink-0 items-center justify-center rounded-sm focus-visible:outline-2 focus-visible:outline-primary"
              >
                <Icon name="close" className="text-title-md" />
              </button>
            </li>
          ))}
        </ul>
      )}
      {values.length < max && (
        <div className="flex items-end gap-2">
          <div className="min-w-0 flex-1">
            <label htmlFor={id} className="mb-2 block font-label text-label-lg text-on-surface">
              {label}
            </label>
            <input
              id={id}
              value={text}
              placeholder={placeholder}
              maxLength={400}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={onKeyDown}
              onBlur={commit}
              className="h-10 w-full rounded-md border border-outline bg-surface-container px-3 font-body text-body-md text-on-surface placeholder:text-on-surface-variant focus:border-primary focus:outline-none"
            />
          </div>
          <Button variant="secondary" onClick={commit}>
            <Icon name="add" className="text-title-md" />
            Thêm
          </Button>
        </div>
      )}
    </div>
  );
}
