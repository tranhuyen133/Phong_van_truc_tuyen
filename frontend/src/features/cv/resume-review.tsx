'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useEffect, useState, type FormEvent } from 'react';
import { ProtectedPage } from '@/components/layout/protected-page';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Icon } from '@/components/ui/icon';
import { Skeleton } from '@/components/ui/skeleton';
import { TextArea } from '@/components/ui/text-area';
import { TextField } from '@/components/ui/text-field';
import { resumeApi, type ExtractedResume, type ResumeDetail } from '@/lib/api';
import { messageOf } from '../luyen-tap/format';

type ListKey = 'experience' | 'projects' | 'skills' | 'education' | 'languages';
/** Bản nháp luôn đủ 8 ô (CV lưu trước đây thiếu họ tên, vị trí, ngoại ngữ thì điền rỗng). */
type Draft = Required<ExtractedResume>;

/** Các mục danh sách: tên nhóm, tên một dòng (viết thường, cho nút "Thêm …"). */
const SECTIONS: { key: ListKey; label: string; one: string; icon: string }[] = [
  { key: 'experience', label: 'Kinh nghiệm', one: 'kinh nghiệm', icon: 'work' },
  { key: 'projects', label: 'Dự án', one: 'dự án', icon: 'folder_code' },
  { key: 'skills', label: 'Kỹ năng', one: 'kỹ năng', icon: 'code' },
  { key: 'education', label: 'Học vấn', one: 'học vấn', icon: 'school' },
  { key: 'languages', label: 'Ngoại ngữ', one: 'ngoại ngữ', icon: 'translate' },
];

const MAX_ITEMS = 20;
const BACK =
  'inline-flex items-center gap-1 font-label text-label-lg text-primary-text hover:underline';

/** Trang /cv/[id] (FR-38, màn 19): đối chiếu chữ CV với phần AI tách, sửa rồi lưu. */
export function ResumeReviewPage() {
  const { id } = useParams<{ id: string }>();
  return <ProtectedPage>{(s) => <ResumeReview token={s.token} id={id} />}</ProtectedPage>;
}

function withDefaults(e: ExtractedResume): Draft {
  return { ...e, fullName: e.fullName ?? '', targetRole: e.targetRole ?? '', languages: e.languages ?? [] };
}

/** Bỏ khoảng trắng hai đầu, bỏ dòng trống. */
function clean(e: Draft): Draft {
  const list = (v: string[]) => v.map((x) => x.trim()).filter(Boolean);
  return {
    fullName: e.fullName.trim(),
    targetRole: e.targetRole.trim(),
    summary: e.summary.trim(),
    experience: list(e.experience),
    projects: list(e.projects),
    skills: list(e.skills),
    education: list(e.education),
    languages: list(e.languages),
  };
}

export function ResumeReview({ token, id }: { token: string; id: string }) {
  const [resume, setResume] = useState<ResumeDetail | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [draft, setDraft] = useState<Draft | null>(null);
  const [titleError, setTitleError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;
    resumeApi
      .get(token, id)
      .then((r) => {
        if (cancelled) return;
        setResume(r);
        setTitle(r.title);
        setDraft(withDefaults(r.extracted));
      })
      .catch((e: unknown) => !cancelled && setLoadError(messageOf(e)));
    return () => {
      cancelled = true;
    };
  }, [token, id]);

  function change(next: Draft) {
    setDraft(next);
    setSaved(false);
  }

  function setItem(key: ListKey, i: number, value: string) {
    if (!draft) return;
    change({ ...draft, [key]: draft[key].map((x, j) => (j === i ? value : x)) });
  }

  async function save(e: FormEvent) {
    e.preventDefault();
    if (!draft) return;
    const t = title.trim();
    if (!t) {
      setTitleError('Nhập tên CV.');
      return;
    }
    setTitleError(null);
    setError(null);
    setSaving(true);
    try {
      const r = await resumeApi.save(token, id, { title: t, extracted: clean(draft) });
      setResume(r);
      setTitle(r.title);
      setDraft(withDefaults(r.extracted));
      setSaved(true);
    } catch (err) {
      setError(messageOf(err));
    } finally {
      setSaving(false);
    }
  }

  const back = (
    <Link href="/cv" className={BACK}>
      <Icon name="arrow_back" className="text-title-md" />
      Quay lại CV của tôi
    </Link>
  );

  if (loadError) {
    return (
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-gutter-md">
        {back}
        <Alert tone="error">{loadError}</Alert>
      </div>
    );
  }
  if (!resume || !draft) {
    return (
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-gutter-md">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-96" />
      </div>
    );
  }

  return (
    <form onSubmit={(e) => void save(e)} className="mx-auto flex w-full max-w-6xl flex-col gap-gutter-lg" noValidate>
      <header className="flex flex-col gap-2">
        {back}
        <div className="flex flex-wrap items-center gap-gutter-sm">
          <h1 className="font-headline text-headline-lg text-on-surface">Kiểm tra thông tin AI tách từ CV</h1>
          <Badge tone={resume.confirmedAt ? 'success' : 'accent'}>{resume.confirmedAt ? 'Đã lưu' : 'Chưa kiểm tra'}</Badge>
          <Link
            href={`/cv/${encodeURIComponent(id)}/gop-y`}
            className="ml-auto inline-flex h-10 items-center gap-1 rounded-md border border-outline px-4 font-label text-label-lg text-primary-text hover:bg-surface-container-low"
          >
            <Icon name="rate_review" className="text-title-md" />
            Góp ý CV
          </Link>
        </div>
        <p className="font-body text-body-md text-on-surface-variant">
          Đối chiếu chữ trong CV với phần AI tách. Sửa chỗ sai, thêm chỗ thiếu rồi bấm Lưu CV.
        </p>
      </header>

      <div className="grid grid-cols-1 gap-gutter-lg lg:grid-cols-2">
        <Card aria-labelledby="chu-cv" className="flex flex-col self-start lg:sticky lg:top-gutter-lg">
          <h2 id="chu-cv" className="border-b border-outline px-gutter-lg py-gutter-md font-title text-title-md text-on-surface">
            Chữ trong CV
          </h2>
          <p className="px-gutter-lg pt-gutter-md font-body text-body-sm text-on-surface-variant">
            Email và số điện thoại đã được ẩn ([đã ẩn]). File gốc không được lưu.
          </p>
          <pre className="max-h-[70vh] overflow-auto whitespace-pre-wrap break-words p-gutter-lg font-body text-body-sm text-on-surface">
            {resume.text}
          </pre>
        </Card>

        <div className="flex flex-col gap-gutter-md">
          <Card className="flex flex-col gap-gutter-md p-gutter-lg">
            <TextField
              label="Tên CV"
              value={title}
              maxLength={120}
              error={titleError ?? undefined}
              onChange={(e) => {
                setTitle(e.target.value);
                setSaved(false);
              }}
            />
            <TextField
              label="Họ tên"
              value={draft.fullName}
              maxLength={120}
              onChange={(e) => change({ ...draft, fullName: e.target.value })}
            />
            <TextField
              label="Vị trí ứng tuyển"
              value={draft.targetRole}
              maxLength={120}
              onChange={(e) => change({ ...draft, targetRole: e.target.value })}
            />
            <TextArea
              label="Tóm tắt"
              rows={3}
              maxLength={600}
              value={draft.summary}
              onChange={(e) => change({ ...draft, summary: e.target.value })}
            />
          </Card>

          {SECTIONS.map((s) => (
            <Card key={s.key} className="p-gutter-lg">
              <fieldset className="flex flex-col gap-gutter-sm">
                <legend className="mb-gutter-sm flex items-center gap-2 font-title text-title-md text-on-surface">
                  <Icon name={s.icon} className="text-title-md text-primary" />
                  {s.label}
                </legend>
                {draft[s.key].length === 0 && (
                  <p className="font-body text-body-sm text-on-surface-variant">AI không thấy mục này trong CV.</p>
                )}
                {draft[s.key].map((value, i) => (
                  <TextField
                    key={`${s.key}-${i}`}
                    label={`${s.label} ${i + 1}`}
                    value={value}
                    maxLength={400}
                    onChange={(e) => setItem(s.key, i, e.target.value)}
                    trailing={
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        aria-label={`Xóa ${s.label} ${i + 1}`}
                        onClick={() => change({ ...draft, [s.key]: draft[s.key].filter((_, j) => j !== i) })}
                      >
                        <Icon name="close" className="text-title-md" />
                      </Button>
                    }
                  />
                ))}
                {draft[s.key].length < MAX_ITEMS && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="self-start"
                    onClick={() => change({ ...draft, [s.key]: [...draft[s.key], ''] })}
                  >
                    <Icon name="add" className="text-title-md" />
                    Thêm {s.one}
                  </Button>
                )}
              </fieldset>
            </Card>
          ))}

          <Card className="sticky bottom-20 flex flex-col gap-gutter-sm p-gutter-md md:bottom-gutter-md">
            {error && <Alert tone="error">{error}</Alert>}
            {saved && <Alert tone="success">Đã lưu CV.</Alert>}
            <div className="flex flex-wrap justify-end gap-gutter-sm">
              <Link
                href="/cv"
                className="inline-flex h-10 items-center rounded-md border border-outline px-4 font-label text-label-lg text-on-surface"
              >
                Để sau
              </Link>
              <Button type="submit" loading={saving}>
                <Icon name="save" className="text-title-md" />
                Lưu CV
              </Button>
            </div>
          </Card>
        </div>
      </div>
    </form>
  );
}
