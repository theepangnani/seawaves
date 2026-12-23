import { globSync, readFileSync } from 'node:fs';
import { expect, test } from 'vitest';

// The admin layout can't protect the pages inside it (see its comment), so each one needs its own check.
test('every admin page and admin API route calls requireAdmin() itself', () => {
  const files = globSync(['app/admin/(guarded)/**/page.tsx', 'app/api/admin/**/route.ts']);
  const unguarded = files.filter((file) => !/\bawait requireAdmin\(\)/.test(readFileSync(file, 'utf8')));
  expect(unguarded).toEqual([]);
});
