#!/usr/bin/env node
/** Stage Vite client into dist/game for GitHub Pages (/game/). Legacy root build must run first. */
import { spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, existsSync, rmSync } from 'node:fs';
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
console.log('Staged client → dist/game/ (Pages path /game/)');
