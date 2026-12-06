#!/usr/bin/env node
/* B1 K2 — record and replay combat fights headless; exits 1 if any replay is not bit-identical.
   Usage:
     node scripts/replay-combat.mjs                 # record the 10 scripted fights, replay each, compare hashes
     node scripts/replay-combat.mjs --save DIR      # ...and write the logs as DIR/fight-<i>.json
     node scripts/replay-combat.mjs a.json b.json   # replay saved RoomLogs (e.g. from a dev server with record:true)
   The TS sources are bundled with esbuild (as `npm run build:server` does) into a temp file, then imported. */
import { build } from 'esbuild';
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const root = resolve(import.meta.dirname, '..');
mkdirSync(join(root, 'node_modules', '.cache'), { recursive: true });
const out = join(mkdtempSync(join(root, 'node_modules', '.cache', 'tf-replay-')) /* inside the repo: bundled imports (mistreevous) resolve */, 'replay.mjs');
await build({
  stdin: {
    contents: `export { RoomSim } from './server/world/room-sim.ts';\nexport { scriptedFight } from './tests/b1-fights.ts';`,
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
const { RoomSim, scriptedFight } = await import(pathToFileURL(out).href);

const args = process.argv.slice(2);
const saveAt = args.indexOf('--save');
const saveDir = saveAt >= 0 ? args.splice(saveAt, 2)[1] : null;
const logs = args.length
  ? args.map((f) => ({ name: f, log: JSON.parse(readFileSync(f, 'utf8')) }))
  : Array.from({ length: 10 }, (_, i) => ({ name: `fight-${i}`, log: scriptedFight(i) }));
if (saveDir) mkdirSync(saveDir, { recursive: true });

let bad = 0;
for (const { name, log } of logs) {
  if (saveDir) writeFileSync(join(saveDir, `${name}.json`), JSON.stringify(log));
  const r = RoomSim.replay(log);
  const ticks = Object.keys(log.hashes).map(Number);
  const want = log.hashes[Math.max(...ticks)];
  console.log(`${r.ok ? 'OK  ' : 'DIFF'} ${name}: ${log.entries.length} entries, ${r.checked} checkpoints, tick ${r.tick}, hash ${r.hash}${r.ok ? '' : ` — first mismatch at tick ${r.firstBad} (expected ${want})`}`);
  if (!r.ok) bad++;
}
console.log(bad ? `${bad} of ${logs.length} replays differ` : `all ${logs.length} replays bit-identical`);
process.exit(bad ? 1 : 0);
