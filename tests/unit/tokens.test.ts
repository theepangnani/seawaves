import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { buildCss } from '@/scripts/tokens';

const json = readFileSync('design/tokens/seawaves.tokens.json', 'utf8');

test('app/tokens.css is up to date (run `npm run tokens`)', () => {
  expect(readFileSync('app/tokens.css', 'utf8')).toBe(buildCss(json));
});

type Tree = { [key: string]: Tree } & { $value?: string & { hex: string; components: number[] } };
const tokens = JSON.parse(json) as Tree;
const primitive = (path: string) => path.split('.').reduce((node, key) => node[key], tokens);
const colour = (name: string, group: string) => {
  const alias = (tokens[group][name] ?? tokens.semantic[name]).$value as string;
  return primitive(alias.slice(1, -1)).$value!.components;
};
const luminance = (rgb: number[]) => {
  const [r, g, b] = rgb.map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: number[], b: number[]) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

// axe checks rendered text. This covers borders and focus rings too, which axe can't measure.
describe('WCAG 2.2 AA contrast', () => {
  const TEXT = 4.5;
  const GRAPHIC = 3;
  test.each([
    ...['page', 'tint', 'tint-soft'].flatMap((bg) => [
      ...['heading', 'ink', 'ink-muted', 'link', 'danger'].map((fg) => ['semantic', fg, bg, TEXT] as const),
      ...['line-control', 'focus'].map((fg) => ['semantic', fg, bg, GRAPHIC] as const),
    ]),
    ['semantic', 'on-action', 'action', TEXT], ['semantic', 'on-action', 'action-hover', TEXT],
    ['semantic', 'on-danger', 'danger', TEXT], ['semantic', 'on-danger', 'danger-hover', TEXT],
    ['semantic', 'on-disabled', 'disabled', TEXT],
    ...['success', 'warning', 'danger'].map((tone) => ['semantic', tone, `${tone}-tint`, TEXT] as const),
    ...['heading', 'ink', 'ink-muted', 'link', 'danger'].map((fg) => ['on-navy', fg, 'navy', TEXT] as const),
    ...['line-control', 'focus', 'action'].map((fg) => ['on-navy', fg, 'navy', GRAPHIC] as const),
    ['on-navy', 'on-action', 'action', TEXT], ['on-navy', 'on-action', 'action-hover', TEXT],
    ['on-navy', 'on-danger', 'danger', TEXT], ['on-navy', 'on-disabled', 'disabled', TEXT],
    ['on-navy', 'ink', 'tint-soft', TEXT],
  ] as const)('%s: %s on %s is at least %d:1', (group, fg, bg, minimum) => {
    expect(contrast(colour(fg, group), colour(bg, group))).toBeGreaterThanOrEqual(minimum);
  });
});
