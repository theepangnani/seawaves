import type { ComponentProps } from 'react';
import { cx } from '@/lib/cx';
import { Icon } from './icons';

const TONES = {
  info: ['border-info bg-info-tint', 'text-info', 'info'],
  success: ['border-success bg-success-tint', 'text-success', 'check'],
  warning: ['border-warning bg-warning-tint', 'text-warning', 'alert'],
  danger: ['border-danger bg-danger-tint', 'text-danger', 'alert'],
} as const;

/** A message that stays in the page, next to what it is about. For the result of an action elsewhere, use a toast. */
export function Notice({ tone = 'info', className, children, ...rest }: ComponentProps<'div'> & { tone?: keyof typeof TONES }) {
  const [box, iconColour, icon] = TONES[tone];
  return (
    <div {...rest} className={cx('flex items-start gap-3 rounded-md border-2 px-4 py-3', box, className)}>
      <span className="flex h-6 items-center"><Icon name={icon} className={iconColour} /></span>
      <div className="grid min-w-0 gap-1">{children}</div>
    </div>
  );
}
