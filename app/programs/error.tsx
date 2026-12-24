'use client';

import { Button, ButtonLink } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { PageHeader } from '@/components/ui/PageHeader';
import { Section } from '@/components/ui/Section';

/** Never shows the error itself. Its digest is in the server log. */
export default function ProgramsError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <>
      <PageHeader title="Programs" />
      <Section>
        <EmptyState
          tone="error"
          title="This page did not load"
          action={
            <div className="flex flex-wrap justify-center gap-3">
              <Button onClick={retry}>Try again</Button>
              <ButtonLink href="/contact" variant="secondary">Contact us</ButtonLink>
            </div>
          }
        >
          The problem is on our side. Try again in a minute, or contact us and we&apos;ll help you enroll.
        </EmptyState>
      </Section>
    </>
  );
}
