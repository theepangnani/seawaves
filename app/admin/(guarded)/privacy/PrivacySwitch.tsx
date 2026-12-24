'use client';

import { useId, useState } from 'react';
import { useAdminAction } from '@/components/admin/useAdminAction';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { Switch } from '@/components/ui/Switch';
import { cx } from '@/lib/cx';
import type { PiiSwitch } from '@/lib/pii/redact';
import { setPiiSwitch } from './actions';
import { SWITCHES } from './switches';

/** Turning on asks first. Turning off is immediate. */
export function PrivacySwitch({ name, on }: { name: PiiSwitch; on: boolean }) {
  const { label, field, description } = SWITCHES[name];
  const id = useId();
  const [asking, setAsking] = useState(false);
  const [run, pending] = useAdminAction();
  const close = () => !pending && setAsking(false);

  return (
    <li className={cx('flex items-center justify-between gap-4 border-b border-line p-4 last:border-b-0', on && 'bg-warning-tint')}>
      <div className="min-w-0">
        <h2 id={`${id}-label`} className="font-body text-lg font-bold">{label}</h2>
        <p id={`${id}-description`} className="text-ink-muted">{description}</p>
      </div>
      <Switch
        checked={on}
        loading={pending && !asking}
        aria-labelledby={`${id}-label`}
        aria-describedby={`${id}-description`}
        onChange={(next) => (next ? setAsking(true) : run(() => setPiiSwitch(name, false)))}
        className="shrink-0"
      />
      <Dialog
        open={asking}
        onClose={close}
        title={`Turn on ${label.toLowerCase()}?`}
        actions={
          <>
            <Button variant="secondary" onClick={close}>Cancel</Button>
            <Button
              variant="danger"
              loading={pending}
              loadingLabel="Turning on…"
              onClick={() => run(async () => {
                const result = await setPiiSwitch(name, true);
                setAsking(false);
                return result;
              })}
            >
              Turn on
            </Button>
          </>
        }
      >
        <p>This will show <strong>{field}</strong> publicly on the website, to anyone, starting with the next page they open.</p>
      </Dialog>
    </li>
  );
}
