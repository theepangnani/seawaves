import type { ReactNode } from 'react';
import { cx } from '@/lib/cx';
import { Icon } from './icons';
import { WaveEdge } from './WaveEdge';

type EmptyStateProps = {
  title: string;
  /** Says what to do next. */
  children?: ReactNode;
  action?: ReactNode;
  /** `error` is for a list that failed to load; it is announced. */
  tone?: 'empty' | 'error';
  /** Match the page's outline. */
  headingLevel?: 2 | 3;
};

export function EmptyState({ title, children, action, tone = 'empty', headingLevel = 2 }: EmptyStateProps) {
  const Heading = `h${headingLevel}` as const;
  return (
    <div
      role={tone === 'error' ? 'alert' : undefined}
      className={cx('overflow-hidden rounded-lg border text-center', tone === 'error' ? 'border-danger bg-danger-tint' : 'border-line bg-tint-soft')}
    >
      <div className="grid justify-items-center gap-3 px-6 pt-10 pb-6">
        {tone === 'error' && <Icon name="alert" className="size-8 text-danger" />}
        <Heading className="text-xl">{title}</Heading>
        {children && <div className="max-w-prose text-ink-muted">{children}</div>}
        {action && <div className="pt-2">{action}</div>}
      </div>
      {tone === 'empty' && <WaveEdge className="text-accent-soft" />}
    </div>
  );
}
