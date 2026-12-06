#!/usr/bin/env node
/* ITEMS I-C3 — writes docs/economy/MASTERY-CURVE.md from scripts/mastery-curve-core.ts (run from the repo root).
   Exits 1 if full mastery does not give exactly 75 % Legendary (owner decision). */
import { build } from 'esbuild';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const root = resolve(import.meta.dirname, '..');
process.chdir(root);
const out = join(mkdtempSync(join(tmpdir(), 'tf-mastery-')), 'mastery.mjs');
await build({
  stdin: { contents: `export { families, playFamily, renderMd } from './scripts/mastery-curve-core.ts';`, resolveDir: root, loader: 'ts' },
  bundle: true,
  platform: 'node',
  format: 'esm',
  outfile: out,
  logLevel: 'error',
});
const { families, playFamily, renderMd } = await import(pathToFileURL(out).href);
const runs = families().map((f) => playFamily(f.family, f.recipe));
writeFileSync('docs/economy/MASTERY-CURVE.md', renderMd(runs));
for (const r of runs) console.log(`${r.family}: full mastery after ${r.crafts} crafts, Legendary odds ${r.full.odds[4]} %, rolled ${r.full.rolled[4]}/${r.full.n}`);
if (runs.some((r) => r.full.odds[4] !== 75)) process.exit(1);
