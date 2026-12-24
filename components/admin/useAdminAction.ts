'use client';

import { useTransition } from 'react';
import { useToast } from '@/components/ui/Toast';
import type { ActionResult } from '@/lib/admin/shared';

/** Runs a server action and shows its result as a toast. Warnings stay on screen, like errors. */
export function useAdminAction() {
  const toast = useToast();
  const [pending, start] = useTransition();
  const run = (action: () => Promise<ActionResult>, onOk?: () => void) =>
    start(async () => {
      try {
        const { ok, warn, message } = await action();
        toast(message, ok && !warn ? 'success' : 'error');
        if (ok) onOk?.();
      } catch {
        // No connection, or the session ended and the action answered 404.
        toast('That did not work. Reload the page, sign in again if asked, and try again.', 'error');
      }
    });
  return [run, pending] as const;
}
