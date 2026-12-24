import type { PiiSwitch } from '@/lib/pii/redact';

const NOT_USED = 'No page on the website shows these yet.';

/** `field` completes "This will show … publicly on the website." */
export const SWITCHES: Record<PiiSwitch, { label: string; field: string; description: string }> = {
  pii_names: {
    label: 'Names',
    field: 'coach names',
    description: "Coach names on program pages. Children's and parents' names are not shown.",
  },
  pii_age: { label: 'Age and date of birth', field: 'ages and dates of birth', description: NOT_USED },
  pii_phone: { label: 'Phone numbers', field: 'phone numbers', description: NOT_USED },
  pii_email: { label: 'Email addresses', field: 'email addresses', description: NOT_USED },
  pii_jersey: { label: 'Jersey numbers', field: 'jersey numbers', description: NOT_USED },
  pii_photos: {
    label: 'Identifiable photos and videos',
    field: 'photos and videos where a child can be recognised',
    description: `Where a child can be recognised. A parent's photo consent is needed as well. ${NOT_USED}`,
  },
};
