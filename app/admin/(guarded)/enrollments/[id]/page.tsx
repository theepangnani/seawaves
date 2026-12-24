import Link from 'next/link';
import { notFound } from 'next/navigation';
import type { ReactNode } from 'react';
import { LoadError } from '@/components/admin/LoadError';
import { StatusBadge } from '@/components/ui/Badge';
import { PageHeader } from '@/components/ui/PageHeader';
import { Section } from '@/components/ui/Section';
import { getEnrollment, getPlaces } from '@/lib/admin/enrollments';
import { formatCalendarDate, formatDateTime } from '@/lib/admin/format';
import { load } from '@/lib/admin/load';
import { isUuid } from '@/lib/admin/shared';
import { adminTitle } from '@/lib/admin/title';
import { requireAdmin } from '@/lib/auth/requireAdmin';
import { DeleteEnrollment } from './DeleteEnrollment';
import { MedicalNotes } from './MedicalNotes';
import { StatusForm } from './StatusForm';

// Never the child's name: titles end up in browser history.
export const generateMetadata = adminTitle('Enrollment details');

export default async function EnrollmentPage({ params }: PageProps<'/admin/enrollments/[id]'>) {
  await requireAdmin();
  const { id } = await params;
  if (!isUuid(id)) notFound();

  const loaded = await load('one enrollment', async () => {
    const enrollment = await getEnrollment(id);
    return enrollment && { ...enrollment, places: await getPlaces(enrollment.program.id) };
  });
  if (!loaded) {
    return (
      <>
        <PageHeader title="Enrollment details" />
        <Section><LoadError what="this enrollment" /></Section>
      </>
    );
  }
  const enrollment = loaded.data;
  if (!enrollment) notFound();

  return (
    <>
      <PageHeader title={enrollment.child} intro={enrollment.program.name} status={<StatusBadge status={enrollment.status} />} />
      <Section>
        <p><Link href="/admin/enrollments" className="inline-flex min-h-11 items-center text-link underline hover:text-link-hover">All enrollments</Link></p>
        <div className="grid items-start gap-10 lg:grid-cols-2">
          <StatusForm key={enrollment.status} id={enrollment.id} status={enrollment.status} places={enrollment.places} ageFlag={enrollment.ageFlag} />
          <div className="grid gap-10">
            <Group title="Child">
              <Detail term="Name">{enrollment.child}</Detail>
              <Detail term="Date of birth">
                {formatCalendarDate(enrollment.childDob)}
                {enrollment.ageFlag && <strong className="block text-danger">Outside this program&apos;s birth years</strong>}
              </Detail>
              <Detail term="Medical notes"><MedicalNotes id={enrollment.id} hasNotes={enrollment.hasMedicalNotes} /></Detail>
              <Detail term="Photo consent">{enrollment.photoConsent ? 'Yes' : 'No'}</Detail>
            </Group>
            <Group title="Parent">
              <Detail term="Name">{enrollment.parentName}</Detail>
              <Detail term="Phone"><ContactLink href={`tel:${enrollment.parentPhone.replace(/[^\d+]/g, '')}`}>{enrollment.parentPhone}</ContactLink></Detail>
              <Detail term="Email"><ContactLink href={`mailto:${encodeURIComponent(enrollment.parentEmail).replace('%40', '@')}`}>{enrollment.parentEmail}</ContactLink></Detail>
              <Detail term="Emergency contact">{enrollment.emergencyContact}</Detail>
            </Group>
            <Group title="Record">
              <Detail term="Received">{formatDateTime(enrollment.createdAt)}</Detail>
              <Detail term="Privacy notice accepted">{formatDateTime(enrollment.consentAt)}, version {enrollment.noticeVersion}</Detail>
            </Group>
          </div>
        </div>
        <DeleteEnrollment id={enrollment.id} />
      </Section>
    </>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="grid gap-3">
      <h2 className="text-xl">{title}</h2>
      <dl className="border-t border-line">{children}</dl>
    </section>
  );
}

function Detail({ term, children }: { term: string; children: ReactNode }) {
  return (
    <div className="grid gap-1 border-b border-line py-3 sm:grid-cols-3 sm:gap-4">
      <dt className="font-semibold text-heading">{term}</dt>
      <dd className="wrap-anywhere sm:col-span-2">{children}</dd>
    </div>
  );
}

function ContactLink({ href, children }: { href: string; children: ReactNode }) {
  return <a href={href} className="inline-flex min-h-6 items-center text-link underline hover:text-link-hover">{children}</a>;
}
