'use client';

import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useEffect, useId, useState } from 'react';
import { ProtectedPage } from '@/components/layout/protected-page';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Icon } from '@/components/ui/icon';
import { Skeleton } from '@/components/ui/skeleton';
import { TextField } from '@/components/ui/text-field';
import { interviewerApi, practiceApi, type Difficulty, type InterviewerQuestionSummary, type QuestionType } from '@/lib/api';
import { messageOf } from '../luyen-tap/format';
import { DIFFICULTY_LABEL, questionStatus, TYPE_LABEL } from '../quan-tri/de-format';
import { vnDateTime } from '../quan-tri/nhat-ky-format';
import { QuestionEditorView, type QuestionEditorSource } from '../quan-tri/question-bank-page';

const HREF = '/phong-van/cau-hoi';
const CONTROL = 'h-10 w-full rounded-md border border-outline bg-surface px-3 font-body text-body-md text-on-surface';
const LABEL = 'font-label text-label-lg text-on-surface';

/** Bỏ dấu và hoa thường để tìm "tong hai" ra "Tổng hai số". */
const plain = (s: string) =>
  s
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[đĐ]/g, 'd')
    .toLowerCase();

/* ---------------------------------- Danh sách (màn 7) ---------------------------------- */

export function InterviewerQuestionListPage() {
  return <ProtectedPage role="INTERVIEWER">{(s) => <InterviewerQuestionList token={s.token} />}</ProtectedPage>;
}

export function InterviewerQuestionList({ token }: { token: string }) {
  const [items, setItems] = useState<InterviewerQuestionSummary[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [query, setQuery] = useState('');
  const [type, setType] = useState<QuestionType | ''>('');
  const [difficulty, setDifficulty] = useState<Difficulty | ''>('');
  const ids = { type: useId(), difficulty: useId() };

  useEffect(() => {
    let cancelled = false;
    interviewerApi
      .questions(token)
      .then((r) => !cancelled && setItems(r))
      .catch((e: unknown) => !cancelled && setError(messageOf(e)));
    return () => {
      cancelled = true;
    };
  }, [token, attempt]);

  const q = plain(query.trim());
  const shown = (items ?? []).filter(
    (x) =>
      (!type || x.type === type) &&
      (!difficulty || x.difficulty === difficulty) &&
      (!q || [x.title, ...x.tags].some((t) => plain(t).includes(q))),
  );

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-gutter-lg">
      <header className="flex flex-col gap-gutter-md md:flex-row md:items-end md:justify-between">
        <div className="flex flex-col gap-1">
          <h1 className="font-headline text-headline-lg text-on-surface">Ngân hàng câu hỏi</h1>
          <p className="font-body text-body-md text-on-surface-variant">
            Câu hỏi đang bật cũng được dùng cho người tìm việc luyện tập, nên chỉ quản trị viên sửa được.
          </p>
        </div>
        <Link
          href={`${HREF}/moi`}
          className="inline-flex h-10 items-center gap-2 self-start whitespace-nowrap rounded-md bg-primary px-4 font-label text-label-lg text-on-primary md:self-auto"
        >
          <Icon name="add" className="text-title-md" />
          Thêm câu hỏi
        </Link>
      </header>

      <Card className="grid gap-gutter-md p-gutter-md md:grid-cols-[2fr_1fr_1fr]">
        <TextField label="Tìm theo tiêu đề hoặc thẻ" type="search" value={query} onChange={(e) => setQuery(e.target.value)} />
        <div className="flex flex-col gap-2">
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
        <div className="flex flex-col gap-2">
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
        <div className="flex flex-col items-start gap-gutter-md">
          <Alert tone="error">{error}</Alert>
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
      ) : !items ? (
        <div className="flex flex-col gap-gutter-sm" aria-label="Đang tải">
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-12 w-full" />
        </div>
      ) : items.length === 0 ? (
        <EmptyState icon="quiz" title="Chưa có câu hỏi nào">
          Bấm &quot;Thêm câu hỏi&quot; để soạn câu đầu tiên.
        </EmptyState>
      ) : shown.length === 0 ? (
        <p className="font-body text-body-md text-on-surface-variant">Không có câu hỏi nào khớp.</p>
      ) : (
        <Card className="p-gutter-md">
          <QuestionTable items={shown} />
        </Card>
      )}
    </div>
  );
}

function QuestionTable({ items }: { items: InterviewerQuestionSummary[] }) {
  return (
    <table aria-label="Ngân hàng câu hỏi" className="w-full text-left font-body text-body-sm">
      {/* Dưới 1024px mỗi dòng một khối xếp dọc để không cuộn ngang. */}
      <thead className="hidden text-on-surface-variant lg:table-header-group">
        <tr>
          <th className="py-2 pr-4 font-label">Câu hỏi</th>
          <th className="py-2 pr-4 font-label">Loại</th>
          <th className="py-2 pr-4 font-label">Độ khó</th>
          <th className="py-2 pr-4 font-label">Số lần dùng</th>
          <th className="py-2 pr-4 font-label">Tỷ lệ làm đúng</th>
          <th className="py-2 pr-4 font-label">Cập nhật</th>
          <th className="py-2 pr-4 font-label">Trạng thái</th>
          <th className="py-2 font-label">
            <span className="sr-only">Mở</span>
          </th>
        </tr>
      </thead>
      <tbody>
        {items.map((x) => {
          const status = questionStatus(x);
          return (
            <tr key={x.id} className="flex flex-col gap-1 border-t border-outline py-3 lg:table-row lg:py-0">
              <td className="lg:py-3 lg:pr-4">
                <span className="font-label text-label-lg text-on-surface">{x.title}</span>
                {x.tags.length > 0 && (
                  <span className="mt-1 flex flex-wrap gap-1">
                    {x.tags.map((t) => (
                      <Badge key={t}>{t}</Badge>
                    ))}
                  </span>
                )}
              </td>
              <td className="whitespace-nowrap text-on-surface lg:py-3 lg:pr-4">{TYPE_LABEL[x.type]}</td>
              <td className="lg:py-3 lg:pr-4">
                <Badge tone={DIFFICULTY_LABEL[x.difficulty].tone}>{DIFFICULTY_LABEL[x.difficulty].label}</Badge>
              </td>
              <td className="text-on-surface lg:py-3 lg:pr-4">
                <span className="text-on-surface-variant lg:hidden">Số lần dùng: </span>
                <span>{x.sessionCount}</span>
              </td>
              <td className="text-on-surface lg:py-3 lg:pr-4">
                <span className="text-on-surface-variant lg:hidden">Tỷ lệ làm đúng: </span>
                <span>{x.correctRate === null ? '—' : `${x.correctRate}%`}</span>
              </td>
              <td className="whitespace-nowrap text-on-surface lg:py-3 lg:pr-4">
                <span className="text-on-surface-variant lg:hidden">Cập nhật: </span>
                <span>{vnDateTime(x.updatedAt).slice(0, 10)}</span>
              </td>
              <td className="lg:py-3 lg:pr-4">
                <Badge tone={status.tone}>{status.label}</Badge>
              </td>
              <td className="lg:py-3 lg:text-right">
                <Link
                  href={`${HREF}/${x.id}`}
                  aria-label={`${x.active ? 'Xem' : 'Sửa'} ${x.title}`}
                  className="inline-flex items-center gap-1 whitespace-nowrap font-label text-label-lg text-primary-text hover:underline"
                >
                  <Icon name={x.active ? 'visibility' : 'edit'} className="text-title-md" />
                  {x.active ? 'Xem' : 'Sửa'}
                </Link>
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

/* ---------------------------------- Soạn câu hỏi (màn 8) ---------------------------------- */

/** Dùng chung khung soạn đề với trang quản trị, nhưng gọi API phỏng vấn viên và không có nút bật/tắt. */
const SOURCE: QuestionEditorSource = {
  back: { href: HREF, label: 'Ngân hàng câu hỏi' },
  tracks: (t) => practiceApi.tracks(t),
  question: (t, id) => interviewerApi.question(t, id),
  create: (t, input) => interviewerApi.createQuestion(t, input),
  replace: (t, id, input) => interviewerApi.replaceQuestion(t, id, input),
  verify: (t, id) => interviewerApi.verifyQuestion(t, id),
};

export function InterviewerQuestionEditor(props: { token: string; questionId?: string; onCreated: (id: string) => void }) {
  return <QuestionEditorView {...props} source={SOURCE} />;
}

export function InterviewerQuestionNewPage() {
  const router = useRouter();
  return (
    <ProtectedPage role="INTERVIEWER">
      {(s) => <InterviewerQuestionEditor token={s.token} onCreated={(id) => router.replace(`${HREF}/${id}`)} />}
    </ProtectedPage>
  );
}

export function InterviewerQuestionEditPage() {
  const { id } = useParams<{ id: string }>();
  return (
    <ProtectedPage role="INTERVIEWER">
      {(s) => <InterviewerQuestionEditor token={s.token} questionId={id} onCreated={() => {}} />}
    </ProtectedPage>
  );
}
