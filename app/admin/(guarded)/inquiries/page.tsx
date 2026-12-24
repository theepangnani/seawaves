import Form from 'next/form';
import { Suspense } from 'react';
import { LoadError } from '@/components/admin/LoadError';
import { Badge } from '@/components/ui/Badge';
import { Button, ButtonLink } from '@/components/ui/Button';
import { Card, CardSkeleton } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { Field } from '@/components/ui/Field';
import { PageHeader } from '@/components/ui/PageHeader';
import { Pager } from '@/components/ui/Pager';
import { Section } from '@/components/ui/Section';
import { Select } from '@/components/ui/Select';
import { formatDateTime, plural } from '@/lib/admin/format';
import { listInquiries } from '@/lib/admin/inquiries';
import { load } from '@/lib/admin/load';
import { adminNames } from '@/lib/admin/people';
import { pageNumber } from '@/lib/admin/shared';
import { adminTitle } from '@/lib/admin/title';
import { requireAdmin } from '@/lib/auth/requireAdmin';
import { MarkContacted } from './MarkContacted';

export const generateMetadata = adminTitle('Inquiries');

export default async function InquiriesPage({ searchParams }: PageProps<'/admin/inquiries'>) {
  const { userId } = await requireAdmin();
  const query = await searchParams;
  const contacted = query.show === 'contacted';
  const page = pageNumber(query.page);
  return (
    <>
      <PageHeader title="Inquiries" intro="Questions sent from the website. Call back, then mark the inquiry contacted." />
      <Section>
        <Form action="/admin/inquiries" className="flex flex-col gap-4 sm:flex-row sm:items-end">
          <Field label="Inquiries" key={String(contacted)}>
            <Select name="show" defaultValue={contacted ? 'contacted' : 'waiting'}>
              <option value="waiting">Waiting for a call</option>
              <option value="contacted">Contacted</option>
            </Select>
          </Field>
          <Button type="submit" variant="secondary" className="sm:mb-1">Show</Button>
        </Form>
        <Suspense key={`${contacted}-${page}`} fallback={<div className="grid gap-4"><CardSkeleton count={3} label="Loading inquiries" /></div>}>
          <Inquiries contacted={contacted} page={page} userId={userId} />
        </Suspense>
      </Section>
    </>
  );
}

async function Inquiries({ contacted, page, userId }: { contacted: boolean; page: number; userId: string }) {
  const loaded = await load('inquiries', async () => {
    const list = await listInquiries({ contacted, page });
    return { list, nameOf: await adminNames(list.items.map((item) => item.contactedBy), userId) };
  });
  if (!loaded) return <LoadError what="the inquiries" />;
  const { list, nameOf } = loaded.data;

  if (list.items.length === 0) {
    return contacted ? (
      <EmptyState title="Nobody has been marked contacted yet" action={<ButtonLink variant="secondary" href="/admin/inquiries">See who is waiting</ButtonLink>}>
        After a call, use Mark contacted on the inquiry.
      </EmptyState>
    ) : (
      <EmptyState title="Nobody is waiting for a call">New questions from the Contact page appear here.</EmptyState>
    );
  }

  return (
    <>
      <p role="status">
        <strong>{plural(list.total, 'inquiry', 'inquiries')}</strong> {contacted ? 'contacted, latest first' : 'waiting, longest wait first'}
      </p>
      <ul className="grid gap-4">
        {list.items.map((item) => (
          <li key={item.id}>
            <Card className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
              <div className="grid min-w-0 gap-2">
                <div className="flex flex-wrap items-center gap-3">
                  <h2 className="text-xl wrap-anywhere">{item.name}</h2>
                  <Badge tone="info">{item.ageGroup === 'Not sure' ? 'Age group not sure' : item.ageGroup}</Badge>
                  {item.notEmailed && <Badge tone="warning">Committee not emailed</Badge>}
                </div>
                <a href={`tel:${item.phone.replace(/[^\d+]/g, '')}`} className="inline-flex min-h-11 items-center justify-self-start text-lg font-semibold text-link underline hover:text-link-hover">{item.phone}</a>
                <p className="max-w-prose whitespace-pre-wrap wrap-anywhere">{item.question}</p>
                <p className="text-sm text-ink-muted">
                  Received {formatDateTime(item.createdAt)}
                  {item.contactedAt && <span className="block">Contacted {formatDateTime(item.contactedAt)} by {nameOf(item.contactedBy)}</span>}
                </p>
              </div>
              {!item.contactedAt && <MarkContacted id={item.id} name={item.name} />}
            </Card>
          </li>
        ))}
      </ul>
      <Pager
        page={list.page}
        pages={list.pages}
        label="Pages of inquiries"
        href={(target) => `/admin/inquiries?${new URLSearchParams({ show: contacted ? 'contacted' : 'waiting', page: String(target) })}`}
      />
    </>
  );
}
