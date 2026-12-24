import type { ReactNode } from 'react';
import { cx } from '@/lib/cx';

/** Wraps Markdown inside a band or card. Drops the outer margins, so the container's own padding sets the edges. */
export function Prose({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={cx('[&>:first-child]:mt-0 [&>:last-child]:mb-0', className)}>{children}</div>;
}
