import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { z } from 'zod';
import { ProgramForm } from '@/components/admin/ProgramForm';
import { StatusBadge } from '@/components/ui/Badge';
import { ButtonLink } from '@/components/ui/Button';
import { PageHeader } from '@/components/ui/PageHeader';
import { getProgram } from '@/lib/admin/programs';
import { requireAdmin } from '@/lib/auth/requireAdmin';
import type { ProgramStatus } from '@/lib/forms/programSchema';

export async function generateMetadata(): Promise<Metadata> {
  await requireAdmin();
  return { title: 'Edit program' };
}

const VISIBILITY: Record<ProgramStatus, string> = {
  draft: 'Not on the website yet. Publish it when it is ready.',
  open: 'On the website and taking enrollments.',
  closed: 'On the website, but not taking enrollments.',
  archived: 'Off the website. Its enrollments are kept.',
};

export default async function EditProgramPage({ params }: PageProps<'/admin/programs/[id]/edit'>) {
  await requireAdmin();
  const id = z.uuid().safeParse((await params).id);
  const program = id.success ? await getProgram(id.data) : null;
  if (!program) notFound();
  const { status, values } = program;
  return (
    <>
      <PageHeader
        title={values.title}
        intro={VISIBILITY[status]}
        status={<StatusBadge status={status} />}
        action={(status === 'open' || status === 'closed') && (
          <ButtonLink href={`/programs/${values.slug}`} prefetch={false} variant="secondary">View program page</ButtonLink>
        )}
      />
      <ProgramForm program={program} />
    </>
  );
}
