import { defineConfig } from 'vitest/config';

// Board tests only; the root Vitest config covers src/**.
// Run from the repo root: npx vitest run --config deploy/board/vitest.config.ts
export default defineConfig({
  test: {
    root: import.meta.dirname,
    environment: 'node',
    include: ['*.test.ts'],
    globalSetup: ['./compile.ts'],
  },
});
