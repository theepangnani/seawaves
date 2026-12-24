'use client';

import { useActionState, useEffect, useRef } from 'react';
import { Button } from '@/components/ui/Button';
import { Field, Input } from '@/components/ui/Field';
import { Notice } from '@/components/ui/Notice';
import { requestSignInLink, type LoginState } from './actions';

const PROBLEMS: Partial<Record<LoginState['status'], string>> = {
  limited: 'Too many attempts. Wait 15 minutes, then try again.',
  unavailable: 'Sign-in is not available right now. Try again in a few minutes.',
};

const START: LoginState = { status: 'idle', email: '' };

export function LoginForm({ linkFailed }: { linkFailed: boolean }) {
  const [state, action, pending] = useActionState(requestSignInLink, START);
  const result = useRef<HTMLHeadingElement>(null);
  const sent = state.status === 'sent';
  const problem = PROBLEMS[state.status];

  // The form is gone once the link is sent, so move focus to what replaced it.
  useEffect(() => {
    if (sent) result.current?.focus();
  }, [sent]);

  if (sent) {
    return (
      <div className="grid justify-items-start gap-4">
        <h2 ref={result} tabIndex={-1} className="text-2xl">Check your email</h2>
        <p>
          If <strong className="break-words">{state.email}</strong> belongs to an admin, a sign-in link is on its way.
          Open it in this browser within an hour. Only the newest link works, and only once.
        </p>
        <p className="text-ink-muted">No email? Check your spam folder. Wait a minute before asking for another link.</p>
        <p><a href="/admin/login" className="font-semibold text-link underline hover:text-link-hover">Use a different email</a></p>
      </div>
    );
  }

  return (
    <form action={action} noValidate className="grid gap-6">
      {problem && <Notice tone="danger" role="alert">{problem}</Notice>}
      {linkFailed && state.status === 'idle' && (
        <Notice tone="danger" role="alert">That sign-in link didn’t work. It may have expired, been used already or been opened in a different browser. Send a new one.</Notice>
      )}
      <Field
        label="Email"
        help="We’ll send you a link. No password needed."
        error={state.status === 'invalid' && 'Enter an email address, like name@example.com.'}
      >
        <Input key={state.email} name="email" type="email" autoComplete="email" defaultValue={state.email} />
      </Field>
      <Button type="submit" loading={pending} loadingLabel="Sending…" className="sm:justify-self-start">Send sign-in link</Button>
    </form>
  );
}
