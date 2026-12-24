import type { ReactNode } from 'react';
import { ButtonLink } from './Button';
import { Prose } from './Prose';

type CtaBandProps = {
  title: string;
  children: ReactNode;
  href: string;
  action: string;
  /** `secondary` when the page already has its primary action higher up. */
  variant?: 'primary' | 'secondary';
};

/** Last band of a public page: one next step, right above the footer. */
export function CtaBand({ title, children, href, action, variant }: CtaBandProps) {
  return (
    // Navy outline for the secondary button: the usual slate is too faint on sky blue.
    <section className="bg-accent [--color-line-control:var(--color-navy)]">
      <div className="mx-auto flex max-w-page flex-wrap items-center justify-between gap-6 px-4 py-10 sm:px-6 sm:py-12">
        <div className="grid max-w-prose gap-2">
          <h2 className="text-2xl sm:text-3xl">{title}</h2>
          <Prose className="text-lg">{children}</Prose>
        </div>
        <ButtonLink href={href} variant={variant}>{action}</ButtonLink>
      </div>
    </section>
  );
}
