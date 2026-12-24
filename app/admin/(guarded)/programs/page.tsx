import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';
import { StatusBadge } from '@/components/ui/Badge';
import { ButtonLink } from '@/components/ui/Button';
import { CardSkeleton } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { PageHeader } from '@/components/ui/PageHeader';
import { Section } from '@/components/ui/Section';
import { listPrograms, type AdminProgramSummary } from '@/lib/admin/programs';
import { requireAdmin } from '@/lib/auth/requireAdmin';

export async function generateMetadata(): Promise<Metadata> {
  await requireAdmin();
  return { title: 'Programs' };
}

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
    <div className="overflow-hidden rounded-lg border border-line">
      <table className="w-full text-left">
        <caption className="sr-only">All programs</caption>
        <thead className="bg-tint text-sm text-heading">
          <tr>
            <th scope="col" className="px-4 py-3">Program</th>
            <th scope="col" className="hidden px-4 py-3 md:table-cell">Age group</th>
            <th scope="col" className="hidden px-4 py-3 md:table-cell">Dates</th>
            <th scope="col" className="hidden px-4 py-3 sm:table-cell">Enrolled</th>
            <th scope="col" className="hidden px-4 py-3 sm:table-cell">Waitlist</th>
            <th scope="col" className="px-4 py-3">Status</th>
          </tr>
        </thead>
        <tbody>
          {programs.map((program) => (
            <tr key={program.id} className="border-t border-line align-top">
              <th scope="row" className="px-4 py-2 font-normal">
                <Link
                  href={`/admin/programs/${program.id}/edit`}
                  className="flex min-h-11 items-center font-semibold break-words text-link underline hover:text-link-hover"
                >
                  {program.title}
                </Link>
                {/* The hidden columns, for phones. */}
                <span className="block pb-1 text-sm text-ink-muted md:hidden">{program.ageGroup} · {dates(program)}</span>
                <span className="block pb-1 text-sm text-ink-muted sm:hidden">{places(program)} enrolled, {program.waitlist} on waitlist</span>
              </th>
              <td className="hidden px-4 py-4 md:table-cell">{program.ageGroup}</td>
              <td className="hidden px-4 py-4 md:table-cell">{dates(program)}</td>
              <td className="hidden px-4 py-4 tabular-nums sm:table-cell">{places(program)}</td>
              <td className="hidden px-4 py-4 tabular-nums sm:table-cell">{program.waitlist}</td>
              <td className="px-4 py-4"><StatusBadge status={program.status} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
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
