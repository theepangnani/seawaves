import type { Metadata } from 'next';
import { PageHeader } from '@/components/ui/PageHeader';
import Content from '@/content/events.mdx';

export const metadata: Metadata = {
  title: 'Events',
  description: 'Seawaves Academy club events in 2023, 2024 and 2025.',
};

export default function EventsPage() {
  return (
    <>
      {/* COPY: pending owner approval */}
      <PageHeader title="Events" intro="Barbecues, banquets and a game against 43 Division bring our club together." />
      <Content />
    </>
  );
}
