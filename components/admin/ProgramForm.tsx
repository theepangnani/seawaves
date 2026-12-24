'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { saveProgram, setStatus } from '@/app/admin/(guarded)/programs/actions';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { Field, Input, Textarea } from '@/components/ui/Field';
import { Notice } from '@/components/ui/Notice';
import { Section } from '@/components/ui/Section';
import { Select } from '@/components/ui/Select';
import { useToast } from '@/components/ui/Toast';
import type { AdminProgram } from '@/lib/admin/programs';
import {
  AGE_GROUPS, EMPTY_PROGRAM, fieldErrors, MAX_COACHES, programSchema, slugify,
  type FieldErrors, type ProgramFormValues, type ProgramStatus,
} from '@/lib/forms/programSchema';
import { CoverField } from './CoverField';

const NO_ANSWER = 'That didn’t work. Check your connection and that you are still signed in, then try again.';

const DONE: Record<ProgramStatus, string> = {
  open: 'Program published',
  closed: 'Enrollment closed',
  archived: 'Program archived',
  draft: 'Program moved back to drafts',
};

type TextKey = Exclude<keyof ProgramFormValues, 'coaches' | 'cover_path'>;

export function ProgramForm({ program }: { program: AdminProgram | null }) {
  const router = useRouter();
  const toast = useToast();
  const form = useRef<HTMLFormElement>(null);
  const addCoach = useRef<HTMLButtonElement>(null);
  const [values, setValues] = useState(program?.values ?? EMPTY_PROGRAM);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [problem, setProblem] = useState<string | null>(null);
  const [failures, setFailures] = useState(0);
  const [busy, setBusy] = useState<'save' | ProgramStatus | null>(null);
  const [uploading, setUploading] = useState(false);
  const [confirming, setConfirming] = useState(false);
  // The address follows the title until it is typed by hand or the program exists.
  const [ownSlug, setOwnSlug] = useState(program !== null);

  const status: ProgramStatus = program?.status ?? 'draft';
  const isDraft = status === 'draft';

  useEffect(() => {
    if (failures) form.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
  }, [failures]);

  function fail(message: string, fields: FieldErrors = {}) {
    setErrors(fields);
    setProblem(message);
    setFailures((n) => n + 1);
  }

  function change(patch: Partial<ProgramFormValues>, cleared = Object.keys(patch)) {
    setValues((current) => ({ ...current, ...patch }));
    setErrors((current) => Object.fromEntries(Object.entries(current).filter(([key]) => !cleared.includes(key))));
  }

  const text = (key: TextKey) => ({
    name: key,
    value: values[key],
    onChange: (event: { target: { value: string } }) => change({ [key]: event.target.value }),
  });

  /** Saves, then changes the status if asked to. */
  async function run(kind: 'save' | ProgramStatus) {
    if (busy) return;
    if (uploading) return toast('Wait for the image to finish uploading.', 'error');
    setProblem(null);
    const saves = kind === 'save' || kind === 'open';
    let id = program?.id ?? null;
    let leaving = false;

    if (saves) {
      const check = programSchema.safeParse(values);
      if (!check.success) {
        fail('Fix the highlighted fields, then save again.', fieldErrors(check.error));
        return;
      }
    }
    setBusy(kind);
    try {
      if (saves) {
        const saved = await saveProgram(id, values);
        if (!saved.ok) {
          fail(saved.message, saved.errors);
          return;
        }
        // From here a new program exists, so leave for its own page whatever happens next.
        leaving = id === null;
        id = saved.id;
        if (saved.warning) toast(saved.warning, 'error');
        else if (kind === 'save') toast(isDraft ? 'Draft saved' : 'Program saved');
      }
      if (kind !== 'save' && id) {
        const changed = await setStatus(id, kind);
        const done = status === 'closed' && kind === 'open' ? 'Enrollment reopened' : DONE[kind];
        toast(changed.ok ? done : changed.message, changed.ok ? 'success' : 'error');
      }
    } catch {
      toast(NO_ANSWER, 'error');
    } finally {
      if (leaving) router.replace(`/admin/programs/${id}/edit`);
      else {
        setBusy(null);
        router.refresh();
      }
    }
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    void run('save');
  }

  const button = (kind: 'save' | ProgramStatus, label: string, primary = false, loadingLabel = 'Saving…') => (
    <Button
      type={kind === 'save' ? 'submit' : 'button'}
      variant={primary ? 'primary' : 'secondary'}
      loading={busy === kind}
      loadingLabel={loadingLabel}
      onClick={kind === 'save' ? undefined : () => run(kind)}
    >
      {label}
    </Button>
  );

  return (
    <Section width="form">
      <form ref={form} onSubmit={submit} noValidate className="grid gap-12">
        <Group title="Basics">
          <Field label="Title" error={errors.title}>
            <Input
              {...text('title')}
              onChange={({ target }) => change(ownSlug ? { title: target.value } : { title: target.value, slug: slugify(target.value) })}
            />
          </Field>
          <Field
            label="Web address"
            help={program && !isDraft
              ? `The page is at /programs/${program.values.slug}. Changing this breaks links people have already shared.`
              : `The page will be at /programs/${values.slug || '…'}`}
            error={errors.slug}
          >
            <Input
              {...text('slug')}
              autoCapitalize="none"
              spellCheck={false}
              onChange={({ target }) => { setOwnSlug(target.value !== ''); change({ slug: target.value }); }}
            />
          </Field>
          <Field
            label="Description"
            help="Leave an empty line between paragraphs. Use **two stars** for bold, and start a line with - for a list."
            error={errors.description_md}
          >
            <Textarea {...text('description_md')} rows={8} />
          </Field>
        </Group>

        <Group title="Who and when">
          <Field label="Age group" error={errors.age_group}>
            <Select {...text('age_group')}>
              <option value="" disabled>Choose an age group</option>
              {AGE_GROUPS.map((group) => <option key={group}>{group}</option>)}
            </Select>
          </Field>
          <Pair>
            <Field label="Earliest birth year" optional error={errors.birth_year_min}>
              <Input {...text('birth_year_min')} inputMode="numeric" />
            </Field>
            <Field label="Latest birth year" optional error={errors.birth_year_max}>
              <Input {...text('birth_year_max')} inputMode="numeric" />
            </Field>
          </Pair>
          <Field label="Season" optional help="For example, Summer 2027" error={errors.season}>
            <Input {...text('season')} />
          </Field>
          <Pair>
            <Field label="Start date" optional error={errors.start_date}><Input {...text('start_date')} type="date" /></Field>
            <Field label="End date" optional error={errors.end_date}><Input {...text('end_date')} type="date" /></Field>
          </Pair>
          <Field label="Schedule" optional help="For example, Mondays 6:00 to 7:00 pm" error={errors.schedule_text}>
            <Input {...text('schedule_text')} />
          </Field>
          <Field label="Location" optional error={errors.location}><Input {...text('location')} /></Field>
        </Group>

        <Group title="Enrollment">
          <Pair>
            <Field label="Capacity" optional help="Extra families join the waitlist. Empty means no limit." error={errors.capacity}>
              <Input {...text('capacity')} inputMode="numeric" />
            </Field>
            <Field label="Enrollment deadline" optional help="Last day to enroll, Toronto time." error={errors.enroll_deadline}>
              <Input {...text('enroll_deadline')} type="date" />
            </Field>
          </Pair>
          <Field label="Price" optional help="For example, Free, or $120 by e-transfer" error={errors.price_text}>
            <Input {...text('price_text')} />
          </Field>
        </Group>

        <Group title="Cover and coaches">
          <CoverField
            path={values.cover_path}
            saved={program?.values.cover_path ?? null}
            error={errors.cover_path}
            uploading={uploading}
            onUploading={setUploading}
            onChange={(cover_path) => change({ cover_path })}
          />
          <div className="grid gap-4">
            <p className="text-ink-muted">Coach names stay private unless you turn on names under Privacy.</p>
            {values.coaches.map((name, i) => {
              const setCoaches = (coaches: string[]) => change({ coaches }, Object.keys(errors).filter((key) => key.startsWith('coaches')));
              return (
                <div key={i} className="grid items-start gap-2 sm:grid-cols-[1fr_auto]">
                  <Field label={`Coach ${i + 1}`} optional error={errors[`coaches.${i}`]}>
                    <Input
                      name={`coaches.${i}`}
                      value={name}
                      autoComplete="off"
                      // Only rows added by the button mount empty.
                      autoFocus={name === ''}
                      onChange={({ target }) => setCoaches(values.coaches.with(i, target.value))}
                    />
                  </Field>
                  <Button
                    variant="secondary"
                    aria-label={`Remove coach ${i + 1}`}
                    // Level with the input: past the label and the gap under it.
                    className="justify-self-start sm:mt-[calc(var(--spacing-6)+var(--spacing-1))]"
                    onClick={() => {
                      setCoaches(values.coaches.toSpliced(i, 1));
                      addCoach.current?.focus();
                    }}
                  >
                    Remove
                  </Button>
                </div>
              );
            })}
            <Button
              ref={addCoach}
              variant="secondary"
              disabled={values.coaches.length >= MAX_COACHES}
              className="justify-self-start"
              onClick={() => change({ coaches: [...values.coaches, ''] })}
            >
              Add coach
            </Button>
          </div>
        </Group>

        {/* The space below keeps a toast from covering the buttons. */}
        <div className="grid gap-4 border-t border-line pt-8 pb-16">
          {problem && <Notice tone="danger" role="alert">{problem}</Notice>}
          <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
            {isDraft
              ? <>{button('open', 'Publish', true, 'Publishing…')}{button('save', 'Save draft')}</>
              : button('save', 'Save', true)}
            {status === 'open' && button('closed', 'Close enrollment', false, 'Closing…')}
            {status === 'closed' && button('open', 'Reopen enrollment', false, 'Reopening…')}
            {status === 'archived' && button('draft', 'Move to drafts', false, 'Moving…')}
            {program && status !== 'archived' && (
              <Button variant="secondary" onClick={() => setConfirming(true)} className="sm:ml-auto">Archive program</Button>
            )}
          </div>
        </div>
      </form>

      <Dialog
        open={confirming}
        onClose={() => setConfirming(false)}
        title="Archive this program?"
        actions={
          <>
            <Button variant="secondary" onClick={() => setConfirming(false)}>Cancel</Button>
            <Button variant="danger" onClick={() => { setConfirming(false); void run('archived'); }}>Archive program</Button>
          </>
        }
      >
        <p>Its page comes off the website and shared links stop working. Enrollments are kept, and you can move it back to drafts later.</p>
      </Dialog>
    </Section>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <fieldset className="grid min-w-0 gap-6">
      <legend className="mb-6"><h2 className="text-2xl">{title}</h2></legend>
      {children}
    </fieldset>
  );
}

const Pair = ({ children }: { children: ReactNode }) => <div className="grid items-start gap-6 sm:grid-cols-2">{children}</div>;
