/**
 * ITEMS I-H8: two-phone e2e spawn the Node room server from server/dist/tf2.mjs, which is git-ignored and only rebuilt by
 * `npm run build:server`. A bundle older than the code silently tests old server code (I-H5 found one from 12-06: a server
 * fix looked like a "flaky" spec). Call `freshServer()` right before spawning: it rebuilds the bundle when it is missing or
 * older than any .ts/.json under shared/, server/world/ or data/, writing to a temp file and renaming it so parallel workers never
 * start half a file. Returns the bundle path. Cheap when fresh (one directory walk, ~5 ms).
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, renameSync, statSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = process.cwd(); // specs run from the repo root (they spawn 'server/dist/tf2.mjs' relative to it)
export const SERVER_BUNDLE = join(ROOT, 'server', 'dist', 'tf2.mjs');
const SOURCES = [join(ROOT, 'shared'), join(ROOT, 'server', 'world'), join(ROOT, 'data')];

function newest(dir: string): number {
  let t = 0;
  for (const n of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, n.name);
    if (n.isDirectory()) t = Math.max(t, newest(p));
    else if (/\.(ts|json)$/.test(n.name)) t = Math.max(t, statSync(p).mtimeMs);
  }
  return t;
}

/** True when the bundle is missing or older than the server's sources. */
export function serverStale(): boolean {
  if (!existsSync(SERVER_BUNDLE)) return true;
  const built = statSync(SERVER_BUNDLE).mtimeMs;
  return SOURCES.some((d) => existsSync(d) && newest(d) > built);
}

export function freshServer(): string {
  if (!serverStale()) return SERVER_BUNDLE;
  const tmp = `${SERVER_BUNDLE}.${process.pid}.tmp`;
  // the same command as `npm run build:server`, into a temp file first
  execFileSync(
    process.platform === 'win32' ? 'npx.cmd' : 'npx',
    ['esbuild', 'server/world/node-server.ts', '--bundle', '--platform=node', '--format=esm', '--packages=external', `--outfile=${tmp}`, '--log-level=warning'],
    { cwd: ROOT, stdio: 'inherit' },
  );
  renameSync(tmp, SERVER_BUNDLE);
  return SERVER_BUNDLE;
}
