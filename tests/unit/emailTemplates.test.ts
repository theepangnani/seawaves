import { beforeEach, expect, test, vi } from 'vitest';
import { committeeEnrollment } from '@/lib/email/templates/committeeEnrollment';
import { committeeInquiry } from '@/lib/email/templates/committeeInquiry';
import { parentConfirmation } from '@/lib/email/templates/parentConfirmation';

const HOSTILE = `<img src=x onerror="a('b')">&`;
const ESCAPED = '&lt;img src=x onerror=&quot;a(&#39;b&#39;)&quot;&gt;&amp;';
const enrollment = {
  programTitle: 'U9 Learn to Play', parentName: 'ZZLEAK_PARENT', parentEmail: 'zzleak@example.test',
  parentPhone: '416-555-0150', childFirst: 'ZZLEAK_FIRST', childLast: 'ZZLEAK_LAST', childDob: '2019-05-04',
  hasMedicalNotes: true, today: '2026-12-23', status: 'enrolled', ageFlag: false,
} as const;

beforeEach(() => { vi.stubEnv('SITE_URL', 'https://example.test/'); });

test('the committee gets the fields the design lists: age instead of birth date, medical as yes or no', () => {
  const { subject, html, text } = committeeEnrollment(enrollment);
  for (const body of [html, text]) {
    for (const value of ['U9 Learn to Play', 'ZZLEAK_PARENT', 'zzleak@example.test', '416-555-0150', 'ZZLEAK_FIRST ZZLEAK_LAST', 'https://example.test/admin/enrollments']) {
      expect(body).toContain(value);
    }
    expect(body).not.toContain('2019');
  }
  expect(text).toContain('Age: 7');
  expect(text).toContain('Medical notes: Yes');
  expect(committeeEnrollment({ ...enrollment, hasMedicalNotes: false }).text).toContain('Medical notes: No');
  expect(subject).toBe('New enrollment: U9 Learn to Play');
});

test('the committee sees who is on the waitlist and whose age to check', () => {
  const status = (changes: object) => committeeEnrollment({ ...enrollment, ...changes }).text.match(/^Status: (.*)$/m)?.[1];
  expect(status({})).toBe('Enrolled');
  expect(status({ ageFlag: true })).toBe('Enrolled, check age');
  expect(status({ status: 'waitlist' })).toBe('Waitlist');
  expect(status({ status: 'waitlist', ageFlag: true })).toBe('Waitlist, check age');
});

test('every value is escaped in the HTML', () => {
  const emails = [
    committeeEnrollment({ ...enrollment, programTitle: HOSTILE, parentName: HOSTILE, parentEmail: HOSTILE, parentPhone: HOSTILE, childFirst: HOSTILE, childLast: HOSTILE }),
    parentConfirmation({ programTitle: HOSTILE, season: HOSTILE, schedule: HOSTILE, location: HOSTILE, price: HOSTILE, status: 'enrolled', ageFlag: false }),
    committeeInquiry({ name: HOSTILE, phone: HOSTILE, ageGroup: 'U9', question: `${HOSTILE}\n${HOSTILE}` }),
  ];
  for (const { html } of emails) {
    expect(html).toContain(ESCAPED);
    expect(html).not.toContain('<img');
  }
});

test('line breaks cannot reach a subject', () => {
  const programTitle = 'U9\r\nBcc: someone@example.test\u2028x';
  for (const { subject } of [
    committeeEnrollment({ ...enrollment, programTitle }),
    parentConfirmation({ programTitle, status: 'waitlist', ageFlag: false }),
  ]) expect(subject).not.toMatch(/[\r\n\u2028]/);
});

test('the parent hears the right status', () => {
  const email = (status: 'enrolled' | 'waitlist', ageFlag: boolean) => parentConfirmation({ programTitle: 'U9', status, ageFlag }).text;
  expect(email('enrolled', false)).toContain('Your child is enrolled.');
  expect(email('enrolled', true)).not.toContain('Your child is enrolled.');
  expect(email('enrolled', true)).toContain("outside this program's range");
  expect(email('waitlist', true)).toContain('on the waitlist');
});

test('without SITE_URL the link is left out, not broken', () => {
  vi.stubEnv('SITE_URL', '');
  expect(committeeEnrollment(enrollment).html).not.toContain('href');
});
