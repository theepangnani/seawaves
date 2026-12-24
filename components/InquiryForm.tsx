'use client';

import { useEffect, useRef } from 'react';
import { inquireAction } from '@/lib/actions/inquire';
import { parseForm, readForm } from '@/lib/forms/formState';
import { INQUIRY_AGE_GROUPS, INQUIRY_FIELDS, inquirySchema } from '@/lib/forms/inquirySchema';
import { FormFooter, usePublicForm } from './PublicForm';
import { Field, Input, Textarea } from './ui/Field';
import { Notice } from './ui/Notice';
import { Select } from './ui/Select';

const validate = (formData: FormData) => parseForm(inquirySchema, readForm(formData, INQUIRY_FIELDS)).errors;

/** Replaces the form, so focus moves here instead of being lost with the button. */
function Sent() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => ref.current?.focus(), []);
  return (
    <Notice tone="success" role="status" tabIndex={-1} ref={ref}>
      <p className="font-semibold">Thank you, we have your question.</p>
      <p>We&apos;ll contact you within 24 hours.</p>
    </Notice>
  );
}

/** The contact page's question form. */
export function InquiryForm() {
  const { formProps, pending, sent, errors, message, values } = usePublicForm(inquireAction, validate);
  if (sent) return <Sent />;
  return (
    <form {...formProps} className="grid gap-5">
      <Field label="Your name" error={errors.name}>
        <Input name="name" autoComplete="name" defaultValue={values.name} />
      </Field>
      <Field label="Phone" help="We call you back on this number." error={errors.phone}>
        <Input name="phone" type="tel" autoComplete="tel" defaultValue={values.phone} />
      </Field>
      <Field label="Age group" error={errors.ageGroup}>
        <Select name="ageGroup" defaultValue={values.ageGroup ?? ''}>
          <option value="" disabled>Choose an age group</option>
          {INQUIRY_AGE_GROUPS.map((group) => <option key={group}>{group}</option>)}
        </Select>
      </Field>
      <Field label="Your question" error={errors.question}>
        <Textarea name="question" defaultValue={values.question} />
      </Field>
      <p className="text-sm text-ink-muted">
        We use these details only to answer you. See the{' '}
        <a href="/privacy" target="_blank" className="text-link underline hover:text-link-hover">
          privacy notice (opens in a new tab)
        </a>.
      </p>
      <FormFooter message={message} pending={pending} loadingLabel="Sending…">Send question</FormFooter>
    </form>
  );
}
