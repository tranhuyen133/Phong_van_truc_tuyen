import { Badge } from '@/components/ui/badge';
import { Icon } from '@/components/ui/icon';
import { ScoreBadge } from '@/components/ui/score-badge';

/** Ví dụ tĩnh một buổi luyện, dựng bằng component thật (spec: không ảnh người, tự đổi theo giao diện). */
export function RoomPreview() {
  return (
    <figure aria-label="Ví dụ một buổi luyện" className="flex flex-col overflow-hidden rounded-lg border border-outline bg-surface-container">
      <div className="flex items-center justify-between gap-2 border-b border-outline px-gutter-md py-3">
        <span className="font-mono text-mono-sm text-on-surface-variant">Lập trình viên Backend · Fresher</span>
        <Badge tone="primary">Câu 2/5</Badge>
      </div>
      <div className="flex flex-col gap-gutter-sm p-gutter-md">
        <Bubble ai>Kể về một lần bạn làm một truy vấn chạy nhanh hơn. Bạn bắt đầu từ đâu?</Bubble>
        <Bubble>Em chạy EXPLAIN, thấy quét cả bảng nên thêm index cho cột lọc theo ngày. Thời gian giảm từ 2 giây xuống 80 ms.</Bubble>
        <Bubble ai followUp>Index đó ảnh hưởng thế nào tới việc ghi dữ liệu? Bạn có đo không?</Bubble>
      </div>
      <figcaption className="flex flex-col gap-2 border-t border-outline bg-surface-container-low px-gutter-md py-3">
        <span className="font-label text-label-sm text-on-surface-variant">Nhận xét cuối buổi</span>
        <span className="flex flex-wrap gap-2">
          <span className="inline-flex items-center gap-1 font-body text-body-sm text-on-surface">
            Giải quyết vấn đề <ScoreBadge score={3} />
          </span>
          <span className="inline-flex items-center gap-1 font-body text-body-sm text-on-surface">
            Kiến thức nền tảng <ScoreBadge score={2} />
          </span>
        </span>
      </figcaption>
    </figure>
  );
}

function Bubble({ ai = false, followUp = false, children }: { ai?: boolean; followUp?: boolean; children: string }) {
  if (!ai) {
    return (
      <p className="ml-gutter-xl self-end rounded-lg rounded-br-sm bg-primary px-gutter-md py-2 font-body text-body-sm text-on-primary">
        {children}
      </p>
    );
  }
  return (
    <div className="mr-gutter-xl flex items-start gap-2">
      <span className="flex size-7 shrink-0 items-center justify-center rounded-full border border-outline-strong bg-accent text-on-accent">
        <Icon name="smart_toy" className="text-label-lg" />
      </span>
      <div className="flex flex-col gap-1 rounded-lg rounded-tl-sm border border-outline bg-surface-container px-gutter-md py-2">
        {followUp && (
          <span>
            <Badge tone="accent">Hỏi tiếp</Badge>
          </span>
        )}
        <p className="font-body text-body-sm text-on-surface">{children}</p>
      </div>
    </div>
  );
}
