'use client';

import { useRouter } from 'next/navigation';
import { useTransition } from 'react';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';

/** For an admin list that failed to load. */
export function LoadError({ what }: { what: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <EmptyState
      tone="error"
      title={`We couldn't load ${what}`}
      action={
        <Button variant="secondary" loading={pending} loadingLabel="Loading…" onClick={() => start(() => router.refresh())}>
          Try again
        </Button>
      }
    >
      Nothing is lost. Check your connection and try again.
    </EmptyState>
  );
}
