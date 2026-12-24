'use client';

import type { ComponentProps } from 'react';
import { cx } from '@/lib/cx';
import { Icon } from './icons';

type SwitchProps = Omit<ComponentProps<'button'>, 'onChange'> & {
  checked: boolean;
  onChange: (checked: boolean) => void;
  /** Keeps the switch focusable but ignores presses. */
  loading?: boolean;
};

/** Takes effect at once, unlike a Checkbox in a form. Name it with aria-labelledby. The state is also in words. */
export function Switch({ checked, onChange, loading = false, className, ...rest }: SwitchProps) {
  return (
    <button
      {...rest}
      type="button"
      role="switch"
      aria-checked={checked}
      aria-busy={loading || undefined}
      onClick={() => !loading && onChange(!checked)}
      className={cx('flex min-h-11 flex-col-reverse items-center justify-center rounded-md px-2 sm:flex-row sm:gap-3 font-bold text-heading', loading && 'cursor-progress', className)}
    >
      <span aria-hidden="true" className="flex w-8 justify-center sm:justify-end">{loading ? <Icon name="spinner" /> : checked ? 'On' : 'Off'}</span>
      <span
        aria-hidden="true"
        className={cx('flex h-8 w-16 items-center rounded-full border-2 p-1 transition-swell', checked ? 'justify-end border-action bg-action' : 'justify-start border-line-control bg-raised')}
      >
        <span className={cx('size-5 rounded-full', checked ? 'bg-on-action' : 'bg-line-control')} />
      </span>
    </button>
  );
}
