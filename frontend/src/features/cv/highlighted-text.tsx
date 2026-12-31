import { useEffect, useId, useRef, useState, type RefObject } from 'react';
import { cn } from '@/components/ui/cn';
import type { ReviewItem } from '@/lib/api';
import { CATEGORY } from './review-categories';
import { markOwners, splitHighlights } from './review-highlight';

const TIP_WIDTH = 320;

interface Tip {
  item: number;
  top: number;
  left: number;
}

/**
 * Chữ CV có tô các câu được góp ý. Rê chuột, focus (phím Tab) hoặc chạm vào câu thì hiện góp ý ngay dưới câu; Esc hoặc rời đi thì
 * ẩn. `marks` để nút "Xem trong CV" cuộn và focus tới đúng câu.
 */
export function HighlightedText({ text, items, marks }: { text: string; items: ReviewItem[]; marks: RefObject<Map<number, HTMLElement>> }) {
  const box = useRef<HTMLDivElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const [tip, setTip] = useState<Tip | null>(null);
  const tipId = useId();

  useEffect(() => () => clearTimeout(timer.current), []);

  const open = tip !== null;
  useEffect(() => {
    if (!open) return;
    // Nghe ở cả trang: đang rê chuột (không focus) thì Esc vẫn đóng được.
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setTip(null);
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);

  function show(item: number, el: HTMLElement) {
    clearTimeout(timer.current);
    const outer = box.current?.getBoundingClientRect();
    if (!outer) return;
    // Câu dài xuống nhiều dòng: neo theo dòng cuối.
    const rects = el.getClientRects();
    const r = rects[rects.length - 1] ?? el.getBoundingClientRect();
    const maxLeft = Math.max(0, outer.width - Math.min(TIP_WIDTH, outer.width));
    setTip({ item, top: r.bottom - outer.top + 4, left: Math.min(Math.max(0, r.left - outer.left), maxLeft) });
  }
  /** Chờ một nhịp để kịp đưa chuột vào khung góp ý mà không bị ẩn. */
  const hideSoon = () => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setTip(null), 150);
  };

  const quotes = items.map((i) => i.quote);
  const owners = markOwners(text, quotes);
  /** Mọi góp ý nằm ở câu đang mở (có thể hơn một). */
  const active = tip ? items.filter((_, i) => owners[i] === tip.item) : [];
  return (
    <div ref={box} className="relative">
      <p className="whitespace-pre-wrap break-words font-body text-body-md text-on-surface">
        {splitHighlights(text, quotes).map((p, i) => {
          const n = p.item;
          if (n === null) return <span key={i}>{p.text}</span>;
          return (
            <mark
              key={i}
              ref={(el) => {
                if (el) marks.current.set(n, el);
                else marks.current.delete(n);
              }}
              tabIndex={0}
              aria-describedby={tip?.item === n ? tipId : undefined}
              onMouseEnter={(e) => show(n, e.currentTarget)}
              onMouseLeave={hideSoon}
              onFocus={(e) => show(n, e.currentTarget)}
              onBlur={hideSoon}
              onClick={(e) => show(n, e.currentTarget)}
              className={cn('cursor-help rounded-sm px-0.5 focus:outline-2 focus:outline-primary', CATEGORY[items[n].category].mark)}
            >
              {p.text}
            </mark>
          );
        })}
      </p>
      {tip && (
        <div
          role="tooltip"
          id={tipId}
          onMouseEnter={() => clearTimeout(timer.current)}
          onMouseLeave={hideSoon}
          style={{ top: tip.top, left: tip.left, width: `min(${TIP_WIDTH}px, 100%)` }}
          className="absolute z-10 flex flex-col gap-1 rounded-md border border-outline-strong bg-surface-container p-gutter-sm font-body text-body-sm text-on-surface"
        >
          {active.map((it, i) => (
            <div key={i} className={cn('flex flex-col gap-1', i > 0 && 'border-t border-outline pt-1')}>
              <span className="font-label text-label-sm">{CATEGORY[it.category].label}</span>
              <span>{it.problem}</span>
              <span>
                <span className="font-label text-label-sm">Gợi ý: </span>
                {it.suggestion}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
