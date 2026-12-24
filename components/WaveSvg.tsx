import type { CSSProperties } from 'react';
import { WaveEdge } from './ui/WaveEdge';
import styles from './WaveSvg.module.css';

/** Back to front. Each path runs 160 units past both sides, so the drift never shows an end. */
const LAYERS = [
  { fill: 'fill-tint-soft', from: '-150px', d: 'M-160 52C20-8 220-6 420 44s330 62 520 24S1220-4 1360 14V160H-160z' },
  { fill: 'fill-accent', from: '130px', d: 'M-160 92C60 22 240 26 440 74s320 54 500 20 280-62 420-42V160H-160z' },
  { fill: 'fill-accent-soft', from: '-100px', d: 'M-160 116C40 66 250 66 450 102s310 42 490 16 280-46 420-32V160H-160z' },
];

/** The Home hero's waterline: three swells behind the shared WaveEdge. Decorative. */
export function WaveSvg() {
  return (
    <div aria-hidden="true" className="relative pt-12 sm:pt-20">
      <svg viewBox="0 0 1200 160" preserveAspectRatio="none" className="absolute inset-0 size-full">
        {LAYERS.map(({ fill, from, d }) => (
          <path key={fill} d={d} className={`${styles.layer} ${fill}`} style={{ '--from': from } as CSSProperties} />
        ))}
      </svg>
      <WaveEdge className="relative text-page" />
    </div>
  );
}
