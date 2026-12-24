import { Suspense } from 'react';
import { LoadError } from '@/components/admin/LoadError';
import { CardSkeleton } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { PageHeader } from '@/components/ui/PageHeader';
import { Pager } from '@/components/ui/Pager';
import { Section } from '@/components/ui/Section';
import { Table, Td, Th } from '@/components/ui/Table';
import { listAudit } from '@/lib/admin/auditLog';
import { listPrograms } from '@/lib/admin/enrollments';
import { formatDateTime } from '@/lib/admin/format';
import { load } from '@/lib/admin/load';
import { adminNames } from '@/lib/admin/people';
import { pageNumber } from '@/lib/admin/shared';
import { adminTitle } from '@/lib/admin/title';
import { requireAdmin } from '@/lib/auth/requireAdmin';
import { describeAudit } from './describe';

export const generateMetadata = adminTitle('Audit log');

export default async function AuditPage({ searchParams }: PageProps<'/admin/audit'>) {
  const { userId } = await requireAdmin();
  const page = pageNumber((await searchParams).page);
  return (
    <>
      <PageHeader title="Audit log" intro="Who changed what, latest first. Nobody can edit or delete entries here." />
      <Section>
        <Suspense key={page} fallback={<div className="grid gap-4"><CardSkeleton count={3} label="Loading the audit log" /></div>}>
          <AuditLog page={page} userId={userId} />
        </Suspense>
      </Section>
    </>
  );
}

async function AuditLog({ page, userId }: { page: number; userId: string }) {
  const loaded = await load('the audit log', async () => {
    const [log, programs] = await Promise.all([listAudit(page), listPrograms()]);
    return {
      log,
      nameOf: await adminNames(log.items.map((entry) => entry.actor), userId),
      targets: new Map(programs.map(({ id, name }) => [`programs/${id}`, name])),
    };
  });
  if (!loaded) return <LoadError what="the audit log" />;
  const { log, nameOf, targets } = loaded.data;
  if (log.items.length === 0) {
    return <EmptyState title="Nothing recorded yet">Exports, status changes and privacy switches appear here.</EmptyState>;
  }

  return (
    <>
      <Table label="Audit log">
        <thead>
          <tr>
            <Th>What</Th>
            <Th className="hidden sm:table-cell">Who</Th>
            <Th className="hidden sm:table-cell">When</Th>
          </tr>
        </thead>
        <tbody>
          {log.items.map((entry) => {
            const { title, changes } = describeAudit(entry);
            const who = nameOf(entry.actor);
            const when = formatDateTime(entry.at);
            const target = entry.target && entry.target !== 'site_settings' ? targets.get(entry.target) ?? entry.target : null;
            return (
              <tr key={entry.id}>
                <Td>
                  <span className="font-semibold text-heading">{title}</span>
                  {changes.map((change) => <span key={change} className="block">{change}</span>)}
                  {target && <span className="block text-sm text-ink-muted">{target}</span>}
                  <span className="block text-sm text-ink-muted sm:hidden">{who}, {when}</span>
                </Td>
                <Td className="hidden sm:table-cell">{who}</Td>
                <Td className="hidden whitespace-nowrap sm:table-cell">{when}</Td>
              </tr>
            );
          })}
        </tbody>
      </Table>
      <Pager page={log.page} pages={log.pages} href={(target) => `/admin/audit?page=${target}`} label="Pages of the audit log" />
    </>
  );
}
