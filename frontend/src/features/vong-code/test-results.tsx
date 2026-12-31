import { Badge, type BadgeTone } from '@/components/ui/badge';
import { Icon } from '@/components/ui/icon';
import type { CodeLanguage, TestResult, TestStatus } from '@/lib/api';

export const STATUS_LABEL: Record<TestStatus, { label: string; tone: BadgeTone }> = {
  PASSED: { label: 'Đạt', tone: 'success' },
  WRONG_ANSWER: { label: 'Sai', tone: 'error' },
  RUNTIME_ERROR: { label: 'Lỗi', tone: 'error' },
  TIMEOUT: { label: 'Quá thời gian', tone: 'error' },
  MEMORY_LIMIT: { label: 'Quá bộ nhớ', tone: 'error' },
  OUTPUT_LIMIT: { label: 'Output quá dài', tone: 'error' },
};

export const LANGUAGE_LABEL: Record<CodeLanguage, string> = { python: 'Python', javascript: 'JavaScript' };

/** Tên từng test: test công khai đánh số theo thứ tự, test ẩn đánh số riêng ("Test ẩn 2"). */
function names(results: TestResult[]): string[] {
  let pub = 0;
  let hid = 0;
  return results.map((r) => (r.hidden ? `Test ẩn ${++hid}` : `Test ${++pub}`));
}

function Mono({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <span className="font-label text-label-sm text-on-surface-variant">{label}</span>
      <pre className="overflow-x-auto whitespace-pre-wrap break-all rounded-sm bg-surface-container-low px-2 py-1 font-mono text-mono-sm text-on-surface">
        {value === '' ? '(trống)' : value}
      </pre>
    </div>
  );
}

/** Kết quả một lần chạy thử hoặc bài nộp. Test ẩn chỉ hiện trạng thái (backend không gửi gì thêm). */
export function TestResults({ passed, total, results }: { passed: number; total: number; results: TestResult[] }) {
  const all = passed === total;
  const label = names(results);
  return (
    <div className="flex flex-col gap-gutter-sm">
      <p className="flex items-center gap-2">
        <Badge tone={all ? 'success' : 'error'}>
          <Icon name={all ? 'check_circle' : 'cancel'} className="text-title-md" />
          {passed}/{total} test đạt
        </Badge>
      </p>
      <ul className="flex flex-col gap-gutter-sm">
        {results.map((r, i) => {
          const s = STATUS_LABEL[r.status];
          return (
            <li key={label[i]} className="flex flex-col gap-2 rounded-md border border-outline bg-surface-container px-3 py-2">
              <div className="flex items-center justify-between gap-2">
                <span className="font-label text-label-lg text-on-surface">{label[i]}</span>
                <span className="flex items-center gap-2">
                  <span className="font-mono text-mono-sm text-on-surface-variant">{r.timeMs} ms</span>
                  <Badge tone={s.tone}>{s.label}</Badge>
                </span>
              </div>
              {!r.hidden && r.status !== 'PASSED' && (
                <div className="grid gap-2 sm:grid-cols-3">
                  <Mono label="Input" value={r.input} />
                  <Mono label="Output mong đợi" value={r.expectedOutput} />
                  <Mono label={r.truncated ? 'Output của bạn (đã cắt bớt)' : 'Output của bạn'} value={r.stdout} />
                </div>
              )}
              {!r.hidden && r.stderr !== '' && (
                <pre className="overflow-x-auto whitespace-pre-wrap rounded-sm bg-error-container px-2 py-1 font-mono text-mono-sm text-on-error-container">
                  {r.stderr}
                </pre>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
