import Link from 'next/link';
import { Suspense, type ReactNode } from 'react';
import { Card, CardSkeleton } from '@/components/ui/Card';
import { getDashboard } from '@/lib/admin/dashboard';
import { formatDuration } from '@/lib/admin/format';
import { load } from '@/lib/admin/load';
import { placesText } from '@/lib/admin/shared';
import { LoadError } from './LoadError';

const SHOWN = 6;
const GRID = 'grid gap-4 lg:grid-cols-2';

/** The three dashboard tiles, with their own loading and error states. The page calls requireAdmin() first. */
export function DashboardCounts() {
  return (
    <Suspense fallback={<div className={GRID}><CardSkeleton count={3} label="Loading the counts" /></div>}>
      <Counts />
    </Suspense>
  );
}

const LINK = 'inline-flex min-h-6 items-center text-link underline hover:text-link-hover';

async function Counts() {
  const loaded = await load('dashboard counts', () => getDashboard());
  if (!loaded) return <LoadError what="the counts" />;
  const { programs, inquiriesThisMonth, averageResponseMs } = loaded.data;
  const hidden = programs.length - SHOWN;

  return (
    <div className={GRID}>
      <Card className="grid content-start gap-3 lg:row-span-2">
        <div>
          <h2 className="text-xl">Enrollments per program</h2>
          <p className="text-ink-muted">Places filled, open programs first</p>
        </div>
        {programs.length === 0 ? (
          <p className="text-ink-muted">No open or closed programs yet.</p>
        ) : (
          <ul>
            {programs.slice(0, SHOWN).map(({ id, name, places, waitlist }) => (
              <li key={id} className="flex items-baseline justify-between gap-4 border-t border-line py-3">
                <Link href={`/admin/enrollments?program=${id}`} className={`${LINK} min-w-0 wrap-anywhere`}>{name}</Link>
                <span className="shrink-0 text-right">
                  <strong>{placesText(places)}</strong>
                  {waitlist > 0 && <span className="block text-sm text-ink-muted">{waitlist} on waitlist</span>}
                </span>
              </li>
            ))}
          </ul>
        )}
        {hidden > 0 && <p><Link href="/admin/enrollments" className={LINK}>See all enrollments ({hidden} more programs)</Link></p>}
      </Card>
      <Tile title="Inquiries this month" value={inquiriesThisMonth}>
        <Link href="/admin/inquiries" className={LINK}>See who is waiting for a call</Link>
      </Tile>
      <Tile title="Average time to call back" value={averageResponseMs === null ? 'No calls yet' : formatDuration(averageResponseMs)}>
        From question to Mark contacted
      </Tile>
    </div>
  );
}

function Tile({ title, value, children }: { title: string; value: ReactNode; children: ReactNode }) {
  return (
    <Card className="grid content-start gap-2">
      <h2 className="text-xl">{title}</h2>
      <p className="font-display text-3xl font-heavy text-heading">{value}</p>
      <p className="text-ink-muted">{children}</p>
    </Card>
  );
}
