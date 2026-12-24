import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { EnrollForm } from '@/components/EnrollForm';
import { ButtonLink } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { Notice } from '@/components/ui/Notice';
import { PageHeader } from '@/components/ui/PageHeader';
import { Section } from '@/components/ui/Section';
import { parentEmailsEnabled } from '@/lib/email/notify';
import { getProgramBySlug } from '@/lib/public/programs';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Enroll your child' };

export default async function EnrollPage({ params }: { params: Promise<{ slug: string }> }) {
  const program = await getProgramBySlug((await params).slug);
  if (!program) notFound();

  if (program.enrollState === 'closed' || program.enrollState === 'deadline') {
    return (
      <>
        <PageHeader title={program.title} />
        <Section width="form">
          <EmptyState
            title="Enrollment closed — contact us"
            action={<ButtonLink href="/contact">Contact us</ButtonLink>}
          >
            <p>This program isn&apos;t taking enrollments. We can tell you what is coming next.</p>
          </EmptyState>
        </Section>
      </>
    );
  }

  const waitlist = program.enrollState === 'full';
  return (
    <>
      <PageHeader
        title={waitlist ? 'Join the waitlist' : 'Enroll your child'}
        intro={
          <>
            {[program.title, program.schedule].filter(Boolean).join(', ')}.
            Takes about 3 minutes, no account needed.
          </>
        }
      />
      <Section width="form">
        {waitlist && (
          <Notice>
            <p className="font-semibold">This program is full.</p>
            <p>Join the waitlist, and we&apos;ll contact you if a place opens.</p>
          </Notice>
        )}
        <EnrollForm slug={program.slug} waitlist={waitlist} emailsParent={parentEmailsEnabled()} />
      </Section>
    </>
  );
}
