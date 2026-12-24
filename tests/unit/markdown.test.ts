import { expect, test } from 'vitest';
import { excerpt, markdownToHtml, markdownToText } from '@/lib/public/markdown';

test('raw HTML, script links and images never become markup', () => {
  const html = markdownToHtml('<script>alert(1)</script>\n\n<b onclick=x>hi</b> [x](javascript:alert(1)) ![i](https://track.test/p.png)');
  expect(html).not.toMatch(/<script|<b |<img|href="javascript/i);
});

test('a link title can not break out of its attribute', () => {
  expect(markdownToHtml('[a](https://x.test "\\" onmouseover=\\"x")')).not.toMatch(/"\s*onmouseover="/);
});

test('headings start below the page\'s own', () => {
  expect(markdownToHtml('# All\n\n## Bring\n\n### Too\n\n- water')).toBe('<h3>All</h3>\n<h3>Bring</h3>\n<h4>Too</h4>\n<ul>\n<li>water</li>\n</ul>');
});

test('the text version drops the formatting and keeps the words apart', () => {
  expect(markdownToText('# Bring\n\n**Water** and [boots](https://x.test)\n\n- hat\n- a & b')).toBe('Bring Water and boots hat a & b');
});

test('an excerpt cuts at a word and never passes the limit', () => {
  expect(excerpt('short', 160)).toBe('short');
  expect(excerpt('one two three four', 12)).toBe('one two…');
  expect(excerpt('x'.repeat(200), 160)).toHaveLength(160);
});
