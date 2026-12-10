#!/usr/bin/env node
/* LEAD: which client modules can the live game reach from client/src/main.ts, and which exist only in labs or nowhere?
 * Usage: node scripts/art-live-audit.mjs [dir-prefix=src/render/gfx]  -> list of lab-only / unused modules (docs/art/LIVE-AUDIT.md is made from it). */
import fs from 'node:fs';
import path from 'node:path';
const root = path.resolve('client');
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? (e.name === 'node_modules' ? [] : walk(path.join(d, e.name))) : /\.(ts|mjs)$/.test(e.name) && !e.name.endsWith('.d.mts') ? [path.join(d, e.name)] : []));
const files = new Set(walk(path.join(root, 'src')));
const re = /(?:from|import)\s*\(?\s*['"]([^'"]+)['"]/g;
const resolve = (from, spec) => {
  if (!spec.startsWith('.')) return null;
  const b = path.normalize(path.join(path.dirname(from), spec));
  for (const c of [b, b + '.ts', b + '.mjs', path.join(b, 'index.ts'), b.replace(/\.js$/, '.ts'), b.replace(/\.js$/, '.mjs')]) if (files.has(c)) return c;
  return null;
};
const graph = new Map();
for (const f of files) {
  const out = new Set();
  const s = fs.readFileSync(f, 'utf8');
  for (const m of s.matchAll(re)) { const r = resolve(f, m[1]); if (r) out.add(r); }
  graph.set(f, out);
}
const reach = (start) => {
  const seen = new Set([start]); const st = [start];
  while (st.length) for (const y of graph.get(st.pop()) ?? []) if (!seen.has(y)) { seen.add(y); st.push(y); }
  return seen;
};
const live = reach(path.join(root, 'src/main.ts'));
const lab = new Set();
for (const f of files) if (f.includes(`${path.sep}labs${path.sep}`) || /entry\.ts$/.test(f)) for (const y of reach(f)) lab.add(y);
const prefix = path.join(root, process.argv[2] ?? 'src/render/gfx');
const rows = [...files].filter((f) => f.startsWith(prefix) && !live.has(f)).sort().map((f) => [path.relative(root, f), lab.has(f) ? 'lab-only' : 'unused']);
for (const [f, k] of rows) console.log(`${k.padEnd(9)} ${f}`);
console.log(`\n${rows.length} not drawn by the live game under ${path.relative(root, prefix)} (of ${[...files].filter((f) => f.startsWith(prefix)).length})`);
