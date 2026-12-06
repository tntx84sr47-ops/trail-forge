#!/usr/bin/env node
/* P2.4 build gate: node scripts/check-budgets.mjs [dist=client/dist]
 * Fails (exit 1) when the build outgrows the P1 budgets or a model lost its compression.
 *   - total size of dist (without hidden source maps) ≤ TOTAL_MB
 *   - precache groups: shell ≤ SHELL_MB, game ≤ GAME_MB
 *   - every .glb carries EXT_meshopt_compression, and its POSITION/TEXCOORD stay float (boxProject / merge contract)
 *   - no .wav in the build (unused audio is excluded)
 * Limits are the measured P1 state plus ~10 %; raise them on purpose, in the same commit as the reason. */
import fs from 'node:fs';
import path from 'node:path';

const DIST = path.resolve(process.argv[2] ?? 'client/dist');
const LIM = { totalMB: 28, shellMB: 3.2, gameMB: 17.5 };
const MB = 1048576;
const fail = [];
const rep = {};

const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
const files = walk(DIST);
rep.totalMB = +(files.reduce((a, f) => a + fs.statSync(f).size, 0) / MB).toFixed(2);
if (rep.totalMB > LIM.totalMB) fail.push(`dist ${rep.totalMB} MB > ${LIM.totalMB}`);

const pre = JSON.parse(fs.readFileSync(path.join(DIST, 'precache.json'), 'utf8'));
const grp = { s: 0, g: 0, x: 0 };
for (const [, v] of Object.entries(pre.files)) grp[v[2]] = (grp[v[2]] ?? 0) + v[1];
rep.shellMB = +(grp.s / MB).toFixed(2);
rep.gameMB = +(grp.g / MB).toFixed(2);
rep.extraMB = +(grp.x / MB).toFixed(2);
if (rep.shellMB > LIM.shellMB) fail.push(`shell ${rep.shellMB} MB > ${LIM.shellMB}`);
if (rep.gameMB > LIM.gameMB) fail.push(`game ${rep.gameMB} MB > ${LIM.gameMB}`);

const wav = files.filter((f) => f.endsWith('.wav'));
if (wav.length) fail.push(`${wav.length} .wav in the build, e.g. ${path.relative(DIST, wav[0])}`);

let glbs = 0;
for (const f of files.filter((x) => x.endsWith('.glb'))) {
  glbs++;
  const b = fs.readFileSync(f);
  const jsonLen = b.readUInt32LE(12);
  const j = JSON.parse(b.subarray(20, 20 + jsonLen).toString('utf8'));
  const rel = path.relative(DIST, f);
  if (!(j.extensionsUsed ?? []).includes('EXT_meshopt_compression')) fail.push(`${rel}: not meshopt-compressed`);
  for (const m of j.meshes ?? [])
    for (const p of m.primitives ?? []) {
      for (const name of ['POSITION', 'TEXCOORD_0']) {
        const acc = j.accessors?.[p.attributes?.[name]];
        if (acc && acc.componentType !== 5126) fail.push(`${rel}: ${name} is not float (componentType ${acc.componentType})`);
      }
    }
}
rep.glbs = glbs;
rep.limits = LIM;
rep.fail = fail;
console.log(JSON.stringify(rep, null, 1));
process.exit(fail.length ? 1 : 0);
