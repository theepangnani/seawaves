'use client';

import Image from 'next/image';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { cx } from '@/lib/cx';
import { Icon } from './icons';

export type NavLink = { href: string; label: string };

type NavBarProps = {
  /** Accessible name of the navigation landmark. */
  label: string;
  /** First link is the area's home; the crest also points to it. */
  links: readonly NavLink[];
  brand: ReactNode;
  /** e.g. the admin sign-out form. Sits after the links. */
  end?: ReactNode;
};

/** Shared by Nav and AdminNav. Below `lg` the links fold behind one Menu button. */
export function NavBar({ label, links, brand, end }: NavBarProps) {
  const pathname = usePathname();
  const [openOn, setOpenOn] = useState<string | null>(null);
  const linksId = useId();
  const toggle = useRef<HTMLButtonElement>(null);
  const home = links[0].href;
  // Open state is tied to the page it was opened on, so navigating closes it.
  const open = openOn !== null && openOn === pathname;

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      setOpenOn(null);
      toggle.current?.focus();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);

  const isCurrent = (href: string) => (href === home ? pathname === href : pathname === href || pathname.startsWith(`${href}/`));

  return (
    <header data-surface="navy" className="bg-navy">
      <div className="mx-auto flex max-w-page flex-wrap items-center justify-between gap-x-4 px-4 py-3 sm:px-6">
        <Link href={home} className="flex min-w-0 flex-1 items-center gap-3 rounded-sm font-display text-lg font-heavy text-heading no-underline sm:text-xl lg:flex-none">
          <Image src="/logo.png" alt="" width={56} height={56} loading="eager" />
          <span>{brand}</span>
        </Link>
        <button
          ref={toggle}
          type="button"
          aria-expanded={open}
          aria-controls={linksId}
          onClick={() => setOpenOn(open ? null : pathname)}
          className="flex min-h-11 items-center gap-2 rounded-md border-2 border-line-control px-3 font-bold text-heading transition-swell hover:bg-tint-soft lg:hidden"
        >
          <Icon name={open ? 'close' : 'menu'} /> Menu
        </button>
        <nav
          id={linksId}
          aria-label={label}
          className={cx('w-full items-center gap-2 pt-3 lg:flex lg:w-auto lg:pt-0', !open && 'hidden')}
        >
          <ul className="grid lg:flex">
            {links.map(({ href, label: text }) => {
              const current = isCurrent(href);
              return (
                <li key={href} className="border-t border-line lg:border-0">
                  <Link
                    href={href}
                    aria-current={current ? 'page' : undefined}
                    className={cx(
                      'flex min-h-11 items-center rounded-sm px-3 font-semibold text-ink decoration-accent decoration-4 underline-offset-8 transition-swell hover:bg-tint-soft',
                      current ? 'underline' : 'no-underline',
                    )}
                  >
                    {text}
                  </Link>
                </li>
              );
            })}
          </ul>
          {end}
        </nav>
      </div>
    </header>
  );
}
