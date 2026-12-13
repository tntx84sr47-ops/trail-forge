#!/usr/bin/env node
/**
 * LIVEOPS ROOT-THREE-GUARD (main red #1472, 2026-12-13): CI installs only the root deps, so a root vitest file that
 * STATICALLY reaches `three` — directly or through a client module — fails to load there ("Cannot find module 'three'"),
 * although it passes locally where client/node_modules exists (CLAUDE.md: root tests must not import client files that
 * import three). This walks the static import graph of every tests/**\/*.test.ts (type-only imports and dynamic
 * `await import()` are fine) and prints the chain to the first `three` import.
 *   node scripts/check-root-three.mjs [--json]      exit 1 when a test reaches three
 */
import ts from 'typescript';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const ALIAS = { '@shared': 'shared', '@data': 'data' };
const EXT = ['', '.ts', '.mts', '.tsx', '.mjs', '.js', '/index.ts', '/index.mjs'];

/** Static, value-level module specifiers of one file. */
export function staticImports(file) {
  const src = ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, false);
  const out = [];
  for (const st of src.statements) {
    if (ts.isImportDeclaration(st)) {
      const c = st.importClause;
      if (c?.isTypeOnly) continue;
      // `import { type A, type B } from` brings no value
      if (c && !c.name && c.namedBindings && ts.isNamedImports(c.namedBindings) && c.namedBindings.elements.length && c.namedBindings.elements.every((e) => e.isTypeOnly)) continue;
      out.push(st.moduleSpecifier.text);
    } else if (ts.isExportDeclaration(st) && st.moduleSpecifier && !st.isTypeOnly) out.push(st.moduleSpecifier.text);
  }
  return out;
}

const isThree = (spec) => spec === 'three' || spec.startsWith('three/');

function resolveSpec(from, spec) {
  let base;
  if (spec.startsWith('.')) base = resolve(dirname(from), spec);
  else {
    const a = Object.keys(ALIAS).find((k) => spec === k || spec.startsWith(k + '/'));
    if (!a) return null; // a package: only `three` matters
    base = join(ROOT, ALIAS[a], spec.slice(a.length));
  }
  const tries = [...EXT.map((e) => base + e), ...(base.endsWith('.js') ? [base.slice(0, -3) + '.ts'] : [])];
  for (const p of tries) if (existsSync(p) && statSync(p).isFile()) return p;
  return null;
}

/** Chain of files from `file` to a `three` import, or null. */
export function threeChain(file, memo = new Map()) {
  if (memo.has(file)) return memo.get(file);
  memo.set(file, null); // cycle guard
  if (!/\.(m?ts|tsx|m?js)$/.test(file) || file.endsWith('.json')) return null;
  let found = null;
  for (const spec of staticImports(file)) {
    if (isThree(spec)) {
      found = [file, spec];
      break;
    }
    const next = resolveSpec(file, spec);
    if (!next) continue;
    const sub = threeChain(next, memo);
    if (sub) {
      found = [file, ...sub];
      break;
    }
  }
  memo.set(file, found);
  return found;
}

function testFiles(dir) {
  const out = [];
  for (const n of readdirSync(dir)) {
    const p = join(dir, n);
    if (statSync(p).isDirectory()) out.push(...testFiles(p));
    else if (n.endsWith('.test.ts')) out.push(p);
  }
  return out;
}

export function scan(root = ROOT) {
  const memo = new Map();
  const bad = [];
  for (const f of testFiles(join(root, 'tests'))) {
    const chain = threeChain(f, memo);
    if (chain) bad.push(chain.map((x, i) => (i === chain.length - 1 ? x : relative(root, x))));
  }
  return bad;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const bad = scan();
  if (process.argv.includes('--json')) console.log(JSON.stringify(bad, null, 1));
  else if (bad.length) {
    console.error(`root-three guard: ${bad.length} root test(s) statically reach three (CI has root deps only; use a dynamic import or read the value from source, e.g. tests/src-const.ts):`);
    for (const c of bad) console.error('  ' + c.join(' → '));
  } else console.log('root-three guard: no root test reaches three statically');
  process.exit(bad.length ? 1 : 0);
}
