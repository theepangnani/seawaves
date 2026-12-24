'use client';

import { useAdminAction } from '@/components/admin/useAdminAction';
import { Button } from '@/components/ui/Button';
import { markContacted } from './actions';

export function MarkContacted({ id, name }: { id: string; name: string }) {
  const [run, pending] = useAdminAction();
  return (
    <Button
      className="shrink-0"
      aria-label={pending ? undefined : `Mark contacted: ${name}`}
      loading={pending}
      loadingLabel="Saving…"
      onClick={() => run(() => markContacted(id))}
    >
      Mark contacted
    </Button>
  );
}
