#!/usr/bin/env node
/**
 * P9.5 — reject large JPEG likeness dumps outside the CC0 asset tree.
 * Fails if any *.jpg / *.jpeg > 300KB exists outside public/assets/cc0 (and allowed game textures).
 */
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const LIMIT = 300 * 1024;
const ALLOW_DIRS = [
  path.join(ROOT, 'client/public/assets/cc0'),
  path.join(ROOT, 'client/public/assets/ground'),
  path.join(ROOT, 'client/public/assets/characters'),
  // Painted game art by the art AI (loading screens, sky): illustrations without people.
  path.join(ROOT, 'client/public/assets/screens'),
  path.join(ROOT, 'client/public/assets/sky'),
  path.join(ROOT, 'client/public/assets/painted'),
  path.join(ROOT, 'public'),
  // Terrain / map previews (not people photos)
  path.join(ROOT, 'maps'),
  path.join(ROOT, 'dist', 'maps'),
  path.join(ROOT, 'dist', 'assets'),
  path.join(ROOT, 'client', 'dist'),
];
const SKIP = new Set(['node_modules', '.git', 'dist', 'test-results']);

const bad = [];

function allowed(file) {
  const abs = path.resolve(file);
  return ALLOW_DIRS.some((d) => abs.startsWith(path.resolve(d) + path.sep) || abs.startsWith(path.resolve(d)));
}

function walk(dir) {
  for (const name of fs.readdirSync(dir)) {
    if (SKIP.has(name)) continue;
    const p = path.join(dir, name);
    const st = fs.statSync(p);
    if (st.isDirectory()) walk(p);
    else if (/\.jpe?g$/i.test(name) && st.size > LIMIT && !allowed(p)) {
      bad.push({ p: path.relative(ROOT, p), size: st.size });
    }
  }
}

walk(ROOT);
if (bad.length) {
  console.error('P9.5 photo check FAILED — large JPEGs outside allowlist:');
  for (const b of bad) console.error(`  ${b.p} (${Math.round(b.size / 1024)} KB)`);
  process.exit(1);
}
console.log('P9.5 photo check OK (no oversized JPEGs outside allowlist)');
