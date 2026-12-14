#!/usr/bin/env node
/**
 * GFX-6 shader-hook map: who changes three's shaders, where, and how to switch it off.
 *
 *   node scripts/gfx-hooks-audit.mjs          → writes docs/gfx/SHADER-HOOKS.md
 *   node scripts/gfx-hooks-audit.mjs --check  → exit 1 on a conflict (nothing written)
 *
 * Scans client/src/**\/*.ts (plain text, no three import) for:
 *   chunk      global ShaderChunk patches (`ShaderChunk.x = …`, also via `const chunks = THREE.ShaderChunk`), marked
 *              `replace` when the new text does not build on the old one (order-dependent with any other patch of that chunk)
 *   uniform    uniforms added to THREE.ShaderLib (reach every built-in material of that kind)
 *   global-obc a hook on Material.prototype.onBeforeCompile (runs for every material that does not override it)
 *   obc        a per-material onBeforeCompile; lists the `#include <…>` anchors its file replaces
 * Off switches are the `?name=0` URL flags the file reads (`get('name') !== '0'` / `=== '0'` / `[?&]name=0`).
 *
 * Conflict = the same chunk patched by two files when at least one of them replaces it wholesale: the result then depends on
 * module order, the last writer silently wins. tests/gfx-hooks-audit.test.ts fails on that.
 */
import { readFileSync, readdirSync, statSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, relative, dirname } from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SRC = join(ROOT, 'client', 'src');

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    const st = statSync(p);
    if (st.isDirectory()) walk(p, out);
    else if (/\.ts$/.test(name) && !/\.d\.ts$/.test(name)) out.push(p);
  }
  return out;
}

/** URL flags a file reads as default-on switches (off with =0). */
export function offFlags(text) {
  const f = new Set();
  for (const m of text.matchAll(/get\(\s*['"]([a-z0-9_]+)['"]\s*\)\s*[!=]==\s*['"]0['"]/gi)) f.add(m[1]);
  for (const m of text.matchAll(/\[\?&\]([a-z0-9_]+)=0/gi)) f.add(m[1]);
  return [...f].sort();
}

/** Lane hint from the CLAUDE.md lane table (paths) and markers in the file — no git, so it works in a shallow CI checkout. */
export function laneHint(rel, text) {
  if (/^render\/gfx\//.test(rel) || /^mobs\//.test(rel)) return 'ChatGPT art';
  if (/^render\/(terrain\.ts|world2\/)/.test(rel) || /^physics\//.test(rel) || /^world\//.test(rel)) return 'WORLD';
  if (/^combat\//.test(rel)) return 'COMBAT';
  if (/^(audio|start)\//.test(rel) || rel === 'wire.ts') return 'Grok/Cursor';
  if (/^g6\//.test(rel)) return 'LEAD (g6)';
  if (/\bGFX-\d+\b/.test(text)) return 'ITEMS/GFX';
  if (/\bLIVEOPS\b/.test(text)) return 'LIVEOPS';
  const m = /\/\/ ==== ([A-Z][A-Z0-9:_-]+)(?: begin)? ====/.exec(text);
  return m ? m[1] : 'unlisted (see last edit)';
}

/** CLI only: the lane token of the last commit that touched the file (e.g. "LIVEOPS", "G167", "WORLD"). */
function lastEdit(rel) {
  try {
    const s = execFileSync('git', ['log', '-1', '--format=%s', '--', join('client', 'src', rel)], { cwd: ROOT, encoding: 'utf8' }).trim();
    return (/^([A-Z][A-Za-z0-9-]*)/.exec(s)?.[1] ?? s.slice(0, 20)) || '?';
  } catch {
    return '?';
  }
}

/** Off flags of a file plus those of the local modules it imports directly (a module's switch often sits in its *-model.ts). */
function importedFlags(abs, text) {
  const f = new Set(offFlags(text));
  for (const m of text.matchAll(/from\s+['"](\.{1,2}\/[^'"]+)['"]/g)) {
    const base = join(dirname(abs), m[1]);
    for (const cand of [base, base + '.ts', base.replace(/\.js$/, '.ts')]) {
      try {
        if (statSync(cand).isFile()) { for (const x of offFlags(readFileSync(cand, 'utf8'))) f.add(x); break; }
      } catch { /* not this one */ }
    }
  }
  return [...f].sort();
}

/** Scan one file's text. `rel` is the path under client/src. */
export function scanText(rel, text, flagsOverride) {
  const hooks = [];
  const flags = flagsOverride ?? offFlags(text);
  const aliases = ['ShaderChunk'];
  for (const m of text.matchAll(/const\s+([A-Za-z_$][\w$]*)\s*=\s*(?:THREE\.)?ShaderChunk\b/g)) aliases.push(m[1]);
  for (const m of text.matchAll(/const\s+([A-Za-z_$][\w$]*)\s*=\s*(?:THREE\.)?ShaderChunk\s+as\b/g)) aliases.push(m[1]);
  const aliasRe = aliases.map((a) => a.replace(/\$/g, '\\$')).join('|');
  const chunkRe = new RegExp(`(?:${aliasRe})(?:\\.([a-z_]+)|\\[\\s*['"]([a-z_]+)['"]\\s*\\])\\s*=(?!=)\\s*([^;]{0,240})`, 'g');
  for (const m of text.matchAll(chunkRe)) {
    const chunk = m[1] ?? m[2];
    const rhs = m[3];
    const builds = new RegExp(`\\b(${aliasRe})\\.${chunk}\\b|\\.replace\\(|\\.slice\\(|\\bchunk\\b|\\bbegin\\b|\\?\\?`).test(rhs);
    hooks.push({ kind: 'chunk', target: chunk, mode: builds ? 'extend' : 'replace', file: rel, flags });
  }
  for (const m of text.matchAll(/ShaderLib\b[\s\S]{0,400}?\.uniforms\.([A-Za-z_]\w*)\s*=(?!=)/g)) {
    const libs = [...text.matchAll(/['"](standard|physical|lambert|phong|toon|basic|matcap|points|sprite)['"]/g)].map((x) => x[1]);
    hooks.push({ kind: 'uniform', target: m[1], libs: [...new Set(libs)], file: rel, flags });
  }
  if (/(?:prototype|proto)\.onBeforeCompile\s*=(?!=)/.test(text)) hooks.push({ kind: 'global-obc', target: 'Material.prototype', file: rel, flags });
  const perMat = [...text.matchAll(/(?<!prototype|proto)\.onBeforeCompile\s*=(?!=)/g)].length;
  if (perMat) {
    const anchors = [...new Set([...text.matchAll(/replace\(\s*(?:\/\*[^*]*\*\/\s*)?['"`]#include <([a-z_]+)>/g)].map((x) => x[1]))].sort();
    hooks.push({ kind: 'obc', target: anchors.join(', ') || '(no #include anchor; see file)', count: perMat, file: rel, flags });
  }
  return hooks.map((h) => ({ ...h, lane: laneHint(rel, text) }));
}

export function scan(srcDir = SRC) {
  return walk(srcDir).flatMap((p) => {
    const text = readFileSync(p, 'utf8');
    return scanText(relative(srcDir, p).split('\\').join('/'), text, importedFlags(p, text));
  });
}

/** Same chunk patched by ≥ 2 files with at least one wholesale replace. */
export function conflicts(hooks) {
  const by = new Map();
  for (const h of hooks.filter((x) => x.kind === 'chunk')) {
    const list = by.get(h.target) ?? [];
    list.push(h);
    by.set(h.target, list);
  }
  const out = [];
  for (const [chunk, list] of by) {
    const files = [...new Set(list.map((h) => h.file))];
    if (files.length > 1 && list.some((h) => h.mode === 'replace')) out.push({ chunk, files });
  }
  return out;
}

export function render(hooks) {
  const row = (cells) => `| ${cells.join(' | ')} |`;
  const fl = (h) => (h.flags.length ? h.flags.map((f) => `\`?${f}=0\``).join(' ') : '—');
  const lines = [
    '# Shader hooks — who changes three.js shaders',
    '',
    'Generated by `node scripts/gfx-hooks-audit.mjs` (GFX-6). Do not edit by hand: re-run the script in the PR that adds or moves a hook.',
    'A **chunk** patch changes every material that includes that chunk; a **global onBeforeCompile** runs for every material that',
    'does not override it; a per-material hook only touches its own materials. "replace" = the new text ignores the old chunk: any',
    'other patch of the same chunk then depends on module order (tests/gfx-hooks-audit.test.ts fails on that).',
    '',
    '## Global chunk patches',
    row(['chunk', 'mode', 'module', 'lane (hint)', 'off switch (file or its direct imports)']),
    row(['---', '---', '---', '---', '---']),
    ...hooks.filter((h) => h.kind === 'chunk').sort((a, b) => a.target.localeCompare(b.target)).map((h) => row([`\`${h.target}\``, h.mode, `\`${h.file}\``, h.lane, fl(h)])),
    '',
    '## Uniforms added to ShaderLib (every built-in material of that kind)',
    row(['uniform', 'ShaderLib entries', 'module', 'lane (hint)', 'off switch (file or its direct imports)']),
    row(['---', '---', '---', '---', '---']),
    ...hooks.filter((h) => h.kind === 'uniform').map((h) => row([`\`${h.target}\``, h.libs.join(', ') || '?', `\`${h.file}\``, h.lane, fl(h)])),
    '',
    '## Global onBeforeCompile (Material.prototype)',
    row(['module', 'lane (hint)', 'off switch (file or its direct imports)']),
    row(['---', '---', '---']),
    ...hooks.filter((h) => h.kind === 'global-obc').map((h) => row([`\`${h.file}\``, h.lane, fl(h)])),
    '',
    '## Per-material onBeforeCompile',
    row(['module', 'hooks', '#include anchors replaced', 'lane (hint)', 'off switch (file or its direct imports)']),
    row(['---', '---', '---', '---', '---']),
    ...hooks.filter((h) => h.kind === 'obc').sort((a, b) => a.file.localeCompare(b.file)).map((h) => row([`\`${h.file}\``, String(h.count), h.target, h.lane, fl(h)])),
    '',
    '## Conflicts',
  ];
  const c = conflicts(hooks);
  lines.push(...(c.length ? c.map((x) => `- \`${x.chunk}\`: ${x.files.map((f) => `\`${f}\``).join(', ')}`) : ['None.']));
  const noFlag = hooks.filter((h) => (h.kind === 'chunk' || h.kind === 'global-obc') && !h.flags.length);
  lines.push('', '## Global hooks without a `?x=0` switch (cannot be A/B-ed in the field)');
  lines.push(...(noFlag.length ? [...new Set(noFlag.map((h) => `- \`${h.file}\` (${h.kind}${h.kind === 'chunk' ? ` \`${h.target}\`` : ''})`))] : ['None.']));
  return lines.join('\n') + '\n';
}

/** Hooks that have no row in the generated map (same module and target on one line). Warn only: the map is docs. */
export function staleHooks(hooks, mapText) {
  const head = { chunk: 'Global chunk', uniform: 'Uniforms', 'global-obc': 'Global onBeforeCompile', obc: 'Per-material' };
  const sections = mapText.split('\n## ');
  return hooks.filter((h) => {
    const sec = sections.find((x) => x.startsWith(head[h.kind] ?? '\u0000')) ?? '';
    const byTarget = h.kind === 'chunk' || h.kind === 'uniform';
    return !sec.split('\n').some((l) => l.includes(`\`${h.file}\``) && (!byTarget || l.includes(`\`${h.target}\``)));
  });
}

function readMap() {
  try {
    return readFileSync(join(ROOT, 'docs', 'gfx', 'SHADER-HOOKS.md'), 'utf8');
  } catch {
    return '';
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const hooks = scan().map((h) => ({ ...h, lane: `${h.lane} · last: ${lastEdit(h.file)}` }));
  const c = conflicts(hooks);
  if (process.argv.includes('--check')) {
    for (const x of c) console.error(`CONFLICT ${x.chunk}: ${x.files.join(', ')}`);
    console.log(`${hooks.length} hooks, ${c.length} conflicts`);
    const stale = staleHooks(hooks, readMap());
    if (stale.length) console.warn(`WARN docs/gfx/SHADER-HOOKS.md is stale (${stale.length} hooks missing): run node scripts/gfx-hooks-audit.mjs`);
    process.exit(c.length ? 1 : 0);
  }
  const out = join(ROOT, 'docs', 'gfx', 'SHADER-HOOKS.md');
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, render(hooks));
  console.log(`wrote ${relative(ROOT, out)}: ${hooks.length} hooks, ${c.length} conflicts`);
}
