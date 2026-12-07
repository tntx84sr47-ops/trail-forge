#!/usr/bin/env node
/* LIVEOPS VQ3 — read QA reports the owner sent from the phone (docs/liveops/REPORTS.md).
   node scripts/reports-pull.mjs D8CJ-Z48J-Y2WX            → prints the report (plain text)
   node scripts/reports-pull.mjs D8CJ-Z48J-Y2WX --shot      → also saves the screenshot to docs/qa/reports/<code>.jpg
   REPORTS_TOKEN=… node scripts/reports-pull.mjs --list [--since <ms>]   → owner only: every report, newest first
   --server <url> overrides the game server (default: server/cf/server-url.txt, the one the released game uses). */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const opt = (name) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : undefined;
};
const builtIn = () =>
  fs
    .readFileSync(path.join(root, 'server/cf/server-url.txt'), 'utf8')
    .split('\n')
    .map((l) => l.trim())
    .find((l) => l && !l.startsWith('#'));
const server = (opt('--server') ?? builtIn() ?? '').replace(/^ws/i, 'http').replace(/\/tf-ws\/?$/, '').replace(/\/+$/, '');
if (!server) {
  console.error('no server: pass --server <url>');
  process.exit(2);
}

async function main() {
  if (args.includes('--list')) {
    const token = process.env.REPORTS_TOKEN;
    if (!token) throw new Error('--list needs REPORTS_TOKEN (the owner token set with `wrangler secret put REPORTS_TOKEN`)');
    const since = opt('--since') ?? '0';
    const res = await fetch(`${server}/reports?since=${encodeURIComponent(since)}`, { headers: { authorization: `Bearer ${token}` } });
    const j = await res.json();
    if (!res.ok) throw new Error(`${res.status} ${j.error ?? ''}`);
    for (const m of j.list) console.log(`${m.code}  ${new Date(m.t).toISOString()}  build ${m.sha}  ${m.src}  ${m.cats.join(',') || '-'}${m.shot ? '  📷' : ''}  device ${m.dev}`);
    console.log(`${j.list.length} report(s)`);
    return;
  }
  const code = args.find((a) => !a.startsWith('--') && a !== opt('--server') && a !== opt('--since'));
  if (!code) {
    console.error('usage: node scripts/reports-pull.mjs <CODE> [--shot] [--server <url>] | --list');
    process.exit(2);
  }
  const res = await fetch(`${server}/report/${encodeURIComponent(code)}?format=text`);
  if (res.status === 404) throw new Error(`report ${code} not found (wrong code, taken back, or older than 30 days)`);
  if (!res.ok) throw new Error(`${res.status}`);
  console.log(await res.text());
  if (args.includes('--shot')) {
    const s = await fetch(`${server}/report/${encodeURIComponent(code)}/shot`);
    if (!s.ok) return console.log('(no screenshot)');
    const { shot } = await s.json();
    const m = /^data:image\/(jpeg|png|webp);base64,(.+)$/.exec(shot);
    if (!m) return console.log('(screenshot unreadable)');
    const out = path.join(root, 'docs/qa/reports', `${code.toUpperCase()}.${m[1] === 'jpeg' ? 'jpg' : m[1]}`);
    fs.mkdirSync(path.dirname(out), { recursive: true });
    fs.writeFileSync(out, Buffer.from(m[2], 'base64'));
    console.log(`screenshot: ${path.relative(root, out)}`);
  }
}
main().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
