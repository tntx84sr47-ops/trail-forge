#!/usr/bin/env node
/* T-36 W10 — headless world soak. 3 players walk random trail routes in a v2 world; invariants are checked as it runs.
   Usage:
     node scripts/soak-world.mjs                          # 5 seeds x 2 simulated hours (long: ~15 min per seed)
     node scripts/soak-world.mjs --seconds 600 --seeds 7,1
     node scripts/soak-world.mjs --json out.json          # also write the reports
   Exits 1 if any seed has a violation. The TS sources are bundled with esbuild (as replay-combat.mjs does). */
import { build } from 'esbuild';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const arg = (k, d) => {
  const i = process.argv.indexOf(k);
  return i > 0 ? process.argv[i + 1] : d;
};
const seconds = Number(arg('--seconds', 7200));
const seeds = String(arg('--seeds', '7,20260412,99991,1,4242')).split(',').map(Number);
const json = arg('--json', null);

const root = resolve(import.meta.dirname, '..');
const out = join(mkdtempSync(join(tmpdir(), 'tf-soak-')), 'soak.mjs');
await build({
  stdin: { contents: `export { soakWorld } from './scripts/soak-world-core.ts';`, resolveDir: root, loader: 'ts' },
  bundle: true,
  platform: 'node',
  format: 'esm',
  outfile: out,
  logLevel: 'error',
});
const { soakWorld } = await import(pathToFileURL(out).href);

const reports = [];
let bad = 0;
for (const seed of seeds) {
  const t0 = Date.now();
  const r = await soakWorld({ seed, seconds });
  reports.push(r);
  const v = Object.entries(r.violations);
  if (v.length) bad++;
  console.log(
    `seed ${seed}: ${seconds}s sim in ${((Date.now() - t0) / 1000).toFixed(0)}s | tick p50 ${r.tickMs.p50} ms p95 ${r.tickMs.p95} ms max ${r.tickMs.max} ms | ` +
      `walked ${Object.values(r.metrics.walked).join('/')} m, routes ${r.metrics.routes}, stuck ${r.metrics.stuck}, under water off-lake ${r.metrics.underwaterOffLakeSec}s | ` +
      (v.length ? `VIOLATIONS ${v.map(([k, n]) => `${k}=${n} (${r.examples[k]})`).join('; ')}` : 'no violations'),
  );
}
if (json) writeFileSync(json, JSON.stringify(reports, null, 2));
process.exit(bad ? 1 : 0);
