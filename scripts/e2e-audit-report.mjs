#!/usr/bin/env node
/**
 * LEAD — turns a Playwright JSON report into docs/qa/e2e-audit-<date>.md
 *   PLAYWRIGHT_JSON_OUTPUT_NAME=/tmp/e2e.json npx playwright test --workers=1 --retries=1 --reporter=json,line
 *   node scripts/e2e-audit-report.mjs /tmp/e2e.json docs/qa/e2e-audit-2026-12-07.md "SwiftShader, 1 worker, retries=1"
 * Classes: RED (failed on every attempt), FLAKY (failed then passed), SLOW (> 45 s), SKIPPED. Each row gets an owner lane from the file name.
 */
import { readFileSync, writeFileSync } from 'node:fs';

const [, , inFile, outFile, note = ''] = process.argv;
if (!inFile || !outFile) {
  console.error('usage: e2e-audit-report.mjs <report.json> <out.md> [note]');
  process.exit(2);
}
const rep = JSON.parse(readFileSync(inFile, 'utf8'));

/** file-name prefix → lane (coord/OWNERSHIP.md zones); unknown → LEAD triage */
const LANES = [
  [/^(b1|c-b|combat|k\d|r\d|aim|fire|sling|bow|boss|dungeon)/i, 'COMBAT'],
  [/^(w\d|world|terrain|road|bridge|ferry|horse|village|npc|physics)/i, 'WORLD'],
  [/^(e\d|i\d|items|craft|inv|repair|quality|market|econ|gather|weight)/i, 'ITEMS'],
  [/^(g\d|start|audio|wire|hud|ui|panel|perf)/i, 'GROK'],
  [/^(a\d|art|gfx|mobs|story|cq)/i, 'ChatGPT'],
  [/^(lead|t29|j1|o1)/i, 'LEAD'],
];
const laneOf = (file) => {
  const base = file.split('/').pop() ?? file;
  for (const [re, lane] of LANES) if (re.test(base)) return lane;
  return 'LEAD triage';
};

const rows = [];
const walk = (suite, trail = []) => {
  const here = suite.title && !suite.title.endsWith('.ts') ? [...trail, suite.title] : trail;
  for (const sp of suite.specs ?? []) {
    for (const t of sp.tests ?? []) {
      const res = t.results ?? [];
      const last = res[res.length - 1];
      const passedAt = res.findIndex((r) => r.status === 'passed');
      const status = t.status ?? last?.status ?? 'unknown';
      const dur = res.reduce((n, r) => n + (r.duration ?? 0), 0);
      const err = (res.find((r) => r.error)?.error?.message ?? '').replace(/\u001b\[[0-9;]*m/g, '').split('\n').find((l) => l.trim()) ?? '';
      rows.push({
        file: sp.file,
        line: sp.line,
        title: [...here, sp.title].join(' › '),
        status,
        attempts: res.length,
        flaky: status === 'flaky' || (passedAt > 0 && res[res.length - 1]?.status === 'passed'),
        dur,
        err: err.slice(0, 160),
      });
    }
  }
  for (const s of suite.suites ?? []) walk(s, here);
};
for (const s of rep.suites ?? []) walk(s);

const red = rows.filter((r) => r.status === 'unexpected' || r.status === 'failed' || r.status === 'timedOut');
const flaky = rows.filter((r) => r.flaky);
const skipped = rows.filter((r) => r.status === 'skipped');
const slow = rows.filter((r) => r.dur > 45_000 && !red.includes(r)).sort((a, b) => b.dur - a.dur).slice(0, 25);
const total = rows.length;
const pass = total - red.length - skipped.length;

const esc = (s) => s.replace(/\|/g, '\\|');
const table = (list) =>
  list.length
    ? ['| lane | spec | test | attempts | s | first error |', '|---|---|---|---|---|---|', ...list.map((r) => `| ${laneOf(r.file)} | ${r.file}:${r.line} | ${esc(r.title).slice(0, 90)} | ${r.attempts} | ${(r.dur / 1000).toFixed(0)} | ${esc(r.err)} |`)].join('\n')
    : '_none_';

const byLane = {};
for (const r of red) byLane[laneOf(r.file)] = (byLane[laneOf(r.file)] ?? 0) + 1;

const md = `# e2e audit — ${new Date().toISOString().slice(0, 10)}

${note ? `Setup: ${note}. Emulated GPU (SwiftShader): this is NOT a result on a real phone.\n` : ''}
**${total} tests** — ${pass} passed, ${red.length} RED, ${flaky.length} flaky, ${skipped.length} skipped.
Red by lane: ${Object.entries(byLane).map(([k, v]) => `${k} ${v}`).join(', ') || 'none'}.

## RED (failed on every attempt)
${table(red)}

## FLAKY (failed, then passed on retry)
${table(flaky)}

## SLOW (> 45 s, top 25)
${table(slow)}

## SKIPPED
${skipped.length ? skipped.map((r) => `- ${r.file}:${r.line} ${r.title}`).join('\n') : '_none_'}
`;
writeFileSync(outFile, md);
console.log(`wrote ${outFile}: ${total} tests, ${red.length} red, ${flaky.length} flaky`);
