import type { Metadata } from 'next';
import { PageHeader } from '@/components/ui/PageHeader';
import Content from '@/content/privacy.mdx';

export const metadata: Metadata = {
  title: 'Privacy notice',
  description: 'How Seawaves Academy collects, uses, keeps and deletes personal information.',
};

export default function PrivacyPage() {
  return (
    <>
      {/* COPY: pending owner approval */}
      <PageHeader title="Privacy notice" intro="What we collect, why, how long we keep it and what you can ask us to do." />
      <Content />
    </>
  );
}
