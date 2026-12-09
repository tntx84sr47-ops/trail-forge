/* GLTF-CI (LEAD, T-41): npm run check:gltf [-- --update] [-- --dir <dir>]...
 * Validates every .glb/.gltf under client/public/assets (and any --dir) with the Khronos glTF-Validator, compares with
 * docs/gltf-baseline.json and the budgets in scripts/gltf-check-lib.mjs. Exit 1 on any failure.
 * --update rewrites the baseline from the current files: a reviewed, deliberate step (put the reason in the PR). */
import fs from 'node:fs';
import path from 'node:path';
import validator from 'gltf-validator';
import { judgeAll, summarize } from './gltf-check-lib.mjs';

const args = process.argv.slice(2);
const update = args.includes('--update');
const dirs = ['client/public/assets', ...args.flatMap((a, i) => (a === '--dir' && args[i + 1] ? [args[i + 1]] : []))];
const BASE = 'docs/gltf-baseline.json';

function walk(d, out = []) {
  if (!fs.existsSync(d)) return out;
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, e.name);
    if (e.isDirectory()) walk(p, out);
    else if (/\.(glb|gltf)$/i.test(e.name)) out.push(p);
  }
  return out;
}

const files = {};
for (const dir of dirs) {
  for (const f of walk(dir).sort()) {
    const buf = fs.readFileSync(f);
    const rep = await validator.validateBytes(new Uint8Array(buf), {
      uri: path.basename(f),
      maxIssues: 0,
      externalResourceFunction: (uri) => new Promise((res, rej) => {
        const q = path.join(path.dirname(f), decodeURIComponent(uri));
        fs.readFile(q, (e, b) => (e ? rej(e) : res(new Uint8Array(b))));
      }),
    });
    files[f.split(path.sep).join('/')] = summarize(rep, buf.length);
  }
}

if (update) {
  const out = Object.fromEntries(Object.entries(files).map(([k, v]) => [k, { bytes: v.bytes, errors: v.errors, warnings: v.warnings, triangles: v.triangles, textures: v.textures }]));
  fs.writeFileSync(BASE, JSON.stringify(out, null, 1) + '\n');
  console.log(`baseline written: ${Object.keys(out).length} files -> ${BASE}`);
  process.exit(0);
}

const baseline = fs.existsSync(BASE) ? JSON.parse(fs.readFileSync(BASE, 'utf8')) : {};
const v = judgeAll(files, baseline);
let warns = 0, errs = 0;
for (const r of v.rows) {
  warns += r.cur.warnings;
  errs += r.cur.errors;
  if (r.fails.length) { console.log(`FAIL ${r.path}`); for (const f of r.fails) console.log(`   - ${f}`); }
}
for (const p of v.improved) console.log(`better: ${p} has fewer validator errors than the baseline; run --update to lock it in`);
for (const p of v.removed) console.log(`note: ${p} is in the baseline but no longer exists`);
console.log(`${v.rows.length} glTF files: ${errs} validator errors, ${warns} warnings, ${v.rows.filter((r) => r.isNew).length} new, ${v.rows.filter((r) => r.fails.length).length} failing`);
process.exit(v.ok ? 0 : 1);
