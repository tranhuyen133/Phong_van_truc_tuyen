import { passwordStrength } from '@/lib/validation';
import { cn } from './cn';

const labels = ['', 'Yếu', 'Trung bình', 'Mạnh'] as const;
const colors = ['', 'bg-error', 'bg-accent', 'bg-success'] as const;

/** Thanh độ mạnh 3 nấc, chỉ để gợi ý, không chặn gửi form (spec D14). */
export function PasswordStrength({ value }: { value: string }) {
  const level = passwordStrength(value);
  if (level === 0) return null;
  return (
    <div className="mt-2 flex items-center gap-3">
      <div className="flex flex-1 gap-1" aria-hidden="true">
        {[1, 2, 3].map((n) => (
          <span key={n} className={cn('h-1 flex-1 rounded-full', n <= level ? colors[level] : 'bg-outline')} />
        ))}
      </div>
      <span className="font-label text-label-sm text-on-surface-variant">
        <span className="sr-only">Độ mạnh mật khẩu: </span>
        {labels[level]}
      </span>
    </div>
  );
}
