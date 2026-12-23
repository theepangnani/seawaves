import nextVitals from 'eslint-config-next/core-web-vitals';
import nextTypescript from 'eslint-config-next/typescript';
import { defineConfig, globalIgnores } from 'eslint/config';

const MESSAGE = 'Public pages read data only through lib/public/* (design §3.1).';
const DB_IMPORT = '/(^|\\/)lib\\/db(\\/|$)|^@supabase\\//';

export default defineConfig([
  ...nextVitals,
  ...nextTypescript,
  {
    // Personal-data guard. tests/unit/lintGuard.test.ts fails if this block is removed.
    files: ['app/(public)/**/*.{ts,tsx,mdx}', 'app/programs/**/*.{ts,tsx,mdx}'],
    rules: {
      'no-restricted-imports': ['error', {
        patterns: [{ group: ['**/lib/db', '**/lib/db/**', '@supabase/*'], message: MESSAGE }],
      }],
      // no-restricted-imports does not see dynamic import().
      'no-restricted-syntax': ['error', {
        selector: `ImportExpression[source.value=${DB_IMPORT}]`,
        message: MESSAGE,
      }],
    },
  },
  globalIgnores(['.next/**', 'node_modules/**', 'next-env.d.ts', 'playwright-report/**', 'test-results/**', 'shots/**', 'tests/fixtures/**']),
]);
