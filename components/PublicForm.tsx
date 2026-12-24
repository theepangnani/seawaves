'use client';

import { unstable_rethrow } from 'next/navigation';
import Link from 'next/link';
import {
  startTransition, useActionState, useEffect, useRef, useState, useTransition, type FormEvent, type ReactNode,
} from 'react';
import { HONEYPOT, type FormAction, type FormState } from '@/lib/forms/formState';
import { Button } from './ui/Button';
import { Notice } from './ui/Notice';

const OFFLINE: FormState = {
  message: { text: "We couldn't reach the website. Check your connection and try again. What you typed is still here." },
};

/**
 * Submitting for the public forms. The browser checks first, so typing mistakes don't use up the visitor's
 * rate limit. Fields keep what was typed whatever happens: React only resets a form it submits itself, and
 * a lost connection becomes a message instead of the error page. If the visitor submits before the scripts
 * load, the browser posts the form and the server's answer carries the values back.
 */
export function usePublicForm(action: FormAction, validate: (formData: FormData) => Record<string, string> | undefined) {
  const [postedState, formAction] = useActionState(action, {});
  const [clientState, setClientState] = useState<FormState>();
  const [pending, startSubmit] = useTransition();
  const formRef = useRef<HTMLFormElement>(null);
  const moveFocus = useRef(true);
  const state = clientState ?? postedState;

  useEffect(() => {
    if (!moveFocus.current || (!state.errors && !state.message)) return;
    moveFocus.current = false;
    const first = formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"], [data-form-message]');
    (first?.getAttribute('role') === 'radiogroup' ? first.querySelector('input') : first)?.focus();
  }, [state]);

  function answer(next: FormState) {
    moveFocus.current = true;
    setClientState(next);
  }

  /** A field being corrected drops its error at once. */
  function onChange({ target }: FormEvent<HTMLFormElement>) {
    const { name } = target as HTMLInputElement;
    if (!state.errors?.[name]) return;
    setClientState({ ...state, errors: Object.fromEntries(Object.entries(state.errors).filter(([field]) => field !== name)) });
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const formData = new FormData(event.currentTarget);
    const errors = validate(formData);
    if (errors) return answer({ errors });
    setClientState({});
    startSubmit(async () => {
      try {
        const next = await action({}, formData);
        startTransition(() => answer(next));
      } catch (error) {
        unstable_rethrow(error); // The redirect to the done page.
        startTransition(() => answer(OFFLINE));
      }
    });
  }

  return {
    formProps: { ref: formRef, action: formAction, onSubmit, onChange, noValidate: true },
    pending,
    sent: state.sent ?? false,
    errors: state.errors ?? {},
    message: state.message,
    values: postedState.values ?? {},
  };
}

/** The end of every public form: trap for bots, message about the whole form, submit button. */
export function FormFooter({ message, pending, loadingLabel, children }: {
  message: FormState['message'];
  pending: boolean;
  loadingLabel: string;
  children: ReactNode;
}) {
  return (
    <div className="grid gap-4">
      <div aria-hidden="true" className="absolute size-px overflow-hidden opacity-0">
        <label>Leave this field empty <input type="text" name={HONEYPOT} tabIndex={-1} autoComplete="off" /></label>
      </div>
      {message && (
        <Notice tone="danger" role="alert" tabIndex={-1} data-form-message>
          <p className="font-semibold">{message.text}</p>
          {message.contact && <p><Link href="/contact" className="text-link underline hover:text-link-hover">Go to the contact page</Link></p>}
        </Notice>
      )}
      <Button type="submit" loading={pending} loadingLabel={loadingLabel} className="w-full text-lg">{children}</Button>
    </div>
  );
}
