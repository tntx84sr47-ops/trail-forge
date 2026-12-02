#!/usr/bin/env node
/* Markdown table from two ?bench=1 reports:  node scripts/bench-table.mjs before.json after.json */
import { readFileSync } from 'node:fs';
const [a, b] = process.argv.slice(2).map((f) => (f ? JSON.parse(readFileSync(f, 'utf8')) : null));
const fmt = (n, d = 0) => (n === undefined ? '–' : Number(n).toFixed(d));
const pct = (x, y) => (x ? `${y >= x ? '+' : ''}${(((y - x) / x) * 100).toFixed(0)}%` : '–');
const rows = [];
rows.push('| tier | point | calls | tris (k) | geom | tex | prog | mean ms | p95 ms |');
rows.push('|---|---|---:|---:|---:|---:|---:|---:|---:|');
for (const rep of [a, b].filter(Boolean)) {
  rows.push(`| **${rep === a ? 'BEFORE' : 'AFTER'}** ${rep.build} ${rep.viewport} | | | | | | | | |`);
  for (const t of rep.tiers) {
    for (const p of t.points) {
      rows.push(`| ${t.tier} | ${p.name} | ${fmt(p.calls)} | ${fmt(p.triangles / 1000)} | ${fmt(p.geometries)} | ${fmt(p.textures)} | ${fmt(p.programs)} | ${fmt(p.meanMs, 1)} | ${fmt(p.p95Ms, 1)} |`);
    }
    rows.push(`| **${t.tier}** | **all** | **${fmt(t.maxCalls)}** | **${fmt(t.maxTriangles / 1000)}** | | | | **${fmt(t.meanMs, 1)}** | **${fmt(t.p95Ms, 1)}** |`);
  }
}
console.log(rows.join('\n'));
if (a && b) {
  console.log('\n| tier | calls max (before → after) | tris k max | mean ms | Δ mean | p95 ms |');
  console.log('|---|---|---|---|---|---|');
  for (const t of a.tiers) {
    const u = b.tiers.find((x) => x.tier === t.tier);
    if (!u) continue;
    console.log(`| ${t.tier} | ${t.maxCalls} → ${u.maxCalls} | ${fmt(t.maxTriangles / 1000)} → ${fmt(u.maxTriangles / 1000)} | ${fmt(t.meanMs, 1)} → ${fmt(u.meanMs, 1)} | ${pct(t.meanMs, u.meanMs)} | ${fmt(t.p95Ms, 1)} → ${fmt(u.p95Ms, 1)} |`);
  }
}
