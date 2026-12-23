'use client';

import { useId, type ComponentProps, type ReactNode } from 'react';
import { cx } from '@/lib/cx';
import { describedBy, FieldMessages } from './Field';
import { Icon } from './icons';

type CheckboxProps = Omit<ComponentProps<'input'>, 'type' | 'id'> & {
  label: ReactNode;
  help?: ReactNode;
  error?: ReactNode;
};

/** Carries its own label, help and error; do not wrap it in a Field. */
export function Checkbox({ label, help, error, className, disabled, ...rest }: CheckboxProps) {
  const id = useId();
  return (
    <div className={cx('grid gap-1', className)}>
      <label
        htmlFor={id}
        className={cx('flex min-h-11 items-start gap-4 py-2', disabled ? 'cursor-not-allowed text-ink-muted' : 'cursor-pointer')}
      >
        <span className="relative size-6 shrink-0">
          <input
            {...rest}
            id={id}
            type="checkbox"
            disabled={disabled}
            aria-invalid={error ? true : undefined}
            aria-describedby={describedBy(id, help, error)}
            className="peer size-6 cursor-[inherit] appearance-none rounded-sm border-2 border-line-control bg-raised transition-swell checked:border-action checked:bg-action hover:border-heading aria-invalid:border-danger disabled:border-line disabled:bg-disabled"
          />
          <Icon name="check" className="pointer-events-none absolute inset-0 m-auto hidden text-on-action peer-checked:block" />
        </span>
        <span>{label}</span>
      </label>
      <div className="pl-10"><FieldMessages id={id} help={help} error={error} /></div>
    </div>
  );
}
