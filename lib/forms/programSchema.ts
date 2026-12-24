import { z } from 'zod';

/** Shared by the admin form (inline errors) and saveProgram (the check that counts). */

export const AGE_GROUPS = ['U9', 'U13', 'U16', 'Other'] as const;
export const PROGRAM_STATUSES = ['draft', 'open', 'closed', 'archived'] as const;
export type ProgramStatus = (typeof PROGRAM_STATUSES)[number];

/** Which status changes the admin may make. */
export const NEXT_STATUSES: Record<ProgramStatus, readonly ProgramStatus[]> = {
  draft: ['open', 'archived'],
  open: ['closed', 'archived'],
  closed: ['open', 'archived'],
  archived: ['draft'],
};

export const MAX_COACHES = 10;
const SLUG_MAX = 80;

/** "U9 Été: Learn & Play" becomes "u9-ete-learn-play". */
export function slugify(title: string): string {
  return title
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .slice(0, SLUG_MAX)
    .replace(/^-+|-+$/g, '');
}

const optionalText = (max: number) =>
  z.string().trim().max(max, `Use ${max} characters or fewer.`).transform((v) => v || null);

const optionalInt = (min: number, max: number, message: string) =>
  z.string().trim().transform((v, ctx) => {
    if (!v) return null;
    const n = /^\d{1,6}$/.test(v) ? Number(v) : NaN;
    if (n >= min && n <= max) return n;
    ctx.addIssue({ code: 'custom', message });
    return z.NEVER;
  });

const optionalDate = z.string().trim().pipe(z.union([z.literal(''), z.iso.date('Enter a real date.')], 'Enter a real date.'))
  .transform((v) => v || null);

const birthYear = optionalInt(1990, 2040, 'Enter a 4-digit birth year, like 2018.');

export const programSchema = z
  .object({
    title: z.string().trim().min(1, 'Enter a title.').max(100, 'Use 100 characters or fewer.'),
    slug: z.string().trim()
      .min(1, 'Enter a web address.')
      .max(SLUG_MAX, `Use ${SLUG_MAX} characters or fewer.`)
      .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'Use only lowercase letters, numbers and single hyphens, like u9-summer.'),
    description_md: z.string().trim().min(1, 'Describe the program for parents.').max(5000, 'Use 5,000 characters or fewer.'),
    age_group: z.enum(AGE_GROUPS, 'Choose an age group.'),
    birth_year_min: birthYear,
    birth_year_max: birthYear,
    season: optionalText(60),
    start_date: optionalDate,
    end_date: optionalDate,
    schedule_text: optionalText(200),
    location: optionalText(200),
    capacity: optionalInt(1, 1000, 'Enter a whole number from 1 to 1,000, or leave it empty for no limit.'),
    /** The last day families can enroll, Toronto time. */
    enroll_deadline: optionalDate,
    price_text: optionalText(100),
    cover_path: z.string().max(200).nullable(),
    coaches: z.array(z.string().trim().max(80, 'Use 80 characters or fewer.'))
      .max(MAX_COACHES, `Add up to ${MAX_COACHES} coaches.`)
      .transform((names) => names.filter(Boolean)),
  })
  .superRefine((p, ctx) => {
    const issue = (path: string, message: string) => ctx.addIssue({ code: 'custom', path: [path], message });
    if (p.birth_year_min && p.birth_year_max && p.birth_year_max < p.birth_year_min) {
      issue('birth_year_max', 'The latest birth year must be the same as or after the earliest.');
    }
    if (p.start_date && p.end_date && p.end_date < p.start_date) {
      issue('end_date', 'The end date must be on or after the start date.');
    }
    if (p.enroll_deadline && p.end_date && p.enroll_deadline > p.end_date) {
      issue('enroll_deadline', 'The deadline must be on or before the end date.');
    }
  });

/** What the form holds and sends: strings, as typed. */
export type ProgramFormValues = z.input<typeof programSchema>;
export type ProgramInput = z.output<typeof programSchema>;

/** Keyed by field name; a coach row's key is "coaches.<index>". */
export type FieldErrors = Record<string, string>;

export function fieldErrors(error: z.ZodError): FieldErrors {
  const errors: FieldErrors = {};
  for (const { path, message } of error.issues) errors[path.join('.')] ??= message;
  return errors;
}

export const EMPTY_PROGRAM: ProgramFormValues = {
  title: '', slug: '', description_md: '', age_group: '' as ProgramFormValues['age_group'],
  birth_year_min: '', birth_year_max: '', season: '', start_date: '', end_date: '', schedule_text: '',
  location: '', capacity: '', enroll_deadline: '', price_text: '', cover_path: null, coaches: [],
};

const TIME_ZONE = 'America/Toronto';

/** Calendar date in Toronto, YYYY-MM-DD. en-CA formats dates that way. */
export const torontoDate = (instant: string | Date) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: TIME_ZONE, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(instant));

/** The last second of a Toronto calendar day, as an ISO instant. */
export function endOfTorontoDay(date: string): string {
  const summer = new Date(`${date}T23:59:59-04:00`);
  // In winter that instant is 22:59:59 Toronto time, one hour short.
  const hour = new Intl.DateTimeFormat('en-CA', { timeZone: TIME_ZONE, hour: '2-digit', hourCycle: 'h23' }).format(summer);
  return (hour.startsWith('23') ? summer : new Date(`${date}T23:59:59-05:00`)).toISOString();
}
