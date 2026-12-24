import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ButtonLink } from '@/components/ui/Button';
import { Notice } from '@/components/ui/Notice';
import { PageHeader } from '@/components/ui/PageHeader';
import { Section } from '@/components/ui/Section';
import { parentEmailsEnabled } from '@/lib/email/notify';
import { getProgramBySlug } from '@/lib/public/programs';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Enrollment received', robots: { index: false } };

type Props = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

/** Anyone can open this address, so it says nothing about who enrolled. */
export default async function EnrollDonePage({ params, searchParams }: Props) {
  const { status, age } = await searchParams;
  if ((status !== 'enrolled' && status !== 'waitlist') || (age !== undefined && age !== '1')) notFound();
  const program = await getProgramBySlug((await params).slug);
  if (!program) notFound();

  const waitlist = status === 'waitlist';
  const checkAge = age === '1';
  return (
    <>
      <PageHeader
        title={waitlist ? 'Your child is on the waitlist' : checkAge ? 'We have your enrollment' : 'Your child is enrolled'}
        intro={program.title}
      />
      <Section width="form">
        {checkAge && (
          <Notice tone="warning">
            <p className="font-semibold">Your child&apos;s birth year is outside this program&apos;s range.</p>
            <p>We&apos;ll check it and contact you. You don&apos;t need to do anything now.</p>
          </Notice>
        )}
        <div className="grid gap-2">
          <h2 className="text-2xl">What happens next</h2>
          <p>
            {waitlist
              ? 'The program is full right now. We’ll contact you if a place opens.'
              : checkAge ? 'Once we’ve checked, we’ll contact you about next steps.' : 'We’ll contact you about next steps.'}
          </p>
          {parentEmailsEnabled() && (
            <p>Your confirmation email should arrive in a few minutes. If it doesn&apos;t, check your spam folder or contact us.</p>
          )}
        </div>
        <div className="grid gap-3">
          <ButtonLink href="/programs">See programs</ButtonLink>
          <ButtonLink href={`/programs/${program.slug}/enroll`} variant="secondary">Enroll another child</ButtonLink>
        </div>
      </Section>
    </>
  );
}
