import type { ReactNode } from 'react';
import { cx } from '@/lib/cx';

const SURFACES = { page: 'bg-page', tint: 'bg-tint', navy: 'bg-navy' } as const;
const WIDTHS = { page: 'max-w-page', prose: 'max-w-prose', form: 'max-w-form' } as const;

type SectionProps = {
  title?: string;
  intro?: ReactNode;
  surface?: keyof typeof SURFACES;
  /** `form` for single-column forms, `prose` for reading. */
  width?: keyof typeof WIDTHS;
  id?: string;
  children: ReactNode;
};

/** A full-width band with an h2. Separate groups with bands, not with boxes in boxes. */
export function Section({ title, intro, surface = 'page', width = 'page', id, children }: SectionProps) {
  return (
    <section id={id} data-surface={surface === 'navy' ? 'navy' : undefined} className={SURFACES[surface]}>
      <div className={cx('mx-auto grid gap-6 px-4 py-10 sm:px-6 sm:py-16', WIDTHS[width])}>
        {(title || intro) && (
          <div className="grid max-w-prose gap-2">
            {title && <h2 className="text-2xl sm:text-3xl">{title}</h2>}
            {intro && <p className="text-lg text-ink-muted">{intro}</p>}
          </div>
        )}
        {children}
      </div>
    </section>
  );
}
