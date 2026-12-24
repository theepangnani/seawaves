import { z } from 'zod';
import { cleanText, line, phone } from './formState';

export const INQUIRY_FIELDS = ['name', 'phone', 'ageGroup', 'question'] as const;

/** The same values as the check on inquiries.age_group. */
export const INQUIRY_AGE_GROUPS = ['U9', 'U13', 'U16', 'Not sure'] as const;

/** Used by the browser for quick answers and by the server for the real check. */
export const inquirySchema = z.object({
  name: line('Enter your name.', 100),
  phone,
  ageGroup: z.enum(INQUIRY_AGE_GROUPS, 'Choose an age group, or "Not sure".'),
  question: z.string().transform(cleanText)
    .pipe(z.string().min(1, 'Enter your question.').max(2000, 'Use 2,000 characters or fewer.')),
});

export type InquiryInput = z.output<typeof inquirySchema>;
