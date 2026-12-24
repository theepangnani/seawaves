import { z } from 'zod';

/** What a public form's server action answers when it does not redirect. */
export type FormState = {
  /** Field name to message. */
  errors?: Record<string, string>;
  /** A problem with the whole submission. `contact` adds a link to the contact page. */
  message?: { text: string; contact?: boolean };
  /** What the visitor typed, so a submission made before the page's scripts load keeps it. Never put it in a URL or a log. */
  values?: Record<string, string>;
  sent?: true;
};

export type FormAction = (previous: FormState, formData: FormData) => Promise<FormState>;

/** People never see this field, so anything in it comes from a bot. The name is one no browser autofills. */
export const HONEYPOT = 'leave_blank';

/** The named fields as text. Anything else in the submission, files included, is ignored. */
export function readForm(formData: FormData, fields: readonly string[]): Record<string, string> {
  return Object.fromEntries(fields.map((field) => {
    const value = formData.get(field);
    return [field, typeof value === 'string' ? value : ''];
  }));
}

/** Validates and returns the first message per field. Zod's own error object is not passed on. */
export function parseForm<T extends z.ZodType>(schema: T, values: Record<string, string>):
  { data: z.output<T>; errors?: undefined } | { data?: undefined; errors: Record<string, string> } {
  const result = schema.safeParse(values);
  if (result.success) return { data: result.data };
  const errors: Record<string, string> = {};
  for (const { path, message } of result.error.issues) errors[String(path[0])] ??= message;
  return { errors };
}

export function tooManyAttempts(retryAfterSec: number) {
  const minutes = Math.ceil(retryAfterSec / 60);
  return { text: `You've sent this form too many times. Try again in ${minutes} ${minutes === 1 ? 'minute' : 'minutes'}.` };
}

/** One line of text: line breaks and other control characters become spaces. */
export const line = (missing: string, max: number) =>
  z.string()
    .transform((value) => value.replace(/[\p{Cc}\s]+/gu, ' ').trim())
    .pipe(z.string().min(1, missing).max(max, `Use ${max} characters or fewer.`));

/** Longer text: keeps line breaks, drops the other control characters. */
export const cleanText = (value: string) =>
  value.replace(/\r\n?/g, '\n').replace(/[^\P{Cc}\n\t]/gu, '').trim();

const digits = (value: string) => value.replace(/\D/g, '').length;
export const hasPhoneNumber = (value: string) => digits(value) >= 10;

export const phone = line('Enter a phone number.', 40).refine(
  (value) => /^[\d\s()+.\-x#ext]*$/i.test(value) && hasPhoneNumber(value) && digits(value) <= 20,
  'Enter a phone number with its area code, like 416-555-0123.',
);
