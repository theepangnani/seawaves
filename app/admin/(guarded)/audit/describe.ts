import type { AuditRow } from '@/lib/admin/auditLog';
import { STATUS_LABELS } from '@/lib/admin/shared';
import { SWITCHES } from '../privacy/switches';

const ACTIONS: Record<string, string> = {
  export: 'Exported enrollments (CSV)',
  enrollment_status: 'Changed an enrollment',
  enrollment_delete: 'Deleted an enrollment',
  enrollment_delete_failed: 'Deleting an enrollment did not work',
  inquiry_contacted: 'Marked an inquiry contacted',
};

const value = (raw: unknown): string => {
  if (raw === null || raw === undefined || raw === '') return 'empty';
  if (typeof raw === 'boolean') return raw ? 'on' : 'off';
  if (typeof raw === 'string') return Object.hasOwn(STATUS_LABELS, raw) ? STATUS_LABELS[raw as keyof typeof STATUS_LABELS] : raw;
  return JSON.stringify(raw);
};

const words = (key: string) => {
  const text = key.replaceAll('_', ' ');
  return text.charAt(0).toUpperCase() + text.slice(1);
};

/** One entry in plain words. Actions this list doesn't know, such as program edits, still read sensibly. */
export function describeAudit({ action, before, after }: Pick<AuditRow, 'action' | 'before' | 'after'>): { title: string; changes: string[] } {
  if (action === 'pii_switch' || action === 'pii_switch_failed') {
    const [name, on] = Object.entries(after ?? {})[0] ?? ['', false];
    const label = Object.hasOwn(SWITCHES, name) ? SWITCHES[name as keyof typeof SWITCHES].label : words(name);
    const state = (raw: unknown) => (raw === true ? 'On' : 'Off');
    if (action === 'pii_switch_failed') return { title: `Turning ${on ? 'on' : 'off'} did not work: ${label}`, changes: [] };
    return { title: `Turned ${on ? 'on' : 'off'}: ${label}`, changes: [`${state(before?.[name])} to ${state(on)}`] };
  }
  const title = Object.hasOwn(ACTIONS, action) ? ACTIONS[action] : words(action);
  // The title already says these.
  if (action === 'export' || action === 'inquiry_contacted') return { title, changes: [] };
  const keys = [...new Set([...Object.keys(before ?? {}), ...Object.keys(after ?? {})])];
  return {
    title,
    changes: keys.map((key) => {
      const to = value(after?.[key]);
      return before && key in before ? `${words(key)}: ${value(before[key])} to ${to}` : `${words(key)}: ${to}`;
    }),
  };
}
