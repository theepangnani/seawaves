'use client';

import Link from 'next/link';
import type { ComponentProps, ReactNode } from 'react';
import { cx } from '@/lib/cx';
import { Icon } from './icons';

export type ButtonVariant = 'primary' | 'secondary' | 'danger';

const BASE =
  'inline-flex min-h-11 items-center justify-center gap-2 rounded-md border-2 px-5 py-2 text-center font-body font-bold no-underline transition-swell active:translate-y-px';

const VARIANTS: Record<ButtonVariant, string> = {
  primary: 'border-action bg-action text-on-action hover:border-action-hover hover:bg-action-hover',
  secondary: 'border-line-control bg-transparent text-heading hover:border-heading hover:bg-tint-soft',
  danger: 'border-danger bg-danger text-on-danger hover:border-danger-hover hover:bg-danger-hover',
};

const DISABLED = 'border-disabled bg-disabled text-on-disabled active:translate-y-0';

type ButtonProps = ComponentProps<'button'> & {
  variant?: ButtonVariant;
  /** Shows a spinner, blocks repeat presses and keeps the button focusable. */
  loading?: boolean;
  /** Replaces the label while loading, e.g. "Saving…". */
  loadingLabel?: ReactNode;
};

/** One primary per screen. `danger` is for the confirming button of a destructive Dialog. */
export function Button({
  variant = 'primary',
  loading = false,
  loadingLabel,
  disabled,
  className,
  children,
  onClick,
  type = 'button',
  ...rest
}: ButtonProps) {
  return (
    <button
      {...rest}
      type={type}
      disabled={disabled}
      aria-disabled={loading || undefined}
      aria-busy={loading || undefined}
      onClick={loading ? (event) => event.preventDefault() : onClick}
      className={cx(BASE, disabled ? DISABLED : VARIANTS[variant], loading && 'cursor-progress', className)}
    >
      {loading && <Icon name="spinner" />}
      {loading ? (loadingLabel ?? children) : children}
    </button>
  );
}

type ButtonLinkProps = ComponentProps<typeof Link> & { variant?: Exclude<ButtonVariant, 'danger'> };

/** Looks like Button, navigates like a link. */
export function ButtonLink({ variant = 'primary', className, ...rest }: ButtonLinkProps) {
  return <Link {...rest} className={cx(BASE, VARIANTS[variant], className)} />;
}
