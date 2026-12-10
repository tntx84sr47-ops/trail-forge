#!/usr/bin/env node
/* L1 i18n audit — `node scripts/i18n-audit.mjs [--json] [--strict]`; wired into `npm run check:fast`.
   RU and EN are the only UI languages (CLAUDE.md). What it finds:
   1. table parity: every key of client/src/i18n/en.json exists in ru.json and the reverse;
   2. keys used in code — t('key') with a literal key — that exist in neither table (the player would see the raw key);
   3. EN strings under ?lang=ru: ru.json values with no Cyrillic that are not on the allow-list, and the same for the
      ru side of every L('ru','en') pair in client/src, shared and data text; Cyrillic leaking into the EN side;
   4. data/*.json objects carrying sibling {ru, en} (or name/nameRu style) strings with the same two checks;
   5. overflow candidates (report only): RU strings that are > 1.6x the EN length and longer than 18 chars, where buttons clip.
   Exit code 1 on 1-4 (3 and 4 only above the baseline in scripts/i18n-audit-baseline.json, so it can gate CI today and
   the baseline shrinks to zero as leftovers are fixed). `--strict` ignores the baseline. 5 is a report. */
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, relative } from 'node:path';

const ROOT = new URL('..', import.meta.url).pathname;
const argv = process.argv.slice(2);
const JSON_OUT = argv.includes('--json');
const STRICT = argv.includes('--strict');

const CYR = /[Ѐ-ӿ]/;
const LAT_WORD = /[A-Za-z]{3,}/;
// strings that are the same in both languages on purpose (brand, units, symbols, key names)
const SAME_OK = /^(?:[^A-Za-z]*|HP|XP|FPS|OK|Wi-?Fi|WASD|PvP|PvE|iPhone|iPad|iOS|Mac|PC|Esc|Tab|Shift|Space|Enter|[A-Z]{1,3}\d*|\d+\s?(?:m|kg|s|ms|fps|%)|Moontrail|Jacqueline|Adam)$/;

const rd = (p) => readFileSync(join(ROOT, p), 'utf8');
const walk = (dir, ext, out = []) => {
  const abs = join(ROOT, dir);
  if (!existsSync(abs)) return out;
  for (const f of readdirSync(abs)) {
    const p = join(abs, f);
    const st = statSync(p);
    if (st.isDirectory()) {
      if (f === 'node_modules' || f === 'dist' || f.startsWith('.')) continue;
      walk(relative(ROOT, p), ext, out);
    } else if (ext.test(f)) out.push(relative(ROOT, p));
  }
  return out;
};

const en = JSON.parse(rd('client/src/i18n/en.json'));
const ru = JSON.parse(rd('client/src/i18n/ru.json'));
const findings = { parity: [], missingKey: [], enInRu: [], cyrInEn: [], overflow: [] };

// 1. parity
for (const k of Object.keys(en)) if (!(k in ru)) findings.parity.push(`ru.json lacks ${k}`);
for (const k of Object.keys(ru)) if (!(k in en)) findings.parity.push(`en.json lacks ${k}`);

const isCanon = (s) => typeof s === 'string' && s.startsWith('@canon:');
const leaksEn = (s) => typeof s === 'string' && !isCanon(s) && LAT_WORD.test(s.replace(/\{[^}]*\}|%[sd]|https?:\/\/\S+|`[^`]*`/g, '')) && !CYR.test(s) && !SAME_OK.test(s.trim());
const leaksRu = (s) => typeof s === 'string' && CYR.test(s);

// 3a. ru.json values without Cyrillic
for (const [k, v] of Object.entries(ru)) if (leaksEn(v)) findings.enInRu.push(`client/src/i18n/ru.json | ${k} | ${v}`);
for (const [k, v] of Object.entries(en)) if (leaksRu(v)) findings.cyrInEn.push(`client/src/i18n/en.json | ${k} | ${v}`);
// 5. overflow
for (const [k, v] of Object.entries(ru)) {
  const e = en[k];
  if (typeof v === 'string' && typeof e === 'string' && !isCanon(v) && v.length > 18 && v.length > e.length * 1.6) findings.overflow.push(`${k} | RU ${v.length} vs EN ${e.length} | ${v}`);
}

// 2. literal t('key') in code
const srcFiles = [...walk('client/src', /\.(ts|tsx)$/), ...walk('shared', /\.ts$/)];
const keyRe = /(?<![\w.$])t\(\s*(['"`])([^'"`$\n]+?)\1\s*[,)]/g;
for (const f of srcFiles) {
  if (f.startsWith('client/src/i18n/')) continue;
  const src = rd(f);
  let m;
  while ((m = keyRe.exec(src))) {
    const key = m[2];
    if (isCanon(key) || !/^[\w.-]+$/.test(key) || !key.includes('.')) continue; // only dotted table keys, skip t('x') of unrelated helpers
    if (!(key in en) && !(key in ru)) findings.missingKey.push(`${f}:${src.slice(0, m.index).split('\n').length} | ${key}`);
  }
}

// 3b. L('ru','en') pairs
const pairRe = /\bL\(\s*(['"`])((?:\\.|(?!\1)[^\\])*)\1\s*,\s*(['"`])((?:\\.|(?!\3)[^\\])*)\3\s*[,)]/g;
for (const f of srcFiles) {
  const src = rd(f);
  let m;
  while ((m = pairRe.exec(src))) {
    const [, , r0, , e0] = m;
    const strip = (x) => x.replace(/\$\{[^}]*\}/g, '');
    const r = strip(r0), e = strip(e0);
    const line = `${f}:${src.slice(0, m.index).split('\n').length}`;
    if (r === e && LAT_WORD.test(r) && !SAME_OK.test(r.trim())) findings.enInRu.push(`${line} | L() ru == en | ${r}`);
    else if (leaksEn(r)) findings.enInRu.push(`${line} | L() ru side | ${r}`);
    if (leaksRu(e)) findings.cyrInEn.push(`${line} | L() en side | ${e}`);
  }
}

// 4. data/*.json: sibling ru/en strings
const dataFiles = walk('data', /\.json$/);
const visit = (node, file, path) => {
  if (Array.isArray(node)) return node.forEach((n, i) => visit(n, file, `${path}[${i}]`));
  if (!node || typeof node !== 'object') return;
  for (const [k, v] of Object.entries(node)) {
    if (typeof v === 'string') {
      const base = k.replace(/(?:_?[Rr]u|[Ee]n|_en)$/, '');
      if (k === 'ru' && typeof node.en === 'string') {
        if (leaksEn(v)) findings.enInRu.push(`${file} | ${path}.ru | ${v}`);
        if (leaksRu(node.en)) findings.cyrInEn.push(`${file} | ${path}.en | ${node.en}`);
      } else if (/^[a-z]+(?:Ru|_ru)$/.test(k) && typeof node[base] === 'string') {
        if (leaksEn(v)) findings.enInRu.push(`${file} | ${path}.${k} | ${v}`);
        if (leaksRu(node[base])) findings.cyrInEn.push(`${file} | ${path}.${base} | ${node[base]}`);
      }
    } else visit(v, file, `${path}.${k}`);
  }
};
for (const f of dataFiles) {
  try { visit(JSON.parse(rd(f)), f, ''); } catch { /* not plain JSON: skipped */ }
}

// baseline: today's known leftovers; new ones fail
const basePath = 'scripts/i18n-audit-baseline.json';
const baseline = existsSync(join(ROOT, basePath)) && !STRICT ? JSON.parse(rd(basePath)) : { enInRu: [], cyrInEn: [] };
const key = (s) => s.replace(/:\d+ \|/, ' |'); // line numbers drift
const baseSet = (a) => new Set(a.map(key));
const fresh = {
  enInRu: findings.enInRu.filter((s) => !baseSet(baseline.enInRu ?? []).has(key(s))),
  cyrInEn: findings.cyrInEn.filter((s) => !baseSet(baseline.cyrInEn ?? []).has(key(s))),
};

if (argv.includes('--write-baseline')) {
  const { writeFileSync } = await import('node:fs');
  writeFileSync(join(ROOT, basePath), JSON.stringify({ enInRu: findings.enInRu.map(key).sort(), cyrInEn: findings.cyrInEn.map(key).sort() }, null, 1) + '\n');
  console.log(`baseline written: ${findings.enInRu.length} EN-in-RU, ${findings.cyrInEn.length} RU-in-EN`);
  process.exit(0);
}

if (JSON_OUT) console.log(JSON.stringify({ ...findings, fresh }, null, 1));
else {
  const show = (title, list, n = 25) => {
    console.log(`\n${title}: ${list.length}`);
    list.slice(0, n).forEach((s) => console.log('  ' + s));
    if (list.length > n) console.log(`  ... +${list.length - n} more (--json for all)`);
  };
  console.log(`i18n audit: ${Object.keys(en).length} EN keys, ${Object.keys(ru).length} RU keys, ${srcFiles.length} source files, ${dataFiles.length} data files`);
  show('table parity gaps (missing RU/EN key)', findings.parity);
  show('t(key) used in code but in no table', findings.missingKey);
  show('English left in RU (total / NEW vs baseline)', findings.enInRu);
  console.log(`  new vs baseline: ${fresh.enInRu.length}`);
  show('Cyrillic left in EN (total)', findings.cyrInEn);
  console.log(`  new vs baseline: ${fresh.cyrInEn.length}`);
  show('RU overflow candidates (report only)', findings.overflow, 10);
}
const fail = findings.parity.length + findings.missingKey.length + fresh.enInRu.length + fresh.cyrInEn.length;
if (!JSON_OUT) console.log(fail ? `\ni18n audit FAILED (${fail})` : '\ni18n audit OK');
process.exit(fail ? 1 : 0);
