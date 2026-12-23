import { describe, expect, test } from 'vitest';
import { ALL_OFF, PII_SWITCHES, redact, type PiiSwitch } from '@/lib/pii/redact';

const row = {
  slug: 'u9-summer',
  title: 'U9 summer',
  names: ['ZZLEAK_COACH_A'],
  age: 8,
  phone: 'ZZLEAK_PHONE',
  email: 'ZZLEAK_EMAIL',
  jersey: 7,
  photos: ['ZZLEAK_PHOTO'],
  internal_note: 'ZZLEAK_NOTE',
};
const gated: Record<PiiSwitch, readonly (keyof typeof row)[]> = {
  pii_names: ['names'],
  pii_age: ['age'],
  pii_phone: ['phone'],
  pii_email: ['email'],
  pii_jersey: ['jersey'],
  pii_photos: ['photos'],
};
const fields = { allow: ['slug', 'title'] as const, gated };
const open = { slug: row.slug, title: row.title };

describe('redact', () => {
  test('every switch off: only the allow-list, and gated keys are absent, not undefined', () => {
    const result = redact(row, fields, ALL_OFF);
    expect(result).toStrictEqual(open);
    expect(JSON.stringify(result)).not.toContain('ZZLEAK');
  });

  // Every combination of the six switches.
  test.each(Array.from({ length: 2 ** PII_SWITCHES.length }, (_, bits) => bits))('switch combination %i', (bits) => {
    const settings = { ...ALL_OFF };
    const expected: Record<string, unknown> = { ...open };
    PII_SWITCHES.forEach((name, i) => {
      if (!(bits & (1 << i))) return;
      settings[name] = true;
      for (const key of gated[name]) expected[key] = row[key];
    });
    expect(redact(row, fields, settings)).toStrictEqual(expected);
  });

  test('a column nobody listed never appears, even with every switch on', () => {
    const allOn = Object.fromEntries(PII_SWITCHES.map((s) => [s, true])) as typeof ALL_OFF;
    expect(redact(row, fields, allOn)).not.toHaveProperty('internal_note');
  });

  test('a field listed as both open and gated stays gated', () => {
    expect(redact(row, { allow: ['slug', 'phone'], gated: { pii_phone: ['phone'] } }, ALL_OFF)).toStrictEqual({ slug: row.slug });
  });

  test('only a real true turns a switch on', () => {
    expect(redact(row, fields, { ...ALL_OFF, pii_phone: 'false' as unknown as boolean })).toStrictEqual(open);
  });

  test('refuses nested rows', () => {
    const nested = { coaches: [{ id: 1, display_name: 'ZZLEAK_COACH_A' }] };
    // @ts-expect-error nested values are also rejected by the types
    expect(() => redact(nested, { allow: ['coaches'] }, ALL_OFF)).toThrow('not a flat value');
  });
});
