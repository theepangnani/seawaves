'use client';

import { useState } from 'react';
import { useAdminAction } from '@/components/admin/useAdminAction';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Field } from '@/components/ui/Field';
import { Select } from '@/components/ui/Select';
import { Icon } from '@/components/ui/icons';
import { ENROLLMENT_STATUSES, filledAfter, placesText, STATUS_LABELS, takesPlace, type EnrollmentStatus, type Places } from '@/lib/admin/shared';
import { setEnrollmentStatus } from '../actions';

type StatusFormProps = { id: string; status: EnrollmentStatus; places: Places; ageFlag: boolean };

export function StatusForm({ id, status, places, ageFlag }: StatusFormProps) {
  const [next, setNext] = useState(status);
  const [run, pending] = useAdminAction();

  const after = { ...places, filled: filledAfter(places.filled, status, next) };
  const goesOver = after.filled > places.filled && places.capacity !== null && after.filled > places.capacity;
  // "Check age" is for a birth year that doesn't fit, so it is offered only then.
  const options = ENROLLMENT_STATUSES.filter((value) => value !== 'flagged' || ageFlag || status === 'flagged');

  return (
    <Card>
      <form
        className="grid gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          if (!pending) run(() => setEnrollmentStatus(id, status, next));
        }}
      >
        <h2 className="text-xl">Change status</h2>
        <p>Places filled: <strong>{placesText(places)}</strong></p>
        <Field label="Status">
          <Select name="status" value={next} onChange={(event) => setNext(event.target.value as EnrollmentStatus)}>
            {options.map((value) => <option key={value} value={value}>{STATUS_LABELS[value]}</option>)}
          </Select>
        </Field>
        <div aria-live="polite">
          {goesOver && (
            <p className="flex items-start gap-2 rounded-md bg-warning-tint p-3 font-semibold text-warning">
              <Icon name="alert" />
              <span>This program is full. Saving makes it {placesText(after)} places filled.</span>
            </p>
          )}
          {status !== next && takesPlace(status) && !takesPlace(next) && (
            <p className="text-ink-muted">This frees one place. Nobody moves up from the waitlist automatically.</p>
          )}
        </div>
        <p className="text-sm text-ink-muted">Parents are not emailed when you change a status.</p>
        <Button type="submit" loading={pending} loadingLabel="Saving…" className="justify-self-start">Save</Button>
      </form>
    </Card>
  );
}
