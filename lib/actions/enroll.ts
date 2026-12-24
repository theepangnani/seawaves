'use server';

import { redirect } from 'next/navigation';
import { createServiceClient } from '@/lib/db/service';
import { parentEmailsEnabled, sendToCommittee, sendToParent } from '@/lib/email/notify';
import { committeeEnrollment } from '@/lib/email/templates/committeeEnrollment';
import { parentConfirmation } from '@/lib/email/templates/parentConfirmation';
import { clubToday, ENROLL_FIELDS, enrollSchema } from '@/lib/forms/enrollSchema';
import { HONEYPOT, parseForm, readForm, tooManyAttempts, type FormState } from '@/lib/forms/formState';
import { rateLimit } from '@/lib/forms/rateLimit';
import { PRIVACY_NOTICE_VERSION } from '@/lib/privacyNotice';

const CLOSED = { text: 'Enrollment closed — contact us', contact: true };
// Doesn't confirm it: anyone who knows a child's name and birth date could ask.
const DUPLICATE = { text: 'We may already have this enrollment. Contact us to check.', contact: true };
const FAILED = { text: "We couldn't save your enrollment. Try again in a few minutes, or contact us.", contact: true };

/**
 * Public. Order matters: honeypot, rate limit, validation, enroll(), emails, notify columns, redirect.
 * Log database error codes only: their messages can hold what the parent typed.
 */
export async function enrollAction(_previous: FormState, formData: FormData): Promise<FormState> {
  const { slug } = readForm(formData, ['slug']);
  if (!/^[a-z0-9-]{1,200}$/.test(slug)) return { message: CLOSED };
  const done = `/programs/${slug}/enroll/done`;

  if (formData.get(HONEYPOT)) {
    console.warn('Honeypot: dropped an enrollment submission');
    redirect(`${done}?status=enrolled`); // Looks like success, so a bot learns nothing.
  }

  const values = readForm(formData, ENROLL_FIELDS);
  const limit = await rateLimit('enroll', 5, 600);
  if (!limit.allowed) {
    return { values, message: limit.reason === 'limited' ? tooManyAttempts(limit.retryAfterSec) : FAILED };
  }

  const { data: input, errors } = parseForm(enrollSchema, values);
  if (errors) return { values, errors };

  const db = createServiceClient();
  const { data: program, error: programError } = await db
    .from('programs')
    .select('id, title, season, schedule_text, location, price_text')
    .eq('slug', slug)
    .maybeSingle();
  if (programError) {
    console.error('Enrollment: program lookup failed:', programError.code);
    return { values, message: FAILED };
  }
  if (!program) return { values, message: CLOSED };

  const { data: enrollment, error } = await db.rpc('enroll', {
    p: {
      program_id: program.id,
      parent_name: input.parentName,
      parent_email: input.parentEmail,
      parent_phone: input.parentPhone,
      child_first: input.childFirst,
      child_last: input.childLast,
      child_dob: input.childDob,
      photo_consent: input.photoConsent,
      medical_notes: input.medicalNotes,
      emergency_contact: input.emergencyContact,
      privacy_notice_version: PRIVACY_NOTICE_VERSION,
    },
  }).single<{ id: string; status: 'enrolled' | 'waitlist' | 'flagged'; age_flag: boolean }>();
  if (error) {
    if (error.message === 'ENROLL_CLOSED') return { values, message: CLOSED };
    if (error.message === 'ENROLL_DUPLICATE') return { values, message: DUPLICATE };
    console.error('Enrollment was not saved:', error.code);
    return { values, message: FAILED };
  }

  const status = enrollment.status === 'waitlist' ? 'waitlist' : 'enrolled';
  const [committee, parent] = await Promise.all([
    sendToCommittee(() => committeeEnrollment({
      programTitle: program.title,
      parentName: input.parentName,
      parentEmail: input.parentEmail,
      parentPhone: input.parentPhone,
      childFirst: input.childFirst,
      childLast: input.childLast,
      childDob: input.childDob,
      hasMedicalNotes: input.medicalNotes !== '',
      today: clubToday(),
      status,
      ageFlag: enrollment.age_flag,
    })),
    parentEmailsEnabled()
      ? sendToParent(input.parentEmail, () => parentConfirmation({
          programTitle: program.title,
          season: program.season ?? undefined,
          schedule: program.schedule_text ?? undefined,
          location: program.location ?? undefined,
          price: program.price_text ?? undefined,
          status,
          ageFlag: enrollment.age_flag,
        }))
      : { sentAt: null, error: null },
  ]);
  const { error: notifyError } = await db.from('enrollments').update({
    committee_notified_at: committee.sentAt,
    parent_notified_at: parent.sentAt,
    notify_error: [committee.error, parent.error].filter(Boolean).join('; ') || null,
  }).eq('id', enrollment.id);
  if (notifyError) console.error('Enrollment saved, but its notify columns were not:', notifyError.code);

  redirect(`${done}?status=${status}${enrollment.age_flag ? '&age=1' : ''}`);
}
