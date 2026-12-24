import { ProgramForm } from '@/components/admin/ProgramForm';
import { PageHeader } from '@/components/ui/PageHeader';
import { adminTitle } from '@/lib/admin/title';
import { requireAdmin } from '@/lib/auth/requireAdmin';

export const generateMetadata = adminTitle('Create program');

export default async function NewProgramPage() {
  await requireAdmin();
  return (
    <>
      <PageHeader title="Create program" intro="Save a draft to finish later, or publish it to the website right away." />
      <ProgramForm program={null} />
    </>
  );
}
