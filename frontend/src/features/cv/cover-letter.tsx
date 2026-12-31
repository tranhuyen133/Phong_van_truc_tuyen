'use client';

import Link from 'next/link';
import { useEffect, useId, useState, type FormEvent } from 'react';
import { ProtectedPage } from '@/components/layout/protected-page';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Icon } from '@/components/ui/icon';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { Skeleton } from '@/components/ui/skeleton';
import { TextArea } from '@/components/ui/text-area';
import { TextField } from '@/components/ui/text-field';
import {
  ApiError,
  resumeApi,
  savedJobApi,
  type CoverLanguage,
  type CoverLength,
  type CoverTone,
  type CvAiQuota,
  type ResumeSummary,
  type SavedJob,
} from '@/lib/api';
import { formatScore, messageOf } from '../luyen-tap/format';
import { fillPersonal, splitLetter } from './letter';
import { LetterEditor } from './letter-editor';
import { SavedJobSelect } from './saved-job-select';

const MAX_JD = 5000;
const BACK = 'inline-flex items-center gap-1 font-label text-label-lg text-primary-text hover:underline';
const SELECT = 'h-10 w-full rounded-md border border-outline bg-surface px-3 font-body text-body-md text-on-surface';

const LANGUAGES: { value: CoverLanguage; label: string }[] = [
  { value: 'vi', label: 'Tiếng Việt' },
  { value: 'en', label: 'Tiếng Anh' },
];
const TONES: { value: CoverTone; label: string }[] = [
  { value: 'FORMAL', label: 'Trang trọng' },
  { value: 'FRIENDLY', label: 'Thân thiện' },
  { value: 'CONCISE', label: 'Ngắn gọn' },
];
const LENGTHS: { value: CoverLength; label: string }[] = [
  { value: 'SHORT', label: 'Ngắn (~150 từ)' },
  { value: 'MEDIUM', label: 'Vừa (~250 từ)' },
  { value: 'LONG', label: 'Chi tiết (~380 từ)' },
];

/** Số từ (tách theo khoảng trắng). */
export function wordCount(text: string): number {
  const t = text.trim();
  return t ? t.split(/\s+/).length : 0;
}

/** Trang /cv/thu-xin-viec (FR-41, màn 20): AI viết nháp thư từ CV đã lưu và JD; người dùng sửa rồi sao chép. */
export function CoverLetterPage() {
  return <ProtectedPage>{(s) => <CoverLetter token={s.token} userName={s.user.name} />}</ProtectedPage>;
}

export function CoverLetter({ token, userName = '' }: { token: string; userName?: string }) {
  const [resumes, setResumes] = useState<ResumeSummary[] | null>(null);
  const [quota, setQuota] = useState<CvAiQuota | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [resumeId, setResumeId] = useState('');
  const [jd, setJd] = useState('');
  const [jdError, setJdError] = useState<string | undefined>();
  const [language, setLanguage] = useState<CoverLanguage>('vi');
  const [tone, setTone] = useState<CoverTone>('FORMAL');
  const [length, setLength] = useState<CoverLength>('MEDIUM');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** Thư gần nhất tạo từ đâu: viết lại một đoạn dùng đúng CV, JD, ngôn ngữ đó dù form đã đổi. */
  const [made, setMade] = useState<{ no: number; resumeId: string; jdText: string; language: CoverLanguage } | null>(null);
  const [paragraphs, setParagraphs] = useState<string[]>([]);
  const [rewriting, setRewriting] = useState(false);
  const [jobs, setJobs] = useState<SavedJob[]>([]);
  const [saveJd, setSaveJd] = useState(false);
  const [jdTitle, setJdTitle] = useState('');
  const [jdTitleError, setJdTitleError] = useState<string | undefined>();
  const [saveError, setSaveError] = useState<string | null>(null);
  const letter = paragraphs.join('\n\n');
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState(false);
  const selectId = useId();

  useEffect(() => {
    let cancelled = false;
    Promise.all([resumeApi.list(token), resumeApi.aiQuota(token)])
      .then(([list, q]) => {
        if (cancelled) return;
        const saved = list.filter((r) => r.confirmedAt);
        setResumes(saved);
        setResumeId(saved[0]?.id ?? '');
        setQuota(q);
      })
      .catch((e: unknown) => !cancelled && setLoadError(messageOf(e)));
    return () => {
      cancelled = true;
    };
  }, [token]);

  useEffect(() => {
    let cancelled = false;
    savedJobApi
      .list(token)
      .then((list) => !cancelled && setJobs(list))
      .catch(() => undefined); // không tải được thì vẫn dán JD tay
    return () => {
      cancelled = true;
    };
  }, [token]);

  const isSaved = jobs.some((j) => j.jdText === jd.trim());

  /** Lưu JD mới dán (nếu chọn). Lỗi (đủ 10 JD) thì báo riêng, vẫn viết thư. */
  async function keepJd(jdText: string) {
    setSaveError(null);
    if (!saveJd || isSaved) return;
    try {
      const job = await savedJobApi.create(token, { title: jdTitle.trim(), company: '', jdText });
      setJobs((prev) => [job, ...prev]);
      setSaveJd(false);
      setJdTitle('');
    } catch (err) {
      setSaveError(`Chưa lưu được JD: ${messageOf(err)}`);
    }
  }

  async function send(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const jdText = jd.trim();
    if (!jdText) {
      setJdError('Dán mô tả công việc (JD)');
      return;
    }
    setJdError(undefined);
    const needTitle = saveJd && !isSaved && !jdTitle.trim();
    setJdTitleError(needTitle ? 'Nhập tên vị trí để lưu JD' : undefined);
    if (needTitle) return;
    setSending(true);
    try {
      await keepJd(jdText);
      // Họ tên, liên hệ chỉ dùng ở trình duyệt; không tải được CV thì giữ chỗ trống.
      const [res, cv] = await Promise.all([
        resumeApi.coverLetter(token, resumeId, { jdText, language, tone, length }),
        resumeApi.get(token, resumeId).catch(() => null),
      ]);
      setParagraphs(splitLetter(cv ? fillPersonal(res.letter, cv.details.fullName || userName, cv.contact) : res.letter));
      setMade((m) => ({ no: (m?.no ?? 0) + 1, resumeId, jdText, language }));
      setQuota(res.quota);
      setCopied(false);
    } catch (err) {
      setError(messageOf(err));
      if (err instanceof ApiError && err.status === 429) setQuota((q) => q && { ...q, usedToday: q.limit, remaining: 0 });
    } finally {
      setSending(false);
    }
  }

  async function copy() {
    setCopyError(false);
    try {
      if (!navigator.clipboard) throw new Error('no clipboard');
      await navigator.clipboard.writeText(letter);
      setCopied(true);
    } catch {
      setCopied(false);
      setCopyError(true);
    }
  }

  const back = (
    <Link href="/cv" className={BACK}>
      <Icon name="arrow_back" className="text-title-md" />
      Quay lại CV của tôi
    </Link>
  );
  const header = (withBack: boolean) => (
    <header className="flex flex-col gap-2">
      {withBack && back}
      <h1 className="font-headline text-headline-lg text-on-surface">Viết thư xin việc</h1>
      <p className="font-body text-body-md text-on-surface-variant">
        AI nối kinh nghiệm trong CV với yêu cầu của JD để viết bản nháp. AI chỉ dùng điều có trong CV; bạn đọc lại và điền
        chỗ trống trước khi gửi.
      </p>
    </header>
  );

  if (loadError) {
    return (
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-gutter-md">
        {back}
        <Alert tone="error">{loadError}</Alert>
      </div>
    );
  }
  if (!resumes || !quota) {
    return (
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-gutter-md">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-96" />
      </div>
    );
  }
  if (resumes.length === 0) {
    return (
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-gutter-lg">
        {header(false)}
        <EmptyState icon="description">
          <span className="flex flex-col items-center gap-2">
            Bạn chưa có CV nào đã lưu. Tải CV lên, kiểm tra và lưu trước khi viết thư.
            <Link href="/cv" className={BACK}>
              Tới CV của tôi
            </Link>
          </span>
        </EmptyState>
      </div>
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-gutter-lg">
      {header(true)}
      <div className="grid gap-gutter-lg lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <Card className="p-gutter-lg lg:self-start">
          <form onSubmit={(e) => void send(e)} className="flex flex-col gap-gutter-md" noValidate>
            <div className="flex flex-col gap-2">
              <label htmlFor={selectId} className="font-label text-label-lg text-on-surface">
                Chọn CV
              </label>
              <select id={selectId} value={resumeId} onChange={(e) => setResumeId(e.target.value)} className={SELECT}>
                {resumes.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.latestScore === null ? r.title : `${r.title} (${formatScore(r.latestScore)}/4)`}
                  </option>
                ))}
              </select>
            </div>
            <SavedJobSelect jobs={jobs} text={jd} onPick={setJd} />
            <TextArea
              label="Mô tả công việc (JD)"
              hint="Dán nguyên JD: tên công ty, vị trí, yêu cầu."
              value={jd}
              maxLength={MAX_JD}
              rows={6}
              error={jdError}
              onChange={(e) => setJd(e.target.value)}
            />
            {jd.trim() && !isSaved && (
              <div className="flex flex-col gap-2">
                <Checkbox label="Lưu JD này" checked={saveJd} onChange={(e) => setSaveJd(e.target.checked)} />
                {saveJd && (
                  <TextField
                    label="Tên vị trí"
                    placeholder="Ví dụ: Backend Developer"
                    maxLength={120}
                    value={jdTitle}
                    error={jdTitleError}
                    onChange={(e) => setJdTitle(e.target.value)}
                  />
                )}
              </div>
            )}
            <Choice label="Ngôn ngữ thư">
              <SegmentedControl label="Ngôn ngữ thư" options={LANGUAGES} value={language} onChange={setLanguage} />
            </Choice>
            <Choice label="Giọng văn">
              <SegmentedControl label="Giọng văn" options={TONES} value={tone} onChange={setTone} />
            </Choice>
            <Choice label="Độ dài">
              <SegmentedControl label="Độ dài" options={LENGTHS} value={length} onChange={setLength} />
            </Choice>
            <Button type="submit" loading={sending} disabled={quota.remaining <= 0 || rewriting}>
              <Icon name="auto_awesome" className="text-title-md" />
              Tạo thư
            </Button>
            <p className="font-body text-body-sm text-on-surface-variant">
              {`Còn ${quota.remaining}/${quota.limit} lượt AI cho CV hôm nay (dùng chung với góp ý CV).`}
            </p>
            {saveError && <Alert tone="error">{saveError}</Alert>}
            {error && <Alert tone="error">{error}</Alert>}
          </form>
        </Card>

        <Card aria-labelledby="ban-nhap-thu" className="flex flex-col">
          <div className="flex flex-wrap items-center justify-between gap-gutter-sm border-b border-outline px-gutter-lg py-gutter-md">
            <h2 id="ban-nhap-thu" className="font-title text-title-md text-on-surface">
              Bản thảo thư xin việc
            </h2>
            {made && (
              <div className="flex items-center gap-gutter-sm">
                <span className="font-body text-body-sm text-on-surface-variant">{`${wordCount(letter)} từ`}</span>
                <Button size="sm" variant="secondary" onClick={() => void copy()}>
                  <Icon name={copied ? 'check' : 'content_copy'} className="text-title-md" />
                  Sao chép
                </Button>
              </div>
            )}
          </div>
          <div className="flex flex-col gap-gutter-sm p-gutter-lg">
            {!made ? (
              <p className="font-body text-body-md text-on-surface-variant">
                Chọn CV, dán JD rồi bấm “Tạo thư”. Bản nháp hiện ở đây, bạn sửa trực tiếp được.
              </p>
            ) : (
              <>
                <Alert tone="info">Thư không được lưu: sao chép trước khi rời trang. Nhớ điền các chỗ trong [ngoặc vuông].</Alert>
                <LetterEditor
                  key={made.no}
                  paragraphs={paragraphs}
                  onChange={(next) => {
                    setParagraphs(next);
                    setCopied(false);
                  }}
                  rewrite={(paragraph) =>
                    resumeApi.rewriteParagraph(token, made.resumeId, { paragraph, jdText: made.jdText, language: made.language, tone })
                  }
                  onBusy={setRewriting}
                />
                {copyError && <Alert tone="error">Không chép được tự động. Bạn bôi đen thư rồi chép tay nhé.</Alert>}
                {copied && (
                  <p role="status" className="font-body text-body-sm text-success">
                    Đã chép
                  </p>
                )}
              </>
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}

function Choice({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-2">
      <span aria-hidden="true" className="font-label text-label-lg text-on-surface">
        {label}
      </span>
      {children}
    </div>
  );
}
