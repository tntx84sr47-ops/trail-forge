#!/usr/bin/env node
// LEAD WD-7 — automated device bench. Opens the game's ?bench=1 link on a real device / Safari through WebDriver, waits for the
// report (window.__tfBench), checks it against budgets, attributes GPU cost per feature, writes JSON + Markdown, exits 1 on a failed budget.
//   node scripts/perf/run.mjs --target iphone --plan full [--url <game url>] [--cooldown 60] [--out perf-results]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebDriver } from './webdriver.mjs';
import { planRuns, evaluate, attribute, markdown, pointsOf } from './lib.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_URL = 'https://tntx84sr47-ops.github.io/trail-forge/game/';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export const subst = (v) => JSON.parse(JSON.stringify(v).replace(/\$\{(\w+)\}/g, (_, n) => { if (!process.env[n]) throw new Error(`missing environment variable ${n}`); return process.env[n]; }));

export async function runOne(target, run, { timeoutMs, pollMs = 5000, log = console.log } = {}) {
  const wd = new WebDriver(target.hub, target.caps, target.headers);
  try {
    await wd.start();
    await wd.go(run.url);
    const t0 = Date.now();
    for (;;) {
      const r = await wd.exec('return window.__tfBench && window.__tfBench.done ? JSON.stringify(window.__tfBench) : null;');
      if (r) return JSON.parse(r);
      if (Date.now() - t0 > timeoutMs) throw new Error(`bench "${run.id}" did not finish in ${Math.round(timeoutMs / 1000)} s`);
      await sleep(pollMs);
    }
  } finally { await wd.stop(); }
}

export async function main(argv) {
  const a = Object.fromEntries(argv.map((x, i) => (x.startsWith('--') ? [x.slice(2), argv[i + 1]] : null)).filter(Boolean));
  const id = a.target ?? 'mac-safari';
  const targets = JSON.parse(fs.readFileSync(path.join(here, 'targets.json'), 'utf8'));
  if (!targets[id]) throw new Error(`unknown target "${id}" (${Object.keys(targets).filter((k) => !k.startsWith('_')).join(', ')})`);
  const target = { id, ...subst(targets[id]) };
  const budgets = JSON.parse(fs.readFileSync(path.join(here, 'budgets.json'), 'utf8'));
  const budget = { ...budgets.default, ...(budgets[id] ?? {}) };
  const runs = planRuns(a.plan ?? 'full', a.url ?? DEFAULT_URL, { secs: a.secs ? +a.secs : undefined, shortSecs: a.short ? +a.short : undefined });
  const cool = (a.cooldown ? +a.cooldown : 60) * 1000;
  const out = a.out ?? 'perf-results';
  fs.mkdirSync(out, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const done = [];
  for (const [i, run] of runs.entries()) {
    if (i && cool) { console.log(`cooling ${cool / 1000} s before ${run.id}`); await sleep(cool); }
    const secs = +new URL(run.url).searchParams.get('secs');
    const scenes = new URL(run.url).searchParams.get('spots').split(',').length;
    console.log(`run ${run.id} (${scenes} scene(s) x ${secs} s)`);
    const report = await runOne(target, run, { timeoutMs: (secs * scenes + 240) * 1000 });
    fs.writeFileSync(path.join(out, `${stamp}-${id}-${run.id}.json`), JSON.stringify(report));
    done.push({ id: run.id, report });
  }
  const verdicts = done.filter((r) => r.id === 'baseline' || r.id === 'plain-forest').map((r) => ({ id: r.id, ...evaluate(r.report, budget) }));
  const attr = attribute(done);
  const md = markdown(target, done, verdicts, attr);
  fs.writeFileSync(path.join(out, `${stamp}-${id}.md`), md + '\n');
  console.log(md);
  if (a.history) {
    const base = done.find((r) => r.id === 'baseline') ?? done[0];
    const rows = pointsOf(base.report).map((p) => [new Date().toISOString(), id, base.report.build, p.tier, p.name, p.fps.toFixed(1), p.low1.toFixed(1), p.slow33, p.fpsFirst ?? '', p.fpsLast ?? ''].join('\t'));
    fs.appendFileSync(a.history, rows.join('\n') + '\n');
  }
  return verdicts.every((v) => v.ok) ? 0 : 1;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main(process.argv.slice(2)).then((c) => process.exit(c), (e) => { console.error(String(e.message ?? e)); process.exit(2); });
