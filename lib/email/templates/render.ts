import type { Email } from '@/lib/email/send';

export type EmailContent = Pick<Email, 'subject' | 'html' | 'text'>;

type Parts = {
  subject: string;
  intro: string;
  /** Label and value. Rows without a value are left out. */
  rows: [label: string, value: string | undefined][];
  closing?: string;
  /** A path on this site. Left out when SITE_URL is not set. */
  link?: { label: string; path: string };
};

const ESCAPES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const escapeHtml = (value: string) => value.replace(/[&<>"']/g, (character) => ESCAPES[character]);

/** Line breaks in a subject could add mail headers. */
export const oneLine = (value: string) => value.replace(/[\p{Cc}\p{Zl}\p{Zp}\s]+/gu, ' ').trim();

/** The only place email HTML is built, so every value is escaped here and templates hold plain text. */
export function renderEmail({ subject, intro, rows, closing, link }: Parts): EmailContent {
  const filled = rows.filter((row): row is [string, string] => Boolean(row[1]));
  const siteUrl = process.env.SITE_URL?.replace(/\/+$/, '');
  const href = link && siteUrl ? siteUrl + link.path : undefined;
  const html = [
    `<p>${escapeHtml(intro)}</p>`,
    ...filled.map(([label, value]) => `<p><strong>${escapeHtml(label)}:</strong> ${escapeHtml(value).replace(/\n/g, '<br>')}</p>`),
    closing && `<p>${escapeHtml(closing)}</p>`,
    link && href && `<p><a href="${escapeHtml(href)}">${escapeHtml(link.label)}</a></p>`,
  ];
  const text = [
    intro,
    filled.map(([label, value]) => `${label}: ${value}`).join('\n'),
    closing,
    link && href && `${link.label}: ${href}`,
  ];
  return { subject: oneLine(subject), html: html.filter(Boolean).join('\n'), text: text.filter(Boolean).join('\n\n') };
}
