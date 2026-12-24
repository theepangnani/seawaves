import type { ReactNode } from 'react';
import { cx } from '@/lib/cx';

export type Tone = 'neutral' | 'info' | 'success' | 'warning' | 'danger';

const TONES: Record<Tone, string> = {
  neutral: 'border-line-control bg-page text-navy',
  info: 'border-info bg-info-tint text-navy',
  success: 'border-success bg-success-tint text-success',
  warning: 'border-warning bg-warning-tint text-warning',
  danger: 'border-danger bg-danger-tint text-danger',
};

export function Badge({ tone = 'neutral', className, children }: { tone?: Tone; className?: string; children: ReactNode }) {
  return (
    <span
      data-surface="light"
      className={cx('inline-flex items-center rounded-full border px-3 text-sm font-semibold whitespace-nowrap', TONES[tone], className)}
    >
      {children}
    </span>
  );
}

/** One word and one tone per database status, everywhere it appears. */
const STATUS = {
  draft: ['Draft', 'neutral'],
  open: ['Open', 'success'],
  closed: ['Closed', 'neutral'],
  archived: ['Archived', 'neutral'],
  enrolled: ['Enrolled', 'success'],
  waitlist: ['Waitlist', 'warning'],
  flagged: ['Check age', 'danger'],
  cancelled: ['Cancelled', 'neutral'],
} as const satisfies Record<string, readonly [string, Tone]>;

export type Status = keyof typeof STATUS;

export function StatusBadge({ status }: { status: Status }) {
  const [label, tone] = STATUS[status];
  return <Badge tone={tone}>{label}</Badge>;
}
