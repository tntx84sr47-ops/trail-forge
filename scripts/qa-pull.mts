/* QA-INBOX-1 (LIVEOPS): fetch the owner's QA reports from the server inbox into docs/qa/inbox/<code>/ (git-ignored: reports
   come from a family's phones and stay out of the public repo; quote what you need in your PR / HANDOFF instead).

   npm run qa:pull -- QA-ABCD-EFGH [QA-…]          one or more codes the owner said or pasted
   npm run qa:pull -- --list [--all]                newest reports (needs QA_READ_TOKEN = the Worker secret); --all pulls the new ones
   options: --server https://…  (default: $TF_SERVER, else server/cf/server-url.txt)   --out <dir>   --json

   Each report gets report.md (summary, lanes, reproduce link, the full text, the decoded TFREPORT) and shot.jpg if one was sent.
   Runs on plain Node ≥ 22.18 (type stripping), no build step. */
import fs from 'node:fs';
import path from 'node:path';
import { decodeTfReport, normalizeQaCode, type QaIndexRow, type QaRecord } from '../shared/qa-inbox.ts';

const GAME = 'https://tntx84sr47-ops.github.io/trail-forge/game/';
const args = process.argv.slice(2);
const opt = (name: string): string | undefined => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : undefined;
};
const flag = (name: string) => args.includes(name);

function defaultServer(): string {
  if (process.env.TF_SERVER) return process.env.TF_SERVER;
  try {
    const f = fs.readFileSync(path.resolve('server/cf/server-url.txt'), 'utf8');
    return f.split('\n').map((l) => l.trim()).find((l) => l && !l.startsWith('#')) ?? '';
  } catch {
    return '';
  }
}
const server = (opt('--server') ?? defaultServer()).replace(/^ws(s?):/, 'http$1:').replace(/\/tf-ws\/?$/, '').replace(/\/+$/, '');
const outDir = path.resolve(opt('--out') ?? 'docs/qa/inbox');
if (!server) {
  console.error('No server: pass --server https://… or set TF_SERVER');
  process.exit(2);
}

const when = (t: number) => new Date(t).toISOString().replace('T', ' ').slice(0, 16) + ' UTC';

export function reportMarkdown(r: QaRecord, shotFile: string | null): string {
  const tf = decodeTfReport(r.tf);
  const repro = r.pos ? `${GAME}?qa=${r.id}${r.world?.v === 2 ? '&world=2' : ''}` : null;
  const lines: (string | null)[] = [
    `# ${r.id} — ${r.cats.join(', ') || 'no category'}`,
    '',
    `| | |`,
    `|---|---|`,
    `| sent | ${when(r.at)} |`,
    `| build | ${r.sha} v${r.ver} · screen ${r.screen} · ${r.lang.toUpperCase()} |`,
    `| lanes (guess from the categories) | ${r.lanes.join(', ')} |`,
    `| note | ${r.note ? r.note.replace(/\|/g, '\\|') : '—'} |`,
    `| where | ${r.pos ? `x ${r.pos.x}, y ${r.pos.y}, z ${r.pos.z}` : '—'} · world v${r.world?.v ?? '?'} ${r.world?.mode ?? ''} |`,
    `| screenshot | ${shotFile ? `![shot](${shotFile})` : 'none'} |`,
    repro ? `| reproduce | ${repro} (opens the game at this spot with the report on screen) |` : null,
    '',
    '## Report text',
    '```',
    r.text.trim() || '(empty)',
    '```',
  ];
  if (tf) lines.push('', '## TFREPORT (decoded)', '```json', JSON.stringify(tf, null, 2), '```');
  return lines.filter((l) => l !== null).join('\n') + '\n';
}

async function pull(code: string): Promise<boolean> {
  const id = normalizeQaCode(code);
  if (!id) {
    console.error(`  ${code}: not a QA code (QA-XXXX-XXXX)`);
    return false;
  }
  const res = await fetch(`${server}/qa/r/${id}`);
  if (res.status !== 200) {
    console.error(`  ${id}: ${res.status === 404 ? 'not found (wrong code, deleted by the sender, or older than 45 days)' : `HTTP ${res.status}`}`);
    return false;
  }
  const rec = (await res.json()) as QaRecord;
  const dir = path.join(outDir, id);
  fs.mkdirSync(dir, { recursive: true });
  let shotFile: string | null = null;
  if (rec.shot > 0) {
    const s = await fetch(`${server}/qa/r/${id}/shot.jpg`);
    if (s.ok) {
      fs.writeFileSync(path.join(dir, 'shot.jpg'), Buffer.from(await s.arrayBuffer()));
      shotFile = 'shot.jpg';
    }
  }
  fs.writeFileSync(path.join(dir, 'report.json'), JSON.stringify(rec, null, 2));
  fs.writeFileSync(path.join(dir, 'report.md'), reportMarkdown(rec, shotFile));
  if (flag('--json')) console.log(JSON.stringify(rec));
  else console.log(`  ${id}  ${when(rec.at)}  [${rec.lanes.join(',')}]  ${rec.cats.join(', ') || '-'}  «${rec.note.slice(0, 70)}»  → ${path.relative(process.cwd(), dir)}/report.md${shotFile ? ' + shot.jpg' : ''}`);
  return true;
}

async function main() {
  if (flag('--list')) {
    const token = process.env.QA_READ_TOKEN ?? '';
    const res = await fetch(`${server}/qa/list?limit=${opt('--limit') ?? 50}`, { headers: { authorization: `Bearer ${token}` } });
    const body = (await res.json().catch(() => ({}))) as { list?: QaIndexRow[]; err?: string };
    if (res.status !== 200 || !body.list) {
      console.error(`list refused (${res.status} ${body.err ?? ''}). The list needs QA_READ_TOKEN (the Worker secret); single reports only need their code.`);
      process.exit(1);
    }
    console.log(`${body.list.length} report(s) on ${server}:`);
    for (const r of body.list) {
      const have = fs.existsSync(path.join(outDir, r.id, 'report.md'));
      console.log(`  ${r.id}  ${when(r.at)}  ${r.sha}  ${r.cats.join(', ') || '-'}  «${r.note}»${have ? '  (pulled)' : ''}`);
    }
    if (flag('--all')) for (const r of body.list) if (!fs.existsSync(path.join(outDir, r.id, 'report.md'))) await pull(r.id);
    return;
  }
  const codes = args.filter((a, i) => !a.startsWith('--') && !['--server', '--out', '--limit'].includes(args[i - 1] ?? ''));
  if (!codes.length) {
    console.error('usage: npm run qa:pull -- QA-ABCD-EFGH [...]   |   npm run qa:pull -- --list [--all]');
    process.exit(2);
  }
  let ok = 0;
  for (const c of codes) if (await pull(c)) ok++;
  process.exit(ok === codes.length ? 0 : 1);
}

await main();
