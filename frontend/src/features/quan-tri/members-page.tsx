'use client';

import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { ProtectedPage } from '@/components/layout/protected-page';
import { Alert } from '@/components/ui/alert';
import { Badge, type BadgeTone } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Dialog } from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { adminApi, type InviteResult, type Member, type MemberList, type PendingInvite } from '@/lib/api';
import { messageOf } from '../luyen-tap/format';
import { commit, EmailChips, type EmailDraft } from './email-chips';
import { vnDateTime } from './nhat-ky-format';
import { SettingsLayout } from './settings-layout';

const MAX_EMAILS = 10;
const EMPTY: EmailDraft = { emails: [], text: '' };

const RESULT_TEXT: Record<InviteResult['status'], string> = {
  INVITED: 'đã gửi lời mời',
  ALREADY_MEMBER: 'đã là thành viên',
  ALREADY_INVITED: 'đã có lời mời đang chờ, bấm "Gửi lại" ở bảng nếu cần',
  WRONG_DOMAIN: 'sai tên miền công ty, không mời',
  SEND_FAILED: 'chưa gửi được email, hãy bấm "Gửi lại" ở bảng',
};

type Pending = { kind: 'revoke'; person: Member } | { kind: 'cancel'; invite: PendingInvite };

const day = (iso: string) => vnDateTime(iso).slice(0, 10);

function inviteStatus(i: PendingInvite): { tone: BadgeTone; text: string } {
  if (i.expired) return { tone: 'neutral', text: 'Hết hạn' };
  return i.sent ? { tone: 'accent', text: 'Đang chờ' } : { tone: 'error', text: 'Chưa gửi được' };
}

/** /quan-tri/cai-dat/thanh-vien (spec cai-dat-phong-van): mời, gửi lại, hủy lời mời, thu hồi vai trò. Chỉ ADMIN. */
export function MembersPage() {
  return <ProtectedPage role="ADMIN">{(s) => <MembersView token={s.token} />}</ProtectedPage>;
}

export function MembersView({ token }: { token: string }) {
  const [list, setList] = useState<MemberList | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [draft, setDraft] = useState<EmailDraft>(EMPTY);
  const [results, setResults] = useState<InviteResult[]>([]);
  const [notice, setNotice] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);
  const [pending, setPending] = useState<Pending | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(
    () =>
      adminApi.members(token).then(
        (r) => {
          setList(r);
          setLoadError(null);
        },
        (e: unknown) => setLoadError(messageOf(e)),
      ),
    [token],
  );
  useEffect(() => {
    void load();
  }, [load]);

  /** Chạy một thao tác, báo kết quả rồi tải lại bảng. */
  async function run(work: () => Promise<string | null>) {
    setBusy(true);
    setNotice(null);
    setResults([]);
    try {
      const text = await work();
      if (text) setNotice({ tone: 'success', text });
      await load();
    } catch (e) {
      setNotice({ tone: 'error', text: messageOf(e) });
    } finally {
      setBusy(false);
      setPending(null);
    }
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    const next = commit(draft);
    if (!next.error && next.emails.length === 0) next.error = 'Nhập ít nhất một email.';
    if (!next.error && next.emails.length > MAX_EMAILS) next.error = `Mỗi lần mời tối đa ${MAX_EMAILS} email.`;
    setDraft(next);
    if (next.error) return;
    void run(async () => {
      const r = await adminApi.inviteMembers(token, next.emails);
      setResults(r.results);
      setDraft(EMPTY);
      return null;
    });
  }

  const resend = (i: PendingInvite) =>
    run(async () => {
      const { sent } = await adminApi.resendInvite(token, i.id);
      if (!sent) throw new Error('Chưa gửi được email. Lời mời vẫn còn, hãy thử lại sau.');
      return `Đã gửi lại lời mời cho ${i.emailMasked}. Link trong thư cũ không dùng được nữa.`;
    });

  function confirm() {
    if (!pending) return;
    void run(async () => {
      if (pending.kind === 'revoke') {
        await adminApi.revokeInterviewer(token, pending.person.id);
        return `Đã thu hồi vai trò của ${pending.person.name}.`;
      }
      await adminApi.cancelInvite(token, pending.invite.id);
      return `Đã hủy lời mời ${pending.invite.emailMasked}.`;
    });
  }

  return (
    <SettingsLayout current="/thanh-vien" title="Thành viên" description="Người xem và soạn được ngân hàng câu hỏi, gồm cả đáp án và test ẩn.">
      {notice && <Alert tone={notice.tone}>{notice.text}</Alert>}

      <Card className="flex flex-col gap-gutter-md p-gutter-lg">
        <div>
          <h2 className="font-headline text-headline-md text-on-surface">Mời thành viên</h2>
          <p className="font-body text-body-sm text-on-surface-variant">
            Người được mời nhận vai trò phỏng vấn viên khi mở link trong email. Link có hiệu lực 7 ngày.
          </p>
        </div>
        <form noValidate onSubmit={submit} className="flex flex-col gap-gutter-md">
          <EmailChips draft={draft} onChange={setDraft} />
          <Button type="submit" loading={busy} className="sm:self-end">
            Gửi lời mời
          </Button>
        </form>
        {results.length > 0 && (
          <ul aria-label="Kết quả mời" className="flex flex-col gap-1 border-t border-outline pt-gutter-md font-body text-body-sm text-on-surface">
            {results.map((r) => (
              <li key={r.email} className="break-words">
                <strong>{r.email}</strong>: {RESULT_TEXT[r.status]}
              </li>
            ))}
          </ul>
        )}
      </Card>

      {loadError ? (
        <Alert tone="error">{loadError}</Alert>
      ) : !list ? (
        <div aria-label="Đang tải">
          <Skeleton className="h-24 w-full" />
        </div>
      ) : (
        <Card className="p-gutter-lg">
          <h2 className="font-headline text-headline-md text-on-surface">Danh sách thành viên</h2>
          <p className="mb-gutter-md font-body text-body-sm text-on-surface-variant">
            {`${list.members.length} đã tham gia, ${list.invites.length} lời mời đang chờ`}
          </p>
          <table aria-label="Danh sách thành viên" className="w-full text-left font-body text-body-sm">
            {/* Điện thoại: mỗi dòng một khối, như bảng nhật ký, để không cuộn ngang. */}
            <thead className="hidden text-on-surface-variant md:table-header-group">
              <tr>
                <th className="py-2 pr-4 font-label">Thành viên</th>
                <th className="py-2 pr-4 font-label">Vai trò</th>
                <th className="py-2 pr-4 font-label">Trạng thái</th>
                <th className="py-2 pr-4 font-label">Ngày tham gia</th>
                <th className="py-2 font-label">
                  <span className="sr-only">Thao tác</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {list.members.map((m) => (
                <Row
                  key={m.id}
                  who={
                    <>
                      <p className="font-label text-label-lg text-on-surface">{m.name}</p>
                      <p className="text-on-surface-variant">{m.emailMasked}</p>
                    </>
                  }
                  role={m.role === 'ADMIN' ? <Badge tone="primary">Quản trị</Badge> : <Badge>Phỏng vấn viên</Badge>}
                  status={<Badge tone="success">Đã tham gia</Badge>}
                  date={m.joinedAt ? day(m.joinedAt) : '–'}
                  actions={
                    m.role === 'INTERVIEWER' && (
                      <Button variant="secondary" size="sm" disabled={busy} aria-label={`Thu hồi ${m.name}`} onClick={() => setPending({ kind: 'revoke', person: m })}>
                        Thu hồi
                      </Button>
                    )
                  }
                />
              ))}
              {list.invites.map((i) => {
                const s = inviteStatus(i);
                return (
                  <Row
                    key={i.id}
                    who={<p className="font-label text-label-lg text-on-surface">{i.emailMasked}</p>}
                    role={<Badge>Phỏng vấn viên</Badge>}
                    status={<Badge tone={s.tone}>{s.text}</Badge>}
                    date="–"
                    actions={
                      <>
                        <Button variant="secondary" size="sm" disabled={busy} aria-label={`Gửi lại cho ${i.emailMasked}`} onClick={() => void resend(i)}>
                          Gửi lại
                        </Button>
                        <Button variant="ghost" size="sm" disabled={busy} aria-label={`Hủy lời mời ${i.emailMasked}`} onClick={() => setPending({ kind: 'cancel', invite: i })}>
                          Hủy
                        </Button>
                      </>
                    }
                  />
                );
              })}
            </tbody>
          </table>
        </Card>
      )}

      <Dialog
        open={pending !== null}
        title={pending?.kind === 'cancel' ? 'Hủy lời mời?' : 'Thu hồi vai trò phỏng vấn viên?'}
        onClose={() => setPending(null)}
        actions={
          <>
            <Button variant="secondary" onClick={() => setPending(null)} disabled={busy}>
              Đóng
            </Button>
            <Button onClick={confirm} loading={busy}>
              {pending?.kind === 'cancel' ? 'Xác nhận hủy' : 'Xác nhận thu hồi'}
            </Button>
          </>
        }
      >
        {pending?.kind === 'cancel' && <p>Link đã gửi cho {pending.invite.emailMasked} sẽ không dùng được nữa.</p>}
        {pending?.kind === 'revoke' && (
          <p>{pending.person.name} sẽ trở lại là người tìm việc và mất quyền xem ngân hàng câu hỏi ngay. Tài khoản và dữ liệu giữ nguyên.</p>
        )}
      </Dialog>
    </SettingsLayout>
  );
}

function Row({ who, role, status, date, actions }: { who: ReactNode; role: ReactNode; status: ReactNode; date: string; actions: ReactNode }) {
  return (
    <tr className="grid grid-cols-2 items-center gap-x-gutter-md gap-y-2 border-t border-outline py-3 md:table-row md:py-0">
      <td className="col-span-2 min-w-0 break-words md:py-3 md:pr-4">{who}</td>
      <td className="md:py-3 md:pr-4">{role}</td>
      <td className="text-right md:py-3 md:pr-4 md:text-left">{status}</td>
      <td className="font-mono text-mono-sm text-on-surface-variant md:py-3 md:pr-4">
        <span className="md:hidden">Tham gia: </span>
        <span>{date}</span>
      </td>
      <td className="md:py-3">
        <div className="flex justify-end gap-2">{actions}</div>
      </td>
    </tr>
  );
}
