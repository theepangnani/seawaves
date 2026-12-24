'use client';

import { useState, useTransition } from 'react';
import { Button } from '@/components/ui/Button';
import { useToast } from '@/components/ui/Toast';
import { showMedicalNotes } from '../actions';

/** The notes are fetched only when an admin asks, and leave the page again with "Hide". */
export function MedicalNotes({ id, hasNotes }: { id: string; hasNotes: boolean }) {
  const [notes, setNotes] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const toast = useToast();

  if (!hasNotes) return 'None';

  const toggle = () => {
    if (notes !== null) return setNotes(null);
    start(async () => {
      const result = await showMedicalNotes(id).catch(() => ({ ok: false }) as const);
      if (result.ok) setNotes(result.notes);
      else toast('The medical notes could not be loaded. Reload the page and try again.', 'error');
    });
  };

  return (
    <div className="grid justify-items-start gap-3">
      <div aria-live="polite">{notes !== null && <p className="whitespace-pre-wrap">{notes}</p>}</div>
      <Button variant="secondary" loading={pending} loadingLabel="Loading…" onClick={toggle}>
        {notes === null ? 'Show medical notes' : 'Hide medical notes'}
      </Button>
    </div>
  );
}
