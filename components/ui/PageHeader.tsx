import type { ReactNode } from 'react';
import { WaveEdge } from './WaveEdge';

type PageHeaderProps = {
  title: string;
  /** One sentence: what this page is for. */
  intro?: ReactNode;
  /** A status Badge or similar, next to the title. */
  status?: ReactNode;
  /** At most one primary action. */
  action?: ReactNode;
};

/** The page's only h1, on the navy, ending at the waterline. Same on public and admin pages. */
export function PageHeader({ title, intro, status, action }: PageHeaderProps) {
  return (
    <header data-surface="navy" className="bg-navy">
      <div className="mx-auto flex max-w-page flex-wrap items-end justify-between gap-6 px-4 pt-6 pb-8 sm:px-6 sm:pt-10">
        <div className="grid max-w-prose gap-2">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-3xl sm:text-4xl">{title}</h1>
            {status}
          </div>
          {intro && <p className="text-lg text-ink-muted">{intro}</p>}
        </div>
        {action}
      </div>
      <WaveEdge className="text-page" />
    </header>
  );
}
