'use client';

import { useState } from 'react';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { cn } from '@/components/ui/cn';
import { Icon } from '@/components/ui/icon';
import type { CvAiQuota, RewriteParagraphResult } from '@/lib/api';
import { messageOf } from '../luyen-tap/format';

const MAX_PARAGRAPH = 2000;

/**
 * Bản thảo thư chia theo đoạn, mỗi đoạn một ô sửa được (specs/cv-day-du, mục 17). Chọn một đoạn thì nhờ AI viết lại đúng đoạn đó;
 * không ưng thì hoàn tác.
 */
export function LetterEditor({
  paragraphs,
  onChange,
  rewrite,
  onBusy,
}: {
  paragraphs: string[];
  onChange: (next: string[]) => void;
  rewrite: (paragraph: string) => Promise<RewriteParagraphResult>;
  /** Đang viết lại: bên ngoài khóa nút Tạo thư để kết quả không ghi vào thư khác. */
  onBusy: (busy: boolean) => void;
}) {
  const [selected, setSelected] = useState<number | null>(null);
  const [busy, setBusy] = useState<number | null>(null);
  const [undo, setUndo] = useState<{ index: number; text: string } | null>(null);
  const [quota, setQuota] = useState<CvAiQuota | null>(null);
  const [error, setError] = useState<string | null>(null);

  const replace = (index: number, text: string) => onChange(paragraphs.map((p, i) => (i === index ? text : p)));

  async function run(index: number) {
    const old = paragraphs[index];
    setError(null);
    setBusy(index);
    onBusy(true);
    try {
      const res = await rewrite(old.trim());
      replace(index, res.paragraph);
      setUndo({ index, text: old });
      setQuota(res.quota);
    } catch (e) {
      setError(messageOf(e));
    } finally {
      setBusy(null);
      onBusy(false);
    }
  }

  const text = selected === null ? '' : paragraphs[selected].trim();
  return (
    <div className="flex flex-col gap-gutter-sm">
      {selected === null ? (
        <p className="font-body text-body-sm text-on-surface-variant">Bấm vào một đoạn để sửa trực tiếp hoặc nhờ AI viết lại đoạn đó.</p>
      ) : (
        <div className="sticky top-16 z-10 flex flex-col items-start gap-2 rounded-md border border-accent bg-accent-container p-gutter-sm text-on-accent-container">
          <p className="flex items-center gap-2 font-body text-body-sm">
            <Icon name="ink_highlighter" className="text-title-md" />
            {`Đang chọn đoạn ${selected + 1}: sửa trực tiếp hoặc nhờ AI viết lại.`}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              variant="accent"
              loading={busy !== null}
              disabled={!text || text.length > MAX_PARAGRAPH}
              onClick={() => void run(selected)}
            >
              <Icon name="auto_fix_high" className="text-title-md" />
              Viết lại đoạn này
            </Button>
            {undo?.index === selected && busy === null && (
              <Button
                size="sm"
                variant="secondary"
                onClick={() => {
                  replace(undo.index, undo.text);
                  setUndo(null);
                }}
              >
                Hoàn tác
              </Button>
            )}
            {quota && <span className="font-body text-body-sm">{`Còn ${quota.remaining}/${quota.limit} lượt viết lại hôm nay`}</span>}
          </div>
        </div>
      )}
      {error && <Alert tone="error">{error}</Alert>}
      {paragraphs.map((p, i) => (
        <textarea
          key={i}
          aria-label={`Đoạn ${i + 1}`}
          value={p}
          readOnly={busy === i}
          // Trình duyệt chưa có field-sizing thì dùng số dòng ước lượng.
          rows={p.split('\n').reduce((n, l) => n + Math.max(1, Math.ceil(l.length / 60)), 0)}
          style={{ fieldSizing: 'content' }}
          onFocus={() => setSelected(i)}
          onChange={(e) => {
            replace(i, e.target.value);
            // Sửa tay sau khi AI viết lại: hoàn tác sẽ xóa mất phần vừa gõ, nên bỏ.
            if (undo?.index === i) setUndo(null);
          }}
          className={cn(
            'block w-full resize-none rounded-md border px-3 py-2 font-body text-body-md text-on-surface focus:outline-none',
            selected === i ? 'border-accent bg-accent-container' : 'border-transparent bg-surface-container hover:border-outline',
            busy === i && 'opacity-60',
          )}
        />
      ))}
    </div>
  );
}
