'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { ProtectedPage } from '@/components/layout/protected-page';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { cn } from '@/components/ui/cn';
import { EmptyState } from '@/components/ui/empty-state';
import { Icon } from '@/components/ui/icon';
import { Initial } from '@/components/ui/initial';
import { Skeleton } from '@/components/ui/skeleton';
import { interviewerApi, type InterviewListItem } from '@/lib/api';
import { messageOf } from '../luyen-tap/format';
import { dayLabel, interviewHref, NEW_INTERVIEW_HREF, timeRange } from './buoi-format';
import { canEnter, dayCards, vnDay, type DayCard } from './lich-format';

/** Nhãn và nút tự đổi theo giờ khi để trang mở. */
const TICK_MS = 30_000;
const PRIMARY = 'inline-flex h-10 items-center gap-2 whitespace-nowrap rounded-md bg-primary px-4 font-label text-label-lg text-on-primary hover:bg-primary-text';
const SECONDARY =
  'inline-flex h-10 items-center whitespace-nowrap rounded-md border border-outline bg-surface-container px-4 font-label text-label-lg text-on-surface hover:bg-surface-container-low';

/** /phong-van/lich (màn 49): các buổi hôm nay mà mình tham gia. Lưới tuần và đổi lịch làm sau. */
export function SchedulePage() {
  return <ProtectedPage role="INTERVIEWER">{(s) => <ScheduleView token={s.token} userId={s.user.id} />}</ProtectedPage>;
}

interface Loaded {
  day: string;
  items: InterviewListItem[];
  /** Nhóm chưa có ứng viên nào, nên chắc chắn chưa từng có buổi. */
  firstTime: boolean;
}

export function ScheduleView({ token, userId }: { token: string; userId: string }) {
  const [now, setNow] = useState(() => Date.now());
  const [attempt, setAttempt] = useState(0);
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [error, setError] = useState<string | null>(null);
  const day = vnDay(now);

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), TICK_MS);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function load(): Promise<Loaded> {
      const items = await interviewerApi.interviews(token, { from: day, to: day, userId });
      const firstTime =
        items.length === 0 &&
        (await interviewerApi.candidates(token, {}).then(
          (r) => r.total === 0,
          () => false,
        ));
      return { day, items, firstTime };
    }
    load()
      .then((r) => {
        if (cancelled) return;
        setLoaded(r);
        setError(null);
      })
      .catch((e: unknown) => !cancelled && setError(messageOf(e)));
    return () => {
      cancelled = true;
    };
  }, [token, userId, day, attempt]);

  const today = loaded?.day === day ? loaded : null;
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-gutter-lg">
      <header className="flex items-start justify-between gap-gutter-md">
        <div className="flex flex-col gap-1">
          <h1 className="font-headline text-headline-lg text-on-surface">Lịch hôm nay</h1>
          <p className="font-body text-body-md text-on-surface-variant">{dayLabel(new Date(now).toISOString())}</p>
        </div>
        {today && today.items.length > 0 && (
          <Badge tone="accent" className="font-mono text-mono-md">
            {`${today.items.length} buổi`}
          </Badge>
        )}
      </header>

      {error ? (
        <div className="flex flex-col items-start gap-gutter-sm">
          <Alert tone="error" className="w-full">
            {error}
          </Alert>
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
      ) : !today ? (
        <div className="flex flex-col gap-gutter-md" aria-label="Đang tải">
          <Skeleton className="h-40 w-full" />
          <Skeleton className="h-40 w-full" />
        </div>
      ) : today.items.length === 0 ? (
        <NoInterview firstTime={today.firstTime} />
      ) : (
        <ul aria-label="Buổi phỏng vấn hôm nay" className="flex flex-col gap-gutter-md">
          {dayCards(today.items, now).map((c) => (
            <InterviewCard key={c.item.id} card={c} enter={canEnter(c.item, now)} />
          ))}
        </ul>
      )}
    </div>
  );
}

function InterviewCard({ card: { item: i, label, tone, ongoing }, enter }: { card: DayCard; enter: boolean }) {
  return (
    <li>
      <Card className={cn('flex flex-col gap-gutter-md p-gutter-md', ongoing && 'ring-2 ring-primary')}>
        <div className="flex items-center justify-between gap-gutter-sm">
          <span className="font-mono text-mono-md text-on-surface">{timeRange(i.startsAt, i.durationMin)}</span>
          <Badge tone={tone}>{label}</Badge>
        </div>
        <div className="flex items-center gap-3">
          <Initial name={i.candidateName} className="size-10" />
          <div className="flex min-w-0 flex-col">
            <Link href={interviewHref(i.id)} className="break-words font-title text-title-md text-on-surface hover:underline">
              {i.candidateName}
            </Link>
            <span className="break-words font-body text-body-md text-on-surface-variant">{i.position}</span>
          </div>
        </div>
        <div className="flex items-center justify-between gap-gutter-md border-t border-outline pt-gutter-sm">
          <span className="min-w-0 break-words font-body text-body-md text-on-surface-variant">
            {`${i.title} · ${i.questionCount > 0 ? `${i.questionCount} câu hỏi` : 'Không dùng đề'}`}
          </span>
          {enter ? (
            <a href={i.meetingUrl} target="_blank" rel="noopener noreferrer" aria-label={`Vào phòng, buổi với ${i.candidateName}`} className={PRIMARY}>
              Vào phòng
            </a>
          ) : (
            <Link href={interviewHref(i.id)} aria-label={`Chi tiết buổi với ${i.candidateName}`} className={SECONDARY}>
              Chi tiết
            </Link>
          )}
        </div>
      </Card>
    </li>
  );
}

function NoInterview({ firstTime }: { firstTime: boolean }) {
  return (
    <EmptyState
      icon="calendar_month"
      title={firstTime ? 'Chưa có buổi phỏng vấn nào. Tạo buổi đầu tiên nhé' : 'Hôm nay bạn không có buổi nào'}
      action={
        <Link href={NEW_INTERVIEW_HREF} className={PRIMARY}>
          <Icon name="add" className="text-title-md" />
          Tạo buổi phỏng vấn
        </Link>
      }
    >
      {firstTime ? 'Lên lịch với ứng viên, gắn bộ câu hỏi và gửi link mời qua email.' : 'Buổi bạn tham gia sẽ hiện ở đây trong ngày diễn ra.'}
    </EmptyState>
  );
}
