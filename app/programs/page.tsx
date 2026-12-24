import type { Metadata } from 'next';
import { ProgramCard } from '@/components/ProgramCard';
import { ButtonLink } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { FilterLinks } from '@/components/ui/FilterLinks';
import { PageHeader } from '@/components/ui/PageHeader';
import { Section } from '@/components/ui/Section';
import { getOpenPrograms } from '@/lib/public/programs';

export const dynamic = 'force-dynamic';

const DESCRIPTION = 'Soccer programs for U9, U13 and U16 in Markham, Ontario. See dates, times and prices, and enroll online.';

export const metadata: Metadata = { title: 'Programs', description: DESCRIPTION };

const AGE_GROUPS = ['U9', 'U13', 'U16', 'Other'];

export default async function ProgramsPage({ searchParams }: PageProps<'/programs'>) {
  const { age } = await searchParams;
  const selected = AGE_GROUPS.find((group) => group === age);
  const programs = await getOpenPrograms();
  const shown = selected ? programs.filter((program) => program.ageGroup === selected) : programs;
  const groups = AGE_GROUPS.filter((group) => group === selected || programs.some((program) => program.ageGroup === group));

  return (
    <>
      <PageHeader title="Programs" intro="Pick a program to see the details and enroll. No account needed." />
      <Section>
        {programs.length > 0 && groups.length > 1 && (
          <FilterLinks
            label="Age group"
            options={[
              { label: 'All ages', href: '/programs', current: !selected },
              ...groups.map((group) => ({ label: group, href: `/programs?age=${group}`, current: group === selected })),
            ]}
          />
        )}
        {shown.length > 0 ? (
          <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {shown.map((program) => <li key={program.slug}><ProgramCard program={program} /></li>)}
          </ul>
        ) : (
          <EmptyState
            title={selected && programs.length > 0 ? `No open ${selected} programs right now` : 'No open programs right now'}
            action={<ButtonLink href="/contact">Contact us</ButtonLink>}
          >
            Tell us your child&apos;s age group and we&apos;ll let you know what is coming.
          </EmptyState>
        )}
      </Section>
    </>
  );
}
