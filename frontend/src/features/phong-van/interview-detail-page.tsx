'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { ProtectedPage } from '@/components/layout/protected-page';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Icon } from '@/components/ui/icon';
import { Initial } from '@/components/ui/initial';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs } from '@/components/ui/tabs';
import { interviewerApi, type InterviewDetail } from '@/lib/api';
import { messageOf } from '../luyen-tap/format';
import { DIFFICULTY_LABEL } from '../quan-tri/de-format';
import { vnDateTime } from '../quan-tri/nhat-ky-format';
import { CANDIDATES_HREF, dayLabel, INVITE_LABEL, interviewHref, ROLE_LABEL, STATUS_LABEL, timeRange } from './buoi-format';

type Tab = 'tong-quan' | 'loi-moi' | 'phieu-cham';
const TABS: { value: Tab; label: string }[] = [
  { value: 'tong-quan', label: 'Tổng quan' },
  { value: 'loi-moi', label: 'Lời mời' },
  { value: 'phieu-cham', label: 'Phiếu chấm' },
];
const MUTED = 'font-body text-body-sm text-on-surface-variant';

/** /phong-van/buoi/[id] (spec khong-gian-phong-van-vien, màn 4). */
export function InterviewDetailPage() {
  const { id } = useParams<{ id: string }>();
  return <ProtectedPage role="INTERVIEWER">{(s) => <InterviewDetailView key={id} token={s.token} id={id} />}</ProtectedPage>;
}

export function InterviewDetailView({ token, id }: { token: string; id: string }) {
  const [data, setData] = useState<InterviewDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>('tong-quan');

  const load = useCallback(() => interviewerApi.interview(token, id), [token, id]);
  useEffect(() => {
    let cancelled = false;
    load()
      .then((d) => !cancelled && setData(d))
      .catch((e: unknown) => !cancelled && setError(messageOf(e)));
    return () => {
      cancelled = true;
    };
  }, [load]);

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-gutter-lg">
      <Link href={CANDIDATES_HREF} className="inline-flex items-center gap-1 self-start font-label text-label-lg text-primary-text hover:underline">
        <Icon name="arrow_back" className="text-title-md" />
        Ứng viên
      </Link>
      {error ? (
        <Alert tone="error">{error}</Alert>
      ) : !data ? (
        <div className="flex flex-col gap-gutter-sm" aria-label="Đang tải">
          <Skeleton className="h-40 w-full" />
          <Skeleton className="h-40 w-full" />
        </div>
      ) : (
        <>
          <Summary data={data} />
          {data.invite && !data.invite.sentAt && data.status !== 'ENDED' && (
            <Alert tone="warning">Chưa gửi được email mời cho ứng viên. Mở tab Lời mời và bấm &quot;Gửi lại lời mời&quot;.</Alert>
          )}
          <Tabs label="Phần của buổi" tabs={TABS} value={tab} onChange={setTab}>
            {tab === 'tong-quan' ? (
              <Overview data={data} />
            ) : tab === 'loi-moi' ? (
              <InviteTab token={token} data={data} reload={async () => setData(await load())} />
            ) : (
              <CriteriaTab data={data} />
            )}
          </Tabs>
        </>
      )}
    </div>
  );
}

function Summary({ data }: { data: InterviewDetail }) {
  const [copied, setCopied] = useState(false);
  const status = STATUS_LABEL[data.status];

  async function copy() {
    try {
      await navigator.clipboard.writeText(data.meetingUrl);
      setCopied(true);
    } catch {
      // Trình duyệt chặn bộ nhớ tạm: người dùng vẫn mở được link bằng nút Vào phòng.
    }
  }

  return (
    <Card className="flex flex-col gap-gutter-md p-gutter-lg">
      <div className="flex flex-wrap gap-2">
        <Badge tone={status.tone}>{status.label}</Badge>
        {data.invite && <Badge tone={INVITE_LABEL[data.invite.state].tone}>{`Ứng viên: ${INVITE_LABEL[data.invite.state].label.toLowerCase()}`}</Badge>}
      </div>
      <h1 className="font-headline text-headline-lg text-on-surface">{data.title}</h1>
      <div className="flex flex-wrap gap-x-gutter-lg gap-y-2 font-body text-body-md text-on-surface-variant">
        <span className="flex items-center gap-2">
          <Icon name="calendar_month" className="text-title-md text-primary" />
          <span>{`${dayLabel(data.startsAt)} · ${timeRange(data.startsAt, data.durationMin)}`}</span>
        </span>
        <span className="flex items-center gap-2">
          <Icon name="schedule" className="text-title-md text-primary" />
          <span>{`${data.durationMin} phút, giờ Việt Nam`}</span>
        </span>
      </div>
      {data.status !== 'ENDED' && (
        <div className="flex flex-wrap gap-gutter-sm">
          <a
            href={data.meetingUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-10 items-center gap-2 rounded-md bg-primary px-4 font-label text-label-lg text-on-primary hover:bg-primary-text"
          >
            <Icon name="videocam" className="text-title-md" />
            Vào phòng
          </a>
          <Button variant="secondary" onClick={() => void copy()}>
            <Icon name={copied ? 'check' : 'link'} className="text-title-md" />
            {copied ? 'Đã sao chép' : 'Sao chép link họp'}
          </Button>
        </div>
      )}
    </Card>
  );
}

function Block({ title, aside, children }: { title: string; aside?: string; children: ReactNode }) {
  return (
    <Card className="flex min-w-0 flex-col gap-gutter-md p-gutter-lg">
      <div className="flex items-baseline justify-between gap-gutter-md border-b border-outline pb-gutter-sm">
        <h2 className="font-headline text-headline-md text-on-surface">{title}</h2>
        {aside && <span className="whitespace-nowrap font-mono text-mono-md text-on-surface-variant">{aside}</span>}
      </div>
      {children}
    </Card>
  );
}

function Overview({ data }: { data: InterviewDetail }) {
  const { candidate: c } = data;
  const about = [data.position, c.yearsExperience === null ? null : `${c.yearsExperience} năm kinh nghiệm`].filter(Boolean).join(' · ');
  return (
    <div className="grid items-start gap-gutter-lg lg:grid-cols-[3fr_2fr]">
      <div className="flex min-w-0 flex-col gap-gutter-lg">
        <Block title="Ứng viên">
          <div className="flex items-start gap-3">
            <Initial name={c.name} className="size-11" />
            <div className="flex min-w-0 flex-col gap-1">
              <span className="font-title text-title-md text-on-surface">{c.name}</span>
              <span className={MUTED}>{about}</span>
              <span className="break-all font-mono text-mono-md text-on-surface-variant">{c.email}</span>
              {c.skills.length > 0 && (
                <span className="mt-1 flex flex-wrap gap-1">
                  {c.skills.map((s) => (
                    <Badge key={s}>{s}</Badge>
                  ))}
                </span>
              )}
            </div>
          </div>
          {data.others.length > 0 && (
            <div className="flex flex-col gap-2 border-t border-outline pt-gutter-md">
              <h3 className="font-label text-label-lg text-on-surface">Buổi khác của ứng viên này</h3>
              <ul className="flex flex-col gap-2">
                {data.others.map((o) => (
                  <li key={o.id} className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <Link href={interviewHref(o.id)} className="font-label text-label-lg text-primary-text hover:underline">
                      {o.title}
                    </Link>
                    <span className={MUTED}>{vnDateTime(o.startsAt)}</span>
                    <Badge tone={STATUS_LABEL[o.status].tone}>{STATUS_LABEL[o.status].label}</Badge>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </Block>
        <Block title="Đề bài đã chọn" aside={`${data.questions.length} đề`}>
          {data.questions.length === 0 ? (
            <p className={MUTED}>Buổi này không dùng đề.</p>
          ) : (
            <ol className="flex flex-col gap-gutter-sm">
              {data.questions.map((q, i) => (
                <li key={q.id} className="flex items-center gap-3 rounded-md border border-outline bg-surface px-3 py-2">
                  <span className="flex size-6 shrink-0 items-center justify-center rounded-sm bg-primary font-label text-label-sm text-on-primary">{i + 1}</span>
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="font-label text-label-lg text-on-surface">{q.title}</span>
                    {q.tags.length > 0 && <span className={MUTED}>{`Chủ đề: ${q.tags.join(', ')}`}</span>}
                  </span>
                  <Badge tone={DIFFICULTY_LABEL[q.difficulty].tone}>{DIFFICULTY_LABEL[q.difficulty].label}</Badge>
                </li>
              ))}
            </ol>
          )}
        </Block>
      </div>
      <div className="flex min-w-0 flex-col gap-gutter-lg">
        <Block title="Người tham gia" aside={`${data.participants.length} người`}>
          <ul aria-label="Người tham gia" className="flex flex-col gap-gutter-md">
            {data.participants.map((p) => (
              <li key={p.id} className="flex items-center gap-3">
                <Initial name={p.name} />
                <span className="min-w-0 flex-1 font-label text-label-lg text-on-surface">{p.name}</span>
                <Badge tone={ROLE_LABEL[p.role].tone}>{ROLE_LABEL[p.role].label}</Badge>
              </li>
            ))}
          </ul>
        </Block>
        {data.note && (
          <Block title="Ghi chú nội bộ">
            <p className="whitespace-pre-wrap break-words font-body text-body-md text-on-surface">{data.note}</p>
          </Block>
        )}
      </div>
    </div>
  );
}

function InviteTab({ token, data, reload }: { token: string; data: InterviewDetail; reload: () => Promise<void> }) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);
  const { invite } = data;
  if (!invite) return <p className={MUTED}>Buổi này không có lời mời.</p>;

  async function resend() {
    setBusy(true);
    setMessage(null);
    try {
      const { emailSent } = await interviewerApi.resendInterviewInvite(token, data.id);
      setMessage(
        emailSent
          ? { tone: 'success', text: 'Đã gửi lại. Link trong email cũ hết dùng.' }
          : { tone: 'error', text: 'Vẫn chưa gửi được email. Hãy kiểm tra địa chỉ của ứng viên hoặc thử lại sau.' },
      );
      await reload();
    } catch (e) {
      setMessage({ tone: 'error', text: messageOf(e) });
    } finally {
      setBusy(false);
    }
  }

  const facts: [string, ReactNode][] = [
    ['Gửi tới', <span key="email" className="break-all">{data.candidate.email}</span>],
    ['Trạng thái', <Badge key="state" tone={INVITE_LABEL[invite.state].tone}>{INVITE_LABEL[invite.state].label}</Badge>],
    ['Gửi lúc', invite.sentAt ? vnDateTime(invite.sentAt) : 'Chưa gửi được'],
    ['Trả lời lúc', invite.respondedAt ? vnDateTime(invite.respondedAt) : '—'],
  ];
  return (
    <Block title="Lời mời ứng viên">
      <dl className="grid gap-gutter-md font-body text-body-md text-on-surface sm:grid-cols-2">
        {facts.map(([label, value]) => (
          <div key={label} className="flex flex-col items-start gap-1">
            <dt className={MUTED}>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      {message && <Alert tone={message.tone}>{message.text}</Alert>}
      {data.status !== 'ENDED' && (
        <Button variant="secondary" loading={busy} onClick={() => void resend()} className="self-start">
          <Icon name="forward_to_inbox" className="text-title-md" />
          Gửi lại lời mời
        </Button>
      )}
    </Block>
  );
}

function CriteriaTab({ data }: { data: InterviewDetail }) {
  return (
    <Block title={data.scorecardName} aside={`${data.criteria.length} tiêu chí`}>
      <Alert tone="info">Phần chấm điểm sắp có. Bộ tiêu chí dưới đây chép từ mẫu lúc tạo buổi, sửa mẫu không làm đổi buổi này.</Alert>
      <ul className="flex flex-col gap-gutter-lg">
        {data.criteria.map((c) => (
          <li key={c.name} className="flex flex-col gap-2">
            <span className="flex flex-wrap items-center gap-2">
              <span className="font-label text-label-lg text-on-surface">{c.name}</span>
              <Badge tone={c.required ? 'primary' : 'neutral'}>{c.required ? 'Bắt buộc' : 'Tùy chọn'}</Badge>
            </span>
            <ol className="grid gap-gutter-sm sm:grid-cols-2 lg:grid-cols-4">
              {c.levels.map((text, i) => (
                <li key={i} className="flex flex-col gap-1 rounded-md border border-outline bg-surface px-3 py-2">
                  <span className="font-label text-label-sm text-on-surface-variant">{`Mức ${i + 1}`}</span>
                  <span className="break-words font-body text-body-sm text-on-surface">{text}</span>
                </li>
              ))}
            </ol>
          </li>
        ))}
      </ul>
    </Block>
  );
}
