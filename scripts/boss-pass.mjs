#!/usr/bin/env node
/* COMBAT K6 — boss pass table (tests/k6-boss-pass.ts) written to docs/combat/K6-BOSS-PASS.md.
   Usage: node scripts/boss-pass.mjs   (writes the file itself; pass --stdout to print instead) */
import { build } from 'esbuild';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const root = resolve(import.meta.dirname, '..');
mkdirSync(join(root, 'node_modules', '.cache'), { recursive: true });
const out = join(mkdtempSync(join(root, 'node_modules', '.cache', 'tf-pass-')), 'pass.mjs');
await build({ stdin: { contents: `export * from './tests/k6-boss-pass.ts';`, resolveDir: root, loader: 'ts' }, bundle: true, platform: 'node', format: 'esm', packages: 'external', outfile: out, logLevel: 'error' });
const { bossPass, passMarkdown } = await import(pathToFileURL(out).href);
const md = passMarkdown(bossPass());
if (process.argv.includes('--stdout')) process.stdout.write(md);
else {
  writeFileSync(join(root, 'docs', 'combat', 'K6-BOSS-PASS.md'), md);
  console.log('wrote docs/combat/K6-BOSS-PASS.md');
}
