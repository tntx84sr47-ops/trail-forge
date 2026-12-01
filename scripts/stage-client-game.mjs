#!/usr/bin/env node
/** Stage Vite client into dist/game for GitHub Pages (/game/). Legacy root build must run first. */
import { spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, existsSync, rmSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const root = process.cwd();
const client = join(root, 'client');
const out = join(root, 'dist', 'game');

function run(cmd, args, cwd) {
  const r = spawnSync(cmd, args, { cwd, stdio: 'inherit', shell: false });
  if (r.status !== 0) process.exit(r.status ?? 1);
}

if (!existsSync(join(client, 'package.json'))) {
  console.error('client/package.json missing');
  process.exit(1);
}
run('npm', ['ci'], client);
run('npm', ['run', 'build'], client);
mkdirSync(join(root, 'dist'), { recursive: true });
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
cpSync(join(client, 'dist'), out, { recursive: true });
if (!existsSync(join(out, 'index.html'))) {
  console.error('dist/game/index.html missing after client build');
  process.exit(1);
}

/** F1: bundled /game assets must embed short git SHA (pause menu version). */
const sha = spawnSync('git', ['rev-parse', '--short', 'HEAD'], { cwd: root, encoding: 'utf8' }).stdout.trim();
if (!sha) {
  console.error('could not resolve git short SHA');
  process.exit(1);
}
const assetsDir = join(out, 'assets');
let found = false;
if (existsSync(assetsDir)) {
  for (const name of readdirSync(assetsDir)) {
    if (!/\.(js|css|html|mjs)$/.test(name)) continue;
    const text = readFileSync(join(assetsDir, name), 'utf8');
    if (text.includes(sha)) {
      found = true;
      break;
    }
  }
}
if (!found) {
  // also scan index.html
  const html = readFileSync(join(out, 'index.html'), 'utf8');
  found = html.includes(sha);
}
if (!found) {
  console.error(`F1: short SHA ${sha} not found in dist/game bundle`);
  process.exit(1);
}
console.log(`Verified /game embeds SHA ${sha}`);
const legacySrc = join(root, 'legacy');
const legacyOut = join(root, 'dist', 'legacy');
if (existsSync(legacySrc)) {
  rmSync(legacyOut, { recursive: true, force: true });
  mkdirSync(legacyOut, { recursive: true });
  cpSync(legacySrc, legacyOut, { recursive: true });
  console.log('Staged legacy → dist/legacy/');
}
console.log('Staged client → dist/game/ (Pages path /game/)');
