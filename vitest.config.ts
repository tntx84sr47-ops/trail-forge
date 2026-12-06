import { defineConfig } from 'vitest/config';
import path from 'node:path';

type Task = { type: string; name: string; mode?: string; result?: { state?: string }; tasks?: Task[] };
const OK = new Set(['pass', 'skip', 'todo']);

/**
 * On the 2-core CI runner long CPU-bound tests (10-40 s) starve the worker's RPC: every test passes but vitest reports
 * 'Timeout calling "onTaskUpdate"' as an unhandled error and the run goes red (seen on several commits). Vitest 3.2 has no
 * `onUnhandledError` config option, so drop only that one error where it is recorded — and, because a lost update could hide
 * a result, fail the run if any test ends without a pass / skip / todo result.
 */
const rpcTimeoutGuard = {
  onInit(vitest: { state: { catchError: (err: unknown, type: string) => void } }) {
    const s = vitest.state;
    const orig = s.catchError.bind(s);
    s.catchError = (err, type) => {
      if (/Timeout calling "onTaskUpdate"/.test(String((err as Error)?.message ?? err))) {
        console.warn('[vitest.config] ignored worker RPC timeout "onTaskUpdate"; every test result is still checked');
        return;
      }
      orig(err, type);
    };
  },
  onFinished(files: Task[] = []) {
    const bad: string[] = [];
    const walk = (t: Task) => {
      if (t.tasks) t.tasks.forEach(walk);
      else if (t.type === 'test' && t.mode !== 'skip' && t.mode !== 'todo' && !OK.has(t.result?.state ?? '')) bad.push(t.name);
    };
    files.forEach(walk);
    if (bad.length) {
      console.error(`[vitest.config] ${bad.length} test(s) ended without a result: ${bad.slice(0, 5).join('; ')}`);
      process.exitCode = 1;
    }
  },
};

export default defineConfig({
  test: {
    globals: true,
    include: ['tests/**/*.test.ts'],
    environment: 'node',
    setupFiles: ['tests/setup-instant-drops.ts'],
    testTimeout: 60000,
    reporters: ['default', rpcTimeoutGuard],
  },
  resolve: {
    alias: {
      '@shared': path.resolve(__dirname, 'shared'),
      '@data': path.resolve(__dirname, 'data'),
      // G214: root vitest has no three; prefer client install when present (CI without client/nm still skips mesh suites)
      three: path.resolve(__dirname, 'client/node_modules/three'),
    },
  },
});

