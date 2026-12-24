import type { InquiryInput } from '@/lib/forms/inquirySchema';
import { renderEmail } from './render';

export const committeeInquiry = ({ name, phone, ageGroup, question }: InquiryInput) => renderEmail({
  subject: 'New question from the website',
  intro: 'Someone asked a question on the website. The site promised a reply within 24 hours.',
  rows: [['Name', name], ['Phone', phone], ['Age group', ageGroup], ['Question', question]],
  link: { label: 'See inquiries', path: '/admin/inquiries' },
});
