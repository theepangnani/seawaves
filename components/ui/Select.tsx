'use client';

import type { ComponentProps } from 'react';
import { cx } from '@/lib/cx';
import { CONTROL, useFieldControl } from './Field';
import { Icon } from './icons';

/** Native select, so phones show their own picker. Use inside a Field. */
export function Select({ className, children, ...rest }: ComponentProps<'select'>) {
  return (
    <div className="relative">
      <select {...useFieldControl()} {...rest} className={cx(CONTROL, 'appearance-none pr-10', className)}>
        {children}
      </select>
      <Icon name="chevron" className="pointer-events-none absolute inset-y-0 right-3 my-auto text-heading" />
    </div>
  );
}
