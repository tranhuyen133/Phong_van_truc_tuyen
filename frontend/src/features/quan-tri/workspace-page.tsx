'use client';

import { useEffect, useState, type ChangeEvent, type ReactNode } from 'react';
import { ProtectedPage } from '@/components/layout/protected-page';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ChoiceGroup } from '@/components/ui/choice-group';
import { Dialog } from '@/components/ui/dialog';
import { Icon } from '@/components/ui/icon';
import { Skeleton } from '@/components/ui/skeleton';
import { TextField } from '@/components/ui/text-field';
import { adminApi, workspaceLogoUrl, type Workspace, type WorkspaceInput } from '@/lib/api';
import { useUnsavedGuard } from '@/lib/use-unsaved-guard';
import { messageOf } from '../luyen-tap/format';
import { SettingsLayout } from './settings-layout';

const MAX_LOGO_BYTES = 2 * 1024 * 1024;
type Form = Required<WorkspaceInput>;
type Days = '30' | '90' | '180';

const INTEGRATIONS = [
  { icon: 'calendar_today', name: 'Google Calendar', text: 'Đồng bộ lịch phỏng vấn với Google Calendar.' },
  { icon: 'mail', name: 'Microsoft Outlook', text: 'Đồng bộ lịch với Microsoft 365.' },
  { icon: 'hub', name: 'Hệ thống tuyển dụng (ATS)', text: 'Đồng bộ hồ sơ ứng viên và kết quả phiếu chấm.' },
];

const toForm = (w: Workspace): Form => ({ name: w.name, emailDomain: w.emailDomain ?? '', language: w.language, retentionDays: w.retentionDays });

/** Chỉ gửi những ô đã đổi. */
function changes(from: Form, to: Form): WorkspaceInput {
  return Object.fromEntries(Object.entries(to).filter(([k, v]) => v !== from[k as keyof Form]));
}

/** /quan-tri/cai-dat (spec cai-dat-phong-van): tổ chức, lưu trữ dữ liệu, tích hợp. Chỉ ADMIN. */
export function WorkspacePage() {
  return <ProtectedPage role="ADMIN">{(s) => <WorkspaceView token={s.token} />}</ProtectedPage>;
}

export function WorkspaceView({ token }: { token: string }) {
  const [saved, setSaved] = useState<Workspace | null>(null);
  const [form, setForm] = useState<Form | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [logoError, setLogoError] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [asking, setAsking] = useState(false);

  useEffect(() => {
    let cancelled = false;
    adminApi
      .workspace(token)
      .then((w) => {
        if (cancelled) return;
        setSaved(w);
        setForm(toForm(w));
      })
      .catch((e: unknown) => !cancelled && setLoadError(messageOf(e)));
    return () => {
      cancelled = true;
    };
  }, [token]);

  const patch = saved && form ? changes(toForm(saved), form) : {};
  const dirty = Object.keys(patch).length > 0;
  useUnsavedGuard(dirty);

  const set = (p: Partial<Form>) => {
    setNotice(null);
    setForm((f) => f && { ...f, ...p });
  };

  async function save() {
    setBusy(true);
    setNotice(null);
    try {
      const w = await adminApi.updateWorkspace(token, patch);
      setSaved(w);
      setForm(toForm(w));
      setNotice({ tone: 'success', text: 'Đã lưu thay đổi.' });
    } catch (e) {
      setNotice({ tone: 'error', text: messageOf(e) });
    } finally {
      setBusy(false);
      setAsking(false);
    }
  }

  /** Logo lưu ngay khi chọn; các ô đang sửa dở giữ nguyên. */
  async function changeLogo(work: () => Promise<Workspace>) {
    setBusy(true);
    setLogoError(null);
    try {
      const { logoUpdatedAt } = await work();
      setSaved((s) => s && { ...s, logoUpdatedAt });
    } catch (e) {
      setLogoError(messageOf(e));
    } finally {
      setBusy(false);
    }
  }

  function pickLogo(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = ''; // chọn lại đúng file cũ vẫn có sự kiện
    if (!file) return;
    if (file.type !== 'image/png' || file.size > MAX_LOGO_BYTES) {
      setLogoError('Logo phải là ảnh PNG, tối đa 2 MB.');
      return;
    }
    void changeLogo(() => adminApi.uploadLogo(token, file));
  }

  return (
    <SettingsLayout
      current=""
      title="Cài đặt"
      description="Thông tin tổ chức, thời gian lưu dữ liệu và kết nối lịch."
      actions={
        <Button
          size="lg"
          disabled={!dirty}
          loading={busy}
          onClick={() => (saved && form && form.retentionDays < saved.retentionDays ? setAsking(true) : void save())}
        >
          Lưu thay đổi
        </Button>
      }
    >
      {notice && <Alert tone={notice.tone}>{notice.text}</Alert>}
      {loadError ? (
        <Alert tone="error">{loadError}</Alert>
      ) : !saved || !form ? (
        <div aria-label="Đang tải">
          <Skeleton className="h-40 w-full" />
        </div>
      ) : (
        <>
          <Section title="Thông tin tổ chức" text="Hiện trong email mời và trang nhận lời mời.">
            <div className="flex flex-wrap items-center gap-gutter-md">
              <div className="flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-md border border-outline bg-surface-container-low">
                {saved.logoUpdatedAt ? (
                  // Ảnh do quản trị tải lên, tối đa 2 MB, hiện 56px: không cần bộ tối ưu ảnh của Next.
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={workspaceLogoUrl(saved.logoUpdatedAt)} alt="Logo tổ chức" className="size-full object-contain" />
                ) : (
                  <Icon name="domain" className="text-on-surface-variant" />
                )}
              </div>
              <div className="flex flex-col gap-1">
                <div className="flex flex-wrap gap-gutter-sm">
                  <label className="inline-flex h-8 cursor-pointer items-center rounded-sm border border-outline bg-surface-container px-3 font-label text-label-sm text-on-surface hover:bg-surface-container-low has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-primary">
                    Chọn logo PNG
                    <input type="file" accept="image/png" className="sr-only" disabled={busy} onChange={pickLogo} />
                  </label>
                  {saved.logoUpdatedAt && (
                    <Button variant="ghost" size="sm" disabled={busy} onClick={() => void changeLogo(() => adminApi.removeLogo(token))}>
                      Xóa logo
                    </Button>
                  )}
                </div>
                <p className="font-body text-body-sm text-on-surface-variant">Tối đa 2 MB. Logo lưu ngay khi chọn.</p>
              </div>
            </div>
            {logoError && <Alert tone="error">{logoError}</Alert>}
            <div className="grid gap-gutter-md sm:grid-cols-2">
              <TextField label="Tên tổ chức" value={form.name} maxLength={120} onChange={(e) => set({ name: e.target.value })} />
              <TextField
                label="Tên miền email công ty"
                value={form.emailDomain}
                maxLength={121}
                placeholder="congty.vn"
                hint="Có thì chỉ mời được email thuộc tên miền này."
                onChange={(e) => set({ emailDomain: e.target.value })}
              />
              <ChoiceGroup
                legend="Ngôn ngữ email mời"
                name="ngon-ngu"
                columns="two"
                value={form.language}
                onChange={(language) => set({ language })}
                choices={[
                  { value: 'vi', label: 'Tiếng Việt' },
                  { value: 'en', label: 'English' },
                ]}
              />
              <div>
                <p className="mb-2 font-label text-label-lg text-on-surface">Múi giờ</p>
                <p className="font-body text-body-md text-on-surface">(UTC+07:00) Việt Nam</p>
              </div>
            </div>
          </Section>

          <Section id="luu-tru" title="Lưu trữ dữ liệu" text="Áp dụng cho hồ sơ ứng viên và phiếu chấm, khi hai phần này ra mắt.">
            <ChoiceGroup<Days>
              legend="Thời gian giữ"
              name="so-ngay"
              value={String(form.retentionDays) as Days}
              onChange={(d) => set({ retentionDays: Number(d) as Form['retentionDays'] })}
              choices={[
                { value: '30', label: '30 ngày' },
                { value: '90', label: '90 ngày' },
                { value: '180', label: '180 ngày', description: 'Mặc định' },
              ]}
            />
            <Alert tone="info">Theo Nghị định 13/2023/NĐ-CP, ứng viên luôn có quyền yêu cầu xóa dữ liệu của mình. Quyền này không tắt được.</Alert>
          </Section>

          <Section id="tich-hop" title="Tích hợp" text="Các kết nối dưới đây chưa dùng được.">
            <ul className="grid gap-gutter-md sm:grid-cols-2">
              {INTEGRATIONS.map((x) => (
                <li key={x.name} className="flex items-start gap-3 rounded-md border border-outline bg-surface-container-low p-gutter-md">
                  <Icon name={x.icon} className="text-on-surface-variant" />
                  <div className="min-w-0 flex-1">
                    <p className="font-label text-label-lg text-on-surface">{x.name}</p>
                    <p className="font-body text-body-sm text-on-surface-variant">{x.text}</p>
                  </div>
                  <Badge tone="accent">Sắp có</Badge>
                </li>
              ))}
            </ul>
          </Section>
        </>
      )}

      <Dialog
        open={asking}
        title="Giảm thời gian giữ dữ liệu?"
        onClose={() => setAsking(false)}
        actions={
          <>
            <Button variant="secondary" onClick={() => setAsking(false)} disabled={busy}>
              Giữ như cũ
            </Button>
            <Button onClick={() => void save()} loading={busy}>
              Xác nhận giảm
            </Button>
          </>
        }
      >
        <p>
          Hồ sơ ứng viên và phiếu chấm cũ hơn {form?.retentionDays} ngày sẽ bị xóa ở lần dọn dữ liệu kế tiếp và không lấy lại được.
        </p>
      </Dialog>
    </SettingsLayout>
  );
}

function Section({ id, title, text, children }: { id?: string; title: string; text: string; children: ReactNode }) {
  return (
    <Card id={id} className="flex scroll-mt-20 flex-col gap-gutter-md p-gutter-lg">
      <div className="border-b border-outline pb-3">
        <h2 className="font-headline text-headline-md text-on-surface">{title}</h2>
        <p className="font-body text-body-sm text-on-surface-variant">{text}</p>
      </div>
      {children}
    </Card>
  );
}
