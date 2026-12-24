/** Values both the admin screens and their server actions use. No data access here. */

export const ENROLLMENT_STATUSES = ['enrolled', 'waitlist', 'flagged', 'cancelled'] as const;
export type EnrollmentStatus = (typeof ENROLLMENT_STATUSES)[number];

/** Same words as StatusBadge. */
export const STATUS_LABELS: Record<EnrollmentStatus, string> = {
  enrolled: 'Enrolled',
  waitlist: 'Waitlist',
  flagged: 'Check age',
  cancelled: 'Cancelled',
};

/** These statuses use up a place, as in the database's enroll(). */
export const PLACE_STATUSES = ['enrolled', 'flagged'] as const satisfies readonly EnrollmentStatus[];

export type Places = { filled: number; capacity: number | null };

export const takesPlace = (status: EnrollmentStatus) => (PLACE_STATUSES as readonly string[]).includes(status);

export const placesText = ({ filled, capacity }: Places) => (capacity === null ? `${filled} (no limit)` : `${filled} of ${capacity}`);

/** Places filled once an enrollment moves between statuses. */
export const filledAfter = (filled: number, from: EnrollmentStatus, to: EnrollmentStatus) =>
  filled + Number(takesPlace(to)) - Number(takesPlace(from));

/** What an admin action reports back. `warn`: it worked, but the message must not be missed. */
export type ActionResult = { ok: boolean; message: string; warn?: boolean };

/** Whether the committee's email about this row failed. Codes come from lib/email/notify.ts. */
export const committeeMissed = (notifyError: string | null) => notifyError?.includes('committee:') ?? false;

export const NOT_LOGGED = 'The audit log entry could not be written. Tell the website maintainer.';

// Server actions and URLs take any value, whatever the types say.
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isUuid = (value: unknown): value is string => typeof value === 'string' && UUID.test(value);
export const isEnrollmentStatus = (value: unknown): value is EnrollmentStatus =>
  (ENROLLMENT_STATUSES as readonly unknown[]).includes(value);
export const pageNumber = (value: unknown) =>
  typeof value === 'string' && /^[1-9]\d{0,5}$/.test(value) ? Number(value) : 1;
