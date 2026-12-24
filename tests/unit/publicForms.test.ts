import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { ageOn, clubToday, ENROLL_FIELDS, enrollSchema } from '@/lib/forms/enrollSchema';
import { parseForm, readForm, tooManyAttempts } from '@/lib/forms/formState';
import { INQUIRY_AGE_GROUPS, inquirySchema } from '@/lib/forms/inquirySchema';

const enrollment = {
  parentName: 'ZZLEAK_ Parent', parentEmail: 'zzleak@example.test', parentPhone: '(416) 555-0150',
  childFirst: 'ZZLEAK_First', childLast: 'ZZLEAK_Last', childDob: '2019-05-04',
  emergencyContact: 'ZZLEAK_Aunt 416 555 0151', medicalNotes: '', photoConsent: 'no', privacy: 'on',
};
const inquiry = { name: 'ZZLEAK_ Asker', phone: '416-555-0152', ageGroup: 'U13', question: 'When do you start?' };

beforeEach(() => { vi.useFakeTimers({ now: new Date('2026-12-24T02:00:00Z') }); }); // Still the 23rd in Toronto.
afterEach(() => { vi.useRealTimers(); });

test('a complete enrollment passes, with typed answers turned into data', () => {
  const { data } = parseForm(enrollSchema, { ...enrollment, medicalNotes: ' Peanuts\r\nBee stings ' });
  expect(data).toMatchObject({ photoConsent: false, medicalNotes: 'Peanuts\nBee stings', childDob: '2019-05-04' });
});

test('an empty form names every required field, and only those', () => {
  const { errors } = parseForm(enrollSchema, readForm(new FormData(), ENROLL_FIELDS));
  expect(Object.keys(errors!).sort()).toEqual(ENROLL_FIELDS.filter((field) => field !== 'medicalNotes').sort());
});

test.each([
  ['parentName', '   '],
  ['parentName', 'x'.repeat(101)],
  ['parentEmail', 'not-an-address'],
  ['parentEmail', 'a@example.test, b@example.test'],
  ['parentPhone', '555-0150'],
  ['parentPhone', 'call me 4165550150'],
  ['childDob', '2019-02-30'],
  ['childDob', '04/05/2019'],
  ['childDob', '2026-12-24'],
  ['childDob', '0019-05-04'],
  ['emergencyContact', 'ZZLEAK_Aunt'],
  ['medicalNotes', 'x'.repeat(2001)],
  ['photoConsent', ''],
  ['photoConsent', 'maybe'],
  ['privacy', ''],
])('rejects %s = %j', (field, value) => {
  expect(Object.keys(parseForm(enrollSchema, { ...enrollment, [field]: value }).errors!)).toEqual([field]);
});

test('line breaks in one-line fields become spaces', () => {
  expect(parseForm(enrollSchema, { ...enrollment, parentName: 'A\r\nBcc: B\u0000' }).data!.parentName).toBe('A Bcc: B');
});

test('messages never repeat what was typed', () => {
  const typed = Object.fromEntries(ENROLL_FIELDS.map((field) => [field, 'ZZLEAK_VALUE']));
  expect(JSON.stringify(parseForm(enrollSchema, typed))).not.toContain('ZZLEAK');
});

test('only named text fields are read from a submission', () => {
  const formData = new FormData();
  formData.set('parentName', new File(['x'], 'x.txt'));
  formData.set('status', 'enrolled');
  formData.set('privacy_notice_version', 'forged');
  const values = readForm(formData, ENROLL_FIELDS);
  expect(values.parentName).toBe('');
  expect(Object.keys(values)).toEqual([...ENROLL_FIELDS]);
});

test('inquiries: every age group in the database check passes, others do not', () => {
  for (const ageGroup of INQUIRY_AGE_GROUPS) expect(parseForm(inquirySchema, { ...inquiry, ageGroup }).errors).toBeUndefined();
  expect(Object.keys(parseForm(inquirySchema, { name: '', phone: '', ageGroup: 'U99', question: ' ' }).errors!))
    .toEqual(['name', 'phone', 'ageGroup', 'question']);
});

test('ages and dates follow the club calendar', () => {
  expect(clubToday()).toBe('2026-12-23');
  expect(ageOn('2019-12-23', '2026-12-23')).toBe(7);
  expect(ageOn('2019-12-24', '2026-12-23')).toBe(6);
});

test('the wait is given in whole minutes', () => {
  expect(tooManyAttempts(61).text).toContain('2 minutes');
  expect(tooManyAttempts(5).text).toContain('1 minute.');
});
