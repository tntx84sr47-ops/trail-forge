#!/usr/bin/env node
/* T-36 WE10b — earthworks soak (WORLD level, scripts/soak-earthworks-core.ts): 3 walkers on findPath routes over live ground, random projects near them.
   Usage:
     node scripts/soak-earthworks.mjs                     # 5 seeds x 2 simulated hours, a project try every 20 s
     node scripts/soak-earthworks.mjs --seconds 600 --seeds 7,1
     node scripts/soak-earthworks.mjs --json out.json          # also write the reports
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
const out = join(mkdtempSync(join(tmpdir(), 'tf-earth-')), 'soak.mjs');
await build({
  stdin: { contents: `export { soakEarthworks } from './scripts/soak-earthworks-core.ts';`, resolveDir: root, loader: 'ts' },
  bundle: true,
  platform: 'node',
  format: 'esm',
  outfile: out,
  logLevel: 'error',
});
const { soakEarthworks } = await import(pathToFileURL(out).href);

const reports = [];
let bad = 0;
for (const seed of seeds) {
  const t0 = Date.now();
  const r = soakEarthworks({ seed, seconds });
  reports.push(r);
  const v = Object.entries(r.violations);
  if (v.length) bad++;
  console.log(
    `seed ${seed}: ${seconds}s sim in ${((Date.now() - t0) / 1000).toFixed(0)}s | commits ${r.commits}, tiles ${r.tiles} (${(r.bytes / 1024).toFixed(0)} KB), cut ${r.cut} / fill ${r.fill} m3 | ` +
      `apply p95 ${r.applyMs.p95} ms, replan p50 ${r.replanMs.p50} p95 ${r.replanMs.p95} ms | refused ${JSON.stringify(r.refused)} | hash ${r.hash} | ` +
      (v.length ? `VIOLATIONS ${v.map(([k, n]) => `${k}=${n} (${r.examples[k]})`).join('; ')}` : 'no violations'),
  );
}
if (json) writeFileSync(json, JSON.stringify(reports, null, 2));
process.exit(bad ? 1 : 0);
