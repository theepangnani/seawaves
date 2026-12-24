'use server';

import { createServiceClient } from '@/lib/db/service';
import { sendToCommittee } from '@/lib/email/notify';
import { committeeInquiry } from '@/lib/email/templates/committeeInquiry';
import { HONEYPOT, parseForm, readForm, tooManyAttempts, type FormState } from '@/lib/forms/formState';
import { INQUIRY_FIELDS, inquirySchema } from '@/lib/forms/inquirySchema';
import { rateLimit } from '@/lib/forms/rateLimit';

const FAILED = { text: "We couldn't send your question. Try again in a few minutes." };

/** Public. Same order and logging rule as enrollAction. */
export async function inquireAction(_previous: FormState, formData: FormData): Promise<FormState> {
  if (formData.get(HONEYPOT)) {
    console.warn('Honeypot: dropped an inquiry submission');
    return { sent: true }; // Looks like success, so a bot learns nothing.
  }

  const values = readForm(formData, INQUIRY_FIELDS);
  const limit = await rateLimit('inquire', 5, 600);
  if (!limit.allowed) {
    return { values, message: limit.reason === 'limited' ? tooManyAttempts(limit.retryAfterSec) : FAILED };
  }

  const { data: input, errors } = parseForm(inquirySchema, values);
  if (errors) return { values, errors };

  const db = createServiceClient();
  const { data: inquiry, error } = await db
    .from('inquiries')
    .insert({ name: input.name, phone: input.phone, age_group: input.ageGroup, question: input.question })
    .select('id')
    .single();
  if (error) {
    console.error('Inquiry was not saved:', error.code);
    return { values, message: FAILED };
  }

  const committee = await sendToCommittee(() => committeeInquiry(input));
  const { error: notifyError } = await db
    .from('inquiries')
    .update({ committee_notified_at: committee.sentAt, notify_error: committee.error })
    .eq('id', inquiry.id);
  if (notifyError) console.error('Inquiry saved, but its notify columns were not:', notifyError.code);

  return { sent: true };
}
