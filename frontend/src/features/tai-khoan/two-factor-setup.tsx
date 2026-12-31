'use client';

import Link from 'next/link';
import QRCode from 'qrcode';
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { ProtectedPage } from '@/components/layout/protected-page';
import { Alert } from '@/components/ui/alert';
import { Badge, type BadgeTone } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Icon } from '@/components/ui/icon';
import { Skeleton } from '@/components/ui/skeleton';
import { TextField } from '@/components/ui/text-field';
import { ApiError, twoFactorApi, type PublicUser, type TwoFactorSetup as SetupData } from '@/lib/api';
import { cleanSixDigits, SIX_DIGITS_ERROR } from './two-factor-step';

function messageOf(err: unknown): string {
  return err instanceof ApiError ? err.messages.join(' ') : 'Không kết nối được máy chủ. Vui lòng thử lại.';
}

/** Khóa base32 chia nhóm 4 ký tự cho dễ gõ tay. */
export function groupSecret(secret: string): string {
  return secret.match(/.{1,4}/g)?.join(' ') ?? secret;
}

/** Trang /tai-khoan/2fa (FR-37, màn 6): mọi vai trò; quản trị viên chưa bật bị chuyển tới đây. */
export function TwoFactorSetupPage() {
  return <ProtectedPage role="ANY">{({ token, user }) => <TwoFactorSetup token={token} user={user} />}</ProtectedPage>;
}

export function TwoFactorSetup({ token, user }: { token: string; user: PublicUser }) {
  const alreadyOn = user.twoFactorEnabled === true;
  const [data, setData] = useState<SetupData | null>(null);
  const [qr, setQr] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [backupCodes, setBackupCodes] = useState<string[] | null>(null);
  // Strict mode chạy effect hai lần: mỗi lần setup tạo khóa mới, nên chỉ gọi một lần cho mỗi lần mở trang.
  const started = useRef(false);

  useEffect(() => {
    if (alreadyOn || started.current) return;
    started.current = true;
    twoFactorApi
      .setup(token)
      .then(async (d) => {
        setData(d);
        setQr(await QRCode.toDataURL(d.otpauthUrl, { margin: 1, width: 192 }));
      })
      .catch((err: unknown) => setLoadError(messageOf(err)));
  }, [token, alreadyOn]);

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-gutter-lg">
      <div className="flex flex-col gap-gutter-sm">
        <div>
          <Badge tone="primary">
            <Icon name="shield" className="text-label-lg" />
            Bảo mật tài khoản
          </Badge>
        </div>
        <h1 className="font-headline text-headline-lg text-on-surface">Bật xác thực 2 lớp (2FA) trong 3 bước</h1>
        <p className="font-body text-body-md text-on-surface-variant">
          Khi đăng nhập, ngoài mật khẩu bạn sẽ nhập thêm mã 6 số từ ứng dụng xác thực trên điện thoại.
        </p>
        {user.role === 'ADMIN' && !alreadyOn && (
          <Alert tone="warning">Tài khoản quản trị phải bật xác thực 2 lớp trước khi vào trang quản trị.</Alert>
        )}
      </div>

      {alreadyOn ? (
        <Card className="flex flex-col gap-gutter-md p-gutter-lg">
          <p className="font-body text-body-md text-on-surface">Xác thực 2 lớp đang bật.</p>
          <div>
            <Link href="/tai-khoan" className="font-label text-label-lg text-primary-text hover:underline">
              Về trang Tài khoản
            </Link>
          </div>
        </Card>
      ) : loadError ? (
        <Alert tone="error">{loadError}</Alert>
      ) : (
        <div className="grid gap-gutter-lg md:grid-cols-3">
          <ScanStep data={data} qr={qr} />
          <CodeStep token={token} done={backupCodes !== null} onEnabled={setBackupCodes} />
          <BackupStep codes={backupCodes} />
        </div>
      )}
    </div>
  );
}

function StepCard({ step, tone, icon, title, description, children, highlight = false }: {
  step: number;
  tone: BadgeTone;
  icon: string;
  title: string;
  description: string;
  children: ReactNode;
  highlight?: boolean;
}) {
  return (
    <Card className={highlight ? 'flex flex-col gap-gutter-md border-outline-strong p-gutter-lg' : 'flex flex-col gap-gutter-md p-gutter-lg'}>
      <div className="flex items-center justify-between">
        <Badge tone={tone}>Bước {step}</Badge>
        <Icon name={icon} className="text-title-md text-primary-text" />
      </div>
      <div className="flex flex-col gap-1">
        <h2 className="font-title text-title-md text-on-surface">{title}</h2>
        <p className="font-body text-body-sm text-on-surface-variant">{description}</p>
      </div>
      {children}
    </Card>
  );
}

function ScanStep({ data, qr }: { data: SetupData | null; qr: string | null }) {
  return (
    <StepCard
      step={1}
      tone="primary"
      icon="qr_code_2"
      title="Quét mã QR"
      description="Mở ứng dụng xác thực trên điện thoại (Google Authenticator, Authy, 1Password) và quét mã dưới đây."
    >
      <div className="flex flex-col items-center gap-gutter-sm rounded-md border border-outline bg-surface-container-low p-gutter-md">
        {qr ? (
          // Ảnh data URL tạo ngay trên trình duyệt: không cần tối ưu ảnh của Next.
          // eslint-disable-next-line @next/next/no-img-element
          <img src={qr} alt="Mã QR để quét bằng ứng dụng xác thực" width={192} height={192} className="rounded-sm border border-outline" />
        ) : (
          <Skeleton className="size-48" />
        )}
        <p className="font-body text-body-sm text-on-surface-variant">Hoặc nhập khóa thủ công:</p>
        {data ? (
          <code className="break-all text-center font-mono text-mono-md text-on-surface">{groupSecret(data.secret)}</code>
        ) : (
          <Skeleton className="h-5 w-48" />
        )}
      </div>
    </StepCard>
  );
}

function CodeStep({ token, done, onEnabled }: { token: string; done: boolean; onEnabled: (codes: string[]) => void }) {
  const [code, setCode] = useState('');
  const [fieldError, setFieldError] = useState<string>();
  const [apiError, setApiError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (submitting) return;
    setApiError(null);
    const six = cleanSixDigits(code);
    setFieldError(six ? undefined : SIX_DIGITS_ERROR);
    if (!six) return;
    setSubmitting(true);
    try {
      const { backupCodes } = await twoFactorApi.enable(token, six);
      onEnabled(backupCodes);
    } catch (err) {
      setApiError(messageOf(err));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <StepCard
      step={2}
      tone="accent"
      icon="pin"
      title="Nhập mã 6 số"
      description="Nhập mã 6 số đang hiện trong ứng dụng để xác nhận đã liên kết đúng thiết bị."
    >
      {done ? (
        <Alert tone="success">Đã bật xác thực 2 lớp.</Alert>
      ) : (
        <form noValidate onSubmit={onSubmit} className="flex flex-col gap-gutter-md">
          <TextField
            label="Mã xác thực 6 số"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={7}
            placeholder="123456"
            className="text-center font-mono text-mono-md"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            error={fieldError}
            invalid={apiError !== null}
          />
          {apiError && <Alert tone="error">{apiError}</Alert>}
          <Button type="submit" fullWidth loading={submitting}>
            Xác nhận mã
          </Button>
        </form>
      )}
      <p className="mt-auto border-t border-outline pt-gutter-sm font-body text-body-sm text-on-surface-variant">
        Mã tự đổi mỗi 30 giây trên ứng dụng.
      </p>
    </StepCard>
  );
}

function BackupStep({ codes }: { codes: string[] | null }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    if (!codes) return;
    await navigator.clipboard?.writeText(codes.join('\n'));
    setCopied(true);
  }

  function download() {
    if (!codes) return;
    const blob = new Blob([`Mã dự phòng xác thực 2 lớp (mỗi mã dùng một lần):\n\n${codes.join('\n')}\n`], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'ma-du-phong-2fa.txt';
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <StepCard
      step={3}
      tone="success"
      icon="key"
      title="Lưu 10 mã dự phòng"
      description="Dùng mỗi mã một lần khi không có điện thoại. Mã chỉ hiện một lần: hãy cất ở nơi an toàn."
      highlight={codes !== null}
    >
      {codes ? (
        <>
          <ul aria-label="Mã dự phòng" className="grid grid-cols-2 gap-x-gutter-md gap-y-gutter-sm rounded-md border border-outline bg-surface-container-low p-gutter-md font-mono text-mono-md text-on-surface">
            {codes.map((c) => (
              <li key={c}>{c}</li>
            ))}
          </ul>
          <div className="mt-auto flex flex-wrap gap-gutter-sm border-t border-outline pt-gutter-md">
            <Button variant="secondary" size="sm" onClick={download}>
              <Icon name="download" className="text-label-lg" />
              Tải xuống
            </Button>
            <Button variant="accent" size="sm" onClick={copy}>
              <Icon name={copied ? 'check' : 'content_copy'} className="text-label-lg" />
              {copied ? 'Đã chép' : 'Sao chép'}
            </Button>
            <Link
              href="/tai-khoan"
              className="ml-auto inline-flex h-8 items-center rounded-sm bg-primary px-3 font-label text-label-sm text-on-primary hover:bg-primary-text"
            >
              Xong
            </Link>
          </div>
        </>
      ) : (
        <p className="rounded-md border border-dashed border-outline p-gutter-md font-body text-body-sm text-on-surface-variant">
          Mã dự phòng hiện ở đây sau khi bạn xác nhận mã 6 số.
        </p>
      )}
    </StepCard>
  );
}
