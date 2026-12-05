#!/usr/bin/env node
/* ITEMS I6 — writes docs/ITEMS-GRAPH.md from scripts/items-graph-core.ts (run from the repo root). Exits 1 if the audit
   finds a problem (unreachable recipe, unobtainable ingredient, dead end, cycle, gate mismatch, regionless resource). */
import { build } from 'esbuild';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const root = resolve(import.meta.dirname, '..');
process.chdir(root);
const out = join(mkdtempSync(join(tmpdir(), 'tf-graph-')), 'graph.mjs');
await build({
  stdin: { contents: `export { audit, renderGraphMd } from './scripts/items-graph-core.ts';`, resolveDir: root, loader: 'ts' },
  bundle: true,
  platform: 'node',
  format: 'esm',
  outfile: out,
  logLevel: 'error',
});
const { audit, renderGraphMd } = await import(pathToFileURL(out).href);
writeFileSync('docs/ITEMS-GRAPH.md', renderGraphMd());
const a = audit();
const bad = ['unreachable', 'unobtainable', 'unknownItems', 'deadEnds', 'cycles', 'gateMismatch', 'unknownStations', 'regionless'].filter((k) => a[k].length);
console.log(`docs/ITEMS-GRAPH.md written; ${a.R.recipes.length} recipes reachable; problems: ${bad.length ? bad.map((k) => `${k}=${JSON.stringify(a[k])}`).join(' ') : 'none'}`);
process.exit(bad.length ? 1 : 0);
