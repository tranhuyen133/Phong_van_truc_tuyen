'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useId, useState, type FormEvent } from 'react';
import { ProtectedPage } from '@/components/layout/protected-page';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { cn } from '@/components/ui/cn';
import { Icon } from '@/components/ui/icon';
import { Initial } from '@/components/ui/initial';
import { SelectField } from '@/components/ui/select-field';
import { Skeleton } from '@/components/ui/skeleton';
import { TextArea } from '@/components/ui/text-area';
import { TextField } from '@/components/ui/text-field';
import {
  ApiError,
  interviewerApi,
  practiceApi,
  type Candidate,
  type InterviewDuration,
  type InterviewerQuestionSummary,
  type ScorecardOption,
} from '@/lib/api';
import { plain } from '@/lib/plain-text';
import { useDebounced } from '@/lib/use-debounced';
import { useUnsavedGuard } from '@/lib/use-unsaved-guard';
import { validateEmail, validateName } from '@/lib/validation';
import { messageOf } from '../luyen-tap/format';
import { vnToday } from '../quan-tri/bao-cao-format';
import { DIFFICULTY_LABEL } from '../quan-tri/de-format';
import { CANDIDATES_HREF, interviewHref, moveItem, startsAtIso } from './buoi-format';

const DURATIONS: InterviewDuration[] = [30, 45, 60, 90];
const MAX_PEOPLE = 6;
const MAX_QUESTIONS = 10;
const LEGEND = 'font-label text-label-lg text-on-surface';
const HINT = 'font-body text-body-sm text-on-surface-variant';

interface Person {
  id: string;
  name: string;
}
interface Options {
  positions: string[];
  questions: InterviewerQuestionSummary[];
  colleagues: Person[];
  templates: ScorecardOption[];
}

/** /phong-van/buoi/moi (spec khong-gian-phong-van-vien, màn 3). */
export function InterviewNewPage() {
  const router = useRouter();
  return <ProtectedPage role="INTERVIEWER">{(s) => <InterviewNewView token={s.token} onCreated={(id) => router.replace(interviewHref(id))} />}</ProtectedPage>;
}

export function InterviewNewView({ token, onCreated }: { token: string; onCreated: (id: string) => void }) {
  const [options, setOptions] = useState<Options | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    Promise.all([practiceApi.tracks(token), interviewerApi.questions(token), interviewerApi.colleagues(token), interviewerApi.scorecardTemplates(token)])
      .then(([tracks, questions, colleagues, templates]) => {
        if (!cancelled) setOptions({ positions: tracks.map((t) => t.nameVi), questions, colleagues, templates });
      })
      .catch((e: unknown) => !cancelled && setError(messageOf(e)));
    return () => {
      cancelled = true;
    };
  }, [token, attempt]);

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-gutter-lg">
      <header className="flex flex-col gap-1">
        <Link href={CANDIDATES_HREF} className="inline-flex items-center gap-1 self-start font-label text-label-lg text-primary-text hover:underline">
          <Icon name="arrow_back" className="text-title-md" />
          Ứng viên
        </Link>
        <h1 className="font-headline text-headline-lg text-on-surface">Tạo buổi phỏng vấn</h1>
        <p className="font-body text-body-md text-on-surface-variant">Hẹn lịch, chọn đồng nghiệp tham gia và sắp thứ tự đề bài.</p>
      </header>
      {error ? (
        <div className="flex flex-col items-start gap-gutter-md">
          <Alert tone="error">{error}</Alert>
          <Button
            variant="secondary"
            onClick={() => {
              setError(null);
              setAttempt((n) => n + 1);
            }}
          >
            Thử lại
          </Button>
        </div>
      ) : options ? (
        <InterviewForm token={token} options={options} onCreated={onCreated} />
      ) : (
        <div className="flex flex-col gap-gutter-sm" aria-label="Đang tải">
          <Skeleton className="h-40 w-full" />
          <Skeleton className="h-40 w-full" />
        </div>
      )}
    </div>
  );
}

const EMPTY = { title: '', position: '', date: '', time: '', meetingUrl: '', note: '', name: '', email: '' };

function InterviewForm({ token, options, onCreated }: { token: string; options: Options; onCreated: (id: string) => void }) {
  const [form, setForm] = useState(EMPTY);
  const [durationMin, setDuration] = useState<InterviewDuration>(60);
  const [templateId, setTemplate] = useState(() => (options.templates.find((t) => t.isDefault) ?? options.templates[0])?.id ?? '');
  const [interviewerIds, setInterviewers] = useState<string[]>([]);
  const [observerIds, setObservers] = useState<string[]>([]);
  const [questionIds, setQuestions] = useState<string[]>([]);
  const [submitted, setSubmitted] = useState(false);
  const [conflict, setConflict] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const positionsId = useId();
  const dirty = Object.values(form).some(Boolean) || questionIds.length > 0 || interviewerIds.length + observerIds.length > 0;
  useUnsavedGuard(dirty && !busy);

  const set = (patch: Partial<typeof EMPTY>) => setForm((f) => ({ ...f, ...patch }));
  const people = 1 + interviewerIds.length + observerIds.length;
  const errors = {
    title: form.title.trim() ? undefined : 'Nhập tiêu đề buổi',
    position: form.position.trim() ? undefined : 'Nhập vị trí ứng tuyển',
    date: form.date ? undefined : 'Chọn ngày',
    time: form.time ? undefined : 'Chọn giờ',
    meetingUrl: /^https:\/\/\S+$/.test(form.meetingUrl.trim()) ? undefined : 'Link họp phải bắt đầu bằng https://',
    name: validateName(form.name),
    email: validateEmail(form.email),
    people: people > MAX_PEOPLE ? `Mỗi buổi tối đa ${MAX_PEOPLE} người, tính cả bạn` : undefined,
    template: templateId ? undefined : 'Chưa có mẫu scorecard. Nhờ quản trị viên tạo mẫu trong Cài đặt',
  };
  const shown: Partial<typeof errors> = submitted ? errors : {};

  async function submit(e: FormEvent) {
    e.preventDefault();
    setSubmitted(true);
    setError(null);
    setConflict(null);
    if (Object.values(errors).some(Boolean)) {
      setError('Còn thông tin chưa đúng, xem các ô được đánh dấu.');
      return;
    }
    setBusy(true);
    try {
      const { id } = await interviewerApi.createInterview(token, {
        title: form.title.trim(),
        position: form.position.trim(),
        startsAt: startsAtIso(form.date, form.time),
        durationMin,
        meetingUrl: form.meetingUrl.trim(),
        note: form.note.trim(),
        scorecardTemplateId: templateId,
        candidate: { name: form.name.trim(), email: form.email.trim() },
        interviewerIds,
        observerIds,
        questionIds,
      });
      onCreated(id);
    } catch (err) {
      if (err instanceof ApiError && err.code === 'SCHEDULE_CONFLICT') setConflict(err.message);
      else setError(messageOf(err));
      setBusy(false);
    }
  }

  return (
    <form noValidate onSubmit={(e) => void submit(e)} className="flex flex-col gap-gutter-lg">
      <div className="grid items-start gap-gutter-lg lg:grid-cols-2">
        <Card className="flex min-w-0 flex-col gap-gutter-md p-gutter-lg">
          <h2 className="font-headline text-headline-md text-on-surface">Thông tin lịch hẹn</h2>
          <TextField label="Tiêu đề" value={form.title} maxLength={160} error={shown.title} onChange={(e) => set({ title: e.target.value })} />
          <TextField
            label="Vị trí ứng tuyển"
            value={form.position}
            maxLength={120}
            list={positionsId}
            error={shown.position}
            onChange={(e) => set({ position: e.target.value })}
          />
          <datalist id={positionsId}>
            {options.positions.map((p) => (
              <option key={p} value={p} />
            ))}
          </datalist>

          <div className="grid gap-gutter-md sm:grid-cols-2">
            <TextField label="Ngày" type="date" min={vnToday()} value={form.date} error={shown.date} onChange={(e) => set({ date: e.target.value })} />
            <TextField
              label="Giờ bắt đầu"
              type="time"
              value={form.time}
              error={shown.time}
              invalid={conflict !== null}
              onChange={(e) => {
                set({ time: e.target.value });
                setConflict(null);
              }}
            />
          </div>
          {conflict && <Alert tone="error">{conflict}</Alert>}
          <p className={HINT}>Giờ Việt Nam.</p>

          <div role="radiogroup" aria-label="Thời lượng" className="flex flex-col gap-2">
            <span className={LEGEND}>Thời lượng</span>
            <div className="grid grid-cols-2 gap-gutter-sm sm:grid-cols-4">
              {DURATIONS.map((d) => (
                <label
                  key={d}
                  className={cn(
                    'flex h-10 cursor-pointer items-center justify-center rounded-md border font-label text-label-lg has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-primary',
                    d === durationMin ? 'border-outline-strong bg-accent text-on-accent' : 'border-outline bg-surface-container text-on-surface',
                  )}
                >
                  <input type="radio" name="thoi-luong" className="sr-only" checked={d === durationMin} onChange={() => setDuration(d)} />
                  {`${d} phút`}
                </label>
              ))}
            </div>
          </div>
          <TextField
            label="Link họp"
            type="url"
            placeholder="https://"
            value={form.meetingUrl}
            maxLength={500}
            hint="Google Meet, Zoom, Teams… Ứng viên nhận link này trong email."
            error={shown.meetingUrl}
            onChange={(e) => set({ meetingUrl: e.target.value })}
          />

          <CandidateFields token={token} name={form.name} email={form.email} errors={shown} onChange={set} />

          <PeoplePicker
            legend="Người phỏng vấn cùng"
            hint="Chấm điểm cùng bạn"
            people={options.colleagues}
            selected={interviewerIds}
            taken={observerIds}
            onChange={setInterviewers}
          />
          <PeoplePicker
            legend="Quan sát viên"
            hint="Chỉ xem, không chấm điểm"
            people={options.colleagues}
            selected={observerIds}
            taken={interviewerIds}
            onChange={setObservers}
          />
          {shown.people && <Alert tone="error">{shown.people}</Alert>}

          <SelectField label="Mẫu scorecard" value={templateId} onChange={(e) => setTemplate(e.target.value)}>
            {options.templates.map((t) => (
              <option key={t.id} value={t.id}>
                {`${t.name} (${t.criteriaCount} tiêu chí)`}
              </option>
            ))}
          </SelectField>
          {shown.template && <Alert tone="error">{shown.template}</Alert>}
          <TextArea
            label="Ghi chú nội bộ"
            hint="Ứng viên không thấy"
            rows={3}
            maxLength={1000}
            value={form.note}
            onChange={(e) => set({ note: e.target.value })}
          />
        </Card>

        <QuestionPicker questions={options.questions} selected={questionIds} onChange={setQuestions} />
      </div>

      {error && <Alert tone="error">{error}</Alert>}
      <div className="flex flex-col gap-gutter-md border-t border-outline pt-gutter-md md:flex-row md:items-center md:justify-between">
        <p className={cn('flex items-start gap-2', HINT)}>
          <Icon name="mail" className="text-title-md text-primary" />
          <span>Ứng viên nhận email kèm link xác nhận và file lịch .ics. Họ thấy email của bạn để trả lời khi cần.</span>
        </p>
        <div className="flex shrink-0 justify-end gap-gutter-sm">
          <Link
            href={CANDIDATES_HREF}
            className="inline-flex h-10 items-center rounded-md border border-outline bg-surface-container px-4 font-label text-label-lg text-on-surface hover:bg-surface-container-low"
          >
            Hủy
          </Link>
          <Button type="submit" loading={busy}>
            Lưu và gửi lời mời
          </Button>
        </div>
      </div>
    </form>
  );
}

/** Họ tên và email, kèm gợi ý hồ sơ đã có để không tạo trùng. */
function CandidateFields({
  token,
  name,
  email,
  errors,
  onChange,
}: {
  token: string;
  name: string;
  email: string;
  errors: { name?: string; email?: string };
  onChange: (patch: { name?: string; email?: string }) => void;
}) {
  const [found, setFound] = useState<{ q: string; items: Candidate[] }>({ q: '', items: [] });
  /** Ô vừa gõ là ô dùng để tìm. */
  const [typed, setTyped] = useState('');
  const q = useDebounced(typed.trim());

  useEffect(() => {
    if (q.length < 2) return;
    let cancelled = false;
    // Gợi ý lỗi thì bỏ qua: vẫn nhập tay được, máy chủ tự nhận ra email đã có.
    interviewerApi
      .candidates(token, { q })
      .then((r) => !cancelled && setFound({ q, items: r.items }))
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [token, q]);

  const items = found.q === q && q.length >= 2 ? found.items : [];
  const same = found.items.find((c) => c.email === email.trim().toLowerCase());

  return (
    <div className="flex flex-col gap-gutter-sm border-t border-outline pt-gutter-md">
      <div className="grid gap-gutter-md sm:grid-cols-2">
        <TextField
          label="Họ tên ứng viên"
          value={name}
          maxLength={120}
          autoComplete="off"
          error={errors.name}
          onChange={(e) => {
            onChange({ name: e.target.value });
            setTyped(e.target.value);
          }}
        />
        <TextField
          label="Email ứng viên"
          type="email"
          value={email}
          maxLength={255}
          autoComplete="off"
          error={errors.email}
          onChange={(e) => {
            onChange({ email: e.target.value });
            setTyped(e.target.value);
          }}
        />
      </div>
      {same ? (
        <Alert tone="info">{`Đã có hồ sơ ${same.name} với email này. Buổi mới gắn vào hồ sơ đó, họ tên giữ như trong hồ sơ.`}</Alert>
      ) : (
        items.length > 0 && (
          <div className="flex flex-col gap-1">
            <p className={HINT}>Ứng viên đã có:</p>
            <ul className="flex flex-col gap-1">
              {items.slice(0, 5).map((c) => (
                <li key={c.id}>
                  <button
                    type="button"
                    onClick={() => onChange({ name: c.name, email: c.email })}
                    className="flex w-full flex-wrap gap-x-2 rounded-md border border-outline px-3 py-2 text-left font-body text-body-sm text-on-surface hover:bg-primary-container"
                  >
                    <span className="font-label text-label-lg">{c.name}</span>
                    <span className="break-all text-on-surface-variant">{c.email}</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )
      )}
    </div>
  );
}

function PeoplePicker({
  legend,
  hint,
  people,
  selected,
  taken,
  onChange,
}: {
  legend: string;
  hint: string;
  people: Person[];
  selected: string[];
  /** Đã chọn ở vai kia. */
  taken: string[];
  onChange: (ids: string[]) => void;
}) {
  return (
    <fieldset aria-label={legend} className="border-t border-outline pt-gutter-md">
      <div className="mb-2 flex flex-wrap items-baseline justify-between gap-x-gutter-md">
        <span className={LEGEND}>{legend}</span>
        <span className={HINT}>{hint}</span>
      </div>
      {people.length === 0 ? (
        <p className={HINT}>Chưa có phỏng vấn viên nào khác.</p>
      ) : (
        <div className="grid gap-gutter-sm sm:grid-cols-2">
          {people.map((p) => {
            const on = selected.includes(p.id);
            const disabled = taken.includes(p.id);
            return (
              <label
                key={p.id}
                className={cn(
                  'flex items-center gap-3 rounded-md border px-3 py-2 font-label text-label-lg text-on-surface has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-primary',
                  on ? 'border-primary bg-primary-container' : 'border-outline bg-surface-container',
                  disabled ? 'cursor-not-allowed opacity-60' : 'cursor-pointer',
                )}
              >
                <Initial name={p.name} className="size-8" />
                <span className="min-w-0 flex-1 truncate">{p.name}</span>
                <input
                  type="checkbox"
                  aria-label={p.name}
                  checked={on}
                  disabled={disabled}
                  onChange={() => onChange(on ? selected.filter((id) => id !== p.id) : [...selected, p.id])}
                  className="size-4 accent-primary"
                />
              </label>
            );
          })}
        </div>
      )}
    </fieldset>
  );
}

function QuestionPicker({ questions, selected, onChange }: { questions: InterviewerQuestionSummary[]; selected: string[]; onChange: (ids: string[]) => void }) {
  const [query, setQuery] = useState('');
  const q = plain(query.trim());
  const shown = questions.filter((x) => !q || [x.title, ...x.tags].some((t) => plain(t).includes(q)));
  const chosen = selected.flatMap((id) => questions.find((x) => x.id === id) ?? []);
  const full = selected.length >= MAX_QUESTIONS;

  return (
    <Card className="flex min-w-0 flex-col gap-gutter-md p-gutter-lg">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-headline text-headline-md text-on-surface">Chọn đề bài</h2>
        <span aria-live="polite" className="font-mono text-mono-md text-primary-text">{`${selected.length} đề đã chọn`}</span>
      </div>
      <TextField label="Tìm đề theo tên hoặc chủ đề" type="search" value={query} onChange={(e) => setQuery(e.target.value)} />
      {shown.length === 0 ? (
        <p className={HINT}>{questions.length === 0 ? 'Ngân hàng câu hỏi chưa có đề nào.' : 'Không có đề nào khớp.'}</p>
      ) : (
        <ul aria-label="Ngân hàng câu hỏi" className="max-h-96 divide-y divide-outline overflow-y-auto rounded-md border border-outline">
          {shown.map((x) => {
            const on = selected.includes(x.id);
            return (
              <li key={x.id} className="flex items-center justify-between gap-gutter-md px-3 py-2">
                <div className="flex min-w-0 flex-col gap-1">
                  <span className="font-label text-label-lg text-on-surface">{x.title}</span>
                  <span className="flex flex-wrap gap-1">
                    <Badge tone={DIFFICULTY_LABEL[x.difficulty].tone}>{DIFFICULTY_LABEL[x.difficulty].label}</Badge>
                    {x.tags.map((t) => (
                      <Badge key={t}>{t}</Badge>
                    ))}
                  </span>
                </div>
                {on ? (
                  <Badge tone="accent">Đã chọn</Badge>
                ) : (
                  <Button size="sm" variant="secondary" disabled={full} aria-label={`Thêm ${x.title}`} onClick={() => onChange([...selected, x.id])}>
                    Thêm
                  </Button>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {full && <p className={HINT}>{`Đã đủ ${MAX_QUESTIONS} đề.`}</p>}

      <div className="flex flex-col gap-gutter-sm border-t border-outline pt-gutter-md">
        <h3 className={LEGEND}>Thứ tự đề đã chọn</h3>
        {chosen.length === 0 ? (
          <p className={HINT}>Chưa chọn đề nào. Buổi hỏi đáp không cần đề thì để trống.</p>
        ) : (
          <ol className="flex flex-col gap-gutter-sm">
            {chosen.map((x, i) => (
              <li key={x.id} className="flex items-center gap-2 rounded-md border border-outline bg-primary-container px-3 py-2">
                <span className="flex size-6 shrink-0 items-center justify-center rounded-sm bg-primary font-label text-label-sm text-on-primary">{i + 1}</span>
                <span className="min-w-0 flex-1 font-label text-label-lg text-on-surface">{x.title}</span>
                <span className="flex shrink-0">
                  <IconButton icon="arrow_upward" label={`Đưa ${x.title} lên`} disabled={i === 0} onClick={() => onChange(moveItem(selected, i, -1))} />
                  <IconButton icon="arrow_downward" label={`Đưa ${x.title} xuống`} disabled={i === chosen.length - 1} onClick={() => onChange(moveItem(selected, i, 1))} />
                  <IconButton icon="close" label={`Bỏ ${x.title}`} onClick={() => onChange(selected.filter((id) => id !== x.id))} />
                </span>
              </li>
            ))}
          </ol>
        )}
      </div>
    </Card>
  );
}

function IconButton({ icon, label, disabled, onClick }: { icon: string; label: string; disabled?: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className="inline-flex size-8 items-center justify-center rounded-sm text-on-surface-variant hover:bg-surface-container disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-primary"
    >
      <Icon name={icon} className="text-title-md" />
    </button>
  );
}
