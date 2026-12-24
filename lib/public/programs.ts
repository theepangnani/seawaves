import 'server-only';
import { createServiceClient } from '@/lib/db/service';
import { ALL_OFF, redact, type PiiSettings } from '@/lib/pii/redact';
import { getPiiSettings } from '@/lib/pii/settings';
import { markdownToHtml, markdownToText } from './markdown';

/** Why a parent can or can't enroll. `full` still takes waitlist entries. */
export type EnrollState = 'open' | 'full' | 'closed' | 'deadline';

/** Everything a public page may know about a program. Optional fields are absent when empty. */
export type PublicProgram = {
  slug: string;
  title: string;
  descriptionHtml: string;
  /** The description without formatting, for link previews. */
  descriptionText: string;
  ageGroup: string;
  birthYears?: string;
  season?: string;
  dates?: string;
  schedule?: string;
  location?: string;
  priceText?: string;
  /** Absent when the program has no cover. */
  coverUrl?: string;
  status: 'open' | 'closed';
  isFull: boolean;
  enrollState: EnrollState;
  /** The deadline, in club time (Toronto). */
  enrollBy?: string;
  /** Personal data: present only while the pii_names switch is on. */
  coaches?: string[];
};

type Client = ReturnType<typeof createServiceClient>;

type ProgramRow = {
  id: string;
  slug: string;
  title: string;
  description_md: string;
  age_group: string;
  birth_year_min: number | null;
  birth_year_max: number | null;
  season: string | null;
  start_date: string | null;
  end_date: string | null;
  schedule_text: string | null;
  location: string | null;
  capacity: number | null;
  enroll_deadline: string | null;
  price_text: string | null;
  cover_path: string | null;
  status: 'open' | 'closed';
};

const COLUMNS =
  'id, slug, title, description_md, age_group, birth_year_min, birth_year_max, season, start_date, end_date, ' +
  'schedule_text, location, capacity, enroll_deadline, price_text, cover_path, status';

/** Only the code: a database message can quote the values it was given. */
const failure = (what: string, code?: string) => new Error(`Public read failed: ${what} (${code || 'no code'})`);

/** Counts as enroll() does. The number stays here; pages only learn whether the program is full. */
async function readIsFull(db: Client, { id, capacity }: ProgramRow): Promise<boolean> {
  if (capacity === null) return false;
  const { count, error } = await db
    .from('enrollments')
    .select('id', { count: 'exact', head: true })
    .eq('program_id', id)
    .in('status', ['enrolled', 'flagged']);
  if (error || count === null) throw failure('places taken', error?.code);
  return count >= capacity;
}

async function readCoaches(db: Client, programId: string): Promise<string[] | undefined> {
  const { data, error } = await db
    .from('program_coaches')
    .select('display_name')
    .eq('program_id', programId)
    .order('sort')
    .returns<{ display_name: string }[]>();
  if (error) throw failure('coaches', error.code);
  return data.length ? data.map((coach) => coach.display_name) : undefined;
}

function enrollStateOf(row: ProgramRow, isFull: boolean): EnrollState {
  if (row.status !== 'open') return 'closed';
  // Both are instants, so the server's own time zone plays no part. Same rule as enroll().
  if (row.enroll_deadline && Date.now() > Date.parse(row.enroll_deadline)) return 'deadline';
  return isFull ? 'full' : 'open';
}

// start_date and end_date are calendar days without a time zone, so they are formatted as UTC to stay the same day.
const DAY = new Intl.DateTimeFormat('en-CA', { dateStyle: 'long', timeZone: 'UTC' });
const DAY_NO_YEAR = new Intl.DateTimeFormat('en-CA', { month: 'long', day: 'numeric', timeZone: 'UTC' });
const DEADLINE = new Intl.DateTimeFormat('en-CA', { dateStyle: 'long', timeStyle: 'short', timeZone: 'America/Toronto' });

/** "May 1, 2027 at 11:59 pm", written like the schedules are. */
const deadlineText = (instant: string) => DEADLINE.format(new Date(instant)).replace(/\s([ap])\.m\.$/, '\u00a0$1m');

function datesOf({ start_date, end_date }: ProgramRow): string | undefined {
  if (!start_date) return end_date ? `Until ${DAY.format(new Date(end_date))}` : undefined;
  const start = new Date(start_date);
  if (!end_date) return `From ${DAY.format(start)}`;
  if (end_date === start_date) return DAY.format(start);
  const sameYear = start_date.slice(0, 4) === end_date.slice(0, 4);
  return `${(sameYear ? DAY_NO_YEAR : DAY).format(start)} to ${DAY.format(new Date(end_date))}`;
}

function birthYearsOf({ birth_year_min: min, birth_year_max: max }: ProgramRow): string | undefined {
  if (min && max) return min === max ? `Born in ${min}` : `Born ${min} to ${max}`;
  if (min) return `Born in ${min} or later`;
  return max ? `Born in ${max} or earlier` : undefined;
}

function toPublicProgram(db: Client, row: ProgramRow, isFull: boolean, settings: PiiSettings, coaches?: string[]): PublicProgram {
  const program: PublicProgram = {
    slug: row.slug,
    title: row.title,
    descriptionHtml: markdownToHtml(row.description_md),
    descriptionText: markdownToText(row.description_md),
    ageGroup: row.age_group,
    birthYears: birthYearsOf(row),
    season: row.season || undefined,
    dates: datesOf(row),
    schedule: row.schedule_text || undefined,
    location: row.location || undefined,
    priceText: row.price_text || undefined,
    coverUrl: row.cover_path ? db.storage.from('program-covers').getPublicUrl(row.cover_path).data.publicUrl : undefined,
    status: row.status,
    isFull,
    enrollState: enrollStateOf(row, isFull),
    enrollBy: row.enroll_deadline ? deadlineText(row.enroll_deadline) : undefined,
    coaches,
  };
  return redact(
    program,
    {
      allow: [
        'slug', 'title', 'descriptionHtml', 'descriptionText', 'ageGroup', 'birthYears', 'season', 'dates', 'schedule',
        'location', 'priceText', 'coverUrl', 'status', 'isFull', 'enrollState', 'enrollBy',
      ],
      gated: { pii_names: ['coaches'] },
    },
    settings,
  );
}

/** Published programs that are not closed, soonest first. The list never carries coach names, whatever the switch says. */
export async function getOpenPrograms(): Promise<PublicProgram[]> {
  const db = createServiceClient();
  const { data, error } = await db
    .from('programs')
    .select(COLUMNS)
    .eq('status', 'open')
    .order('start_date', { nullsFirst: false })
    .order('title')
    .returns<ProgramRow[]>();
  if (error) throw failure('programs', error.code);
  return Promise.all(data.map(async (row) => toPublicProgram(db, row, await readIsFull(db, row), ALL_OFF)));
}

/** One open or closed program. Null for a draft, an archived program and an unknown slug alike. */
export async function getProgramBySlug(slug: string): Promise<PublicProgram | null> {
  if (!/^[a-z0-9-]+$/.test(slug)) return null;
  const settings = await getPiiSettings();
  const db = createServiceClient();
  const { data: row, error } = await db
    .from('programs')
    .select(COLUMNS)
    .eq('slug', slug)
    .in('status', ['open', 'closed'])
    .maybeSingle<ProgramRow>();
  if (error) throw failure('program', error.code);
  if (!row) return null;

  const [isFull, coaches] = await Promise.all([
    readIsFull(db, row),
    // Names that were never fetched can't leak. redact() is the second lock, not this one.
    settings.pii_names ? readCoaches(db, row.id) : undefined,
  ]);
  return toPublicProgram(db, row, isFull, settings, coaches);
}
