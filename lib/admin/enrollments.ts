import 'server-only';
import { createSessionClient } from '@/lib/db/session';
import { allRows, batches, pageOf, rows, type Page } from './query';
import { PLACE_STATUSES, type EnrollmentStatus, type Places } from './shared';

// Everything here reads as the signed-in admin, so the database checks is_admin() again on every row.
// Callers still start with requireAdmin().

type ProgramRow = { id: string; slug: string; title: string; season: string | null; status: string; capacity: number | null };

export type AdminProgram = { id: string; slug: string; name: string; status: string; capacity: number | null };

const toProgram = (row: ProgramRow): AdminProgram => ({
  id: row.id,
  slug: row.slug,
  name: row.season ? `${row.title} (${row.season})` : row.title,
  status: row.status,
  capacity: row.capacity,
});

const PROGRAM = 'id, slug, title, season, status, capacity';

export async function listPrograms(): Promise<AdminProgram[]> {
  const db = await createSessionClient();
  const found = await allRows<ProgramRow>((from, to) => db.from('programs').select(PROGRAM).order('title').order('id').range(from, to));
  return found.map(toProgram);
}

export async function findProgram(id: string): Promise<AdminProgram | null> {
  const db = await createSessionClient();
  const [row] = rows<ProgramRow>(await db.from('programs').select(PROGRAM).eq('id', id));
  return row ? toProgram(row) : null;
}

/** For the list. Birth date, contact details and medical notes stay out of it. */
export type EnrollmentListItem = {
  id: string; child: string; program: string; status: EnrollmentStatus; createdAt: string;
  /** On the waitlist with a birth year outside the range. The status can't say both. */
  checkAge: boolean;
  /** No committee email is recorded as sent, so perhaps nobody but this list knows. */
  notEmailed: boolean;
};

export async function listEnrollments(filter: { program?: string; status?: EnrollmentStatus; page: number }): Promise<Page<EnrollmentListItem>> {
  const db = await createSessionClient();
  type Row = { id: string; child_first: string; child_last: string; status: EnrollmentStatus; age_flag: boolean; committee_notified_at: string | null; created_at: string; programs: { title: string } };
  const result = await pageOf<Row>(filter.page, (from, to) => {
    let query = db.from('enrollments').select('id, child_first, child_last, status, age_flag, committee_notified_at, created_at, programs(title)', { count: 'exact' });
    if (filter.program) query = query.eq('program_id', filter.program);
    // A full program puts a child on the waitlist whatever their age, so those need checking too.
    if (filter.status === 'flagged') query = query.or('status.eq.flagged,and(status.eq.waitlist,age_flag.is.true)');
    else if (filter.status) query = query.eq('status', filter.status);
    return query.order('created_at', { ascending: false }).order('id').range(from, to);
  });
  return {
    ...result,
    items: result.items.map((row) => ({
      id: row.id,
      child: `${row.child_first} ${row.child_last}`,
      program: row.programs.title,
      status: row.status,
      createdAt: row.created_at,
      checkAge: row.status === 'waitlist' && row.age_flag,
      notEmailed: row.committee_notified_at === null,
    })),
  };
}

export type EnrollmentDetail = {
  id: string; child: string; childDob: string; program: AdminProgram; status: EnrollmentStatus; ageFlag: boolean;
  parentName: string; parentEmail: string; parentPhone: string; emergencyContact: string;
  photoConsent: boolean; noticeVersion: string; consentAt: string; createdAt: string;
  /** Only whether there are any. The text comes from getMedicalNotes(), when an admin asks for it. */
  hasMedicalNotes: boolean;
};

export async function getEnrollment(id: string): Promise<EnrollmentDetail | null> {
  const db = await createSessionClient();
  type Row = {
    id: string; child_first: string; child_last: string; child_dob: string; status: EnrollmentStatus; age_flag: boolean;
    parent_name: string; parent_email: string; parent_phone: string; emergency_contact: string;
    photo_consent: boolean; privacy_notice_version: string; consent_at: string; created_at: string; programs: ProgramRow;
  };
  const [row] = rows<Row>(await db.from('enrollments').select(
    `id, child_first, child_last, child_dob, status, age_flag, parent_name, parent_email, parent_phone, emergency_contact,
     photo_consent, privacy_notice_version, consent_at, created_at, programs(${PROGRAM})`,
  ).eq('id', id));
  if (!row) return null;
  const withNotes = rows(await db.from('enrollments').select('id').eq('id', id).not('medical_notes', 'is', null));
  return {
    id: row.id,
    child: `${row.child_first} ${row.child_last}`,
    childDob: row.child_dob,
    program: toProgram(row.programs),
    status: row.status,
    ageFlag: row.age_flag,
    parentName: row.parent_name,
    parentEmail: row.parent_email,
    parentPhone: row.parent_phone,
    emergencyContact: row.emergency_contact,
    photoConsent: row.photo_consent,
    noticeVersion: row.privacy_notice_version,
    consentAt: row.consent_at,
    createdAt: row.created_at,
    hasMedicalNotes: withNotes.length > 0,
  };
}

export async function getMedicalNotes(id: string): Promise<string | null> {
  const db = await createSessionClient();
  const [row] = rows<{ medical_notes: string | null }>(await db.from('enrollments').select('medical_notes').eq('id', id));
  return row?.medical_notes ?? null;
}

/** Nothing in the database stops an admin going over capacity, so screens show this next to the action. */
export async function getPlaces(programId: string): Promise<Places> {
  const db = await createSessionClient();
  const [program, taken] = await Promise.all([
    db.from('programs').select('capacity').eq('id', programId),
    db.from('enrollments').select('id', { count: 'exact' }).eq('program_id', programId).in('status', PLACE_STATUSES).limit(1),
  ]);
  rows(taken);
  if (taken.count === null) throw new Error('Database read failed (no count)');
  return { filled: taken.count, capacity: rows<{ capacity: number | null }>(program)[0]?.capacity ?? null };
}

export type ExportRow = {
  status: EnrollmentStatus; age_flag: boolean; child_first: string; child_last: string; child_dob: string;
  parent_name: string; parent_email: string; parent_phone: string; emergency_contact: string;
  medical_notes: string | null; photo_consent: boolean; created_at: string;
};

/** For coaches' rosters, so families who cancelled are left out. */
export async function exportBatches(programId: string): Promise<AsyncGenerator<ExportRow[]>> {
  const db = await createSessionClient();
  return batches<ExportRow>((from, to) => db.from('enrollments').select(
    `status, age_flag, child_first, child_last, child_dob, parent_name, parent_email, parent_phone, emergency_contact,
     medical_notes, photo_consent, created_at`,
  ).eq('program_id', programId).neq('status', 'cancelled').order('status').order('child_last').order('child_first').order('id').range(from, to));
}
