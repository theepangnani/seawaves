import { ageOn } from '@/lib/forms/enrollSchema';
import { renderEmail } from './render';

type Props = {
  programTitle: string;
  parentName: string;
  parentEmail: string;
  parentPhone: string;
  childFirst: string;
  childLast: string;
  childDob: string;
  /** Whether there are medical notes. The notes themselves must never reach an email. */
  hasMedicalNotes: boolean;
  today: string;
  status: 'enrolled' | 'waitlist';
  /** The birth year is outside the program's range. */
  ageFlag: boolean;
};

export const committeeEnrollment = (enrollment: Props) => renderEmail({
  subject: `New enrollment: ${enrollment.programTitle}`,
  intro: 'A parent enrolled a child on the website.',
  rows: [
    ['Program', enrollment.programTitle],
    ['Status', `${enrollment.status === 'waitlist' ? 'Waitlist' : 'Enrolled'}${enrollment.ageFlag ? ', check age' : ''}`],
    ['Child', `${enrollment.childFirst} ${enrollment.childLast}`],
    ['Age', String(ageOn(enrollment.childDob, enrollment.today))],
    ['Parent', enrollment.parentName],
    ['Phone', enrollment.parentPhone],
    ['Email', enrollment.parentEmail],
    ['Medical notes', enrollment.hasMedicalNotes ? 'Yes, sign in to read them' : 'No'],
  ],
  link: { label: 'See enrollments', path: '/admin/enrollments' },
});
