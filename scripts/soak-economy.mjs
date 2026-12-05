#!/usr/bin/env node
/* ITEMS E12 — headless economic soak (scripts/soak-economy-core.ts). Economy only, 2 s clock, scripted players.
   Usage:
     node scripts/soak-economy.mjs                                   # 1000 sim hours x 5 seeds x every scenario (~1 h)
     node scripts/soak-economy.mjs --hours 48 --seeds 1,2 --scenarios solo,mature
     node scripts/soak-economy.mjs --json out.json                   # also write the reports
   Exits 1 if any run breaks an invariant or finds a zero-input coin loop (arbitrage > 0). */
import { build } from 'esbuild';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const arg = (k, d) => {
  const i = process.argv.indexOf(k);
  return i > 0 ? process.argv[i + 1] : d;
};
const hours = Number(arg('--hours', 1000));
const seeds = String(arg('--seeds', '7,20260412,99991,1,4242')).split(',').map(Number);
const json = arg('--json', null);

const root = resolve(import.meta.dirname, '..');
const out = join(mkdtempSync(join(tmpdir(), 'tf-econ-')), 'soak.mjs');
await build({
  stdin: { contents: `export { soakEconomy, SCENARIOS } from './scripts/soak-economy-core.ts';`, resolveDir: root, loader: 'ts' },
  bundle: true,
  platform: 'node',
  format: 'esm',
  outfile: out,
  logLevel: 'error',
});
const { soakEconomy, SCENARIOS } = await import(pathToFileURL(out).href);
const scenarios = String(arg('--scenarios', SCENARIOS.join(','))).split(',');

const reports = [];
let bad = 0;
for (const scenario of scenarios)
  for (const seed of seeds) {
    const r = await soakEconomy({ seed, scenario, hours, yieldEvery: 1e9 });
    reports.push(r);
    const broken = r.violations > 0 || r.arbitrage > 0;
    if (broken) bad++;
    const so = Object.entries(r.stockout).filter(([, x]) => x > 0).map(([k, x]) => `${k} ${(x * 100).toFixed(0)}%`).join(' ') || '-';
    console.log(
      `${scenario.padEnd(10)} seed ${String(seed).padEnd(8)} ${hours}h in ${(r.ms / 1000).toFixed(0)}s | CPI ${(r.cpi.end / r.cpi.start).toFixed(2)} ` +
        `(min ${(r.cpi.min / r.cpi.start).toFixed(2)} max ${(r.cpi.max / r.cpi.start).toFixed(2)}) | treasury ${r.treasury.start}→${Math.round(r.treasury.end)} ` +
        `(min ${Math.round(r.treasury.min)}) | novice ${r.noviceIncome.toFixed(1)}/h | coins in: trader ${r.sources.trader} counter ${r.sources.counter} ` +
        `net ${r.net.coins} | fill ${r.fill.ok}/${r.fill.sent} | top share ${(r.concentration * 100).toFixed(0)}% | stockout ${so} | ` +
        (broken ? `BROKEN violations ${r.violations} arbitrage ${r.arbitrage} ${r.firstViolation ?? ''}` : 'ok'),
    );
  }
if (json) writeFileSync(json, JSON.stringify(reports, null, 2));
process.exit(bad ? 1 : 0);
