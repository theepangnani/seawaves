import Link from 'next/link';
import { Suspense } from 'react';
import { StatusBadge } from '@/components/ui/Badge';
import { ButtonLink } from '@/components/ui/Button';
import { CardSkeleton } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { PageHeader } from '@/components/ui/PageHeader';
import { Section } from '@/components/ui/Section';
import { Table, Td, Th } from '@/components/ui/Table';
import { listPrograms, type AdminProgramSummary } from '@/lib/admin/programs';
import { adminTitle } from '@/lib/admin/title';
import { requireAdmin } from '@/lib/auth/requireAdmin';

export const generateMetadata = adminTitle('Programs');

// No loading.tsx here: it would send the page's 200 before requireAdmin() can answer 404.
// The Suspense below starts after the check.
export default async function ProgramsPage() {
  await requireAdmin();
  return (
    <>
      <PageHeader
        title="Programs"
        intro="Drafts and archived programs are hidden from the website."
        action={<ButtonLink href="/admin/programs/new">Create program</ButtonLink>}
      />
      <Section>
        <Suspense fallback={<div className="grid gap-4"><CardSkeleton count={3} label="Loading programs" /></div>}>
          <ProgramList />
        </Suspense>
      </Section>
    </>
  );
}

async function ProgramList() {
  const programs = await listPrograms();
  if (!programs) {
    return (
      <EmptyState tone="error" title="Programs could not be loaded" action={<ButtonLink href="/admin/programs" variant="secondary">Try again</ButtonLink>}>
        Your programs are safe. Check your connection, then try again.
      </EmptyState>
    );
  }
  if (programs.length === 0) {
    return (
      <EmptyState title="No programs yet" action={<ButtonLink href="/admin/programs/new" variant="secondary">Create program</ButtonLink>}>
        Create your first one. It stays a draft until you publish it.
      </EmptyState>
    );
  }
  return (
    <Table label="Programs">
      <thead>
        <tr>
          <Th>Program</Th>
          <Th className="hidden md:table-cell">Age group</Th>
          <Th className="hidden md:table-cell">Dates</Th>
          <Th className="hidden sm:table-cell">Enrolled</Th>
          <Th className="hidden sm:table-cell">Waitlist</Th>
          <Th>Status</Th>
        </tr>
      </thead>
      <tbody>
        {programs.map((program) => (
          <tr key={program.id}>
            <Td>
              <Link
                href={`/admin/programs/${program.id}/edit`}
                className="inline-block py-1 font-semibold text-link underline hover:text-link-hover"
              >
                {program.title}
              </Link>
              {/* The hidden columns, for phones. */}
              <span className="block text-sm text-ink-muted md:hidden">{program.ageGroup} · {dates(program)}</span>
              <span className="block text-sm text-ink-muted sm:hidden">{places(program)} enrolled, {program.waitlist} on waitlist</span>
            </Td>
            <Td className="hidden md:table-cell"><span className="block py-1">{program.ageGroup}</span></Td>
            <Td className="hidden md:table-cell"><span className="block py-1">{dates(program)}</span></Td>
            <Td className="hidden tabular-nums sm:table-cell"><span className="block py-1">{places(program)}</span></Td>
            <Td className="hidden tabular-nums sm:table-cell"><span className="block py-1">{program.waitlist}</span></Td>
            <Td><span className="block py-1"><StatusBadge status={program.status} /></span></Td>
          </tr>
        ))}
      </tbody>
    </Table>
  );
}

const places = ({ enrolled, capacity }: AdminProgramSummary) => (capacity ? `${enrolled} of ${capacity}` : String(enrolled));

const day = new Intl.DateTimeFormat('en-CA', { dateStyle: 'medium', timeZone: 'UTC' });
const dayAndMonth = new Intl.DateTimeFormat('en-CA', { month: 'short', day: 'numeric', timeZone: 'UTC' });

function dates({ startDate, endDate }: AdminProgramSummary): string {
  const [start, end] = [startDate && new Date(startDate), endDate && new Date(endDate)];
  if (start && end) {
    const sameYear = start.getUTCFullYear() === end.getUTCFullYear();
    return `${(sameYear ? dayAndMonth : day).format(start)} to ${day.format(end)}`;
  }
  if (start) return `Starts ${day.format(start)}`;
  if (end) return `Ends ${day.format(end)}`;
  return 'Dates not set';
}
