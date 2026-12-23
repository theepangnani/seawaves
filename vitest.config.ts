import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

const path = (relative: string) => fileURLToPath(new URL(relative, import.meta.url));

export default defineConfig({
  resolve: {
    alias: {
      '@': path('.'),
      // The real module throws outside a React Server build. `next build` still enforces it.
      'server-only': path('./node_modules/server-only/empty.js'),
    },
  },
  test: { include: ['tests/unit/**/*.test.ts'], unstubEnvs: true, unstubGlobals: true, restoreMocks: true },
});
