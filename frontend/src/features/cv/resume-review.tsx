'use client';

import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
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
import { resumeApi, type ResumeContact, type ResumeDetail, type ResumeDetails } from '@/lib/api';
import { messageOf } from '../luyen-tap/format';
import { CvSteps } from './cv-steps';
import { feedbackHref } from './resume-list';
import { SECTIONS, SectionCard, checksOf, cleanDetails } from './resume-sections';
import { splitHighlights } from './review-highlight';
import { TagInput } from './tag-input';

const MAX_TAGS = 20;
const ZOOM = { min: 75, max: 200, step: 25 };
const BACK = 'inline-flex items-center gap-1 self-start font-label text-label-lg text-primary-text hover:underline';

const CONTACT_FIELDS: { key: keyof ResumeContact; label: string; type?: string }[] = [
  { key: 'email', label: 'Email', type: 'email' },
  { key: 'phone', label: 'Số điện thoại', type: 'tel' },
  { key: 'location', label: 'Địa điểm' },
  { key: 'link', label: 'GitHub / LinkedIn' },
];

/** Trang /cv/[id] (FR-38, màn 19; spec cv-day-du GĐ 1): đối chiếu chữ CV với phần AI tách, sửa rồi lưu. */
export function ResumeReviewPage() {
  const { id } = useParams<{ id: string }>();
  return <ProtectedPage>{(s) => <ResumeReview token={s.token} id={id} />}</ProtectedPage>;
}

export function ResumeReview({ token, id }: { token: string; id: string }) {
  const router = useRouter();
  const [resume, setResume] = useState<ResumeDetail | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [draft, setDraft] = useState<ResumeDetails | null>(null);
  const [contact, setContact] = useState<ResumeContact | null>(null);
  const [titleError, setTitleError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState<'save' | 'score' | null>(null);

  function show(r: ResumeDetail) {
    setResume(r);
    setTitle(r.title);
    setDraft(r.details);
    setContact(r.contact);
  }

  useEffect(() => {
    let cancelled = false;
    resumeApi
      .get(token, id)
      .then((r) => !cancelled && show(r))
      .catch((e: unknown) => !cancelled && setLoadError(messageOf(e)));
    return () => {
      cancelled = true;
    };
  }, [token, id]);

  function change(next: ResumeDetails) {
    setDraft(next);
    setSaved(false);
  }

  async function save(then: 'save' | 'score') {
    if (!draft || !contact) return;
    const t = title.trim();
    if (!t) {
      setTitleError('Nhập tên CV.');
      return;
    }
    setTitleError(null);
    setError(null);
    setSaving(then);
    try {
      const r = await resumeApi.save(token, id, { title: t, details: cleanDetails(draft), contact });
      show(r);
      setSaved(true);
      if (then === 'score') router.push(feedbackHref(id, r.savedJob?.id));
    } catch (err) {
      setError(messageOf(err));
    } finally {
      setSaving(null);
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
  if (!resume || !draft || !contact) {
    return (
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-gutter-md">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-96" />
      </div>
    );
  }

  const checks = checksOf(draft);
  const contactDone = Boolean(draft.fullName.trim() && contact.email.trim() && contact.phone.trim());
  const [education, experience, projects, certificates] = SECTIONS;

  return (
    <form
      onSubmit={(e: FormEvent) => {
        e.preventDefault();
        void save('save');
      }}
      // Chừa chỗ cho thanh Lưu dính đáy: chuyển ô bằng phím Tab thì ô đang chọn không bị thanh này che.
      className="mx-auto flex w-full max-w-6xl flex-col gap-gutter-lg [&_button]:scroll-mb-48 [&_input]:scroll-mb-48 [&_textarea]:scroll-mb-48"
      noValidate
    >
      <header className="flex flex-col gap-2">
        {back}
        <div className="flex flex-wrap items-center gap-gutter-sm">
          <h1 className="font-headline text-headline-lg text-on-surface">Kiểm tra thông tin AI tách từ CV</h1>
          <Badge tone={resume.confirmedAt ? 'success' : 'neutral'}>{resume.confirmedAt ? 'Đã lưu' : 'Chưa kiểm tra'}</Badge>
          {checks.length > 0 && <Badge tone="accent">{`${checks.length} mục cần kiểm tra lại`}</Badge>}
          <Link
            href={feedbackHref(id, resume.savedJob?.id)}
            className="ml-auto inline-flex h-10 items-center gap-1 rounded-md border border-outline px-4 font-label text-label-lg text-primary-text hover:bg-surface-container-low"
          >
            <Icon name="rate_review" className="text-title-md" />
            Góp ý CV
          </Link>
        </div>
        <p className="font-body text-body-md text-on-surface-variant">
          Đối chiếu chữ trong CV với phần AI tách. Sửa chỗ sai, thêm chỗ thiếu rồi lưu.
        </p>
        {!resume.confirmedAt && <CvSteps current={2} />}
      </header>

      <div className="grid grid-cols-1 gap-gutter-lg lg:grid-cols-5">
        <ResumeText text={resume.text} quotes={checks.map((c) => c.quote)} />

        <div className="flex min-w-0 flex-col gap-gutter-md lg:col-span-3">
          <Card aria-labelledby="lien-he" className="flex flex-col gap-gutter-md p-gutter-lg">
            <header className="flex flex-wrap items-center justify-between gap-2 border-b border-outline pb-gutter-sm">
              <h2 id="lien-he" className="flex items-center gap-2 font-title text-title-md text-on-surface">
                <Icon name="person" className="text-title-md text-primary" />
                Thông tin liên hệ
              </h2>
              <Badge tone={contactDone ? 'success' : 'neutral'}>{contactDone ? 'Đã đủ' : 'Còn thiếu'}</Badge>
            </header>
            <div className="grid gap-gutter-sm sm:grid-cols-2">
              <TextField
                label="Họ tên"
                value={draft.fullName}
                maxLength={120}
                onChange={(e) => change({ ...draft, fullName: e.target.value })}
              />
              {CONTACT_FIELDS.map((f) => (
                <TextField
                  key={f.key}
                  label={f.label}
                  type={f.type}
                  className={f.key === 'link' ? 'sm:col-span-2' : undefined}
                  value={contact[f.key]}
                  maxLength={200}
                  onChange={(e) => {
                    setContact({ ...contact, [f.key]: e.target.value });
                    setSaved(false);
                  }}
                />
              ))}
            </div>
            <p className="font-body text-body-sm text-on-surface-variant">
              Email và số điện thoại chỉ lưu ở đây cho bạn dùng, không gửi cho AI.
            </p>
          </Card>

          <Card className="flex flex-col gap-gutter-sm p-gutter-lg">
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

          <SectionCard section={education} details={draft} onChange={change} />
          <SectionCard section={experience} details={draft} onChange={change} />
          <SectionCard section={projects} details={draft} onChange={change} />
          <TagCard
            title="Kỹ năng"
            icon="code"
            placeholder="Ví dụ: GraphQL, Terraform"
            values={draft.skills}
            onChange={(skills) => change({ ...draft, skills })}
          />
          <SectionCard section={certificates} details={draft} onChange={change} />
          <TagCard
            title="Ngoại ngữ"
            icon="translate"
            placeholder="Ví dụ: Tiếng Anh: đọc tài liệu tốt"
            values={draft.languages}
            onChange={(languages) => change({ ...draft, languages })}
          />

          <Card className="sticky bottom-20 z-10 flex flex-col gap-gutter-sm p-gutter-md md:bottom-gutter-md">
            {error && <Alert tone="error">{error}</Alert>}
            {saved && <Alert tone="success">Đã lưu CV.</Alert>}
            <div className="flex flex-wrap justify-end gap-gutter-sm">
              <Button type="submit" variant="secondary" loading={saving === 'save'} disabled={saving !== null}>
                Lưu
              </Button>
              <Button loading={saving === 'score'} disabled={saving !== null} onClick={() => void save('score')}>
                <Icon name="fact_check" className="text-title-md" />
                Lưu và chấm điểm
              </Button>
            </div>
          </Card>
        </div>
      </div>
    </form>
  );
}

/** Cột trái: chữ CV đã ẩn email, điện thoại; tô vàng câu AI chưa chắc; phóng to/thu nhỏ. */
function ResumeText({ text, quotes }: { text: string; quotes: string[] }) {
  const [zoom, setZoom] = useState(100);
  return (
    <Card aria-labelledby="chu-cv" className="flex min-w-0 flex-col self-start lg:sticky lg:top-gutter-lg lg:col-span-2">
      <header className="flex items-center justify-between gap-2 border-b border-outline px-gutter-lg py-gutter-sm">
        <h2 id="chu-cv" className="font-title text-title-md text-on-surface">
          Chữ trong CV
        </h2>
        <div className="flex items-center gap-1">
          <Button
            size="sm"
            variant="ghost"
            aria-label="Thu nhỏ"
            disabled={zoom <= ZOOM.min}
            onClick={() => setZoom((z) => Math.max(ZOOM.min, z - ZOOM.step))}
          >
            <Icon name="remove" />
          </Button>
          <span aria-live="polite" className="w-10 text-center font-mono text-mono-sm text-on-surface">
            {`${zoom}%`}
          </span>
          <Button
            size="sm"
            variant="ghost"
            aria-label="Phóng to"
            disabled={zoom >= ZOOM.max}
            onClick={() => setZoom((z) => Math.min(ZOOM.max, z + ZOOM.step))}
          >
            <Icon name="add" />
          </Button>
        </div>
      </header>
      <p className="px-gutter-lg pt-gutter-md font-body text-body-sm text-on-surface-variant">
        Email và số điện thoại đã được ẩn ([đã ẩn]). File gốc không được lưu.
        {quotes.some(Boolean) && ' Chỗ tô vàng là chỗ AI cần bạn xác nhận.'}
      </p>
      <div className="max-h-96 overflow-auto p-gutter-lg lg:max-h-screen">
        <p
          style={{ zoom: zoom / 100 }}
          className="whitespace-pre-wrap break-words font-body text-body-sm text-on-surface"
        >
          {splitHighlights(text, quotes).map((p, i) =>
            p.item === null ? (
              <span key={i}>{p.text}</span>
            ) : (
              <mark key={i} className="rounded-sm bg-accent-container px-0.5 text-on-accent-container">
                {p.text}
              </mark>
            ),
          )}
        </p>
      </div>
    </Card>
  );
}

/** Thẻ một danh sách nhãn (kỹ năng, ngoại ngữ). */
function TagCard({
  title,
  icon,
  placeholder,
  values,
  onChange,
}: {
  title: string;
  icon: string;
  placeholder: string;
  values: string[];
  onChange: (v: string[]) => void;
}) {
  return (
    <Card className="p-gutter-lg">
      <fieldset aria-label={title} className="flex min-w-0 flex-col gap-gutter-sm">
        <div className="flex items-center justify-between gap-2 border-b border-outline pb-gutter-sm">
          <h2 className="flex items-center gap-2 font-title text-title-md text-on-surface">
            <Icon name={icon} className="text-title-md text-primary" />
            {title}
          </h2>
          <span className="font-body text-body-sm text-on-surface-variant">{`${values.length}/${MAX_TAGS}`}</span>
        </div>
        {values.length === 0 && <p className="font-body text-body-sm text-on-surface-variant">AI không thấy mục này trong CV.</p>}
        <TagInput label={`Thêm ${title.toLowerCase()}`} placeholder={placeholder} values={values} max={MAX_TAGS} onChange={onChange} />
      </fieldset>
    </Card>
  );
}
