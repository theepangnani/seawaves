import Form from 'next/form';
import Link from 'next/link';
import { Suspense } from 'react';
import { LoadError } from '@/components/admin/LoadError';
import { Badge, StatusBadge } from '@/components/ui/Badge';
import { Button, ButtonLink } from '@/components/ui/Button';
import { CardSkeleton } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { Field } from '@/components/ui/Field';
import { PageHeader } from '@/components/ui/PageHeader';
import { Pager } from '@/components/ui/Pager';
import { Section } from '@/components/ui/Section';
import { Select } from '@/components/ui/Select';
import { Table, Td, Th } from '@/components/ui/Table';
import { getPlaces, listEnrollments, listPrograms } from '@/lib/admin/enrollments';
import { formatDate, plural } from '@/lib/admin/format';
import { load } from '@/lib/admin/load';
import { ENROLLMENT_STATUSES, isEnrollmentStatus, isUuid, pageNumber, placesText, STATUS_LABELS, type EnrollmentStatus } from '@/lib/admin/shared';
import { adminTitle } from '@/lib/admin/title';
import { requireAdmin } from '@/lib/auth/requireAdmin';

export const generateMetadata = adminTitle('Enrollments');

type Filter = { program?: string; status?: EnrollmentStatus; page: number };

export default async function EnrollmentsPage({ searchParams }: PageProps<'/admin/enrollments'>) {
  await requireAdmin();
  const query = await searchParams;
  const filter: Filter = {
    program: isUuid(query.program) ? query.program : undefined,
    status: isEnrollmentStatus(query.status) ? query.status : undefined,
    page: pageNumber(query.page),
  };
  return (
    <>
      <PageHeader title="Enrollments" intro="Everyone who enrolled or joined a waitlist. Open a name to see details or change its status." />
      <Section>
        <Suspense key={JSON.stringify(filter)} fallback={<div className="grid gap-4"><CardSkeleton count={3} label="Loading enrollments" /></div>}>
          <Enrollments filter={filter} />
        </Suspense>
      </Section>
    </>
  );
}

async function Enrollments({ filter }: { filter: Filter }) {
  const { program, status } = filter;
  const loaded = await load('enrollments', () =>
    Promise.all([listPrograms(), listEnrollments(filter), program ? getPlaces(program) : null]));
  if (!loaded) return <LoadError what="the enrollments" />;
  const [programs, list, places] = loaded.data;

  const href = (target: number) =>
    `/admin/enrollments?${new URLSearchParams({ ...(program && { program }), ...(status && { status }), page: String(target) })}`;

  return (
    <>
      <Form action="/admin/enrollments" className="flex flex-col gap-4 sm:flex-row sm:items-end">
        <Field label="Program" className="min-w-0 sm:w-1/2">
          <Select name="program" defaultValue={program ?? ''} required={false}>
            <option value="">All programs</option>
            {programs.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
          </Select>
        </Field>
        <Field label="Status">
          <Select name="status" defaultValue={status ?? ''} required={false}>
            <option value="">All statuses</option>
            {ENROLLMENT_STATUSES.map((value) => <option key={value} value={value}>{STATUS_LABELS[value]}</option>)}
          </Select>
        </Field>
        <Button type="submit" variant={program ? 'secondary' : 'primary'} className="sm:mb-1">Show</Button>
      </Form>

      <div className="flex flex-wrap items-center justify-between gap-4">
        <p role="status">
          <strong>{plural(list.total, 'enrollment')}</strong>
          {places && <> · Places filled: {placesText(places)}</>}
        </p>
        {program ? (
          // A form, not a link: links are prefetched, and every request for this file is an export in the audit log.
          <form action="/api/admin/enrollments.csv">
            <input type="hidden" name="program" value={program} />
            <Button type="submit" aria-describedby="export-note">Export CSV</Button>
            <p id="export-note" className="pt-1 text-sm text-ink-muted">Without cancelled enrollments</p>
          </form>
        ) : (
          <p className="text-ink-muted">To export a list, choose a program first.</p>
        )}
      </div>

      {list.items.length === 0 ? (
        program || status ? (
          <EmptyState title="No enrollments match" action={<ButtonLink variant="secondary" href="/admin/enrollments">Show all enrollments</ButtonLink>}>
            Choose another program or status.
          </EmptyState>
        ) : (
          <EmptyState title="No enrollments yet" action={<ButtonLink variant="secondary" href="/admin/programs">See programs</ButtonLink>}>
            They appear here as soon as a parent enrolls a child in an open program.
          </EmptyState>
        )
      ) : (
        <Table label="Enrollments">
          <thead>
            <tr>
              <Th>Child</Th>
              <Th className="hidden sm:table-cell">Program</Th>
              <Th className="hidden sm:table-cell">Received</Th>
              <Th>Status</Th>
            </tr>
          </thead>
          <tbody>
            {list.items.map((item) => (
              <tr key={item.id}>
                <Td>
                  <Link href={`/admin/enrollments/${item.id}`} className="inline-flex min-h-6 items-center font-semibold text-link underline hover:text-link-hover">{item.child}</Link>
                  <span className="block text-sm text-ink-muted sm:hidden">{item.program}, {formatDate(item.createdAt)}</span>
                </Td>
                <Td className="hidden sm:table-cell">{item.program}</Td>
                <Td className="hidden whitespace-nowrap sm:table-cell">{formatDate(item.createdAt)}</Td>
                <Td>
                  <span className="flex flex-wrap gap-2">
                    <StatusBadge status={item.status} />
                    {item.checkAge && <StatusBadge status="flagged" />}
                    {item.notEmailed && <Badge tone="warning">Committee not emailed</Badge>}
                  </span>
                </Td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
      <Pager page={list.page} pages={list.pages} href={href} label="Pages of enrollments" />
    </>
  );
}
