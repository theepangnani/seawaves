'use client';

import { useEffect, useId, useRef, type ReactNode } from 'react';
import { Icon } from './icons';

type DialogProps = {
  open: boolean;
  /** Called by the close button, Esc and a click on the backdrop. */
  onClose: () => void;
  title: string;
  children: ReactNode;
  /** Confirming button last; "Cancel" (secondary) first. */
  actions: ReactNode;
};

/** Native modal: the browser traps focus and returns it to the opener. */
export function Dialog({ open, onClose, title, children, actions }: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      data-surface="light"
      aria-labelledby={`${id}-title`}
      aria-describedby={`${id}-body`}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      // Covers closes the browser starts itself, so `open` never goes stale.
      onClose={() => open && onClose()}
      onClick={(event) => event.target === event.currentTarget && onClose()}
      className="m-auto w-[calc(100%-2rem)] max-w-dialog rounded-lg bg-raised p-0 shadow-dialog open:animate-surface"
    >
      <div className="grid gap-4 p-6">
        <div className="flex items-start justify-between gap-4">
          <h2 id={`${id}-title`} className="text-xl">{title}</h2>
          <button
            type="button"
            aria-label="Close"
            onClick={onClose}
            className="-mt-2 -mr-2 grid size-11 shrink-0 place-items-center rounded-md text-heading transition-swell hover:bg-tint"
          >
            <Icon name="close" />
          </button>
        </div>
        <div id={`${id}-body`}>{children}</div>
        <div className="flex flex-col-reverse gap-3 pt-2 sm:flex-row sm:justify-end">{actions}</div>
      </div>
    </dialog>
  );
}
