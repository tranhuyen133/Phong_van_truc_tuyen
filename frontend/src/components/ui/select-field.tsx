import { useId, type SelectHTMLAttributes } from 'react';

export interface SelectFieldProps extends Omit<SelectHTMLAttributes<HTMLSelectElement>, 'id'> {
  label: string;
}

/** Ô chọn có nhãn, cùng quy tắc L4/L5 với TextField. */
export function SelectField({ label, className, children, ...rest }: SelectFieldProps) {
  const id = useId();
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-2 block font-label text-label-lg text-on-surface">
        {label}
      </label>
      <select
        id={id}
        className="h-10 w-full rounded-md border border-outline bg-surface-container px-3 font-body text-body-md text-on-surface focus:border-primary focus:outline-none"
        {...rest}
      >
        {children}
      </select>
    </div>
  );
}
