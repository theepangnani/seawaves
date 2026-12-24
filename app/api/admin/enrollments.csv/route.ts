import type { NextRequest } from 'next/server';
import { exportBatches, findProgram, type ExportRow } from '@/lib/admin/enrollments';
import { formatDateTime, localIsoDate } from '@/lib/admin/format';
import { isUuid, STATUS_LABELS } from '@/lib/admin/shared';
import { audit } from '@/lib/audit';
import { requireAdmin } from '@/lib/auth/requireAdmin';
import { CSV_BOM, csvRow } from '@/lib/csv';

export const dynamic = 'force-dynamic';

const HEADERS = { 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' };

const problem = (status: number, message: string) =>
  new Response(message, { status, headers: { ...HEADERS, 'Content-Type': 'text/plain; charset=utf-8' } });

const COLUMNS = [
  'Status', 'Outside age group', 'Child first name', 'Child last name', 'Child date of birth',
  'Parent name', 'Parent email', 'Parent phone', 'Emergency contact', 'Medical notes', 'Photo consent', 'Enrolled on',
];

const yesNo = (value: boolean) => (value ? 'Yes' : 'No');

// Medical notes are a yes or no, like in the emails: the file gets passed on, and the text stays in the admin area.
const toLine = (row: ExportRow) => csvRow([
  STATUS_LABELS[row.status], yesNo(row.age_flag), row.child_first, row.child_last, row.child_dob,
  row.parent_name, row.parent_email, row.parent_phone, row.emergency_contact,
  yesNo(row.medical_notes !== null), yesNo(row.photo_consent), formatDateTime(row.created_at),
]);

/** GET /api/admin/enrollments.csv?program=<id>: one program's enrollments as a download. */
export async function GET(request: NextRequest) {
  const { userId } = await requireAdmin();

  const programId = request.nextUrl.searchParams.get('program');
  if (!isUuid(programId)) return problem(400, 'Choose a program first, then export its list.');

  try {
    const program = await findProgram(programId);
    if (!program) return problem(404, 'This program no longer exists.');

    // No record, no export.
    const logged = await audit({ actor: userId, action: 'export', target: `programs/${programId}`, after: { file: 'enrollments_csv' } });
    if (!logged.ok) return problem(503, 'Nothing was exported, because the export could not be recorded in the audit log. Try again.');

    const batches = await exportBatches(programId);
    // Read before the response starts, so a database problem is an error page and not a broken file.
    const first = await batches.next();

    const encoder = new TextEncoder();
    let next = first;
    const body = new ReadableStream<Uint8Array>({
      start: (controller) => controller.enqueue(encoder.encode(CSV_BOM + csvRow(COLUMNS))),
      // A failure here breaks off the download, so a partial list can't pass for a complete one.
      pull: async (controller) => {
        if (next.done) return controller.close();
        controller.enqueue(encoder.encode(next.value.map(toLine).join('')));
        next = await batches.next();
      },
    });

    return new Response(body, {
      headers: {
        ...HEADERS,
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="enrollments-${program.slug}-${localIsoDate(new Date())}.csv"`,
      },
    });
  } catch (error) {
    console.error('Enrollment export failed:', error instanceof Error ? error.message : 'unknown');
    return problem(500, 'The export did not work. Go back and try again.');
  }
}
