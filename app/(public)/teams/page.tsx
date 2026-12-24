import type { Metadata } from 'next';
import { PageHeader } from '@/components/ui/PageHeader';
import Content from '@/content/teams.mdx';

export const metadata: Metadata = {
  title: 'Teams & Seasons',
  description: 'Seawaves Academy rep teams and development groups for U9, U13 and U16. Summer runs May to September and winter runs October to April.',
};

export default function TeamsPage() {
  return (
    <>
      {/* COPY: pending owner approval */}
      <PageHeader title="Teams & Seasons" intro="Rep teams and development groups for Under 9, Under 13 and Under 16." />
      <Content />
    </>
  );
}
