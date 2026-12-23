// Generates app/tokens.css (CSS variables + Tailwind theme) from the DTCG token file.
// `npm run tokens` writes it; tests/unit/tokens.test.ts fails if it is out of date.
import { readFileSync, writeFileSync } from 'node:fs';

type Node = { $value?: unknown; [key: string]: unknown };
type Unit = { value: number; unit: string };
type Shadow = Record<'offsetX' | 'offsetY' | 'blur' | 'spread', Unit> & {
  color: { components: number[]; alpha: number };
};

const TOKENS = new URL('../design/tokens/seawaves.tokens.json', import.meta.url);
const OUT = new URL('../app/tokens.css', import.meta.url);

/** Flattens a group to [["navy-900", value], ...], skipping $metadata. */
function leaves(group: Node, prefix: string[] = []): [string, unknown][] {
  return Object.entries(group).flatMap(([key, child]) => {
    if (key.startsWith('$')) return [];
    const path = [...prefix, key];
    const node = child as Node;
    return '$value' in node ? [[path.join('-'), node.$value] as [string, unknown]] : leaves(node, path);
  });
}

const unit = (v: unknown) => {
  const { value, unit } = v as Unit;
  return value === 0 ? '0px' : `${value}${unit}`;
};
const alias = (v: unknown) => `var(--${String(v).slice(1, -1).replaceAll('.', '-')})`;
const shadow = (v: unknown) => {
  const s = v as Shadow;
  const rgb = s.color.components.map((c) => Math.round(c * 255)).join(' ');
  return `${[s.offsetX, s.offsetY, s.blur, s.spread].map(unit).join(' ')} rgb(${rgb} / ${s.color.alpha})`;
};
// The first family is self-hosted by next/font, which exposes it as --face-<name>.
const family = (name: string, v: unknown) => [`var(--face-${name})`, ...(v as string[]).slice(1)]
  .map((f) => (f.includes(' ') ? `"${f}"` : f)).join(', ');

export function buildCss(json: string): string {
  const t = JSON.parse(json) as Record<string, Node>;
  const lines = (group: string, ns: string, format: (v: unknown, name: string) => string) =>
    leaves(t[group]).map(([name, v]) => `  --${ns}-${name}: ${format(v, name)};`);

  const theme = [
    '  --*: initial;',
    ...lines('semantic', 'color', alias),
    ...lines('font', 'font', (v, name) => family(name, v)),
    ...lines('font-weight', 'font-weight', String),
    ...Object.entries(t.text).filter(([k]) => !k.startsWith('$')).flatMap(([name, step]) => {
      const { size, leading } = step as { size: Node; leading: Node };
      return [`  --text-${name}: ${unit(size.$value)};`, `  --text-${name}--line-height: ${leading.$value};`];
    }),
    ...lines('spacing', 'spacing', unit),
    ...lines('radius', 'radius', unit),
    ...lines('shadow', 'shadow', shadow),
    ...lines('ease', 'ease', (v) => `cubic-bezier(${(v as number[]).join(', ')})`),
    ...lines('container', 'container', unit),
    ...lines('breakpoint', 'breakpoint', unit),
  ];
  const root = [
    ...leaves(t.color).map(([name, v]) => `  --color-${name}: ${(v as { hex: string }).hex};`),
    ...lines('duration', 'duration', unit),
  ];
  return [
    '/* Generated from design/tokens/seawaves.tokens.json by `npm run tokens`. Do not edit. */',
    ':root {', ...root, '}', '',
    '/* `--*: initial` drops Tailwind\'s default palette and scales, so only our tokens exist. */',
    '@theme static {', ...theme, '}', '',
    '[data-surface="navy"] {', ...lines('on-navy', 'color', alias), '}', '',
    '/* Resets a light panel that sits inside a navy one (dialogs, toasts). */',
    '[data-surface="light"] {', ...lines('semantic', 'color', alias), '}', '',
  ].join('\n');
}

if (import.meta.main) writeFileSync(OUT, buildCss(readFileSync(TOKENS, 'utf8')));
