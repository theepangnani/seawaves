import type { ComponentProps } from 'react';
import { cx } from '@/lib/cx';

const CARD = 'rounded-lg border border-line bg-raised p-6 shadow-card';

type CardProps = ComponentProps<'div'> & {
  /** Set when the card's heading holds one link that covers the card (see `CARD_LINK`). */
  interactive?: boolean;
};

export function Card({ interactive = false, className, ...rest }: CardProps) {
  return (
    <div
      {...rest}
      className={cx(
        CARD,
        interactive && 'relative transition-swell hover:-translate-y-1 hover:border-line-control hover:shadow-lift',
        className,
      )}
    />
  );
}

/** Class for the one link inside an interactive Card: its hit area stretches over the whole card. */
export const CARD_LINK =
  'text-heading no-underline after:absolute after:inset-0 after:rounded-lg hover:underline focus-visible:shadow-none focus-visible:outline-none focus-visible:after:outline-3 focus-visible:after:outline-offset-2 focus-visible:after:outline-focus';

/** Loading placeholder with a card's footprint. Pass how many to show. */
export function CardSkeleton({ count = 1, label = 'Loading' }: { count?: number; label?: string }) {
  return (
    <div role="status" className="contents">
      <span className="sr-only">{label}</span>
      {Array.from({ length: count }, (_, i) => (
        <div key={i} aria-hidden="true" className={cx(CARD, 'grid content-start gap-3')}>
          <div className="h-6 w-2/3 rounded-sm bg-tint" />
          <div className="h-4 rounded-sm bg-tint" />
          <div className="h-4 w-4/5 rounded-sm bg-tint" />
        </div>
      ))}
    </div>
  );
}
