import { Icon } from './icon';

/** Khối báo lỗi dưới ô nhập (màn Đăng nhập của Stitch). */
export function FieldError({ id, children }: { id: string; children: string }) {
  return (
    <p
      id={id}
      className="mt-2 flex items-center gap-2 rounded-md border border-error bg-error-container px-3 py-2 text-body-sm text-on-error-container"
    >
      <Icon name="error" className="text-title-md text-error" />
      {children}
    </p>
  );
}
