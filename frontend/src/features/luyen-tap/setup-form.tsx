'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useState, type FormEvent } from 'react';
import { ProtectedPage, type AppSession } from '@/components/layout/protected-page';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { cn } from '@/components/ui/cn';
import { ChoiceGroup } from '@/components/ui/choice-group';
import { Dialog } from '@/components/ui/dialog';
import { Icon } from '@/components/ui/icon';
import { Skeleton } from '@/components/ui/skeleton';
import { TextArea } from '@/components/ui/text-area';
import {
  ApiError,
  practiceApi,
  resumeApi,
  savedJobApi,
  type CodeLanguage,
  type CreateSessionInput,
  type PracticeLanguage,
  type Quota,
  type ResumeSummary,
  type SavedJob,
  type Track,
} from '@/lib/api';
import { SavedJobSelect } from '../cv/saved-job-select';
import { ResendVerification } from '../tai-khoan/resend-verification';
import { DESIGN_SLUG, levelHint, levelLabel, messageOf, setupKey } from './format';
import { loadQuotaOut, QuotaDialog, type QuotaOut } from './quota-dialog';

/** Spec goc-luyen-tap: chọn theo thời lượng ước tính; backend vẫn nhận số câu hỏi chính. */
const DURATIONS = [
  { value: '3', label: '15 phút' },
  { value: '5', label: '30 phút' },
  { value: '8', label: '45 phút' },
] as const;
type Count = (typeof DURATIONS)[number]['value'];

/** Loại buổi trên màn hình. DESIGN là buổi hỏi đáp của vị trí riêng "Thiết kế hệ thống". */
type Kind = 'VERBAL' | 'CODE' | 'DESIGN';

const TRACK_ICON: Record<string, string> = { backend: 'dns', frontend: 'web' };
const KIND_CHOICE: Record<Kind, { label: string; description: string; icon: string }> = {
  VERBAL: { label: 'Hỏi đáp', description: 'AI hỏi kiến thức và kinh nghiệm, bạn trả lời.', icon: 'forum' },
  CODE: { label: 'Viết code', description: 'Giải một đề, chạy thử với test, nộp bài rồi trả lời AI hỏi về code.', icon: 'code' },
  DESIGN: { label: 'Thiết kế hệ thống', description: 'Phân tích yêu cầu và thiết kế một hệ thống qua hỏi đáp.', icon: 'hub' },
};

/** Vị trí "Thiết kế hệ thống" hiện như một loại buổi của Backend. Backend đang tắt thì vẫn để nó đứng riêng để còn chọn được. */
function split(tracks: Track[]): { positions: Track[]; design: Track | undefined } {
  const design = tracks.find((t) => t.slug === DESIGN_SLUG);
  if (!design || !tracks.some((t) => t.slug === 'backend')) return { positions: tracks, design: undefined };
  return { positions: tracks.filter((t) => t !== design), design };
}

/** /luyen-tap/thiet-lap — Stitch "Thiết lập buổi luyện với AI", theo spec goc-luyen-tap (chưa có trả lời bằng giọng nói). */
export function SetupForm() {
  return (
    <ProtectedPage>
      {(s) => <Setup session={s} />}
    </ProtectedPage>
  );
}

function Setup({ session }: { session: AppSession }) {
  const router = useRouter();
  /** Id vị trí chọn sẵn (thẻ "Gợi ý cho bạn"). */
  const wanted = useSearchParams().get('viTri');
  const [tracks, setTracks] = useState<Track[] | null>(null);
  const [quota, setQuota] = useState<Quota | null>(null);
  const [positionId, setPositionId] = useState('');
  const [pickedLevel, setPickedLevel] = useState('fresher');
  const [language, setLanguage] = useState<PracticeLanguage>('vi');
  const [count, setCount] = useState<Count>('5');
  const [jd, setJd] = useState('');
  const [picked, setPicked] = useState<Kind>('VERBAL');
  const [codeLanguage, setCodeLanguage] = useState<CodeLanguage>('python');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [askConsent, setAskConsent] = useState(false);
  const [needVerify, setNeedVerify] = useState(false);
  const [quotaOut, setQuotaOut] = useState<QuotaOut | null>(null);
  /** FR-39: CV đã lưu; null = chưa tải hoặc tải lỗi (khi đó ẩn mục CV, không chặn tạo buổi). */
  const [resumes, setResumes] = useState<ResumeSummary[] | null>(null);
  const [resumeId, setResumeId] = useState('');
  /** JD đã lưu (spec cv-day-du); tải lỗi thì để trống, vẫn dán tay được. */
  const [jobs, setJobs] = useState<SavedJob[]>([]);

  useEffect(() => {
    let cancelled = false;
    resumeApi
      .list(session.token)
      .then((list) => {
        if (!cancelled) setResumes(list.filter((r) => r.confirmedAt !== null));
      })
      .catch(() => undefined);
    savedJobApi
      .list(session.token)
      .then((list) => !cancelled && setJobs(list))
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [session.token]);

  useEffect(() => {
    let cancelled = false;
    Promise.all([practiceApi.tracks(session.token), practiceApi.quota(session.token)])
      .then(([t, q]) => {
        if (cancelled) return;
        setTracks(t);
        setQuota(q);
        const { positions, design } = split(t);
        if (design && wanted === design.id) {
          setPicked('DESIGN');
          setPositionId(positions.find((p) => p.slug === 'backend')?.id ?? '');
        } else {
          setPositionId((positions.find((p) => p.id === wanted) ?? positions[0])?.id ?? '');
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(messageOf(err));
      });
    return () => {
      cancelled = true;
    };
  }, [session.token, wanted]);

  const { positions, design } = split(tracks ?? []);
  const position = positions.find((t) => t.id === positionId);
  const outOfQuota = quota !== null && quota.remaining <= 0;
  // FR-48: chỉ hiện vòng code khi vị trí có đề code (backend tính từ đề đang bật; vị trí "Thiết kế hệ thống" không có).
  const kinds: Kind[] = [
    'VERBAL',
    ...(position?.codeRound ? (['CODE'] as const) : []),
    ...(design && position?.slug === 'backend' ? (['DESIGN'] as const) : []),
  ];
  // Vị trí mới không có loại hay cấp độ đang chọn thì dùng cái đầu; lựa chọn cũ vẫn nhớ để đổi lại.
  const kind = kinds.includes(picked) ? picked : 'VERBAL';
  const isCode = kind === 'CODE';
  const track = kind === 'DESIGN' ? design : position;
  const trackId = track?.id ?? '';
  const level = track?.levels.includes(pickedLevel) ? pickedLevel : (track?.levels[0] ?? '');

  async function start() {
    const input: CreateSessionInput = isCode
      ? { trackId, level, language, mainQuestionCount: 3, mode: 'CODE', codeLanguage }
      : { trackId, level, language, mainQuestionCount: Number(count) };
    if (!isCode && jd.trim()) input.jdText = jd.trim();
    if (!isCode && resumeId) input.resumeId = resumeId;
    setLoading(true);
    setError(null);
    setNeedVerify(false);
    try {
      const created = await practiceApi.create(session.token, input);
      try {
        // FR-07: câu đầu lỗi thì phòng luyện tạo lại buổi cùng thiết lập (gồm JD, thứ thông tin buổi không trả về).
        sessionStorage.setItem(setupKey(created.id), JSON.stringify(input));
      } catch {
        // Trình duyệt chặn lưu trữ: phòng luyện tạo lại từ thông tin buổi (không có JD).
      }
      router.push(`/luyen-tap/${created.id}`);
    } catch (err) {
      setLoading(false);
      // Cùng là 403: chưa xác minh email (có mã riêng) khác với chưa đồng ý xử lý dữ liệu.
      if (err instanceof ApiError && err.code === 'EMAIL_NOT_VERIFIED') {
        setNeedVerify(true);
        return;
      }
      if (err instanceof ApiError && err.status === 403) {
        setAskConsent(true);
        return;
      }
      if (err instanceof ApiError && err.status === 429) {
        // FR-44: hết lượt → hộp thoại nói rõ hạn mức và đường đi tiếp (gói Pro hoặc 0 giờ).
        const { out, quota: fresh } = await loadQuotaOut(session.token, err);
        if (fresh) setQuota(fresh);
        setQuotaOut(out);
        return;
      }
      setError(messageOf(err));
    }
  }

  async function acceptConsent() {
    setAskConsent(false);
    try {
      await practiceApi.consent(session.token);
    } catch (err) {
      setError(messageOf(err));
      return;
    }
    await start();
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    void start();
  }

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-gutter-lg">
      <div className="flex flex-col gap-1">
        <h1 className="font-headline text-headline-lg text-on-surface">Thiết lập buổi luyện</h1>
        <p className="font-body text-body-md text-on-surface-variant">
          AI đóng vai người phỏng vấn: hỏi từng câu, hỏi tiếp khi câu trả lời còn mơ hồ, cuối buổi chấm theo thang 1–4.
        </p>
      </div>

      {error && <Alert tone="error">{error}</Alert>}
      {needVerify && (
        <Alert tone="error">
          <div className="flex flex-col gap-2">
            <p className="font-label text-label-lg">Xác minh email để bắt đầu</p>
            <p>
              Mình đã gửi link xác minh tới <strong>{session.user.email}</strong> lúc bạn đăng ký. Bấm link trong thư rồi quay lại
              đây bắt đầu buổi luyện.
            </p>
            <ResendVerification email={session.user.email} />
          </div>
        </Alert>
      )}

      {!tracks ? (
        !error && <Skeleton className="h-96 w-full" />
      ) : (
        <form
          onSubmit={onSubmit}
          // Chừa chỗ cho thanh dính đáy: chuyển ô bằng phím Tab thì ô đang chọn không bị thanh này che.
          className="flex flex-col gap-gutter-lg [&_input]:scroll-mb-48 [&_textarea]:scroll-mb-48"
          noValidate
        >
          <Card className="p-gutter-lg">
            <ChoiceGroup
              legend="Vị trí"
              name="track"
              columns="two"
              value={positionId}
              onChange={setPositionId}
              choices={positions.map((t) => ({
                value: t.id,
                label: t.nameVi,
                description: t.nameEn,
                icon: TRACK_ICON[t.slug] ?? 'work',
              }))}
            />
          </Card>

          <div className={cn('grid gap-gutter-lg', kinds.length > 1 && 'md:grid-cols-2')}>
            {track && (
              <Card className="p-gutter-lg">
                <ChoiceGroup
                  legend="Cấp độ"
                  name="level"
                  columns="two"
                  value={level}
                  onChange={setPickedLevel}
                  choices={track.levels.map((l) => ({ value: l, label: levelLabel(l), description: levelHint(l) }))}
                />
              </Card>
            )}
            {kinds.length > 1 && (
              <Card className="p-gutter-lg">
                <ChoiceGroup<Kind>
                  legend="Loại buổi"
                  name="mode"
                  columns="one"
                  value={kind}
                  onChange={setPicked}
                  choices={kinds.map((k) => ({ value: k, ...KIND_CHOICE[k] }))}
                />
              </Card>
            )}
          </div>

          <div className="grid gap-gutter-lg md:grid-cols-2">
            <Card className="p-gutter-lg">
              {isCode ? (
                <>
                  <h2 className="mb-2 font-label text-label-lg text-on-surface">Thời lượng</h2>
                  <p className="font-body text-body-sm text-on-surface-variant">
                    Cố định 45 phút làm bài, sau đó AI hỏi về code của bạn.
                  </p>
                  <ChoiceGroup<CodeLanguage>
                    className="mt-gutter-md"
                    legend="Ngôn ngữ lập trình"
                    name="codeLanguage"
                    value={codeLanguage}
                    onChange={setCodeLanguage}
                    choices={[
                      { value: 'python', label: 'Python' },
                      { value: 'javascript', label: 'JavaScript' },
                    ]}
                  />
                </>
              ) : (
                <ChoiceGroup<Count>
                  legend="Thời lượng"
                  hint="Thời gian ước tính, tùy bạn trả lời dài hay ngắn."
                  name="count"
                  value={count}
                  onChange={setCount}
                  choices={DURATIONS.map((d) => ({ ...d, description: `${d.value} câu chính` }))}
                />
              )}
            </Card>
            <Card className="p-gutter-lg">
              <ChoiceGroup<PracticeLanguage>
                legend={isCode ? 'Ngôn ngữ trao đổi' : 'Ngôn ngữ buổi phỏng vấn'}
                name="language"
                columns="one"
                value={language}
                onChange={setLanguage}
                choices={[
                  { value: 'vi', label: 'Tiếng Việt' },
                  { value: 'en', label: 'English' },
                ]}
              />
            </Card>
          </div>

          {!isCode && (
            <Card className="flex flex-col gap-gutter-md p-gutter-lg">
              <h2 className="font-title text-title-md text-on-surface">Tùy chỉnh theo hồ sơ</h2>
              <SavedJobSelect jobs={jobs} text={jd} onPick={setJd} />
              <TextArea
                label="Mô tả công việc (không bắt buộc)"
                hint="Dán JD để AI hỏi sát yêu cầu tuyển dụng."
                rows={4}
                maxLength={8000}
                value={jd}
                onChange={(e) => setJd(e.target.value)}
              />
              {resumes && resumes.length > 0 && (
                <ChoiceGroup<string>
                  legend="Dùng CV (không bắt buộc)"
                  name="resume"
                  columns="two"
                  value={resumeId}
                  onChange={setResumeId}
                  choices={[
                    { value: '', label: 'Không dùng CV' },
                    ...resumes.map((r) => ({ value: r.id, label: r.title, icon: 'description' })),
                  ]}
                />
              )}
              {resumes && resumes.length === 0 && (
                <p className="font-body text-body-sm text-on-surface-variant">
                  <span>Bạn chưa có CV đã lưu.</span>{' '}
                  <Link href="/cv" className="font-label text-label-lg text-primary-text underline">
                    Tải CV
                  </Link>{' '}
                  để AI hỏi về dự án của bạn.
                </p>
              )}
            </Card>
          )}

          {/* Dính đáy; trên điện thoại nằm trên thanh menu dưới (cao 64px). */}
          <div className="sticky bottom-16 z-10 -mx-gutter-md flex flex-col gap-gutter-sm border-t border-outline bg-surface-container px-gutter-md py-gutter-md sm:flex-row sm:items-center sm:justify-between md:bottom-0 md:mx-0 md:rounded-lg md:border md:px-gutter-lg">
            {quota && (
              <p className="flex flex-wrap items-center gap-2 font-body text-body-sm text-on-surface-variant">
                <Icon name="event_available" className="text-title-md" />
                {outOfQuota
                  ? `Bạn đã dùng hết ${quota.limit} buổi hôm nay. Quay lại sau 0h nhé.`
                  : `Còn ${quota.remaining}/${quota.limit} buổi hôm nay`}
                {outOfQuota && (
                  <Link href="/goi" className="font-label text-label-lg text-primary-text underline">
                    Xem gói Pro
                  </Link>
                )}
              </p>
            )}
            <Button type="submit" size="lg" loading={loading} disabled={outOfQuota || !trackId}>
              <Icon name="play_arrow" className="text-title-md" />
              Bắt đầu luyện
            </Button>
          </div>
        </form>
      )}

      <Dialog
        open={askConsent}
        title="Đồng ý xử lý dữ liệu"
        onClose={() => setAskConsent(false)}
        actions={
          <>
            <Button variant="secondary" onClick={() => setAskConsent(false)}>
              Không đồng ý
            </Button>
            <Button onClick={() => void acceptConsent()}>Đồng ý và bắt đầu</Button>
          </>
        }
      >
        <ul className="flex list-disc flex-col gap-2 pl-5">
          <li>Câu trả lời và mô tả công việc của bạn được gửi tới nhà cung cấp AI để hỏi tiếp và chấm điểm.</li>
          <li>Dữ liệu luyện tập được giữ tối đa 180 ngày, không lưu ghi âm.</li>
          <li>Bạn có thể xóa từng buổi hoặc toàn bộ dữ liệu bất cứ lúc nào ở trang Tài khoản.</li>
        </ul>
        <p className="mt-gutter-sm">
          Chi tiết:{' '}
          <Link href="/chinh-sach-du-lieu" target="_blank" className="text-primary-text underline">
            Chính sách dữ liệu cá nhân
          </Link>
        </p>
      </Dialog>

      <QuotaDialog out={quotaOut} onClose={() => setQuotaOut(null)} />
    </div>
  );
}
