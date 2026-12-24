import type { Metadata } from 'next';
import { InquiryForm } from '@/components/InquiryForm';
import { PageHeader } from '@/components/ui/PageHeader';
import { Section } from '@/components/ui/Section';

export const metadata: Metadata = {
  title: 'Contact us',
  description: 'Ask Seawaves Academy a question about joining. We contact you within 24 hours.',
};

export default function ContactPage() {
  return (
    <>
      {/* COPY: pending owner approval */}
      <PageHeader title="Contact us" intro="Interested in joining, or have a question? We will contact you within 24 hours." />
      <Section width="form">
        <InquiryForm />
      </Section>
    </>
  );
}
