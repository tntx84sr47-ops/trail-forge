#!/usr/bin/env node
/**
 * Suggestions map (owner 2026-12-07: "we cannot lose them; archive + priority + AIs take them in priority order").
 *
 *   node scripts/suggestions-map.mjs          rebuild docs/suggestions/{archive.tsv,map.tsv,BOARD.md}
 *   node scripts/suggestions-map.mjs --check  fail if any id ever archived is missing (CI guard, nothing is lost)
 *
 * Sources: every "Suggestions:" line and every "## Suggestions" bullet block in coord/HANDOFF.md, coord/inbox-*.md,
 * coord/visual-01-production.md, coord/QA.md.
 * archive.tsv is APPEND-ONLY: rows are never removed, even when the source text is edited or truncated.
 * status.tsv is written by people / AIs (claim, done, rejected); the generator only reads it.
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const OUT = path.join(ROOT, 'docs/suggestions');
const ARCHIVE = path.join(OUT, 'archive.tsv');
const MAP = path.join(OUT, 'map.tsv');
const STATUS = path.join(OUT, 'status.tsv');
const BOARD = path.join(OUT, 'BOARD.md');
const ARCH_HEAD = ['id', 'group', 'date', 'from', 'source', 'text'];

const clean = (s) => s.replace(/\t|\r/g, ' ').replace(/\s+/g, ' ').trim();
export const norm = (s) => s.toLowerCase().replace(/[`*_"'«»“”()[\]{}.,;:!?\\/|<>=+~#-]+/g, ' ').replace(/\s+/g, ' ').trim();
export const idOf = (s) => 'S-' + crypto.createHash('sha1').update(norm(s)).digest('hex').slice(0, 7);
const STOP = new Set('the and for with from that this when then into only once each every more less than they their them will would should could also make made does have has not but are was were its it is be on in at to of a an or by as so if no yes one two all any per via use used new old next same other'.split(' '));
const toks = (s) => new Set(norm(s).split(' ').filter((w) => w.length > 2 && !STOP.has(w)));
const jac = (a, b) => { let i = 0; for (const x of a) if (b.has(x)) i++; return i / Math.max(1, a.size + b.size - i); };

/** Split one Suggestions tail into items: "1) a 2) b", "(1) a; (2) b", "a; b", or a single item. */
export function splitItems(tail) {
  let t = clean(tail).replace(/^[-–:]\s*/, '');
  if (!t) return [];
  const numbered = t.split(/(?:^|\s)\(?\d{1,2}[).]\s+/).map(clean).filter(Boolean);
  let parts = numbered.length > 1 ? numbered : t.split(/\s*;\s+/).map(clean).filter(Boolean);
  parts = parts.map((p) => p.split(/\s\|\s/)[0].replace(/[;,.]\s*$/, '').trim()).filter((p) => p.length >= 8 && !/^(none|n\/a|nothing|—|-)$/i.test(p));
  return parts;
}

const LANES = ['WORLD', 'COMBAT', 'ITEMS', 'LEAD', 'LIVEOPS', 'ChatGPT', 'Grok', 'Cursor', 'Claude-B', 'Claude', 'AUDIO', 'ART'];
function fromOf(line) {
  const pipe = line.split('|').map((x) => x.trim());
  if (pipe.length > 2 && /^-?\s*\d{4}-\d{2}-\d{2}/.test(pipe[0])) return clean(pipe[1]).split(' ')[0].replace(/[()]/g, '') || '?';
  const b = line.match(/\[([^\]]{2,30})\]/); if (b) return b[1].split(/[ /]/)[0];
  for (const l of LANES) if (new RegExp(`\\b${l}\\b`).test(line.slice(0, 120))) return l;
  return '?';
}

function harvest() {
  const files = ['docs/suggestions/owner-ideas.md', 'coord/HANDOFF.md', 'coord/visual-01-production.md', 'coord/QA.md', ...fs.readdirSync(path.join(ROOT, 'coord')).filter((f) => /^inbox-.*\.md$/.test(f)).map((f) => 'coord/' + f)];
  const rows = [];
  for (const rel of files) {
    const p = path.join(ROOT, rel); if (!fs.existsSync(p)) continue;
    const lines = fs.readFileSync(p, 'utf8').split('\n');
    let lastDate = '', lastFrom = '?';
    for (let i = 0; i < lines.length; i++) {
      const L = lines[i];
      const d = L.match(/\b(20\d\d-\d\d-\d\d)\b/); if (d) lastDate = d[1];
      if (/^#{1,4}\s/.test(L) || /^\s*-?\s*20\d\d-/.test(L)) { const f = fromOf(L); if (f !== '?') lastFrom = f; }
      const from = fromOf(L) !== '?' ? fromOf(L) : lastFrom;
      const push = (text) => rows.push({ id: idOf(text), date: lastDate || '?', from, source: `${rel}:${i + 1}`, text: clean(text) });
      if (/^#{1,4}\s*Suggestions\b/i.test(L)) {
        for (let j = i + 1; j < lines.length && !/^#{1,4}\s/.test(lines[j]); j++) {
          const m = lines[j].match(/^\s*[-*]\s+(.*)/); if (m) for (const it of splitItems(m[1])) push(it);
          else if (lines[j].trim() && !/^\s*[-*]/.test(lines[j]) && j > i + 1 && !lines[j - 1].trim()) break;
        }
        continue;
      }
      const k = L.search(/Suggestions?\s*[:—-]/i);
      if (k < 0) continue;
      if (/every report ends with Suggestions|end with .?Suggestions|`Suggestions:`\s*1–5/i.test(L)) continue; // rule text, not ideas
      let tail = L.slice(k).replace(/^Suggestions?\s*[:—-]\s*/i, '');
      for (const it of splitItems(tail)) push(it);
    }
  }
  return rows;
}

function readTsv(p) {
  if (!fs.existsSync(p)) return [];
  const [head, ...rest] = fs.readFileSync(p, 'utf8').split('\n').filter((l) => l.length);
  const h = head.split('\t');
  return rest.map((l) => Object.fromEntries(l.split('\t').map((v, i) => [h[i], v])));
}
const writeTsv = (p, head, rows) => fs.writeFileSync(p, [head.join('\t'), ...rows.map((r) => head.map((k) => clean(String(r[k] ?? ''))).join('\t'))].join('\n') + '\n');

// ---- classification
const TARGET_RULES = [
  ['COMBAT', /\b(mob|mobs|boss|bosses|fight|combat|arena|telegraph|bow|crossbow|sling|blowpipe|aim|capture|calm|dungeon|murk|soot)\b/i],
  ['ITEMS', /\b(item|items|craft|crafting|recipe|market|price|prices|trade pack|quality|repair|inventory|bag|backpack|economy|coins|workshop|smith|loot|gear|tool durability)\b/i],
  ['WORLD', /\b(terrain|water|lake|river|ford|tree|trees|biome|region|map|minimap|spawn|village position|road|trail|bridge|lod|cull|draw call|triangles|weather|climate|sky|horse|cart|mount|physics)\b/i],
  ['ART', /\b(art|icon|icons|texture|textures|model|models|shader|portrait|sprite|pose|animation|silhouette|visual|gfx|pbr|normal atlas|palette)\b/i],
  ['AUDIO', /\b(sound|sounds|audio|music|sting|ambience|footstep|reverb)\b/i],
  ['LIVEOPS', /\b(cloudflare|server|deploy|health|telemetry|report transport|backup|room server)\b/i],
  ['LEAD', /\b(ui|hud|button|buttons|menu|panel|window|windows|chip|touch|tap|e2e|spec|test|tests|ci|flaky|onboarding|tutorial|ru|en|locali[sz]|translation)\b/i],
];
export function targetOf(text) {
  const head = text.slice(0, 40);
  const ex = head.match(/^(WORLD|COMBAT|ITEMS|LEAD|LIVEOPS|ChatGPT|Grok|Cursor|AUDIO|audio|art|gfx|ITEMS\/WORLD)\b/i);
  if (ex) { const v = ex[1].toUpperCase(); return v === 'CHATGPT' || v === 'GFX' ? 'ART' : v === 'GROK' || v === 'CURSOR' ? 'Grok' : v.split('/')[0]; }
  for (const [t, re] of TARGET_RULES) if (re.test(text)) return t;
  return 'LEAD';
}
const PROCESS = /\b(e2e|spec|specs|test|tests|vitest|ci|flaky|lint|refactor|helper|typecheck|tsc|fixture|harness|measure|benchmark|docs?|readme|handoff|inbox|coord)\b/i;
/** Questions only the owner can answer (an AI cannot take these; they get their own list for Viktor). */
export const isOwnerAsk = (t) => /^(owner|viktor|lead\/owner)\b/i.test(t) || /owner'?s? (call|decision|check)/i.test(t) || /\b(owner|viktor|владел)/i.test(t) && /(\?|decision|decide|confirm|call|choose|check on the phone|try .* on the iphone|ask |scope|ok to|is .* fair|should )/i.test(t);
export function scoreOf(g) {
  const t = g.text; let s = 0; const why = [];
  const add = (n, w) => { s += n; why.push(w); };
  if (g.sources.some((x) => x.startsWith('docs/suggestions/owner-ideas.md'))) add(8, 'OWNER idea');
  if (!PROCESS.test(t)) add(3, 'player'); else add(-1, 'process');
  if (/\b(child|kid|kids|toddler|daughter|family|9-year|parent|parental|safe|safety)\b/i.test(t)) add(2, 'family');
  if (/\b(crash|lost|lose|save|saves|broken|red|regression|bug|stuck|blocks?|cannot|can't|freeze|leak|dupe)\b/i.test(t)) add(3, 'bug/save');
  if (/\b(phone|iphone|touch|tap|perf|fps|frame|battery|memory|heat|lag|956x440|844x390)\b/i.test(t)) add(2, 'phone');
  if (/\b(owner|viktor)\b/i.test(t)) add(2, 'owner');
  if (/\b(ugly|confus|unclear|readab|intuitiv|hint|empty state|onboard|tutorial|first hour|new player)\b/i.test(t)) add(2, 'ux');
  if (norm(t).split(' ').length < 7) add(-8, 'terse');
  if (/\bred on main\b|\bis red\b|\bif still red\b/i.test(t) && g.last < '2026-12-07') add(-4, 'old red (likely fixed)');
  const m = Math.min(4, g.mentions - 1); if (m > 0) add(m, `x${g.mentions}`);
  if (g.last >= '2026-12-06') add(1, 'recent');
  return { score: s, why: why.join(' ') };
}

import { execSync } from 'node:child_process';
function laterWork() {
  try {
    return execSync('git log --format=%ad%x09%h%x09%s --date=short', { cwd: ROOT, maxBuffer: 64 << 20 }).toString().split('\n').filter(Boolean)
      .map((l) => { const [date, h, subj] = l.split('\t'); return { date, h, subj, t: toks(subj) }; });
  } catch { return []; }
}
function maybeDone(g, work) {
  const a = toks(g.text); if (a.size < 4) return '';
  let best = null, bs = 0;
  for (const w of work) {
    if (g.first !== '?' && w.date < g.first) continue;
    let i = 0; for (const x of a) if (w.t.has(x)) i++;
    if (i < 4) continue;
    const sc = i / a.size; if (sc > bs) { bs = sc; best = w; }
  }
  return best && bs >= 0.5 ? `${best.h} ${best.subj.slice(0, 80)}` : '';
}

function build() {
  fs.mkdirSync(OUT, { recursive: true });
  const fresh = harvest();
  const old = readTsv(ARCHIVE);
  const seen = new Set(old.map((r) => r.id + '|' + r.source));
  const archive = [...old];
  for (const r of fresh) { const k = r.id + '|' + r.source; if (!seen.has(k)) { seen.add(k); archive.push({ ...r, group: '' }); } }

  // group: exact normalized id, then near-duplicates (token Jaccard >= 0.72) onto the earliest member
  const byId = new Map();
  for (const r of archive) { if (!byId.has(r.id)) byId.set(r.id, []); byId.get(r.id).push(r); }
  const ids = [...byId.keys()].sort((a, b) => (byId.get(a)[0].date || '').localeCompare(byId.get(b)[0].date || '') || a.localeCompare(b));
  const tk = new Map(ids.map((id) => [id, toks(byId.get(id)[0].text)]));
  const parent = new Map();
  const heads = [];
  for (const id of ids) {
    const a = tk.get(id); let hit = null;
    if (a.size >= 3) for (const h of heads) { if (jac(a, tk.get(h)) >= 0.72) { hit = h; break; } }
    if (hit) parent.set(id, hit); else { parent.set(id, id); heads.push(id); }
  }
  for (const r of archive) r.group = parent.get(r.id);

  const status = new Map();
  for (const s of readTsv(STATUS)) if (s.id) status.set(s.id, s); // last row for an id wins

  const groups = new Map();
  for (const r of archive) {
    const g = groups.get(r.group) || { id: r.group, text: '', mentions: 0, first: '9999', last: '0000', froms: new Set(), sources: [] };
    if (r.id === r.group && !g.text) g.text = r.text;
    g.mentions++; if (r.date !== '?' && r.date < g.first) g.first = r.date; if (r.date !== '?' && r.date > g.last) g.last = r.date;
    g.froms.add(r.from); g.sources.push(r.source); groups.set(r.group, g);
  }
  const work = laterWork();
  const map = [...groups.values()].map((g) => {
    if (!g.text) g.text = archive.find((r) => r.group === g.id).text;
    const { score, why } = scoreOf(g);
    const st = status.get(g.id);
    return { id: g.id, prio: '', score, why, kind: isOwnerAsk(g.text) ? 'owner-ask' : 'work', hint: maybeDone(g, work), target: st?.target || targetOf(g.text), status: st?.status || 'open', owner: st?.by || '', mentions: g.mentions, first: g.first === '9999' ? '?' : g.first, last: g.last === '0000' ? '?' : g.last, from: [...g.froms].join(','), text: g.text, note: st?.note || '', sources: g.sources.slice(0, 6).join(' ') };
  }).sort((a, b) => b.score - a.score || b.last.localeCompare(a.last) || a.id.localeCompare(b.id));
  for (const m of map) if (m.status === 'next' || m.status === 'claimed') m.prio = 'P0';
  const open = map.filter((m) => m.status === 'open' && m.kind === 'work');
  open.forEach((m, i) => { m.prio = i < 60 ? 'P1' : i < 300 ? 'P2' : 'P3'; });
  for (const m of map) if (!m.prio) m.prio = m.kind === 'owner-ask' && m.status === 'open' ? 'ASK' : '-';
  const MAPHEAD = ['id', 'prio', 'score', 'kind', 'target', 'status', 'owner', 'mentions', 'first', 'last', 'from', 'text', 'hint', 'why', 'note', 'sources'];
  writeTsv(ARCHIVE, ARCH_HEAD, archive);
  writeTsv(MAP, MAPHEAD, map);
  if (!fs.existsSync(STATUS)) writeTsv(STATUS, ['date', 'id', 'status', 'by', 'target', 'note'], []);
  writeBoard(map, archive.length);
  return { raw: archive.length, groups: map.length, open: open.length };
}

function laneActivity() {
  const lanes = [['LEAD', /^LEAD\b|^Owner|^Pause menu|^Windows|^Suggestions|^Mount bar|^Sideways|^Jacqueline/], ['WORLD', /^WORLD\b/], ['COMBAT', /^COMBAT\b/], ['ITEMS', /^ITEMS( [A-Z][\w+-]*:| [A-Z][\w+-]* |:)/], ['LIVEOPS', /^LIVEOPS\b/], ['Grok/Cursor', /^G\d{2,3}\b|^Grok|^J\d\b/], ['ChatGPT/art', /ChatGPT|^GFX|^art\b/i]];
  let log = [];
  try { log = execSync('git log -400 --format=%ad%x09%s --date=format:%Y-%m-%d_%H:%M origin/main', { cwd: ROOT }).toString().split('\n').filter(Boolean).map((l) => l.split('\t')); } catch { return '(git log unavailable)'; }
  return '| lane | last commit | what |\n|---|---|---|\n' + lanes.map(([n, re]) => { const hit = log.find(([, subj]) => re.test(subj)); return `| ${n} | ${hit ? hit[0].replace('_', ' ') : 'none in last 400'} | ${hit ? hit[1].slice(0, 90).replace(/\|/g, '/') : ''} |`; }).join('\n');
}

function writeBoard(map, rawCount) {
  const count = (f) => map.filter(f).length;
  const lanes = ['LEAD', 'WORLD', 'COMBAT', 'ITEMS', 'ART', 'AUDIO', 'LIVEOPS', 'Grok'];
  const row = (m) => `| ${m.id} | ${m.prio} | ${m.score} | ${m.target} | ${m.status}${m.owner ? ' (' + m.owner + ')' : ''} | ${m.mentions} | ${m.last} | ${m.text.replace(/\|/g, '/').slice(0, 170)}${m.hint ? ' _(maybe done: ' + m.hint.split(' ')[0] + ')_' : ''} |`;
  const head = '| id | prio | score | to | status | ×said | last | suggestion |\n|---|---|---|---|---|---|---|---|';
  let md = `# Suggestions board (generated — do not edit by hand)

Owner 2026-12-07: every Suggestion from every lane is kept and worked by priority. Regenerate: \`npm run suggestions\`.

- **${rawCount}** raw suggestions archived (\`archive.tsv\`, append-only, CI checks nothing is ever removed)
- **${map.length}** distinct after merging repeats (\`map.tsv\`)
- possibly already done (a later commit matches; check before taking): ${count((m) => m.hint && m.status === 'open')}
- next (P0) ${count((m) => m.status === 'next')} · open ${count((m) => m.status === 'open')} · claimed ${count((m) => m.status === 'claimed')} · done ${count((m) => m.status === 'done')} · rejected ${count((m) => m.status === 'rejected')} · dup ${count((m) => m.status === 'dup')}

## Work cycle (LEAD decided 2026-12-07)
- **Intake:** lanes write ideas as \`Suggestions:\` in HANDOFF (as before). Viktor's own ideas: LEAD writes them to \`owner-ideas.md\` (they rank first). Nothing else to do — the generator picks everything up.
- **Owner questions:** LEAD brings the top \`ASK\` rows to Viktor 10 at a time, each with a recommended answer ("ок" = accept all). Answers go to \`docs/DECISIONS.md\` and a \`decided\` status line; the work they unlock becomes P0 for the right lane.
- **Distribution:** LEAD re-picks P0 after each owner batch and at least daily — max 3 P0 per lane, in order. Lanes pull: queue first, then P0, then top P1.
- **Done:** a row is \`done\` only with a merged PR / commit in the note. LEAD spot-checks done rows in the game and reopens with a note if it is not really there.

## Lanes — last commit on main (idle lanes leave their P0 waiting)
${laneActivity()}

## How an AI lane takes work
1. Take your lane's **P0** row first (LEAD picked it), then the highest **P1** row with \`to\` = your lane (or LEAD rows you own files for). Read its \`sources\` in \`map.tsv\`.
2. Append one line to \`docs/suggestions/status.tsv\`: \`date<TAB>id<TAB>claimed<TAB>lane<TAB><TAB>note\`.
3. When merged: append \`done\` (note = PR / commit). Not worth doing: \`rejected\` + one-line reason. Already done before: \`done\` + where.
4. Run \`npm run suggestions\` and commit the regenerated board with your PR. Status lines are append-only; the last line for an id wins.
5. New ideas still go in your HANDOFF \`Suggestions:\` — the generator picks them up; nothing else to do.

Priority is a first pass by keywords (player-facing, family/kid, bug/save, phone/perf, owner, UX, repeated, recent; process-only work ranks lower). LEAD re-ranks by hand by appending a status line with a note; the owner overrides anything.

## P0 — take now (LEAD picks + claimed), in this order
${head}
${map.filter((m) => m.prio === 'P0').sort((a, b) => (parseInt(a.note) || 99) - (parseInt(b.note) || 99)).map(row).join('\n')}

## P1 by lane
`;
  for (const l of lanes) {
    const rows = map.filter((m) => m.prio === 'P1' && m.target === l);
    if (!rows.length) continue;
    md += `\n### ${l} (${rows.length})\n${head}\n${rows.map(row).join('\n')}\n`;
  }
  const asks = map.filter((m) => m.prio === 'ASK').slice(0, 40);
  md += `\n## Waiting for the owner (Viktor) — top ${asks.length} of ${count((m) => m.prio === 'ASK')}\nAI lanes cannot take these. LEAD brings them to Viktor in small batches and records his answer as a status line.\n${head}\n${asks.map(row).join('\n')}\n`;
  md += `\n## Open count by lane\n| lane | P1 | P2 | P3 |\n|---|---|---|---|\n` + lanes.map((l) => `| ${l} | ${count((m) => m.target === l && m.prio === 'P1')} | ${count((m) => m.target === l && m.prio === 'P2')} | ${count((m) => m.target === l && m.prio === 'P3')} |`).join('\n') + '\n';
  fs.writeFileSync(BOARD, md);
}

function check() {
  const arch = readTsv(ARCHIVE);
  if (!arch.length) { console.error('suggestions: archive.tsv missing or empty'); process.exit(1); }
  const git = (() => { try { return fs.readFileSync(path.join(OUT, '.archive-count'), 'utf8').trim(); } catch { return '0'; } })();
  if (arch.length < Number(git)) { console.error(`suggestions: archive shrank ${git} -> ${arch.length}; rows must never be removed`); process.exit(1); }
  const map = new Set(readTsv(MAP).map((r) => r.id));
  const missing = [...new Set(arch.map((r) => r.group))].filter((g) => !map.has(g));
  if (missing.length) { console.error('suggestions: groups missing from map.tsv: ' + missing.slice(0, 10).join(' ')); process.exit(1); }
  console.log(`suggestions OK: ${arch.length} archived, ${map.size} distinct`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname)) {
  if (process.argv.includes('--check')) check();
  else { const r = build(); fs.writeFileSync(path.join(OUT, '.archive-count'), String(r.raw) + '\n'); console.log(`suggestions: ${r.raw} raw, ${r.groups} distinct, ${r.open} open`); }
}
