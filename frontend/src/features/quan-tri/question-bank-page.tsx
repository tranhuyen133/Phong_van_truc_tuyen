'use client';

import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { ProtectedPage } from '@/components/layout/protected-page';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Icon } from '@/components/ui/icon';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { Skeleton } from '@/components/ui/skeleton';
import { TextArea } from '@/components/ui/text-area';
import { TextField } from '@/components/ui/text-field';
import {
  adminApi,
  type AdminQuestion,
  type AdminQuestionSummary,
  type Difficulty,
  type QuestionContent,
  type QuestionLanguage,
  type QuestionType,
  type VerifyOutcome,
} from '@/lib/api';
import { messageOf } from '../luyen-tap/format';
import { STATUS_LABEL } from '../vong-code/test-results';
import { LEVELS, levelLabel } from './cau-hinh-format';
import {
  activationBlock,
  DIFFICULTY_LABEL,
  draftFrom,
  emptyDraft,
  LANGUAGE_LABEL,
  MAX_TESTS,
  QUESTION_LANGUAGES,
  questionStatus,
  toContent,
  TYPE_LABEL,
  validateDraft,
  type QuestionDraft,
} from './de-format';

const CONTROL = 'h-10 w-full rounded-md border border-outline bg-surface px-3 font-body text-body-md text-on-surface';
const LABEL = 'font-label text-label-lg text-on-surface';
const IN_USE = 'Đề đang có buổi làm dở: chưa sửa nội dung được. Bạn vẫn tắt đề được.';

/* ---------------------------------- Danh sách ---------------------------------- */

/** Trang /quan-tri/de (FR-45, màn 30): danh sách đề vòng code. */
export function QuestionListPage() {
  return <ProtectedPage role="ADMIN">{(s) => <QuestionListView token={s.token} />}</ProtectedPage>;
}

export function QuestionListView({ token }: { token: string }) {
  const [type, setType] = useState<QuestionType | ''>('');
  const [difficulty, setDifficulty] = useState<Difficulty | ''>('');
  const [attempt, setAttempt] = useState(0);
  const key = `${type}|${difficulty}|${attempt}`;
  /** Kết quả gắn khóa bộ lọc: khóa khác thì coi như đang tải (không gọi setState đồng bộ trong effect). */
  const [result, setResult] = useState<{ key: string; items: AdminQuestionSummary[] } | null>(null);
  const [failed, setFailed] = useState<{ key: string; message: string } | null>(null);
  const ids = { type: useId(), difficulty: useId() };

  useEffect(() => {
    let cancelled = false;
    adminApi
      .questions(token, { ...(type ? { type } : {}), ...(difficulty ? { difficulty } : {}) })
      .then((items) => !cancelled && setResult({ key, items }))
      .catch((e: unknown) => !cancelled && setFailed({ key, message: messageOf(e) }));
    return () => {
      cancelled = true;
    };
  }, [token, type, difficulty, key]);

  const items = result?.key === key ? result.items : null;
  const error = failed?.key === key ? failed.message : null;

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-gutter-lg">
      <header className="flex flex-col gap-gutter-md md:flex-row md:items-end md:justify-between">
        <div className="flex flex-col gap-1">
          <h1 className="font-headline text-headline-lg text-on-surface">Đề vòng code</h1>
          <p className="font-body text-body-md text-on-surface-variant">
            Đề chỉ bật được khi đáp án mẫu chạy qua hết test. Không xóa hẳn được: đề không dùng nữa thì tắt đi.
          </p>
        </div>
        <Link
          href="/quan-tri/de/moi"
          className="inline-flex h-10 items-center gap-2 self-start rounded-md bg-primary px-4 font-label text-label-lg text-on-primary md:self-auto"
        >
          <Icon name="add" className="text-title-md" />
          Thêm đề
        </Link>
      </header>

      <Card className="grid gap-gutter-md p-gutter-md md:grid-cols-2">
        <div className="flex flex-col gap-1">
          <label htmlFor={ids.type} className={LABEL}>
            Loại
          </label>
          <select id={ids.type} value={type} onChange={(e) => setType(e.target.value as QuestionType | '')} className={CONTROL}>
            <option value="">Tất cả loại</option>
            {(Object.keys(TYPE_LABEL) as QuestionType[]).map((t) => (
              <option key={t} value={t}>
                {TYPE_LABEL[t]}
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor={ids.difficulty} className={LABEL}>
            Độ khó
          </label>
          <select
            id={ids.difficulty}
            value={difficulty}
            onChange={(e) => setDifficulty(e.target.value as Difficulty | '')}
            className={CONTROL}
          >
            <option value="">Mọi độ khó</option>
            {(Object.keys(DIFFICULTY_LABEL) as Difficulty[]).map((d) => (
              <option key={d} value={d}>
                {DIFFICULTY_LABEL[d].label}
              </option>
            ))}
          </select>
        </div>
      </Card>

      {error ? (
        <div className="flex flex-col gap-gutter-md">
          <Alert tone="error">{error}</Alert>
          <div>
            <Button variant="secondary" onClick={() => setAttempt((n) => n + 1)}>
              Thử lại
            </Button>
          </div>
        </div>
      ) : !items ? (
        <div className="flex flex-col gap-gutter-sm" aria-label="Đang tải">
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-12 w-full" />
        </div>
      ) : items.length === 0 ? (
        <p className="font-body text-body-md text-on-surface-variant">Chưa có đề nào khớp bộ lọc.</p>
      ) : (
        <Card className="p-gutter-md">
          <table aria-label="Đề vòng code" className="w-full text-left font-body text-body-sm">
            {/* Điện thoại: mỗi dòng một khối xếp dọc để không cuộn ngang. */}
            <thead className="hidden text-on-surface-variant md:table-header-group">
              <tr>
                <th className="py-2 pr-4 font-label">Tiêu đề</th>
                <th className="py-2 pr-4 font-label">Loại</th>
                <th className="py-2 pr-4 font-label">Độ khó</th>
                <th className="py-2 pr-4 font-label">Cấp độ</th>
                <th className="py-2 pr-4 font-label">Test</th>
                <th className="py-2 pr-4 font-label">Số buổi</th>
                <th className="py-2 pr-4 font-label">Trạng thái</th>
                <th className="py-2 font-label">
                  <span className="sr-only">Sửa</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {items.map((q) => {
                const status = questionStatus(q);
                return (
                  <tr key={q.id} className="flex flex-col gap-1 border-t border-outline py-3 md:table-row md:py-0">
                    <td className="md:py-3 md:pr-4">
                      <span className="font-label text-label-lg text-on-surface">{q.title}</span>
                      {q.inUse && <span className="block font-body text-body-sm text-on-surface-variant">Có buổi đang làm</span>}
                    </td>
                    <td className="text-on-surface md:py-3 md:pr-4">{TYPE_LABEL[q.type]}</td>
                    <td className="md:py-3 md:pr-4">
                      <Badge tone={DIFFICULTY_LABEL[q.difficulty].tone}>{DIFFICULTY_LABEL[q.difficulty].label}</Badge>
                    </td>
                    <td className="text-on-surface md:py-3 md:pr-4">{q.levels.map(levelLabel).join(', ')}</td>
                    <td className="text-on-surface md:py-3 md:pr-4">{`${q.publicTests} công khai · ${q.hiddenTests} ẩn`}</td>
                    <td className="text-on-surface md:py-3 md:pr-4">
                      <span className="text-on-surface-variant md:hidden">Số buổi: </span>
                      <span>{q.sessionCount}</span>
                    </td>
                    <td className="md:py-3 md:pr-4">
                      <Badge tone={status.tone}>{status.label}</Badge>
                    </td>
                    <td className="md:py-3 md:text-right">
                      <Link
                        href={`/quan-tri/de/${q.id}`}
                        aria-label={`Sửa ${q.title}`}
                        className="inline-flex items-center gap-1 font-label text-label-lg text-primary hover:underline"
                      >
                        <Icon name="edit" className="text-title-md" />
                        Sửa
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </Card>
      )}
    </div>
  );
}

/* ---------------------------------- Soạn đề ---------------------------------- */

/** Trang /quan-tri/de/moi (FR-45, màn 31). */
export function QuestionNewPage() {
  const router = useRouter();
  return (
    <ProtectedPage role="ADMIN">
      {(s) => <QuestionEditorView token={s.token} onCreated={(id) => router.replace(`/quan-tri/de/${id}`)} />}
    </ProtectedPage>
  );
}

/** Trang /quan-tri/de/[id] (FR-45, màn 31). */
export function QuestionEditPage() {
  const { id } = useParams<{ id: string }>();
  return <ProtectedPage role="ADMIN">{(s) => <QuestionEditorView token={s.token} questionId={id} onCreated={() => {}} />}</ProtectedPage>;
}

/** Nơi khung soạn đề lấy và lưu dữ liệu: trang quản trị hoặc trang phỏng vấn viên. */
export interface QuestionEditorSource {
  back: { href: string; label: string };
  tracks: (token: string) => Promise<{ slug: string; nameVi: string }[]>;
  question: (token: string, id: string) => Promise<AdminQuestion>;
  create: (token: string, input: QuestionContent) => Promise<AdminQuestion>;
  replace: (token: string, id: string, input: QuestionContent) => Promise<AdminQuestion>;
  verify: (token: string, id: string) => Promise<VerifyOutcome>;
  /** Không có = không được bật/tắt, và đề đang bật thì chỉ xem (phỏng vấn viên). */
  setActive?: (token: string, id: string, active: boolean) => Promise<AdminQuestion>;
}

const ADMIN_SOURCE: QuestionEditorSource = {
  back: { href: '/quan-tri/de', label: 'Đề vòng code' },
  tracks: (t) => adminApi.tracks(t),
  question: (t, id) => adminApi.question(t, id),
  create: (t, input) => adminApi.createQuestion(t, input),
  replace: (t, id, input) => adminApi.replaceQuestion(t, id, input),
  verify: (t, id) => adminApi.verifyQuestion(t, id),
  setActive: (t, id, active) => adminApi.setQuestionActive(t, id, active),
};

export function QuestionEditorView({
  token,
  questionId,
  onCreated,
  source = ADMIN_SOURCE,
}: {
  token: string;
  questionId?: string;
  onCreated: (id: string) => void;
  source?: QuestionEditorSource;
}) {
  const { setActive } = source;
  const isNew = !questionId;
  const [question, setQuestion] = useState<AdminQuestion | null>(null);
  const [saved, setSaved] = useState<QuestionDraft | null>(isNew ? emptyDraft() : null);
  const [draft, setDraft] = useState<QuestionDraft | null>(isNew ? emptyDraft() : null);
  const [tracks, setTracks] = useState<{ slug: string; nameVi: string }[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState<'save' | 'verify' | 'active' | null>(null);
  const [verify, setVerify] = useState<VerifyOutcome | null>(null);
  const [mode, setMode] = useState<'edit' | 'preview'>('edit');

  useEffect(() => {
    let cancelled = false;
    source
      .tracks(token)
      .then((t) => !cancelled && setTracks(t))
      .catch(() => {
        // Không tải được vị trí: vẫn soạn được, ô vị trí chỉ hiện những slug đề đang có.
      });
    if (questionId) {
      source
        .question(token, questionId)
        .then((q) => {
          if (cancelled) return;
          setQuestion(q);
          setSaved(draftFrom(q));
          setDraft(draftFrom(q));
        })
        .catch((e: unknown) => !cancelled && setLoadError(messageOf(e)));
    }
    return () => {
      cancelled = true;
    };
  }, [token, questionId, source]);

  if (loadError) return <Alert tone="error">{loadError}</Alert>;
  if (!draft || !saved) {
    return (
      <div className="flex flex-col gap-gutter-sm" aria-label="Đang tải">
        <Skeleton className="h-12 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  const d = draft;
  const dirty = JSON.stringify(d) !== JSON.stringify(saved);
  const readOnly = Boolean(question?.active) && !setActive;
  const locked = Boolean(question?.inUse) || readOnly;
  const update = (patch: Partial<QuestionDraft>) => setDraft({ ...d, ...patch });
  const block = question ? activationBlock(question, dirty) : null;
  const trackOptions = [
    ...tracks.map((t) => ({ slug: t.slug, label: t.nameVi })),
    ...d.trackSlugs.filter((s) => !tracks.some((t) => t.slug === s)).map((s) => ({ slug: s, label: s })),
  ];

  async function act(kind: 'save' | 'verify' | 'active', work: () => Promise<void>) {
    setBusy(kind);
    setError(null);
    setNotice(null);
    try {
      await work();
    } catch (e) {
      setError(messageOf(e));
    } finally {
      setBusy(null);
    }
  }

  function save(e: FormEvent) {
    e.preventDefault();
    const invalid = validateDraft(d);
    if (invalid) {
      setNotice(null);
      setError(invalid);
      return;
    }
    void act('save', async () => {
      if (!questionId) {
        const q = await source.create(token, toContent(d));
        onCreated(q.id);
        return;
      }
      const q = await source.replace(token, questionId, toContent(d));
      setQuestion(q);
      setSaved(draftFrom(q));
      setDraft(draftFrom(q));
      setVerify(null);
      setNotice(setActive ? 'Đã lưu đề. Bấm "Chạy thử đáp án" trước khi bật.' : 'Đã lưu. Bấm "Chạy thử đáp án" để kiểm lại đáp án mẫu.');
    });
  }

  function runVerify() {
    if (!questionId) return;
    void act('verify', async () => {
      const v = await source.verify(token, questionId);
      setVerify(v);
      if (question) setQuestion({ ...question, verifiedAt: v.verifiedAt });
    });
  }

  function toggleActive() {
    if (!questionId || !question || !setActive) return;
    void act('active', async () => {
      const q = await setActive(token, questionId, !question.active);
      setQuestion(q);
      setNotice(q.active ? 'Đã bật đề: buổi mới có thể bốc đề này.' : 'Đã tắt đề: buổi mới không bốc đề này nữa.');
    });
  }

  function toggleLanguage(language: QuestionLanguage, on: boolean) {
    update({
      languages: on
        ? [...d.languages, { language, starterCode: '', referenceCode: '' }].sort((a, b) => a.language.localeCompare(b.language))
        : d.languages.filter((l) => l.language !== language),
    });
  }

  const status = question ? questionStatus(question) : null;

  return (
    <form onSubmit={save} className="mx-auto flex w-full max-w-6xl flex-col gap-gutter-lg" aria-label="Soạn đề">
      <Link href={source.back.href} className="inline-flex items-center gap-1 self-start font-label text-label-lg text-primary hover:underline">
        <Icon name="arrow_back" className="text-title-md" />
        {source.back.label}
      </Link>
      <header className="flex flex-col gap-gutter-md md:flex-row md:items-start md:justify-between">
        <div className="flex flex-wrap items-center gap-gutter-sm">
          <h1 className="font-headline text-headline-lg text-on-surface">{isNew ? 'Đề mới' : 'Soạn đề'}</h1>
          {status && <Badge tone={status.tone}>{status.label}</Badge>}
        </div>
        <div className="flex flex-wrap gap-gutter-sm">
          {!isNew && (
            <Button variant="secondary" onClick={runVerify} disabled={dirty} loading={busy === 'verify'}>
              <Icon name="play_arrow" className="text-title-md" />
              Chạy thử đáp án
            </Button>
          )}
          {!locked && (
            <Button type="submit" loading={busy === 'save'}>
              Lưu
            </Button>
          )}
        </div>
      </header>

      {readOnly ? (
        <Alert tone="info">Đề đang bật cho người tìm việc luyện, chỉ quản trị viên sửa được.</Alert>
      ) : (
        locked && <Alert tone="warning">{setActive ? IN_USE : 'Đề đang có buổi làm dở: chưa sửa nội dung được.'}</Alert>
      )}
      {error && <Alert tone="error">{error}</Alert>}
      {notice && <Alert tone="success">{notice}</Alert>}

      <div className="grid gap-gutter-lg lg:grid-cols-2 lg:items-start">
        <fieldset disabled={locked} className="flex min-w-0 flex-col gap-gutter-lg">
          <Card className="flex flex-col gap-gutter-md p-gutter-md">
            <TextField label="Tiêu đề" value={d.title} onChange={(e) => update({ title: e.target.value })} maxLength={200} />
            <div className="grid gap-gutter-md md:grid-cols-2">
              <SelectField
                label="Loại"
                value={d.type}
                options={(Object.keys(TYPE_LABEL) as QuestionType[]).map((t) => ({ value: t, label: TYPE_LABEL[t] }))}
                onChange={(v) => update({ type: v as QuestionType })}
              />
              <SelectField
                label="Độ khó"
                value={d.difficulty}
                options={(Object.keys(DIFFICULTY_LABEL) as Difficulty[]).map((x) => ({ value: x, label: DIFFICULTY_LABEL[x].label }))}
                onChange={(v) => update({ difficulty: v as Difficulty })}
              />
            </div>
            <TextField label="Thẻ" hint="Cách nhau dấu phẩy, ví dụ: chuỗi, mảng" value={d.tags} onChange={(e) => update({ tags: e.target.value })} />
            <CheckGroup
              legend="Vị trí"
              options={trackOptions.map((t) => ({ value: t.slug, label: t.label }))}
              value={d.trackSlugs}
              onChange={(v) => update({ trackSlugs: v })}
            />
            <CheckGroup
              legend="Cấp độ"
              options={LEVELS.map((l) => ({ value: l.value, label: l.label }))}
              value={d.levels}
              onChange={(v) => update({ levels: v })}
            />
          </Card>

          <Card className="flex flex-col gap-gutter-md p-gutter-md">
            <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
              <h2 className="font-title text-title-lg text-on-surface">Nội dung đề</h2>
              <SegmentedControl
                label="Chế độ nội dung"
                options={[
                  { value: 'edit', label: 'Soạn' },
                  { value: 'preview', label: 'Xem trước' },
                ]}
                value={mode}
                onChange={setMode}
              />
            </div>
            {mode === 'edit' ? (
              <TextArea
                label="Nội dung đề"
                hideLabel
                value={d.bodyMd}
                onChange={(e) => update({ bodyMd: e.target.value })}
                rows={12}
                maxLength={20_000}
                hint="Người tìm việc thấy đúng chữ này, giữ nguyên xuống dòng."
              />
            ) : (
              <div className="rounded-md border border-outline bg-surface p-gutter-md">
                <p data-testid="xem-truoc" className="whitespace-pre-wrap font-body text-body-md text-on-surface">
                  {d.bodyMd || 'Chưa có nội dung.'}
                </p>
              </div>
            )}
            <TextArea
              label="Gợi ý lời giải (tùy chọn)"
              value={d.solutionMd}
              onChange={(e) => update({ solutionMd: e.target.value })}
              rows={3}
              maxLength={5_000}
            />
          </Card>
        </fieldset>

        <div className="flex min-w-0 flex-col gap-gutter-lg">
          <fieldset disabled={locked} className="flex min-w-0 flex-col gap-gutter-lg">
            <Card className="flex flex-col gap-gutter-md p-gutter-md">
              <h2 className="font-title text-title-lg text-on-surface">Ngôn ngữ và đáp án mẫu</h2>
              <div className="flex flex-wrap gap-gutter-md">
                {QUESTION_LANGUAGES.map((l) => (
                  <Checkbox
                    key={l}
                    label={LANGUAGE_LABEL[l]}
                    checked={d.languages.some((x) => x.language === l)}
                    onChange={(e) => toggleLanguage(l, e.target.checked)}
                  />
                ))}
              </div>
              {d.languages.map((l) => (
                <div key={l.language} className="flex flex-col gap-gutter-sm border-t border-outline pt-gutter-md">
                  <TextArea
                    mono
                    label={`Code khởi đầu (${LANGUAGE_LABEL[l.language]})`}
                    value={l.starterCode}
                    rows={4}
                    onChange={(e) =>
                      update({ languages: d.languages.map((x) => (x.language === l.language ? { ...x, starterCode: e.target.value } : x)) })
                    }
                  />
                  <div className="flex flex-col gap-2 rounded-md border border-accent bg-accent-container p-gutter-sm">
                    <p className="flex items-center gap-1 font-label text-label-lg text-on-accent-container">
                      <Icon name="lock" className="text-title-md" />
                      Người tìm việc không thấy phần này
                    </p>
                    <TextArea
                      mono
                      label={`Đáp án mẫu (${LANGUAGE_LABEL[l.language]})`}
                      value={l.referenceCode}
                      rows={5}
                      onChange={(e) =>
                        update({
                          languages: d.languages.map((x) => (x.language === l.language ? { ...x, referenceCode: e.target.value } : x)),
                        })
                      }
                    />
                  </div>
                </div>
              ))}
            </Card>

            <Card className="flex flex-col gap-gutter-md p-gutter-md">
              <div className="flex items-center justify-between gap-gutter-sm">
                <h2 className="font-title text-title-lg text-on-surface">Test case</h2>
                <span className="font-mono text-mono-md text-on-surface-variant">
                  {d.tests.length}/{MAX_TESTS}
                </span>
              </div>
              <ol className="flex flex-col gap-gutter-md">
                {d.tests.map((t, i) => (
                  <li key={i} className="flex flex-col gap-gutter-sm rounded-md border border-outline p-gutter-sm">
                    <div className="grid gap-gutter-sm md:grid-cols-2">
                      <TextArea
                        mono
                        label={`Input test ${i + 1}`}
                        value={t.input}
                        rows={2}
                        onChange={(e) => update({ tests: d.tests.map((x, j) => (j === i ? { ...x, input: e.target.value } : x)) })}
                      />
                      <TextArea
                        mono
                        label={`Output mong đợi test ${i + 1}`}
                        value={t.expectedOutput}
                        rows={2}
                        onChange={(e) =>
                          update({ tests: d.tests.map((x, j) => (j === i ? { ...x, expectedOutput: e.target.value } : x)) })
                        }
                      />
                    </div>
                    <div className="flex items-center justify-between gap-gutter-sm">
                      <Checkbox
                        label="Ẩn (chỉ dùng khi nộp bài)"
                        checked={t.isHidden}
                        onChange={(e) => update({ tests: d.tests.map((x, j) => (j === i ? { ...x, isHidden: e.target.checked } : x)) })}
                      />
                      <Button
                        size="sm"
                        variant="ghost"
                        aria-label={`Xóa test ${i + 1}`}
                        disabled={d.tests.length === 1}
                        onClick={() => update({ tests: d.tests.filter((_, j) => j !== i) })}
                      >
                        <Icon name="delete" className="text-title-md" />
                      </Button>
                    </div>
                  </li>
                ))}
              </ol>
              <Button
                variant="secondary"
                className="self-start"
                disabled={d.tests.length >= MAX_TESTS}
                onClick={() => update({ tests: [...d.tests, { input: '', expectedOutput: '', isHidden: false }] })}
              >
                <Icon name="add" className="text-title-md" />
                Thêm test
              </Button>
            </Card>
          </fieldset>

          {question && setActive && (
            <Card className="flex flex-col gap-gutter-sm p-gutter-md">
              <h2 className="font-title text-title-lg text-on-surface">Trạng thái</h2>
              <p className="font-body text-body-sm text-on-surface-variant">
                {question.active ? 'Buổi mới có thể bốc đề này.' : 'Buổi mới không bốc đề này.'}
              </p>
              <Button
                variant={question.active ? 'secondary' : 'primary'}
                className="self-start"
                disabled={!question.active && Boolean(block)}
                loading={busy === 'active'}
                onClick={toggleActive}
              >
                {question.active ? 'Tắt đề' : 'Bật đề'}
              </Button>
              {!question.active && block && <p className="font-body text-body-sm text-on-surface-variant">{block}</p>}
            </Card>
          )}

          {verify && <VerifyResults outcome={verify} canActivate={Boolean(setActive)} />}
        </div>
      </div>
    </form>
  );
}

function SelectField({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: { value: string; label: string }[];
  onChange: (v: string) => void;
}) {
  const id = useId();
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className={LABEL}>
        {label}
      </label>
      <select id={id} value={value} onChange={(e) => onChange(e.target.value)} className={CONTROL}>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </div>
  );
}

function CheckGroup({
  legend,
  options,
  value,
  onChange,
}: {
  legend: string;
  options: { value: string; label: string }[];
  value: string[];
  onChange: (v: string[]) => void;
}) {
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className={`${LABEL} mb-2`}>{legend}</legend>
      <div className="flex flex-wrap gap-x-gutter-md gap-y-2">
        {options.map((o) => (
          <Checkbox
            key={o.value}
            label={o.label}
            checked={value.includes(o.value)}
            onChange={(e) => onChange(e.target.checked ? [...value, o.value] : value.filter((x) => x !== o.value))}
          />
        ))}
      </div>
    </fieldset>
  );
}

function VerifyResults({ outcome, canActivate }: { outcome: VerifyOutcome; canActivate: boolean }) {
  const ref = useRef<HTMLElement>(null);
  // Kết quả nằm cuối trang: cuộn tới mỗi lần có kết quả mới để người bấm thấy ngay.
  useEffect(() => {
    ref.current?.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
  }, [outcome]);
  return (
    <section ref={ref} aria-label="Kết quả chạy thử">
      <Card className="flex flex-col gap-gutter-md p-gutter-md">
        <h2 className="font-title text-title-lg text-on-surface">Kết quả chạy thử</h2>
        <Alert tone={outcome.ok ? 'success' : 'error'}>
          {outcome.ok
            ? `Đáp án mẫu qua hết test. ${canActivate ? 'Bạn có thể bật đề.' : 'Quản trị viên có thể bật đề này.'}`
            : 'Đáp án mẫu chưa qua hết test: chưa bật được đề.'}
        </Alert>
        {outcome.languages.map((l) => {
          const failed = l.results.filter((r) => r.status !== 'PASSED');
          return (
            <div key={l.language} className="flex flex-col gap-gutter-sm">
              <p className="font-label text-label-lg text-on-surface">
                {`${LANGUAGE_LABEL[l.language as QuestionLanguage] ?? l.language}: ${l.passed}/${l.total} test qua`}
              </p>
              {failed.map((r) => {
                const index = l.results.indexOf(r) + 1;
                return (
                  <div key={index} className="flex flex-col gap-2 rounded-md border border-outline p-gutter-sm">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-label text-label-lg text-on-surface">Test {index}</span>
                      {r.isHidden && <Badge>Ẩn</Badge>}
                      <Badge tone={STATUS_LABEL[r.status].tone}>{STATUS_LABEL[r.status].label}</Badge>
                    </div>
                    <dl className="grid gap-2 font-body text-body-sm md:grid-cols-3">
                      {(
                        [
                          ['Input', r.input],
                          ['Mong đợi', r.expectedOutput],
                          ['Thực tế', r.stdout || r.stderr],
                        ] as const
                      ).map(([k, v]) => (
                        <div key={k} className="min-w-0">
                          <dt className="text-on-surface-variant">{k}</dt>
                          <dd>
                            <pre className="overflow-x-auto whitespace-pre-wrap break-all font-mono text-mono-md text-on-surface">{v}</pre>
                          </dd>
                        </div>
                      ))}
                    </dl>
                  </div>
                );
              })}
            </div>
          );
        })}
      </Card>
    </section>
  );
}
