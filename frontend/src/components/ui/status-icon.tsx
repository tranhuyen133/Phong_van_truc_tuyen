import { cn } from './cn';
import { Icon } from './icon';

export type StatusTone = 'success' | 'error' | 'primary' | 'accent';

const tones: Record<StatusTone, string> = {
  success: 'border-success bg-success-container text-on-success-container',
  error: 'border-error bg-error-container text-on-error-container',
  accent: 'border-accent bg-accent-container text-on-accent-container',
  primary: 'border-outline bg-primary-container text-primary-text',
};

/** Vòng tròn icon lớn ở đầu thẻ trạng thái (Stitch: xác thực email, đặt lại mật khẩu). */
export function StatusIcon({ name, tone }: { name: string; tone: StatusTone }) {
  return (
    <span className={cn('flex size-20 items-center justify-center rounded-full border', tones[tone])}>
      <Icon name={name} className="text-display-lg" />
    </span>
  );
}
