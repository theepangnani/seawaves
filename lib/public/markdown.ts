import MarkdownIt from 'markdown-it';

// `html: false` escapes raw HTML, and markdown-it drops javascript:, vbscript:, file: and data: links.
// Images are off: a remote image would tell its host who reads the page.
const markdown = new MarkdownIt({ html: false, linkify: false, breaks: true }).disable('image');

// The page owns h1 and h2, so # and ## both start at h3.
const heading = (tag: string) => `h${Math.min(Math.max(Number(tag.slice(1)) + 1, 3), 6)}`;
markdown.core.ruler.push('lower_headings', (state) => {
  for (const token of state.tokens) if (/^h[1-6]$/.test(token.tag)) token.tag = heading(token.tag);
});

export const markdownToHtml = (source: string) => markdown.render(source).trim();

/** The words only, on one line, for link previews. */
export function markdownToText(source: string): string {
  return markdown
    .parse(source, {})
    .flatMap((token) => {
      if (token.type === 'inline') return [(token.children ?? []).map((t) => (t.type.endsWith('break') ? ' ' : t.content)).join('')];
      return token.type === 'fence' || token.type === 'code_block' ? [token.content] : [];
    })
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Cuts at a word where it can. The result, with its ellipsis, is never longer than `max`. */
export function excerpt(text: string, max: number): string {
  if (text.length <= max) return text;
  const cut = text.slice(0, max - 1);
  const space = cut.lastIndexOf(' ');
  return `${(space > max / 2 ? cut.slice(0, space) : cut).replace(/[\s,;:.]+$/, '')}…`;
}
