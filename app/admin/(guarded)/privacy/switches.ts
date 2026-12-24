import type { PiiSwitch } from '@/lib/pii/redact';

const NOT_USED = 'No page on the website shows this yet.';

/** `field` completes "This will show … publicly on the website." */
export const SWITCHES: Record<PiiSwitch, { label: string; field: string; description: string }> = {
  pii_names: {
    label: 'Names',
    field: 'coach names',
    description: "Coach names on program pages. Children's and parents' names are not shown.",
  },
  pii_age: { label: 'Age and date of birth', field: 'ages and dates of birth', description: `Ages and dates of birth. ${NOT_USED}` },
  pii_phone: { label: 'Phone numbers', field: 'phone numbers', description: `Personal phone numbers. ${NOT_USED}` },
  pii_email: { label: 'Email addresses', field: 'email addresses', description: `Personal email addresses. ${NOT_USED}` },
  pii_jersey: { label: 'Jersey numbers', field: 'jersey numbers', description: `Jersey numbers of players. ${NOT_USED}` },
  pii_photos: {
    label: 'Identifiable photos and videos',
    field: 'photos and videos where a child can be recognised',
    description: `Photos and videos where a child can be recognised. A parent's photo consent is needed as well. ${NOT_USED}`,
  },
};
