'use client';

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { cx } from '@/lib/cx';
import { Icon } from './icons';

type ToastTone = 'success' | 'error';
type ToastItem = { id: number; message: string; tone: ToastTone };

const SUCCESS_MS = 8000;

const ToastContext = createContext<((message: string, tone?: ToastTone) => void) | null>(null);

/** `const toast = useToast(); toast('Program saved')` or `toast('Could not save. Try again.', 'error')`. */
export function useToast() {
  const show = useContext(ToastContext);
  if (!show) throw new Error('useToast must be used inside ToastProvider');
  return show;
}

/** The visual part on its own, for the styleguide and tests. */
export function ToastMessage({ message, tone, onDismiss }: Omit<ToastItem, 'id'> & { onDismiss: () => void }) {
  return (
    <div
      data-surface="light"
      className={cx(
        'pointer-events-auto flex w-full max-w-dialog animate-surface items-center gap-3 rounded-md border-2 bg-raised py-1 pr-1 pl-4 shadow-lift',
        tone === 'error' ? 'border-danger' : 'border-success',
      )}
    >
      <Icon name={tone === 'error' ? 'alert' : 'check'} className={tone === 'error' ? 'text-danger' : 'text-success'} />
      <p className="grow font-semibold">{message}</p>
      <button
        type="button"
        aria-label="Dismiss message"
        onClick={onDismiss}
        className="grid size-11 shrink-0 place-items-center rounded-md text-heading transition-swell hover:bg-tint"
      >
        <Icon name="close" />
      </button>
    </div>
  );
}

function TimedToast({ item, onDismiss }: { item: ToastItem; onDismiss: (id: number) => void }) {
  const [held, setHeld] = useState(false);
  // Errors stay until dismissed. Pointing at or focusing a toast pauses its timer.
  useEffect(() => {
    if (item.tone === 'error' || held) return;
    const timer = setTimeout(() => onDismiss(item.id), SUCCESS_MS);
    return () => clearTimeout(timer);
  }, [item, held, onDismiss]);

  return (
    <div
      className="flex w-full justify-center"
      onPointerEnter={() => setHeld(true)}
      onPointerLeave={() => setHeld(false)}
      onFocus={() => setHeld(true)}
      onBlur={() => setHeld(false)}
    >
      <ToastMessage message={item.message} tone={item.tone} onDismiss={() => onDismiss(item.id)} />
    </div>
  );
}

let nextId = 0;

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const dismiss = useCallback((id: number) => setItems((all) => all.filter((item) => item.id !== id)), []);
  const show = useCallback((message: string, tone: ToastTone = 'success') => {
    const id = nextId++;
    setItems((all) => [...all, { id, message, tone }]);
  }, []);

  return (
    <ToastContext value={show}>
      {children}
      <div role="status" aria-atomic="false" className="pointer-events-none fixed inset-x-0 bottom-0 z-50 grid justify-items-center gap-2 p-4">
        {items.map((item) => <TimedToast key={item.id} item={item} onDismiss={dismiss} />)}
      </div>
    </ToastContext>
  );
}
