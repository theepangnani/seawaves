import type { Metadata } from 'next';
import { PageHeader } from '@/components/ui/PageHeader';
import Content from '@/content/about.mdx';

export const metadata: Metadata = {
  title: 'About Seawaves',
  description: 'Seawaves Academy is a non-profit youth soccer club in Markham, Ontario. Our vision, our mission and the people behind the club.',
};

export default function AboutPage() {
  return (
    <>
      {/* COPY: pending owner approval */}
      <PageHeader title="About Seawaves" intro="A non-profit soccer club in Markham for every child, at every level." />
      <Content />
    </>
  );
}
