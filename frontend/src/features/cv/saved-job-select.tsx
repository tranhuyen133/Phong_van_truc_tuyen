import { SelectField } from '@/components/ui/select-field';
import type { SavedJob } from '@/lib/api';

/** Tên JD kèm công ty, ví dụ "Backend Engineer · FinPay". */
export function jobLabel(j: { title: string; company: string | null }): string {
  return j.company ? `${j.title} · ${j.company}` : j.title;
}

/** Chọn JD đã lưu để điền vào ô mô tả. Chữ trong ô khác mọi JD đã lưu thì hiện "Tự dán". Chưa lưu JD nào thì ẩn. */
export function SavedJobSelect({ jobs, text, onPick }: { jobs: SavedJob[]; text: string; onPick: (jdText: string) => void }) {
  if (jobs.length === 0) return null;
  return (
    <SelectField
      label="Chọn JD đã lưu"
      value={jobs.find((j) => j.jdText === text)?.id ?? ''}
      onChange={(e) => onPick(jobs.find((j) => j.id === e.target.value)?.jdText ?? '')}
    >
      <option value="">Tự dán</option>
      {jobs.map((j) => (
        <option key={j.id} value={j.id}>
          {jobLabel(j)}
        </option>
      ))}
    </SelectField>
  );
}
