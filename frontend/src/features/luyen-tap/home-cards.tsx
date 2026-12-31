'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Icon } from '@/components/ui/icon';
import { resumeApi, type Progress, type ResumeSummary } from '@/lib/api';

const LINK = 'inline-flex min-h-10 items-center justify-center gap-2 rounded-md px-4 py-2 text-center font-label text-label-lg';

interface CvState {
  resume: ResumeSummary | null;
  /** Số góp ý của lần gần nhất; null = chưa nhờ góp ý lần nào. */
  suggestions: number | null;
}

/** CV đã lưu mới nhất và lần góp ý gần nhất của nó. Thẻ này chỉ đếm góp ý; điểm xem ở trang Chấm CV. */
async function loadCv(token: string): Promise<CvState> {
  const saved = (await resumeApi.list(token)).filter((r) => r.confirmedAt !== null);
  const resume = saved.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0];
  if (!resume) return { resume: null, suggestions: null };
  const { items } = await resumeApi.reviews(token, resume.id);
  return { resume, suggestions: items[0]?.items.length ?? null };
}

/** Thẻ "CV của tôi". Phần phụ: tải lỗi thì ẩn thẻ. */
export function CvCard({ token }: { token: string }) {
  const [state, setState] = useState<CvState | null>(null);

  useEffect(() => {
    let cancelled = false;
    loadCv(token)
      .then((s) => !cancelled && setState(s))
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [token]);

  if (!state) return null;
  const { resume, suggestions } = state;
  return (
    <section
      aria-labelledby="the-cv"
      className="flex flex-col gap-gutter-md rounded-lg border border-outline-strong bg-accent-container p-gutter-lg text-on-accent-container"
    >
      <div className="flex items-center justify-between gap-2">
        <h2 id="the-cv" className="font-headline text-headline-md">
          CV của tôi
        </h2>
        <Icon name="description" className="text-title-md" />
      </div>
      {resume ? (
        <>
          <div className="flex flex-col gap-1">
            <p className="font-title text-title-md break-words">{resume.title}</p>
            <p className="font-body text-body-sm">
              {suggestions === null
                ? 'Chưa nhờ AI góp ý lần nào.'
                : suggestions === 0
                  ? 'Lần gần nhất AI không có góp ý nào.'
                  : `${suggestions} góp ý ở lần gần nhất.`}
            </p>
          </div>
          <Link href={`/cv/${resume.id}/gop-y`} className={`${LINK} bg-primary text-on-primary`}>
            <Icon name="edit_note" className="text-title-md" />
            {suggestions === null ? 'Nhờ AI góp ý' : 'Xem góp ý'}
          </Link>
        </>
      ) : (
        <>
          <p className="font-body text-body-sm">Có CV đã lưu, AI sẽ hỏi đúng dự án của bạn và góp ý từng chỗ trong CV.</p>
          <Link href="/cv" className={`${LINK} bg-primary text-on-primary`}>
            <Icon name="upload_file" className="text-title-md" />
            Tải CV lên
          </Link>
        </>
      )}
    </section>
  );
}

/** Thẻ "Gợi ý cho bạn": tiêu chí thấp nhất 3 buổi gần đây. Dưới 2 buổi đã chấm thì chưa đủ để gợi ý. */
export function SuggestionCard({ progress }: { progress: Progress }) {
  const { points, criteria, summary, track } = progress;
  const weakest = criteria.find((c) => c.key === summary.weakest);
  if (points.length < 2 || !weakest || !track) return null;
  return (
    <section
      aria-labelledby="the-goi-y"
      className="flex flex-col gap-gutter-md rounded-lg border border-primary bg-primary-container p-gutter-lg text-on-primary-container"
    >
      <h2 id="the-goi-y" className="flex items-center gap-2 font-label text-label-lg text-primary-text">
        <Icon name="auto_awesome" className="text-title-md" />
        Gợi ý cho bạn
      </h2>
      <div className="flex flex-col gap-1">
        <p className="font-title text-title-md">Bạn nên luyện thêm: {weakest.name}</p>
        <p className="font-body text-body-sm">Tiêu chí thấp nhất trong 3 buổi gần đây.</p>
        {summary.latestImprovements[0] && <p className="font-body text-body-sm">Việc cần làm: {summary.latestImprovements[0]}</p>}
      </div>
      <Link
        href={`/luyen-tap/thiet-lap?viTri=${encodeURIComponent(track.id)}`}
        className={`${LINK} border border-primary bg-surface-container text-primary-text`}
      >
        Luyện {track.nameVi}
      </Link>
    </section>
  );
}
