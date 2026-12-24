export const PII_SWITCHES = ['pii_names', 'pii_age', 'pii_phone', 'pii_email', 'pii_jersey', 'pii_photos'] as const;

export type PiiSwitch = (typeof PII_SWITCHES)[number];
export type PiiSettings = Record<PiiSwitch, boolean>;

export const ALL_OFF: Readonly<PiiSettings> = {
  pii_names: false,
  pii_age: false,
  pii_phone: false,
  pii_email: false,
  pii_jersey: false,
  pii_photos: false,
};

type Scalar = string | number | boolean | null;
/** Flat values only. A nested row would carry fields nobody listed, so it can't be allowed through. */
type PublicValue = Scalar | undefined | readonly Scalar[];
type PublicKey<T> = { [K in keyof T]-?: T[K] extends PublicValue ? K : never }[keyof T];

const isScalar = (v: unknown) => v === null || ['string', 'number', 'boolean'].includes(typeof v);

/**
 * Builds the object a public page may see. Only fields named here are copied:
 * `allow` always, `gated` only while its switch is on. Fields that are undefined or switched off are absent.
 *
 *   redact(program, { allow: ['slug', 'title'], gated: { pii_names: ['coaches'] } }, settings)
 *
 * This is the last line of defence. Data whose switch is off should not have been fetched at all.
 */
export function redact<T extends object, A extends PublicKey<T>, G extends PublicKey<T> = never>(
  source: T,
  fields: { allow: readonly A[]; gated?: Partial<Record<PiiSwitch, readonly G[]>> },
  settings: PiiSettings,
): Pick<T, Exclude<A, G>> & Partial<Pick<T, G>> {
  const gated = Object.entries(fields.gated ?? {}) as [PiiSwitch, readonly G[]][];
  const gatedKeys = new Set<PropertyKey>(gated.flatMap(([, keys]) => keys));
  const on = gated.filter(([name]) => settings[name] === true).flatMap(([, keys]) => keys);

  const result: Record<PropertyKey, unknown> = {};
  // A field listed in both places stays gated.
  for (const key of [...fields.allow.filter((k) => !gatedKeys.has(k)), ...on]) {
    if (!Object.hasOwn(source, key)) continue;
    const value: unknown = source[key];
    if (value === undefined) continue;
    if (!isScalar(value) && !(Array.isArray(value) && value.every(isScalar))) {
      throw new TypeError(`redact: "${String(key)}" is not a flat value`);
    }
    result[key] = value;
  }
  return result as Pick<T, Exclude<A, G>> & Partial<Pick<T, G>>;
}
