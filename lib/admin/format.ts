const TIME_ZONE = 'America/Toronto';

const dateTime = new Intl.DateTimeFormat('en-CA', { timeZone: TIME_ZONE, dateStyle: 'medium', timeStyle: 'short' });
const instantDate = new Intl.DateTimeFormat('en-CA', { timeZone: TIME_ZONE, dateStyle: 'medium' });
const calendarDate = new Intl.DateTimeFormat('en-CA', { timeZone: 'UTC', dateStyle: 'medium' });
const isoDate = new Intl.DateTimeFormat('sv-SE', { timeZone: TIME_ZONE });
const hour = new Intl.DateTimeFormat('en-CA', { timeZone: TIME_ZONE, hour: 'numeric', hourCycle: 'h23' });

export const formatDateTime = (iso: string) => dateTime.format(new Date(iso));
export const formatDate = (iso: string) => instantDate.format(new Date(iso));
/** For a date without a time, such as a birth date, which must not shift with the time zone. */
export const formatCalendarDate = (date: string) => calendarDate.format(new Date(`${date}T00:00:00Z`));
/** 2027-05-03, in the club's time zone. */
export const localIsoDate = (at: Date) => isoDate.format(at);

/** Midnight on the 1st of the current month in the club's time zone. */
export function monthStart(now: Date): Date {
  const [year, month] = localIsoDate(now).split('-').map(Number);
  // Midnight is 04:00 UTC in summer time and 05:00 UTC in winter time.
  const summer = new Date(Date.UTC(year, month - 1, 1, 4));
  return Number(hour.format(summer)) === 0 ? summer : new Date(Date.UTC(year, month - 1, 1, 5));
}

export const plural = (count: number, one: string, many = `${one}s`) => `${count} ${count === 1 ? one : many}`;

/** Rounded to the unit a person would use: "40 minutes", "5 hours", "3 days". */
export function formatDuration(ms: number): string {
  const minutes = Math.max(1, Math.round(ms / 60_000));
  if (minutes < 60) return plural(minutes, 'minute');
  const hours = Math.round(minutes / 60);
  return hours < 48 ? plural(hours, 'hour') : plural(Math.round(hours / 24), 'day');
}
