'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Icon } from '@/components/ui/icon';
import { Skeleton } from '@/components/ui/skeleton';
import { ApiError, candidateInviteApi, workspaceLogoUrl, type CandidateInvite } from '@/lib/api';
import { messageOf } from '../luyen-tap/format';
import { StatusCard } from '../tai-khoan/status-card';
import { countdown, dayLabel, timeRange } from './buoi-format';

const LINK = 'inline-flex h-11 items-center justify-center gap-2 rounded-md border border-outline bg-surface-container px-4 font-label text-label-lg text-on-surface hover:bg-surface-container-low';
const PREPARE = [
  { icon: 'videocam', text: 'Máy tính có camera và micro hoạt động bình thường' },
  { icon: 'wifi', text: 'Mạng ổn định trong suốt buổi phỏng vấn' },
  { icon: 'language', text: 'Mở thử link họp trước giờ hẹn vài phút' },
];

/** /loi-moi/[token] (spec khong-gian-phong-van-vien): ứng viên xem giờ hẹn và trả lời, không cần tài khoản. */
export function CandidateInvitePage() {
  const { token } = useParams<{ token: string }>();
  return <CandidateInviteView token={token} />;
}

export function CandidateInviteView({ token }: { token: string }) {
  const [info, setInfo] = useState<CandidateInvite | null>(null);
  const [left, setLeft] = useState<string | null>(null);
  /** `gone`: link sai, link cũ hoặc hết hạn (API trả cùng một 404). Lỗi khác thì thử lại được. */
  const [failed, setFailed] = useState<{ gone: boolean; message: string } | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [copied, setCopied] = useState<'ok' | 'failed' | null>(null);
  const [busy, setBusy] = useState<'ACCEPTED' | 'DECLINED' | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    candidateInviteApi
      .info(token)
      .then((i) => {
        if (cancelled) return;
        setInfo(i);
        setLeft(countdown(i.startsAt, Date.now()));
      })
      .catch((e: unknown) => !cancelled && setFailed({ gone: e instanceof ApiError && e.status === 404, message: messageOf(e) }));
    return () => {
      cancelled = true;
    };
  }, [token, attempt]);

  async function respond(answer: 'ACCEPTED' | 'DECLINED') {
    setBusy(answer);
    setError(null);
    try {
      const { state } = await candidateInviteApi.respond(token, answer);
      setInfo((i) => i && { ...i, state });
    } catch (e) {
      setError(messageOf(e));
    } finally {
      setBusy(null);
    }
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/loi-moi/${encodeURIComponent(token)}`);
      setCopied('ok');
    } catch {
      setCopied('failed');
    }
  }

  if (failed?.gone) {
    return (
      <StatusCard
        icon="link_off"
        tone="accent"
        title="Link này đã hết hạn hoặc không còn dùng được, hãy liên hệ nhà tuyển dụng"
        footer={
          <Link href="/" className={LINK}>
            Quay lại trang chủ
          </Link>
        }
      >
        <p>Nếu bạn nhận được email mời mới hơn, hãy dùng link trong email đó. Không có thì trả lời email mời để nhận đường dẫn mới.</p>
      </StatusCard>
    );
  }
  if (failed) {
    return (
      <StatusCard
        icon="cloud_off"
        tone="error"
        title="Chưa mở được lời mời"
        footer={
          <Button
            size="lg"
            onClick={() => {
              setFailed(null);
              setAttempt((n) => n + 1);
            }}
          >
            Thử lại
          </Button>
        }
      >
        <Alert tone="error" className="w-full text-left">
          {failed.message}
        </Alert>
      </StatusCard>
    );
  }
  if (!info) {
    return (
      <div aria-label="Đang tải">
        <Skeleton className="h-96 w-full" />
      </div>
    );
  }

  const facts = [
    { label: 'Ngày giờ', value: `${dayLabel(info.startsAt)} · ${timeRange(info.startsAt, info.durationMin)}` },
    { label: 'Thời lượng', value: `${info.durationMin} phút, giờ Việt Nam` },
    { label: 'Người phỏng vấn', value: info.interviewers.join(', ') },
  ];
  return (
    <Card className="flex flex-col gap-gutter-lg p-gutter-lg sm:p-gutter-xl">
      <div className="flex flex-wrap items-center justify-between gap-gutter-md">
        <div className="flex min-w-0 items-center gap-3">
          {info.hasLogo ? (
            // Ảnh do quản trị tải lên, hiện nhỏ: không cần bộ tối ưu ảnh của Next.
            // eslint-disable-next-line @next/next/no-img-element
            <img src={workspaceLogoUrl()} alt="" className="size-11 object-contain" />
          ) : (
            <span className="flex size-11 shrink-0 items-center justify-center rounded-md bg-primary-container">
              <Icon name="mail" className="text-primary" />
            </span>
          )}
          <div className="min-w-0">
            <p className="font-title text-title-md text-on-surface">{info.workspaceName}</p>
            <p className="font-body text-body-sm text-on-surface-variant">Thư mời phỏng vấn</p>
          </div>
        </div>
        {left && (
          <Badge tone="accent">
            <Icon name="timer" className="text-title-md" />
            {left}
          </Badge>
        )}
      </div>

      <Alert tone="warning" icon="computer" className="sm:hidden">
        <p className="font-label text-label-lg">Nên dùng máy tính để làm bài code</p>
        <p>Màn hình lớn và bàn phím rời giúp bạn gõ code, xem đề bài và chia sẻ màn hình thuận tiện hơn.</p>
      </Alert>

      <div className="flex flex-col gap-2">
        <p className="font-body text-body-md text-on-surface-variant">{`Chào ${info.candidateName},`}</p>
        <h1 className="font-headline text-headline-lg text-on-surface">{info.title}</h1>
      </div>

      <dl className="grid gap-gutter-sm sm:grid-cols-[2fr_1fr]">
        {facts.map((f, i) => (
          <div key={f.label} className={`rounded-md border border-outline bg-surface px-3 py-2 ${i === 2 ? 'sm:col-span-2' : ''}`}>
            <dt className="font-body text-body-sm text-on-surface-variant">{f.label}</dt>
            <dd className="font-label text-label-lg text-on-surface">{f.value}</dd>
          </div>
        ))}
      </dl>

      <div className="flex flex-col gap-gutter-sm">
        {info.state === 'ACCEPTED' && <Alert tone="success">Bạn đã xác nhận tham gia. Hẹn gặp bạn đúng giờ.</Alert>}
        {info.state === 'DECLINED' && <Alert tone="warning">Bạn đã từ chối buổi này. Đổi ý thì bấm xác nhận trước giờ bắt đầu.</Alert>}
        {!info.canRespond && info.state === 'PENDING' && <Alert tone="info">Buổi đã bắt đầu. Bạn mở link họp để vào ngay.</Alert>}
        {error && <Alert tone="error">{error}</Alert>}
        {info.canRespond && (
          <div className="flex flex-col gap-gutter-sm sm:flex-row">
            {info.state !== 'ACCEPTED' && (
              <Button size="lg" loading={busy === 'ACCEPTED'} disabled={busy !== null} onClick={() => void respond('ACCEPTED')} className="sm:flex-1">
                Xác nhận tham gia
              </Button>
            )}
            {info.state !== 'DECLINED' && (
              <Button size="lg" variant="secondary" loading={busy === 'DECLINED'} disabled={busy !== null} onClick={() => void respond('DECLINED')} className="sm:flex-1">
                Từ chối
              </Button>
            )}
          </div>
        )}
        <div className="flex flex-col gap-gutter-sm sm:flex-row">
          <a href={info.meetingUrl} target="_blank" rel="noopener noreferrer" className={`${LINK} sm:flex-1`}>
            <Icon name="videocam" className="text-title-md text-primary" />
            Mở link họp
          </a>
          <a href={candidateInviteApi.calendarUrl(token)} download className={`${LINK} sm:flex-1`}>
            <Icon name="calendar_add_on" className="text-title-md text-primary" />
            Thêm vào lịch
          </a>
        </div>
        <div className="flex flex-col gap-2 sm:hidden">
          <button type="button" onClick={() => void copyLink()} className={LINK}>
            <Icon name="content_copy" className="text-title-md text-primary" />
            Sao chép link để mở trên máy tính
          </button>
          <p role="status" className="text-center font-body text-body-sm text-on-surface-variant">
            {copied === 'ok' && 'Đã chép link. Bạn gửi cho chính mình rồi mở trên máy tính nhé.'}
            {copied === 'failed' && 'Không chép được link. Bạn mở email mời trên máy tính nhé.'}
          </p>
        </div>
      </div>

      <section aria-labelledby="chuan-bi" className="flex flex-col gap-gutter-sm border-t border-outline pt-gutter-md">
        <h2 id="chuan-bi" className="font-title text-title-md text-on-surface">
          Chuẩn bị trước buổi
        </h2>
        <ul className="flex flex-col gap-2 font-body text-body-md text-on-surface">
          {PREPARE.map((p) => (
            <li key={p.icon} className="flex items-start gap-2">
              <Icon name={p.icon} className="mt-1 text-title-md text-primary" />
              <span>{p.text}</span>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="du-lieu" className="flex flex-col gap-2 border-t border-outline pt-gutter-md font-body text-body-sm text-on-surface-variant">
        <h2 id="du-lieu" className="font-title text-title-md text-on-surface">
          Dữ liệu của bạn
        </h2>
        <p>
          {`${info.workspaceName} lưu họ tên, email của bạn và ghi chép của buổi này để tổ chức và đánh giá buổi phỏng vấn. ` +
            `Dữ liệu tự xóa sau ${info.retentionDays} ngày kể từ buổi gần nhất của bạn. Muốn xóa sớm hơn, bạn trả lời email mời.`}
        </p>
        <Link href="/chinh-sach-du-lieu" className="self-start text-primary-text underline">
          Chính sách dữ liệu
        </Link>
      </section>
    </Card>
  );
}
