import Link from 'next/link';
import { Hero } from '@/components/Hero';
import { ProgramCard } from '@/components/ProgramCard';
import { Section } from '@/components/ui/Section';
import Content from '@/content/home.mdx';
import { getOpenPrograms } from '@/lib/public/programs';

// Programs open, fill up and close at any time.
export const dynamic = 'force-dynamic';

const SHOWN = 3;

export default async function HomePage() {
  // Home still has its story to tell when the programs can't be read, so the band falls back to its short form.
  const programs = await getOpenPrograms().catch((error: unknown) => {
    console.error('Home programs:', error instanceof Error ? error.message : 'unknown');
    return [];
  });
  const shown = programs.filter(({ enrollState }) => enrollState !== 'deadline').slice(0, SHOWN);

  return (
    <>
      <Hero />
      {/* Always there: the wave above it needs a white band to run into. */}
      <Section title={shown.length > 0 ? 'Open for enrollment' : 'Programs'}>
        {shown.length > 0 ? (
          <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {shown.map((program) => <li key={program.slug}><ProgramCard program={program} headingLevel={3} /></li>)}
          </ul>
        ) : (
          <p className="max-w-prose">New programs open through the year. Contact us and we&apos;ll tell you what is coming for your child&apos;s age group.</p>
        )}
        <p><Link href="/programs" className="inline-flex min-h-11 items-center text-link underline hover:text-link-hover">See all programs</Link></p>
      </Section>
      <Content />
    </>
  );
}
