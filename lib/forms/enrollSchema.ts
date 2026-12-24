import { z } from 'zod';
import { cleanText, hasPhoneNumber, line, phone } from './formState';

export const ENROLL_FIELDS = [
  'parentName', 'parentEmail', 'parentPhone', 'childFirst', 'childLast', 'childDob',
  'emergencyContact', 'medicalNotes', 'photoConsent', 'privacy',
] as const;

/** Today in the club's time zone, as YYYY-MM-DD. */
export const clubToday = (now = new Date()) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Toronto', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);

/** Whole years on `today`. Both are YYYY-MM-DD. */
export function ageOn(dob: string, today: string): number {
  const years = Number(today.slice(0, 4)) - Number(dob.slice(0, 4));
  return today.slice(5) < dob.slice(5) ? years - 1 : years;
}

/** Used by the browser for quick answers and by the server for the real check. */
export const enrollSchema = z.object({
  parentName: line('Enter your name.', 100),
  parentEmail: line('Enter your email address.', 254).pipe(z.email('Enter an email address like name@example.com.')),
  parentPhone: phone,
  childFirst: line("Enter your child's first name.", 100),
  childLast: line("Enter your child's last name.", 100),
  childDob: z.string()
    .min(1, "Enter your child's date of birth.")
    .pipe(z.iso.date('Enter a full date of birth: year, month and day.'))
    .refine((dob) => dob <= clubToday(), 'The date of birth is in the future. Check the year.')
    .refine((dob) => dob >= '1900-01-01', 'Check the year in the date of birth.'),
  emergencyContact: line('Enter a name and phone number we can call.', 200)
    .refine(hasPhoneNumber, 'Add a phone number with its area code.'),
  medicalNotes: z.string().transform(cleanText).pipe(z.string().max(2000, 'Use 2,000 characters or fewer.')),
  photoConsent: z.enum(['yes', 'no'], 'Choose yes or no.').transform((answer) => answer === 'yes'),
  privacy: z.literal('on', 'Agree to the privacy notice to continue.'),
});

export type EnrollmentInput = z.output<typeof enrollSchema>;
