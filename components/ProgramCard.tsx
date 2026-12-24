import Image from 'next/image';
import Link from 'next/link';
import { cx } from '@/lib/cx';
import type { EnrollState, PublicProgram } from '@/lib/public/programs';
import { Badge, StatusBadge } from './ui/Badge';
import { Card, CARD_LINK } from './ui/Card';

/** One word per enrollment state, the same on the card and on the program page. */
export function EnrollBadge({ state }: { state: EnrollState }) {
  if (state === 'full') return <Badge tone="warning">Full</Badge>;
  if (state === 'deadline') return <Badge tone="info">Deadline passed</Badge>;
  return <StatusBadge status={state} />;
}

const BANDS: Record<string, string> = {
  U9: 'bg-accent text-navy-deep',
  U13: 'bg-navy text-page',
  U16: 'bg-accent-soft text-navy-deep',
};

const NEXT_STEP: Record<EnrollState, string> = {
  open: 'View and enroll',
  full: 'View and join waitlist',
  closed: 'View program',
  deadline: 'View program',
};

/** Stands in for a missing cover: the age group in its own colour, or the crest. Decorative. */
export function AgeBand({ ageGroup, className }: { ageGroup: string; className?: string }) {
  return (
    <div aria-hidden="true" className={cx('flex items-center px-6 font-display text-5xl font-heavy', BANDS[ageGroup] ?? 'bg-tint text-heading', className)}>
      {ageGroup === 'Other' ? <Image src="/logo.png" alt="" width={80} height={80} className="h-20 w-auto" /> : ageGroup}
    </div>
  );
}

/** For the program list and Home. The whole card links to the program page. */
export function ProgramCard({ program, headingLevel = 2 }: { program: PublicProgram; headingLevel?: 2 | 3 }) {
  const Heading = `h${headingLevel}` as const;
  return (
    <Card interactive className="flex h-full flex-col gap-3 overflow-hidden">
      <div className="relative -mx-6 -mt-6 mb-1">
        {program.coverUrl ? (
          <Image
            src={program.coverUrl}
            alt=""
            width={1200}
            height={630}
            sizes="(min-width: 64rem) 22rem, (min-width: 40rem) 50vw, 100vw"
            className="aspect-5/2 w-full object-cover"
          />
        ) : (
          <AgeBand ageGroup={program.ageGroup} className="h-24 sm:aspect-5/2 sm:h-auto" />
        )}
      </div>
      <div><EnrollBadge state={program.enrollState} /></div>
      <Heading className="text-xl">
        <Link href={`/programs/${program.slug}`} className={CARD_LINK}>{program.title}</Link>
      </Heading>
      <ul className="grid gap-1 text-ink-muted">
        {[program.birthYears, program.dates ?? program.season, program.schedule, program.location]
          .filter((fact) => fact !== undefined)
          .map((fact) => <li key={fact}>{fact}</li>)}
      </ul>
      <p aria-hidden="true" className="mt-auto pt-2 font-bold text-link">{NEXT_STEP[program.enrollState]}</p>
    </Card>
  );
}
