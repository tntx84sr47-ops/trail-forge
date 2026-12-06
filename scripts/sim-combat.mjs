#!/usr/bin/env node
/* B1 K5 — combat balance simulator: headless fights of every boss and mob against cohorts (level 1/5/15/50/150 via
   levelStats(), 1–3 members, Family (= Classic rules) and Hardcore). Prints Markdown tables (docs/B1-BALANCE.md).
   Usage: node scripts/sim-combat.mjs [--seed N]
   Cell: seconds to calm / defeat (∞ = not finished in 15 min); Hardcore adds knock-outs (KO) and health lost. */
import { build } from 'esbuild';
import { mkdirSync, mkdtempSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const root = resolve(import.meta.dirname, '..');
mkdirSync(join(root, 'node_modules', '.cache'), { recursive: true });
const out = join(mkdtempSync(join(root, 'node_modules', '.cache', 'tf-sim-')) /* inside the repo: bundled imports (mistreevous) resolve */, 'sim.mjs');
await build({
  stdin: { contents: `export * from './tests/b1-balance-sim.ts';`, resolveDir: root, loader: 'ts' },
  bundle: true,
  platform: 'node',
  format: 'esm',
  packages: 'external',
  outfile: out,
  logLevel: 'error',
});
const { simBoss, simMob, SPAWNABLE_BOSSES, SIM_MOBS, LEVELS } = await import(pathToFileURL(out).href);
const args = process.argv.slice(2);
const si = args.indexOf('--seed');
const seed = si >= 0 ? Number(args[si + 1]) || 5 : 5;

const cell = (r, hc) => (r.finished ? `${Math.round(r.seconds)}` : '∞') + (hc ? ` · ${r.knockouts} KO · −${r.hpLost}` : r.rests ? ` · ${r.rests} rest` : '');
const FAMILY = [
  ['child alone', { level: 1, members: 1, aim: 0.5, dodge: 0.2 }],
  ['adult alone', { level: 1, members: 1, aim: 0.7, dodge: 0.5 }],
  ['2 members', { level: 1, members: 2 }],
  ['3 members', { level: 1, members: 3 }],
];
const HARD = LEVELS.flatMap((L) => [[`L${L} ×1`, { level: L, members: 1, dodge: 0.5 }], [`L${L} ×3`, { level: L, members: 3, dodge: 0.5 }]]);
const table = (title, rows, cols, fn, hc) => {
  console.log(`\n### ${title}\n`);
  console.log(`| | ${cols.map((c) => c[0]).join(' | ')} |`);
  console.log(`|---|${cols.map(() => '---').join('|')}|`);
  for (const id of rows) console.log(`| ${id.replace('boss_', '')} | ${cols.map(([, c]) => cell(fn(id, { ...c, seed, mode: hc ? 'hardcore' : 'family', cap: 900 }), hc)).join(' | ')} |`);
};
const t0 = performance.now();
table('Bosses — Family / Classic (seconds to calm; never health)', SPAWNABLE_BOSSES, FAMILY, simBoss, false);
table('Bosses — Hardcore (seconds · knock-outs · health lost)', SPAWNABLE_BOSSES, HARD, simBoss, true);
table('Mobs (one pack) — Family / Classic', SIM_MOBS, FAMILY.slice(0, 2), simMob, false);
table('Mobs (one pack) — Hardcore', SIM_MOBS, HARD.filter((_, i) => i % 2 === 0), simMob, true);
console.log(`\n_${Math.round(performance.now() - t0)} ms, seed ${seed}_`);
