'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { ToastMessage, useToast } from '@/components/ui/Toast';

export function DialogDemo() {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  return (
    <div>
      <Button variant="secondary" onClick={() => setOpen(true)}>Open dialog</Button>
      <Dialog
        open={open}
        onClose={close}
        title="Archive this program?"
        actions={
          <>
            <Button variant="secondary" onClick={close}>Cancel</Button>
            <Button variant="danger" onClick={close}>Archive program</Button>
          </>
        }
      >
        <p>It disappears from the website. Its enrollments are kept, and you can reopen it later.</p>
      </Dialog>
    </div>
  );
}

export function ToastDemo() {
  const toast = useToast();
  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap gap-3">
        <Button variant="secondary" onClick={() => toast('Program saved')}>Show success toast</Button>
        <Button variant="secondary" onClick={() => toast('Could not save. Try again.', 'error')}>Show error toast</Button>
      </div>
      <ToastMessage tone="success" message="Program saved" onDismiss={() => {}} />
      <ToastMessage tone="error" message="Could not save. Try again." onDismiss={() => {}} />
    </div>
  );
}
