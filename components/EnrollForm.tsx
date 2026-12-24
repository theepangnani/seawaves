'use client';

import { useId, type ReactNode } from 'react';
import { enrollAction } from '@/lib/actions/enroll';
import { ENROLL_FIELDS, enrollSchema } from '@/lib/forms/enrollSchema';
import { parseForm, readForm } from '@/lib/forms/formState';
import { FormFooter, usePublicForm } from './PublicForm';
import { Checkbox } from './ui/Checkbox';
import { Field, Input, Textarea } from './ui/Field';
import { RadioGroup } from './ui/RadioGroup';

const validate = (formData: FormData) => parseForm(enrollSchema, readForm(formData, ENROLL_FIELDS)).errors;

function Group({ title, children }: { title: string; children: ReactNode }) {
  const id = useId();
  return (
    <div role="group" aria-labelledby={id} className="grid gap-5">
      <h2 id={id} className="text-2xl">{title}</h2>
      {children}
    </div>
  );
}

type EnrollFormProps = {
  slug: string;
  /** The program is full, so this joins the waitlist. */
  waitlist: boolean;
  /** Parent confirmation emails are on. */
  emailsParent: boolean;
};

export function EnrollForm({ slug, waitlist, emailsParent }: EnrollFormProps) {
  const { formProps, pending, errors, message, values } = usePublicForm(enrollAction, validate);
  return (
    <form {...formProps} className="grid gap-10">
      <input type="hidden" name="slug" value={slug} />

      <Group title="About you">
        <Field label="Your name" error={errors.parentName}>
          <Input name="parentName" autoComplete="name" defaultValue={values.parentName} />
        </Field>
        <Field label="Email" help={emailsParent && 'We send your confirmation here.'} error={errors.parentEmail}>
          <Input name="parentEmail" type="email" autoComplete="email" defaultValue={values.parentEmail} />
        </Field>
        <Field label="Phone" error={errors.parentPhone}>
          <Input name="parentPhone" type="tel" autoComplete="tel" defaultValue={values.parentPhone} />
        </Field>
      </Group>

      <Group title="Your child">
        {/* Autofill is off here: it would fill in the parent's own name and birthday. */}
        <Field label="First name" error={errors.childFirst}>
          <Input name="childFirst" autoComplete="off" autoCapitalize="words" spellCheck={false} defaultValue={values.childFirst} />
        </Field>
        <Field label="Last name" error={errors.childLast}>
          <Input name="childLast" autoComplete="off" autoCapitalize="words" spellCheck={false} defaultValue={values.childLast} />
        </Field>
        <Field label="Date of birth" error={errors.childDob}>
          <Input name="childDob" type="date" autoComplete="off" defaultValue={values.childDob} />
        </Field>
      </Group>

      <Group title="Health and consent">
        <Field label="Emergency contact" help="Name and phone number" error={errors.emergencyContact}>
          <Input name="emergencyContact" autoComplete="off" autoCapitalize="words" defaultValue={values.emergencyContact} />
        </Field>
        <Field
          label="Medical notes or allergies"
          help="Only club administrators can read this."
          error={errors.medicalNotes}
          optional
        >
          <Textarea name="medicalNotes" rows={3} autoComplete="off" defaultValue={values.medicalNotes} />
        </Field>
        <RadioGroup
          name="photoConsent"
          label="May the club use photos of your child?"
          options={[{ value: 'yes', label: 'Yes' }, { value: 'no', label: 'No' }]}
          defaultValue={values.photoConsent}
          error={errors.photoConsent}
        />
        <Checkbox
          name="privacy"
          required
          defaultChecked={values.privacy === 'on'}
          error={errors.privacy}
          label={
            <>
              I have read and agree to the{' '}
              <a href="/privacy" target="_blank" className="text-link underline hover:text-link-hover">
                privacy notice (opens in a new tab)
              </a>.
            </>
          }
        />
      </Group>

      <FormFooter message={message} pending={pending} loadingLabel="Sending…">
        {waitlist ? 'Join waitlist' : 'Enroll now'}
      </FormFooter>
    </form>
  );
}
