'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState, type FormEvent } from 'react';
import { ProtectedPage, type AppSession } from '@/components/layout/protected-page';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ChoiceGroup } from '@/components/ui/choice-group';
import { Dialog } from '@/components/ui/dialog';
import { Icon } from '@/components/ui/icon';
import { Skeleton } from '@/components/ui/skeleton';
import { TextArea } from '@/components/ui/text-area';
import {
  ApiError,
  practiceApi,
  resumeApi,
  type CodeLanguage,
  type CreateSessionInput,
  type PracticeLanguage,
  type PracticeMode,
  type Quota,
  type ResumeSummary,
  type Track,
} from '@/lib/api';
import { ResendVerification } from '../tai-khoan/resend-verification';
import { levelHint, levelLabel, messageOf, setupKey } from './format';
import { loadQuotaOut, QuotaDialog, type QuotaOut } from './quota-dialog';

const COUNTS = ['3', '4', '5', '6', '7', '8'] as const;
type Count = (typeof COUNTS)[number];

/** /luyen-tap/thiet-lap — Stitch "Thiết lập buổi luyện với AI", rút gọn theo spec buoi-luyen-chu (chỉ dạng chữ). */
export function SetupForm() {
  return (
    <ProtectedPage>
      {(s) => <Setup session={s} />}
    </ProtectedPage>
  );
}

function Setup({ session }: { session: AppSession }) {
  const router = useRouter();
  const [tracks, setTracks] = useState<Track[] | null>(null);
  const [quota, setQuota] = useState<Quota | null>(null);
  const [trackId, setTrackId] = useState('');
  const [level, setLevel] = useState('fresher');
  const [language, setLanguage] = useState<PracticeLanguage>('vi');
  const [count, setCount] = useState<Count>('5');
  const [jd, setJd] = useState('');
  const [mode, setMode] = useState<PracticeMode>('VERBAL');
  const [codeLanguage, setCodeLanguage] = useState<CodeLanguage>('python');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [askConsent, setAskConsent] = useState(false);
  const [needVerify, setNeedVerify] = useState(false);
  const [quotaOut, setQuotaOut] = useState<QuotaOut | null>(null);
  /** FR-39: CV đã lưu; null = chưa tải hoặc tải lỗi (khi đó ẩn mục CV, không chặn tạo buổi). */
  const [resumes, setResumes] = useState<ResumeSummary[] | null>(null);
  const [resumeId, setResumeId] = useState('');

  useEffect(() => {
    let cancelled = false;
    resumeApi
      .list(session.token)
      .then((list) => {
        if (!cancelled) setResumes(list.filter((r) => r.confirmedAt !== null));
      })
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
        if (t[0]) {
          setTrackId(t[0].id);
          if (!t[0].levels.includes('fresher')) setLevel(t[0].levels[0] ?? '');
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(messageOf(err));
      });
    return () => {
      cancelled = true;
    };
  }, [session.token]);

  const track = tracks?.find((t) => t.id === trackId);
  const outOfQuota = quota !== null && quota.remaining <= 0;
  // FR-48: chỉ hiện vòng code khi vị trí có đề code (backend tính từ đề đang bật; vị trí "Thiết kế hệ thống" không có).
  const canCode = track?.codeRound === true;
  const isCode = canCode && mode === 'CODE';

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
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-gutter-lg">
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
        <form onSubmit={onSubmit} className="flex flex-col gap-gutter-lg" noValidate>
          <Card className="flex flex-col gap-gutter-lg p-gutter-lg">
            <ChoiceGroup
              legend="Vị trí"
              name="track"
              columns="two"
              value={trackId}
              onChange={(v) => {
                setTrackId(v);
                const t = tracks.find((x) => x.id === v);
                if (t && !t.levels.includes(level)) setLevel(t.levels[0] ?? '');
              }}
              choices={tracks.map((t) => ({ value: t.id, label: t.nameVi, description: t.nameEn }))}
            />
            {track && (
              <ChoiceGroup
                legend="Cấp độ"
                name="level"
                value={level}
                onChange={setLevel}
                choices={track.levels.map((l) => ({ value: l, label: levelLabel(l), description: levelHint(l) }))}
              />
            )}
            {canCode && (
              <ChoiceGroup<PracticeMode>
                legend="Loại buổi"
                name="mode"
                columns="two"
                value={mode}
                onChange={setMode}
                choices={[
                  { value: 'VERBAL', label: 'Hỏi đáp', description: 'AI hỏi kiến thức và kinh nghiệm, bạn trả lời.' },
                  {
                    value: 'CODE',
                    label: 'Vòng code',
                    description: 'Giải một đề trong 45 phút, chạy thử với test, nộp bài rồi trả lời AI hỏi về code.',
                  },
                ]}
              />
            )}
            {isCode && (
              <ChoiceGroup<CodeLanguage>
                legend="Ngôn ngữ lập trình"
                name="codeLanguage"
                value={codeLanguage}
                onChange={setCodeLanguage}
                choices={[
                  { value: 'python', label: 'Python' },
                  { value: 'javascript', label: 'JavaScript' },
                ]}
              />
            )}
            <ChoiceGroup<PracticeLanguage>
              legend={isCode ? 'Ngôn ngữ trao đổi' : 'Ngôn ngữ buổi phỏng vấn'}
              name="language"
              value={language}
              onChange={setLanguage}
              choices={[
                { value: 'vi', label: 'Tiếng Việt' },
                { value: 'en', label: 'English' },
              ]}
            />
            {!isCode && (
              <>
                <ChoiceGroup<Count>
                  legend="Số câu hỏi chính"
                  name="count"
                  value={count}
                  onChange={setCount}
                  choices={COUNTS.map((c) => ({ value: c, label: `${c} câu` }))}
                />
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
                      ...resumes.map((r) => ({ value: r.id, label: r.title })),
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
              </>
            )}
          </Card>

          <div className="flex flex-col gap-gutter-md sm:flex-row sm:items-center sm:justify-between">
            {quota && (
              <p className="flex items-center gap-2 font-body text-body-sm text-on-surface-variant">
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
              {isCode ? 'Bắt đầu vòng code' : 'Bắt đầu buổi luyện'}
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
