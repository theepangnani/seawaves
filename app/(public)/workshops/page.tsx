import type { Metadata } from 'next';
import { PageHeader } from '@/components/ui/PageHeader';
import Content from '@/content/workshops.mdx';

export const metadata: Metadata = {
  title: 'Workshops',
  description: 'Seawaves Academy workshops: financial literacy, arts and crafts, painting and active games.',
};

export default function WorkshopsPage() {
  return (
    <>
      {/* COPY: pending owner approval */}
      <PageHeader title="Workshops" intro="Day-to-day skills children can use as they grow older." />
      <Content />
    </>
  );
}
