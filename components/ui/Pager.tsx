import { ButtonLink } from './Button';

type PagerProps = { page: number; pages: number; href: (page: number) => string; label: string };

/** Previous and next links under a long list. Nothing when it fits on one page. */
export function Pager({ page, pages, href, label }: PagerProps) {
  if (pages <= 1) return null;
  return (
    <nav aria-label={label} className="flex flex-wrap items-center gap-3">
      {page > 1 && <ButtonLink variant="secondary" href={href(page - 1)}>Previous</ButtonLink>}
      <p className="text-ink-muted">Page {page} of {pages}</p>
      {page < pages && <ButtonLink variant="secondary" href={href(page + 1)}>Next</ButtonLink>}
    </nav>
  );
}
