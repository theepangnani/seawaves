import type { Metadata } from 'next';
import { ProgramForm } from '@/components/admin/ProgramForm';
import { PageHeader } from '@/components/ui/PageHeader';
import { requireAdmin } from '@/lib/auth/requireAdmin';

export async function generateMetadata(): Promise<Metadata> {
  await requireAdmin();
  return { title: 'Create program' };
}

export default async function NewProgramPage() {
  await requireAdmin();
  return (
    <>
      <PageHeader title="Create program" intro="Save a draft to finish later, or publish it to the website right away." />
      <ProgramForm program={null} />
    </>
  );
}
