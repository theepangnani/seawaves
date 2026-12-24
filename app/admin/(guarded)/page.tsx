import type { Metadata } from 'next';
import Link from 'next/link';
import { Card, CARD_LINK } from '@/components/ui/Card';
import { PageHeader } from '@/components/ui/PageHeader';
import { Section } from '@/components/ui/Section';
import { requireAdmin } from '@/lib/auth/requireAdmin';

const AREAS = [
  { href: '/admin/programs', title: 'Programs', text: 'Create programs, publish them and close enrollment.' },
  { href: '/admin/enrollments', title: 'Enrollments', text: 'See who enrolled, check ages and export lists.' },
  { href: '/admin/inquiries', title: 'Inquiries', text: 'Read questions from parents and mark them contacted.' },
  { href: '/admin/privacy', title: 'Privacy', text: 'Choose what the public website may show about people.' },
] as const;

export async function generateMetadata(): Promise<Metadata> {
  await requireAdmin();
  return { title: 'Dashboard' };
}

export default async function DashboardPage() {
  await requireAdmin();
  return (
    <>
      <PageHeader title="Dashboard" intro="Manage the Seawaves Academy website." />
      <Section>
        {/* Stream S5's DashboardCounts goes here at integration. */}
        <ul className="grid gap-4 sm:grid-cols-2">
          {AREAS.map(({ href, title, text }) => (
            <li key={href} className="grid">
              <Card interactive>
                <h2 className="text-xl"><Link href={href} className={CARD_LINK}>{title}</Link></h2>
                <p className="pt-1 text-ink-muted">{text}</p>
              </Card>
            </li>
          ))}
        </ul>
      </Section>
    </>
  );
}
