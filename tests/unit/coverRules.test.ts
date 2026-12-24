import { expect, test } from 'vitest';
import { coverSize, coverTooSmall } from '@/lib/forms/coverRules';

test.each([
  [{ width: 4000, height: 3000 }, { width: 1200, height: 900 }],
  [{ width: 3000, height: 4000 }, { width: 1200, height: 1600 }],
  [{ width: 5000, height: 1000 }, { width: 3150, height: 630 }],
  [{ width: 1200, height: 630 }, { width: 1200, height: 630 }],
  [{ width: 4032, height: 2117 }, { width: 1200, height: 630 }],
])('%o becomes %o, and still meets the minimum', (original, expected) => {
  expect(coverSize(original)).toEqual(expected);
  expect(coverTooSmall(expected)).toBeNull();
});
