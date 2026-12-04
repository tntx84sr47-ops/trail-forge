#!/usr/bin/env node
/* B1 K4 — clear all 8 dungeons headless on the authoritative RoomSim; exits 1 if any is not cleared.
   Usage:
     node scripts/run-dungeons.mjs              # Family: a parent + a child walk from the camp to each door and clear it
     node scripts/run-dungeons.mjs --hardcore   # Hardcore: two adults, strikes
     node scripts/run-dungeons.mjs --members 3  # party size (1–3)
   The TS sources are bundled with esbuild (as scripts/replay-combat.mjs does) into a temp file, then imported. */
import { build } from 'esbuild';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const root = resolve(import.meta.dirname, '..');
const out = join(mkdtempSync(join(tmpdir(), 'tf-dungeons-')), 'dungeons.mjs');
await build({
  stdin: {
    contents: `export { makeRoom, clearDungeon } from './tests/b1-dungeon-bot.ts';\nexport { DUNGEONS } from './shared/combat/dungeons.ts';`,
    resolveDir: root,
    loader: 'ts',
  },
  bundle: true,
  platform: 'node',
  format: 'esm',
  packages: 'external',
  outfile: out,
  logLevel: 'error',
});
const { makeRoom, clearDungeon, DUNGEONS } = await import(pathToFileURL(out).href);

const args = process.argv.slice(2);
const hardcore = args.includes('--hardcore');
const mi = args.indexOf('--members');
const members = mi >= 0 ? Math.max(1, Math.min(3, Number(args[mi + 1]) || 2)) : 2;
let bad = 0;
for (const d of DUNGEONS) {
  const { r, ids } = makeRoom({ seed: 21, hardcore, members });
  const t0 = performance.now();
  const res = clearDungeon(r, ids, d.id, 600);
  const ms = Math.round(performance.now() - t0);
  console.log(`${res.cleared ? 'OK  ' : 'FAIL'} ${d.id.padEnd(15)} ${String(res.seconds).padStart(6)} s simulated (${ms} ms) rooms ${res.rooms.join(' → ')} | max mobs ${res.maxMobs}`);
  if (!res.cleared) bad++;
}
console.log(bad ? `${bad} of ${DUNGEONS.length} dungeons not cleared` : `all ${DUNGEONS.length} dungeons cleared (${hardcore ? 'Hardcore' : 'Family'}, ${members} members)`);
process.exit(bad ? 1 : 0);
