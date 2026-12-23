'use client';

import { createContext, useContext, useId, type ComponentProps, type ReactNode } from 'react';
import { cx } from '@/lib/cx';
import { Icon } from './icons';

type FieldContextValue = {
  id: string;
  required: boolean;
  invalid: boolean;
  describedBy: string | undefined;
};

const FieldContext = createContext<FieldContextValue | null>(null);

/** Wires a control to its Field. Use it when adding another control type. */
export function useFieldControl() {
  const field = useContext(FieldContext);
  if (!field) return {};
  return {
    id: field.id,
    required: field.required,
    'aria-invalid': field.invalid || undefined,
    'aria-describedby': field.describedBy,
  };
}

export const CONTROL =
  'block min-h-11 w-full rounded-md border-2 border-line-control bg-raised px-3 py-2 font-body text-base text-ink transition-swell placeholder:text-ink-muted hover:border-heading aria-invalid:border-danger disabled:cursor-not-allowed disabled:border-line disabled:bg-disabled disabled:text-on-disabled';

/** The message area under a control. The live region stays mounted so new errors are announced. */
export function FieldMessages({ id, help, error }: { id: string; help?: ReactNode; error?: ReactNode }) {
  return (
    <>
      {help && <p id={`${id}-help`} className="text-sm text-ink-muted">{help}</p>}
      <div id={`${id}-error`} aria-live="polite">
        {error && (
          <p className="flex items-start gap-1 text-sm font-semibold text-danger">
            <Icon name="alert" /> <span>{error}</span>
          </p>
        )}
      </div>
    </>
  );
}

export const describedBy = (id: string, help: ReactNode, error: ReactNode) =>
  [help && `${id}-help`, error && `${id}-error`].filter(Boolean).join(' ') || undefined;

type FieldProps = {
  label: ReactNode;
  help?: ReactNode;
  /** Says what is wrong and how to fix it. */
  error?: ReactNode;
  /** Fields are required unless marked; optional ones say so in the label. */
  optional?: boolean;
  className?: string;
  /** One control: Input, Textarea or Select. */
  children: ReactNode;
};

export function Field({ label, help, error, optional = false, className, children }: FieldProps) {
  const id = useId();
  return (
    <FieldContext
      value={{ id, required: !optional, invalid: Boolean(error), describedBy: describedBy(id, help, error) }}
    >
      <div className={cx('grid gap-1', className)}>
        <label htmlFor={id} className="font-semibold text-heading">
          {label}
          {optional && <span className="font-normal text-ink-muted"> (optional)</span>}
        </label>
        {children}
        <FieldMessages id={id} help={help} error={error} />
      </div>
    </FieldContext>
  );
}

export function Input({ className, ...rest }: ComponentProps<'input'>) {
  return <input {...useFieldControl()} {...rest} className={cx(CONTROL, className)} />;
}

export function Textarea({ className, rows = 4, ...rest }: ComponentProps<'textarea'>) {
  return <textarea {...useFieldControl()} rows={rows} {...rest} className={cx(CONTROL, className)} />;
}
