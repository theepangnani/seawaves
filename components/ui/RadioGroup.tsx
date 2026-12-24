'use client';

import { useId, type ReactNode } from 'react';
import { describedBy, FieldMessages } from './Field';

type RadioGroupProps = {
  name: string;
  /** The question. */
  label: ReactNode;
  options: readonly { value: string; label: ReactNode }[];
  defaultValue?: string;
  help?: ReactNode;
  error?: ReactNode;
};

/** One required answer out of a few. Carries its own label, help and error; do not wrap it in a Field. */
export function RadioGroup({ name, label, options, defaultValue, help, error }: RadioGroupProps) {
  const id = useId();
  return (
    <div
      role="radiogroup"
      aria-labelledby={`${id}-label`}
      aria-required="true"
      aria-invalid={error ? true : undefined}
      aria-describedby={describedBy(id, help, error)}
      className="group grid gap-1"
    >
      <p id={`${id}-label`} className="font-semibold text-heading">{label}</p>
      <div className="flex flex-wrap gap-x-8">
        {options.map((option) => (
          <label key={option.value} className="flex min-h-11 cursor-pointer items-center gap-3 pr-4">
            <span className="relative size-6 shrink-0">
              <input
                type="radio"
                name={name}
                value={option.value}
                defaultChecked={option.value === defaultValue}
                className="peer size-6 cursor-[inherit] appearance-none rounded-full border-2 border-line-control bg-raised transition-swell checked:border-action hover:border-heading group-aria-invalid:border-danger"
              />
              <span aria-hidden="true" className="pointer-events-none absolute inset-0 m-auto hidden size-3 rounded-full bg-action peer-checked:block" />
            </span>
            <span>{option.label}</span>
          </label>
        ))}
      </div>
      <FieldMessages id={id} help={help} error={error} />
    </div>
  );
}
