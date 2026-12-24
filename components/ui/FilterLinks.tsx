import Link from 'next/link';
import { cx } from '@/lib/cx';

type FilterLinksProps = {
  /** Names the group for screen readers, e.g. "Age group". */
  label: string;
  options: { label: string; href: string; current: boolean }[];
};

/** A row of filters that are links, so a filtered list can be shared and works without JavaScript. */
export function FilterLinks({ label, options }: FilterLinksProps) {
  return (
    <nav aria-label={label}>
      <ul className="flex flex-wrap gap-2">
        {options.map((option) => (
          <li key={option.href}>
            <Link
              href={option.href}
              scroll={false}
              aria-current={option.current ? 'true' : undefined}
              className={cx(
                'inline-flex min-h-11 items-center rounded-full border-2 px-5 font-bold no-underline transition-swell',
                option.current ? 'border-action bg-action text-on-action' : 'border-line-control text-heading hover:border-heading hover:bg-tint-soft',
              )}
            >
              {option.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
