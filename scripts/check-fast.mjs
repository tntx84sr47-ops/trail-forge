#!/usr/bin/env node
/* LEAD: `npm run check:fast` — the quick loop between full runs (minutes, not ~16): typecheck root + client, photo guard,
   e2e spec list, and the vitest files that import what this branch changed (direct importers).
   It does NOT replace the full `npx vitest run` required before a merge (CLAUDE.md); it finds most breakage in one or two minutes. */
import { execSync, spawnSync } from 'node:child_process';

const sh = (c) => execSync(c, { encoding: 'utf8' }).trim();
const run = (label, cmd, args) => {
  console.log(`\n== ${label}`);
  const r = spawnSync(cmd, args, { stdio: 'inherit', shell: process.platform === 'win32' });
  if (r.status !== 0) {
    console.error(`FAILED: ${label}`);
    process.exit(r.status || 1);
  }
};

let base = 'origin/main';
try {
  base = sh('git merge-base HEAD origin/main');
} catch {
  console.warn('no origin/main: comparing with HEAD~1');
  base = 'HEAD~1';
}
const changed = sh(`git diff --name-only ${base}`).split('\n').filter(Boolean);
// only sources that tests import: package.json / scripts / docs would make vitest treat everything as related
const code = changed.filter((f) => /\.(ts|json)$/.test(f) && /^(shared|server|client\/src|data|tests)\//.test(f));
console.log(`changed vs ${base.slice(0, 7)}: ${changed.length} files, ${code.length} code/data`);

run('tsc root', 'npx', ['tsc', '--noEmit', '-p', '.']);
run('tsc client', 'npx', ['tsc', '--noEmit', '-p', 'client']);
run('photo guard', 'node', ['scripts/check-no-photos.mjs']);
run('i18n audit (L1)', 'node', ['scripts/i18n-audit.mjs']);
run('e2e spec list', 'npx', ['playwright', 'test', '--list']);
run('setter guard (LIVEOPS)', 'node', ['scripts/check-setter-reset.mjs']); // ==== LIVEOPS ==== a test that flips module state must reset it (1 s)
run('root-three guard (LIVEOPS)', 'node', ['scripts/check-root-three.mjs']); // ==== LIVEOPS ==== a root test must not reach three (CI root deps only, #1472)
run('shader-hook audit (ITEMS/GFX)', 'node', ['scripts/gfx-hooks-audit.mjs', '--check']); // ==== ITEMS ==== a chunk one module replaces must not be patched by another (GFX-6, <1 s)
// `vitest related` follows the whole import graph: a change in shared/create-game.ts or anything it imports relates to
// nearly every test (measured: >8 min), so it is no quick loop. Direct importers only: tests that name a changed module
// in an import, plus changed test files themselves. Wider breakage is the full run's job (and CI's).
const { readdirSync, readFileSync } = await import('node:fs');
const tests = readdirSync('tests').filter((f) => /\.test\.ts$/.test(f));
const mods = code.filter((f) => !f.startsWith('tests/')).map((f) => f.replace(/\.ts$/, '').split('/').pop());
const pick = new Set(code.filter((f) => /^tests\/[^/]+\.test\.ts$/.test(f)));
for (const t of tests) {
  const src = readFileSync(`tests/${t}`, 'utf8');
  if (mods.some((m) => new RegExp(`from '[^']*/${m}(\\.ts)?'`).test(src))) pick.add(`tests/${t}`);
}
if (pick.size) run(`vitest direct importers (${pick.size} test files)`, 'npx', ['vitest', 'run', ...pick]);
else console.log('\nno test imports a changed module: vitest skipped');
console.log('\ncheck:fast OK (run the full `npx vitest run` before merging)');
