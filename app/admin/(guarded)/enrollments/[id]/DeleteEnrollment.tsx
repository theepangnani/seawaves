'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useAdminAction } from '@/components/admin/useAdminAction';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { deleteEnrollment } from '../actions';

export function DeleteEnrollment({ id }: { id: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [run, pending] = useAdminAction();
  const close = () => !pending && setOpen(false);

  return (
    <section className="grid justify-items-start gap-3 border-t border-line pt-6">
      <h2 className="text-xl">Delete this family&apos;s data</h2>
      <p className="max-w-prose text-ink-muted">Use this when a parent asks for their information to be removed. To take a child off the list, change the status to Cancelled instead.</p>
      <Button variant="secondary" onClick={() => setOpen(true)}>Delete enrollment</Button>
      <Dialog
        open={open}
        onClose={close}
        title="Delete this enrollment?"
        actions={
          <>
            <Button variant="secondary" onClick={close}>Cancel</Button>
            <Button
              variant="danger"
              loading={pending}
              loadingLabel="Deleting…"
              onClick={() => run(() => deleteEnrollment(id), () => router.replace('/admin/enrollments'))}
            >
              Delete enrollment
            </Button>
          </>
        }
      >
        <p>This removes the child&apos;s and parent&apos;s details, medical notes and consent record for good. It can&apos;t be undone.</p>
        <p className="mt-3">The email about this enrollment is not removed. Delete it from the committee&apos;s mailbox too.</p>
      </Dialog>
    </section>
  );
}
