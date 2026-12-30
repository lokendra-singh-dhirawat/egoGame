import { defineConfig } from 'vitest/config';

export default defineConfig({
  // Relative paths, so the build runs from any folder a portal puts it in.
  base: './',
  build: { target: 'es2020', chunkSizeWarningLimit: 2000 },
  test: { include: ['tests/**/*.test.ts'], testTimeout: 30000 },
});
