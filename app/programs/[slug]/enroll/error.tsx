'use client';

import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { PageHeader } from '@/components/ui/PageHeader';
import { Section } from '@/components/ui/Section';

export default function EnrollError({ retry }: { retry: () => void }) {
  return (
    <>
      <PageHeader title="Enrollment" />
      <Section width="form">
        <EmptyState tone="error" title="We couldn't load this page" action={<Button onClick={retry}>Try again</Button>}>
          <p>Wait a minute, then try again. If it keeps happening, contact us.</p>
        </EmptyState>
      </Section>
    </>
  );
}
