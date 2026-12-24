import Link from 'next/link';
import { LoadError } from '@/components/admin/LoadError';
import { PageHeader } from '@/components/ui/PageHeader';
import { Section } from '@/components/ui/Section';
import { load } from '@/lib/admin/load';
import { readSwitches } from '@/lib/admin/settings';
import { adminTitle } from '@/lib/admin/title';
import { requireAdmin } from '@/lib/auth/requireAdmin';
import { PII_SWITCHES } from '@/lib/pii/redact';
import { PrivacySwitch } from './PrivacySwitch';
import { SWITCHES } from './switches';

export const generateMetadata = adminTitle('Privacy');

export default async function PrivacyPage() {
  await requireAdmin();
  const loaded = await load('privacy switches', readSwitches);
  const on = loaded ? PII_SWITCHES.filter((name) => loaded.data[name]) : [];
  return (
    <>
      <PageHeader title="What the public can see" intro="While a switch is off, that information never leaves our server." />
      <Section width="prose">
        {loaded ? (
          <>
            <p role="status" className="text-lg font-semibold">
              {on.length === 0 ? 'Everything is off. No personal information is public.' : `Public now: ${on.map((name) => SWITCHES[name].label).join(', ')}.`}
            </p>
            <ul className="overflow-hidden rounded-lg border border-line">
              {PII_SWITCHES.map((name) => <PrivacySwitch key={name} name={name} on={loaded.data[name]} />)}
            </ul>
          </>
        ) : (
          <LoadError what="the switches" />
        )}
        <p>
          Every change is recorded in the <Link href="/admin/audit" className="text-link underline hover:text-link-hover">audit log</Link>.
        </p>
      </Section>
    </>
  );
}
