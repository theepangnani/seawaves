'use client';

import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { PageHeader } from '@/components/ui/PageHeader';
import { Section } from '@/components/ui/Section';

export default function ProgramsError({ retry }: { retry: () => void }) {
  return (
    <>
      <PageHeader title="Programs" />
      <Section>
        <EmptyState tone="error" title="This page could not be loaded" action={<Button variant="secondary" onClick={retry}>Try again</Button>}>
          Your programs are safe. Check your connection, then try again.
        </EmptyState>
      </Section>
    </>
  );
}
