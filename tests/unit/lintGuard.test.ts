import { readFileSync } from 'node:fs';
import { ESLint } from 'eslint';
import { expect, test } from 'vitest';

const fixture = readFileSync('tests/fixtures/lint/public-imports-db.tsx', 'utf8');
const eslint = new ESLint();

async function guardedLines(filePath: string) {
  const [result] = await eslint.lintText(fixture, { filePath });
  return result.messages
    .filter((m) => m.message.includes('Public pages read data only through lib/public'))
    .map((m) => m.line);
}

test.each(['app/(public)/about/page.tsx', 'app/(public)/page.tsx', 'app/programs/[slug]/enroll/page.tsx'])(
  '%s may not import the database, by alias, relative path, package or import()',
  async (filePath) => {
    expect(await guardedLines(filePath)).toEqual([2, 3, 4, 7]);
  },
  30_000,
);

test('admin pages and lib/public may', async () => {
  expect(await guardedLines('app/admin/(guarded)/page.tsx')).toEqual([]);
  expect(await guardedLines('lib/public/programs.tsx')).toEqual([]);
}, 30_000);
