import { defineConfig } from 'vitest/config';
import path from 'node:path';

export default defineConfig({
  test: {
    globals: true,
    include: ['tests/**/*.test.ts'],
    environment: 'node',
    setupFiles: ['tests/setup-instant-drops.ts'],
    testTimeout: 60000,
    // On the 2-core CI runner long CPU-bound tests (10-40 s) starve the worker's heartbeat: every test passes but vitest reports
    // 'Timeout calling "onTaskUpdate"' as an unhandled error and the run goes red (seen on several commits). Ignore only that one.
    onUnhandledError(error) {
      if (/Timeout calling "onTaskUpdate"/.test(String((error as Error)?.message ?? error))) return false;
    },
  },
  resolve: {
    alias: {
      '@shared': path.resolve(__dirname, 'shared'),
      '@data': path.resolve(__dirname, 'data'),
    },
  },
});