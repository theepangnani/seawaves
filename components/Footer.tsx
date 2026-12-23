import Link from 'next/link';

export function Footer() {
  return (
    <footer data-surface="navy" className="mt-auto bg-navy">
      <div className="mx-auto flex max-w-page flex-wrap items-center justify-between gap-x-6 gap-y-2 px-4 py-8 sm:px-6">
        <div>
          {/* PLACEHOLDER: registered legal name, pending from the club (design §8). */}
          <p className="font-semibold">Seawaves Academy</p>
          <p className="text-ink-muted">Est. 2023 · Markham, ON</p>
        </div>
        <Link href="/privacy" className="flex min-h-11 items-center text-link underline hover:text-link-hover">
          Privacy
        </Link>
      </div>
    </footer>
  );
}
