import { cx } from '@/lib/cx';

/** The waterline: a crest filled with the current text colour, sitting on the edge below it. Decorative. */
export function WaveEdge({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 1200 60"
      preserveAspectRatio="none"
      fill="currentColor"
      className={cx('-mb-px block h-6 w-full sm:h-10', className)}
    >
      <path d="M0 34C70 6 150 2 214 24c44 15 66 24 106 18C400 30 452 4 540 6c78 2 112 38 190 38 86 0 124-36 216-38 92-2 158 46 254 26v28H0z" />
    </svg>
  );
}
