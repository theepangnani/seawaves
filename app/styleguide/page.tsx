import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { AdminNav } from '@/components/AdminNav';
import { PublicShell } from '@/components/PublicShell';
import { Badge, StatusBadge, type Status } from '@/components/ui/Badge';
import { Button, ButtonLink } from '@/components/ui/Button';
import { Card, CARD_LINK, CardSkeleton } from '@/components/ui/Card';
import { Checkbox } from '@/components/ui/Checkbox';
import { EmptyState } from '@/components/ui/EmptyState';
import { Field, Input, Textarea } from '@/components/ui/Field';
import { PageHeader } from '@/components/ui/PageHeader';
import { Section } from '@/components/ui/Section';
import { Select } from '@/components/ui/Select';
import { DialogDemo, ToastDemo } from './demos';

export const metadata: Metadata = { title: 'Styleguide', robots: { index: false } };

const STATUSES: Status[] = ['draft', 'open', 'closed', 'archived', 'enrolled', 'waitlist', 'flagged', 'cancelled'];
const SWATCHES = [
  ['bg-navy-deep', 'navy-deep'], ['bg-navy', 'navy'], ['bg-accent', 'accent'], ['bg-accent-soft', 'accent-soft'],
  ['bg-tint', 'tint'], ['bg-page', 'page'], ['bg-flag', 'flag'],
] as const;

function Buttons() {
  return (
    <div className="flex flex-wrap gap-3">
      <Button>Enroll now</Button>
      <Button variant="secondary">Contact us</Button>
      <Button variant="danger">Archive program</Button>
      <Button loading loadingLabel="Saving…">Save</Button>
      <Button disabled>Publish</Button>
      <ButtonLink href="/programs" variant="secondary">See programs</ButtonLink>
    </div>
  );
}

/** Development only: the page the visual loop runs on. */
export default function Styleguide() {
  if (process.env.NODE_ENV === 'production') notFound();
  return (
    <PublicShell>
      <PageHeader
        title="Styleguide"
        intro="Every shared component in every state."
        status={<StatusBadge status="open" />}
        action={<Button>Enroll now</Button>}
      />

      <Section title="Colour and type">
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
          {SWATCHES.map(([swatch, name]) => (
            <li key={name} className="grid gap-1 text-sm">
              <span className={`h-16 rounded-md border border-line ${swatch}`} />
              {name}
            </li>
          ))}
        </ul>
        <div className="grid max-w-prose gap-3">
          <p className="font-display text-5xl font-heavy text-heading">The waves never stop</p>
          <h3 className="text-2xl">U13 rep program</h3>
          <p>
            Body text is Inter at 16px. It carries dates, addresses and instructions, so it stays plain.{' '}
            <a href="#states" className="text-link underline hover:text-link-hover">Links look like this</a>.
          </p>
          <p className="text-sm text-ink-muted">Small muted text, for help and captions.</p>
        </div>
      </Section>

      <Section title="Buttons" surface="tint"><Buttons /></Section>
      <Section title="Buttons on navy" surface="navy" intro="Same components. The surface changes the tokens.">
        <Buttons />
      </Section>

      <Section title="Form controls" width="form">
        <Field label="Email" help="We only use this about your enrollment.">
          <Input type="email" autoComplete="email" />
        </Field>
        <Field label="Phone" error="Enter a 10-digit phone number, like 905 555 0100.">
          <Input type="tel" autoComplete="tel" defaultValue="905 555" />
        </Field>
        <Field label="Age group">
          <Select defaultValue="">
            <option value="" disabled>Choose an age group</option>
            <option>U9</option>
            <option>U13</option>
            <option>U16</option>
          </Select>
        </Field>
        <Field label="Medical notes" optional help="Only the club's administrators can read this."><Textarea /></Field>
        <Field label="Program" help="Set by the page you came from."><Input disabled defaultValue="U9 development" /></Field>
        <Checkbox label="I agree to photos of my child being used by the club." help="You can change this later by contacting us." />
        <Checkbox label="I have read the privacy notice." error="Tick this box to continue." />
        <Checkbox label="Send me news about the next season." defaultChecked />
        <Checkbox label="Not available yet" disabled />
      </Section>

      <Section title="Status" surface="tint">
        <div className="flex flex-wrap gap-2">
          {STATUSES.map((status) => <StatusBadge key={status} status={status} />)}
          <Badge tone="info">Info</Badge>
        </div>
      </Section>

      <Section title="Cards">
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          <Card interactive className="grid content-start gap-2">
            <div><StatusBadge status="open" /></div>
            <h3 className="text-xl"><a href="#states" className={CARD_LINK}>U9 summer development</a></h3>
            <p className="text-ink-muted">May to September, Markham</p>
          </Card>
          <Card className="grid content-start gap-2">
            <h3 className="text-xl">Plain card</h3>
            <p className="text-ink-muted">For grouped facts. It does not lift, because it is not a link.</p>
          </Card>
          <CardSkeleton label="Loading programs" />
        </div>
      </Section>

      <Section title="Empty and error" surface="tint" id="states">
        <div className="grid items-start gap-6 lg:grid-cols-2">
          <EmptyState
            title="No open programs right now"
            headingLevel={3}
            action={<ButtonLink href="/contact" variant="secondary">Contact us</ButtonLink>}
          >
            Tell us your child&apos;s age group and we&apos;ll let you know what is coming.
          </EmptyState>
          <EmptyState
            tone="error"
            title="Enrollments did not load"
            headingLevel={3}
            action={<Button variant="secondary">Try again</Button>}
          >
            Nothing was lost. Check your connection, then try again.
          </EmptyState>
        </div>
      </Section>

      <Section title="Dialog and toast">
        <DialogDemo />
        <ToastDemo />
      </Section>

      <Section title="Admin navigation"><AdminNav /></Section>
    </PublicShell>
  );
}
