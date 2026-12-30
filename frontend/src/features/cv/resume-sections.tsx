'use client';

import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Icon } from '@/components/ui/icon';
import { TextArea } from '@/components/ui/text-area';
import { TextField } from '@/components/ui/text-field';
import { cn } from '@/components/ui/cn';
import type { ResumeCheck, ResumeDetails } from '@/lib/api';

/** Các mục gồm nhiều ô (kỹ năng, ngoại ngữ là nhãn, làm riêng). */
export type SectionKey = 'education' | 'experience' | 'projects' | 'certificates';
/** Một mục nhìn chung: tên ô → chữ (riêng `bullets` là các dòng). */
type Item = { check: ResumeCheck | null; [field: string]: string | string[] | ResumeCheck | null };

interface Field {
  name: string;
  label: string;
  max?: number;
  /** Chiếm cả hàng; mặc định nửa hàng. */
  wide?: boolean;
  /** Ô nhiều dòng; 'lines' = mỗi dòng một ý, lưu thành mảng. */
  multiline?: 'text' | 'lines';
}

interface Section {
  key: SectionKey;
  title: string;
  /** Tên một mục, ví dụ "Công việc" → "Công việc 1", "Thêm công việc". */
  one: string;
  icon: string;
  fields: Field[];
}

export const SECTIONS: Section[] = [
  {
    key: 'education',
    title: 'Học vấn',
    one: 'Trường',
    icon: 'school',
    fields: [
      { name: 'school', label: 'Trường', max: 400, wide: true },
      { name: 'major', label: 'Chuyên ngành', wide: true },
      { name: 'period', label: 'Thời gian' },
      { name: 'gpa', label: 'GPA' },
    ],
  },
  {
    key: 'experience',
    title: 'Kinh nghiệm làm việc',
    one: 'Công việc',
    icon: 'work',
    fields: [
      { name: 'company', label: 'Công ty' },
      { name: 'role', label: 'Vị trí' },
      { name: 'period', label: 'Thời gian', wide: true },
      { name: 'bullets', label: 'Mô tả và thành tích (mỗi dòng một ý)', wide: true, multiline: 'lines' },
    ],
  },
  {
    key: 'projects',
    title: 'Dự án',
    one: 'Dự án',
    icon: 'folder_code',
    fields: [
      { name: 'name', label: 'Tên dự án' },
      { name: 'tech', label: 'Công nghệ', max: 400 },
      { name: 'result', label: 'Mô tả và kết quả', max: 400, wide: true, multiline: 'text' },
    ],
  },
  {
    key: 'certificates',
    title: 'Chứng chỉ',
    one: 'Chứng chỉ',
    icon: 'verified',
    fields: [
      { name: 'name', label: 'Tên chứng chỉ', max: 400, wide: true },
      { name: 'year', label: 'Năm cấp' },
    ],
  },
];

const MAX_ITEMS = 20;

function emptyItem(s: Section): Item {
  return { ...Object.fromEntries(s.fields.map((f) => [f.name, f.multiline === 'lines' ? [] : ''])), check: null };
}

/** Bỏ khoảng trắng, dấu gạch đầu dòng, dòng trống và mục trống trước khi gửi. */
export function cleanDetails(d: ResumeDetails): ResumeDetails {
  const out: ResumeDetails = { ...d, fullName: d.fullName.trim(), targetRole: d.targetRole.trim(), summary: d.summary.trim() };
  for (const s of SECTIONS) {
    const items = (d[s.key] as Item[])
      .map((item) => {
        const next = { ...item };
        for (const f of s.fields) {
          const v = item[f.name];
          if (Array.isArray(v)) next[f.name] = v.map((x) => x.replace(/^\s*[•\-–*]\s+/, '').trim()).filter(Boolean);
          else if (typeof v === 'string') next[f.name] = v.trim();
        }
        return next;
      })
      .filter((item) => s.fields.some((f) => (item[f.name] as string | string[]).length > 0));
    Object.assign(out, { [s.key]: items });
  }
  return out;
}

/** Các chỗ AI chưa chắc, theo thứ tự trên trang. */
export function checksOf(d: ResumeDetails): ResumeCheck[] {
  return SECTIONS.flatMap((s) => (d[s.key] as Item[]).flatMap((item) => (item.check ? [item.check] : [])));
}

/** Một thẻ mục: tiêu đề, nút thêm, từng mục con với các ô. */
export function SectionCard({ section: s, details, onChange }: { section: Section; details: ResumeDetails; onChange: (d: ResumeDetails) => void }) {
  const items = details[s.key] as Item[];
  const set = (next: Item[]) => onChange({ ...details, [s.key]: next });
  const patch = (i: number, change: Partial<Item>) => set(items.map((x, j) => (j === i ? ({ ...x, ...change } as Item) : x)));
  const headingId = `muc-${s.key}`;

  return (
    <Card aria-labelledby={headingId} className="flex flex-col gap-gutter-md p-gutter-lg">
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-outline pb-gutter-sm">
        <h2 id={headingId} className="flex items-center gap-2 font-title text-title-md text-on-surface">
          <Icon name={s.icon} className="text-title-md text-primary" />
          {s.title}
        </h2>
        {items.length < MAX_ITEMS && (
          <Button variant="ghost" size="sm" onClick={() => set([...items, emptyItem(s)])}>
            <Icon name="add" className="text-title-md" />
            {`Thêm ${s.one.toLowerCase()}`}
          </Button>
        )}
      </header>
      {items.length === 0 && <p className="font-body text-body-sm text-on-surface-variant">AI không thấy mục này trong CV.</p>}
      {items.map((item, i) => {
        const name = `${s.one} ${i + 1}`;
        return (
          <fieldset
            key={i}
            aria-label={name}
            className={cn('min-w-0 rounded-md border p-gutter-md', item.check ? 'border-accent bg-accent-container' : 'border-outline bg-surface')}
          >
            <div className="mb-gutter-sm flex items-center justify-between gap-2">
              <p className="font-label text-label-lg text-on-surface">{name}</p>
              <Button size="sm" variant="ghost" aria-label={`Xóa ${name}`} onClick={() => set(items.filter((_, j) => j !== i))}>
                <Icon name="delete" />
              </Button>
            </div>
            {item.check && (
              <div className="mb-gutter-sm flex flex-wrap items-center justify-between gap-2 font-label text-label-sm text-on-accent-container">
                <p className="flex min-w-0 items-start gap-1">
                  <Icon name="warning" className="text-title-md" />
                  <span className="min-w-0 break-words">{`Kiểm tra lại giúp mình: ${item.check.reason}`}</span>
                </p>
                <Button size="sm" variant="secondary" aria-label={`Xác nhận đúng ${name}`} onClick={() => patch(i, { check: null })}>
                  Xác nhận đúng
                </Button>
              </div>
            )}
            <div className="grid gap-gutter-sm sm:grid-cols-2">
              {s.fields.map((f) => {
                const v = item[f.name] as string | string[];
                const className = cn('min-w-0', f.wide && 'sm:col-span-2');
                if (f.multiline) {
                  return (
                    <TextArea
                      key={f.name}
                      label={f.label}
                      className={className}
                      rows={Array.isArray(v) ? Math.min(8, Math.max(3, v.length + 1)) : 2}
                      maxLength={f.max}
                      value={Array.isArray(v) ? v.join('\n') : v}
                      onChange={(e) => patch(i, { [f.name]: f.multiline === 'lines' ? e.target.value.split('\n') : e.target.value })}
                    />
                  );
                }
                return (
                  <TextField
                    key={f.name}
                    label={f.label}
                    className={className}
                    maxLength={f.max ?? 120}
                    value={v as string}
                    onChange={(e) => patch(i, { [f.name]: e.target.value })}
                  />
                );
              })}
            </div>
          </fieldset>
        );
      })}
    </Card>
  );
}
