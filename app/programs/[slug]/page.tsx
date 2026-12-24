import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { cache, type ReactNode } from 'react';
import { AgeBand, EnrollBadge } from '@/components/ProgramCard';
import { ShareButton } from '@/components/ShareButton';
import { ButtonLink } from '@/components/ui/Button';
import { PageHeader } from '@/components/ui/PageHeader';
import { Section } from '@/components/ui/Section';
import { excerpt } from '@/lib/public/markdown';
import { getProgramBySlug, type PublicProgram } from '@/lib/public/programs';
import { siteUrl } from '@/lib/siteUrl';

export const dynamic = 'force-dynamic';

// Lasts for one request only: the tags and the page are built from the same object.
const loadProgram = cache(getProgramBySlug);

export async function generateMetadata({ params }: PageProps<'/programs/[slug]'>): Promise<Metadata> {
  const program = await loadProgram((await params).slug);
  if (!program) notFound();

  const { title } = program;
  const description = excerpt(program.descriptionText, 160) || `${title} at Seawaves Academy in Markham, Ontario.`;
  const image = { url: program.coverUrl ?? siteUrl('/og-default.jpg'), width: 1200, height: 630, alt: title };
  return {
    title,
    description,
    openGraph: { type: 'website', siteName: 'Seawaves Academy', title, description, url: siteUrl(`/programs/${program.slug}`), images: [image] },
    twitter: { card: 'summary_large_image', title, description, images: [image] },
  };
}

/** What a parent can do now, said once in the header. */
function enrollmentOf({ slug, enrollState, enrollBy }: PublicProgram): { note?: string; action: ReactNode } {
  const enroll = (label: string) => <ButtonLink href={`/programs/${slug}/enroll`} className="w-full sm:w-auto">{label}</ButtonLink>;
  const contact = <ButtonLink href="/contact" variant="secondary" className="w-full sm:w-auto">Contact us</ButtonLink>;
  switch (enrollState) {
    case 'open':
      return { action: enroll('Enroll now') };
    case 'full':
      return { note: 'This program is full. Join the waitlist and we\'ll contact you if a place opens.', action: enroll('Join waitlist') };
    case 'deadline':
      return { note: `Enrollment closed on ${enrollBy}. Contact us about what is next.`, action: contact };
    case 'closed':
      return { note: 'Enrollment closed. Contact us about what is next.', action: contact };
  }
}

function whoOf({ ageGroup, birthYears }: PublicProgram): string | undefined {
  if (ageGroup === 'Other') return birthYears;
  return birthYears ? `${ageGroup}, ${birthYears.replace('Born', 'born')}` : ageGroup;
}

const PROSE =
  'grid max-w-prose gap-4 text-lg [&_a]:text-link [&_a]:underline [&_h3]:text-xl [&_h4]:text-lg [&_ol]:list-decimal [&_ol]:pl-5 [&_strong]:font-bold [&_ul]:list-disc [&_ul]:pl-5';

export default async function ProgramPage({ params }: PageProps<'/programs/[slug]'>) {
  const program = await loadProgram((await params).slug);
  if (!program) notFound();

  const { note, action } = enrollmentOf(program);
  const canEnroll = program.enrollState === 'open' || program.enrollState === 'full';
  const facts = [
    ['Who', whoOf(program)],
    ['Season', program.season],
    ['Dates', program.dates],
    ['When', program.schedule],
    ['Where', program.location],
    ['Price', program.priceText],
    ['Enroll by', canEnroll ? program.enrollBy : undefined],
    ['Coaches', program.coaches?.join(', ')],
  ].filter((fact): fact is [string, string] => Boolean(fact[1]));

  return (
    <>
      <PageHeader title={program.title} status={<EnrollBadge state={program.enrollState} />} intro={note} action={action} />
      <Section>
        <div className="grid gap-8 lg:grid-cols-2 lg:gap-12">
          <div className="grid content-start gap-6">
            {program.coverUrl ? (
              <Image
                src={program.coverUrl}
                alt=""
                width={1200}
                height={630}
                preload
                sizes="(min-width: 64rem) 33rem, 100vw"
                className="aspect-2/1 w-full rounded-lg object-cover"
              />
            ) : (
              <AgeBand ageGroup={program.ageGroup} className="hidden h-24 rounded-lg lg:flex" />
            )}
            {/* Safe HTML: lib/public/markdown.ts escapes raw HTML and drops script links. */}
            {program.descriptionHtml && <div className={PROSE} dangerouslySetInnerHTML={{ __html: program.descriptionHtml }} />}
          </div>
          <div className="grid content-start gap-6">
            <h2 className="sr-only">Details</h2>
            <dl className="border-t border-line">
              {facts.map(([label, value]) => (
                <div key={label} className="grid grid-cols-3 gap-4 border-b border-line py-3">
                  <dt className="text-ink-muted">{label}</dt>
                  <dd className="col-span-2 font-semibold">{value}</dd>
                </div>
              ))}
            </dl>
            <div><ShareButton title={program.title} url={siteUrl(`/programs/${program.slug}`)} /></div>
            {canEnroll && (
              <p className="text-ink-muted">
                Questions? <Link href="/contact" className="text-link underline hover:text-link-hover">Contact us</Link> and we&apos;ll get back to you within 24 hours.
              </p>
            )}
          </div>
        </div>
      </Section>
    </>
  );
}
