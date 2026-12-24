import type { Metadata } from 'next';
import { PublicShell } from '@/components/PublicShell';
import { ButtonLink } from '@/components/ui/Button';
import { PageHeader } from '@/components/ui/PageHeader';
import { Section } from '@/components/ui/Section';

export const metadata: Metadata = { title: 'Page not found' };

export default function NotFound() {
  return (
    <PublicShell>
      <PageHeader title="Page not found" intro="This page has moved or never existed." />
      <Section>
        <div className="flex flex-wrap gap-3">
          <ButtonLink href="/programs">See programs</ButtonLink>
          <ButtonLink href="/contact" variant="secondary">Contact us</ButtonLink>
        </div>
      </Section>
    </PublicShell>
  );
}
