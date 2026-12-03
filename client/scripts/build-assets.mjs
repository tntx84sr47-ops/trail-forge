#!/usr/bin/env node
/* P1 asset pipeline: runs after `vite build` on client/dist (see client/assets.config.mjs for the rules).
 *
 *   node scripts/build-assets.mjs dist          (from client/; `npm run build` does it)
 *
 * - KTX2 (Basis ETC1S / UASTC, mips, Y-flipped to match three.js image textures) for WebGL textures,
 *   with a WebP fallback; AVIF + WebP at display size for HTML/CSS pictures; recompressed PNG for PWA icons.
 * - Every encode is cached by content hash in <repo>/.cache/tf-assets (CI keeps it with actions/cache), so
 *   only new or changed pictures are encoded. Encoders: ktx2-encoder (Basis Universal compiled to WASM) and
 *   sharp — plain npm packages, nothing to install by hand.
 * - Writes dist/asset-manifest.json and inlines it into dist/index.html as window.__TF_ASSETS; copies the
 *   Basis transcoder to dist/basis/.
 */
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { createHash } from 'node:crypto';
import { cpus } from 'node:os';
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { classify, variant, targetSize, stemCollisions, inlineManifest } from './asset-rules.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const clientDir = resolve(here, '..');
const CACHE = resolve(clientDir, '..', '.cache', 'tf-assets');
const PIPELINE_VERSION = 'p1-2';

/* ---------------- worker: one encode job ---------------- */

async function runJob(job) {
  const sharp = (await import('sharp')).default;
  const src = readFileSync(job.src);
  const out = {};
  const meta = await sharp(src).metadata();
  const w0 = meta.width;
  const h0 = meta.height;
  const hasAlpha = !!meta.hasAlpha;

  if (job.op === 'ktx2') {
    const { encodeToKTX2 } = await import('ktx2-encoder');
    const rule = job.rule;
    const [w, h] = targetSize(w0, h0, rule.maxPx, true);
    const raw = await sharp(src).resize(w, h, { fit: 'fill' }).ensureAlpha().raw().toBuffer();
    const decoder = async () => ({ width: w, height: h, data: new Uint8Array(raw) });
    const linear = !!(rule.normal || rule.data); // normal / height / mask maps: no sRGB, no perceptual metric
    const opts =
      rule.mode === 'uastc'
        ? {
            isUASTC: true,
            uastcLDRQualityLevel: 2,
            enableRDO: true,
            rdoQualityLevel: rule.rdo ?? 1.5,
            needSupercompression: true,
            isNormalMap: !!rule.normal,
            isPerceptual: !linear,
            isSetKTX2SRGBTransferFunc: !linear,
          }
        : {
            isUASTC: false,
            qualityLevel: rule.quality ?? 200,
            compressionLevel: 2,
            isNormalMap: !!rule.normal,
            isPerceptual: !linear,
            isSetKTX2SRGBTransferFunc: !linear,
          };
    const log = console.log;
    console.log = () => {}; // the WASM encoder prints every slice
    let ktx;
    try {
      ktx = await encodeToKTX2(new Uint8Array(src), { ...opts, generateMipmap: rule.mips !== false, isYFlip: true, isKTX2File: true, imageDecoder: decoder });
    } finally {
      console.log = log;
    }
    out.ktx2 = Buffer.from(ktx);
    const [fw, fh] = targetSize(w, h, 512);
    out.webp = await sharp(src).resize(fw, fh, { fit: 'fill' }).webp({ quality: rule.normal ? 88 : 78, alphaQuality: 90, effort: 5 }).toBuffer();
    const st = await sharp(src).stats();
    const c = st.channels.map((ch) => Math.round(ch.mean));
    // greyscale sources (height maps) have one channel: repeat it
    const ch = (i) => c[Math.min(i, c.length - 1)] ?? 128;
    out.meta = { w, h, alpha: hasAlpha, avg: rule.normal ? [128, 128, 255, 255] : [ch(0), ch(1), ch(2), hasAlpha ? (c[3] ?? 255) : 255] };
  } else if (job.op === 'web') {
    const rule = job.rule;
    const [w, h] = targetSize(w0, h0, rule.maxPx);
    const base = () => sharp(src).resize(w, h, { fit: 'fill' });
    const q = rule.quality ?? 80;
    out.webp = await base().webp({ quality: q, alphaQuality: 90, effort: 5 }).toBuffer();
    const avif = await base().avif({ quality: Math.max(30, q - 22), effort: 4 }).toBuffer();
    out.avif = avif.length < out.webp.length * 0.85 ? avif : null;
    const isPng = /\.png$/i.test(job.rel);
    const orig = isPng
      ? await base().png({ palette: true, quality: 92, compressionLevel: 9, effort: 8 }).toBuffer()
      : await base().jpeg({ quality: Math.min(85, q + 6), mozjpeg: true }).toBuffer();
    // re-encoded original only when it is smaller and not enlarged
    out.orig = orig.length < src.length || w !== w0 ? orig : null;
    out.meta = { w, h, alpha: hasAlpha };
  } else if (job.op === 'png') {
    const png = await sharp(src).png({ palette: true, quality: 95, compressionLevel: 9, effort: 10 }).toBuffer();
    out.orig = png.length < src.length ? png : null;
    out.meta = { w: w0, h: h0, alpha: hasAlpha };
  }
  return out;
}

if (!isMainThread) {
  parentPort.on('message', async (job) => {
    try {
      const out = await runJob(job);
      parentPort.postMessage({ id: job.id, out });
    } catch (e) {
      parentPort.postMessage({ id: job.id, error: String(e?.stack ?? e) });
    }
  });
}

/* ---------------- main ---------------- */

function walk(dir, base = dir, acc = []) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, base, acc);
    else acc.push(relative(base, p).split(sep).join('/'));
  }
  return acc;
}

const EXTS = { ktx2: 'ktx2', webp: 'webp', avif: 'avif', orig: 'orig' };

function cacheKey(job, config) {
  const h = createHash('sha256');
  h.update(PIPELINE_VERSION + '|' + config.version + '|' + job.op + '|' + JSON.stringify(job.rule ?? {}, (_k, v) => (v instanceof RegExp ? String(v) : v)));
  h.update(readFileSync(job.src));
  return h.digest('hex').slice(0, 32);
}

function readCache(key) {
  const metaFile = join(CACHE, `${key}.json`);
  if (!existsSync(metaFile)) return null;
  const m = JSON.parse(readFileSync(metaFile, 'utf8'));
  const out = { meta: m.meta };
  for (const k of m.parts) {
    const f = join(CACHE, `${key}.${EXTS[k]}`);
    if (!existsSync(f)) return null;
    out[k] = readFileSync(f);
  }
  if (m.origNull) out.orig = null;
  return out;
}

function writeCache(key, out) {
  mkdirSync(CACHE, { recursive: true });
  const parts = [];
  for (const k of Object.keys(EXTS)) {
    if (out[k]) {
      writeFileSync(join(CACHE, `${key}.${EXTS[k]}`), out[k]);
      parts.push(k);
    }
  }
  writeFileSync(join(CACHE, `${key}.json`), JSON.stringify({ meta: out.meta, parts, origNull: out.orig === null }));
}

async function main() {
  const dist = resolve(process.argv[2] ?? join(clientDir, 'dist'));
  const publicDir = join(clientDir, 'public');
  const config = (await import(pathToFileURL(join(clientDir, 'assets.config.mjs')).href)).default;
  if (!existsSync(join(dist, 'index.html'))) throw new Error(`${dist}/index.html missing — run vite build first`);

  // Only files Vite copied from public/ are ours to touch (hashed bundle files are left alone).
  const rels = walk(publicDir).filter((r) => existsSync(join(dist, r)));
  const collisions = stemCollisions(rels.filter((r) => /\.(jpe?g|png)$/i.test(r)));
  if (collisions.length) throw new Error('same name with two extensions (would collide): ' + collisions.map((c) => c.join(' + ')).join(', '));

  const jobs = [];
  let excluded = 0;
  let excludedBytes = 0;
  for (const rel of rels) {
    const c = classify(rel, config);
    if (c.op === 'exclude') {
      excludedBytes += statSync(join(dist, rel)).size;
      rmSync(join(dist, rel));
      excluded++;
      continue;
    }
    if (c.op === 'copy') continue;
    if (!/\.(jpe?g|png)$/i.test(rel)) continue;
    jobs.push({ id: jobs.length, rel, src: join(publicDir, rel), op: c.op, rule: c.rule, keepOriginal: c.keepOriginal });
  }

  // cache lookup
  const results = new Array(jobs.length);
  const todo = [];
  for (const j of jobs) {
    j.key = cacheKey(j, config);
    const hit = readCache(j.key);
    if (hit) results[j.id] = hit;
    else todo.push(j);
  }
  console.log(`[assets] ${jobs.length} pictures: ${jobs.length - todo.length} cached, ${todo.length} to encode; ${excluded} excluded`);

  // encode in a worker pool (jobs carry no RegExp: rules are re-serialised without `match`)
  if (todo.length) {
    const n = Math.max(1, Math.min(todo.length, Number(process.env.TF_ASSET_WORKERS) || Math.min(4, cpus().length)));
    const started = Date.now();
    let next = 0;
    let done = 0;
    await new Promise((resolveAll, rejectAll) => {
      const workers = [];
      const feed = (w) => {
        if (next >= todo.length) {
          w.terminate();
          return;
        }
        const j = todo[next++];
        const { match: _m, ...rule } = j.rule ?? {};
        w.postMessage({ id: j.id, rel: j.rel, src: j.src, op: j.op, rule });
      };
      for (let i = 0; i < n; i++) {
        const w = new Worker(fileURLToPath(import.meta.url));
        w.on('message', (msg) => {
          if (msg.error) {
            workers.forEach((x) => x.terminate());
            rejectAll(new Error(`${jobs[msg.id].rel}: ${msg.error}`));
            return;
          }
          const out = msg.out;
          for (const k of Object.keys(EXTS)) if (out[k]) out[k] = Buffer.from(out[k]);
          results[msg.id] = out;
          writeCache(jobs[msg.id].key, out);
          done++;
          if (done % 25 === 0) console.log(`[assets] encoded ${done}/${todo.length}`);
          if (done === todo.length) {
            console.log(`[assets] encoded in ${((Date.now() - started) / 1000).toFixed(1)} s with ${n} workers`);
            resolveAll();
          }
          feed(w);
        });
        w.on('error', rejectAll);
        workers.push(w);
        feed(w);
      }
    });
  }

  // write outputs + manifest
  const manifest = { v: 1, a: {} };
  let before = 0;
  let after = 0;
  for (const j of jobs) {
    const out = results[j.id];
    const origPath = join(dist, j.rel);
    const origSize = statSync(origPath).size;
    before += origSize;
    const entry = { s: [out.meta.w, out.meta.h] };
    if (out.ktx2) {
      writeFileSync(join(dist, variant(j.rel, 'ktx2')), out.ktx2);
      entry.k = 1;
      entry.c = out.meta.avg;
      after += out.ktx2.length;
    }
    if (out.webp) {
      writeFileSync(join(dist, variant(j.rel, 'webp')), out.webp);
      entry.w = 1;
      after += out.webp.length;
    }
    if (out.avif) {
      writeFileSync(join(dist, variant(j.rel, 'avif')), out.avif);
      entry.a = 1;
      after += out.avif.length;
    }
    if (j.op === 'ktx2' && !j.keepOriginal) {
      rmSync(origPath); // KTX2 + WebP replace it
      entry.o = 0;
    } else {
      if (out.orig) writeFileSync(origPath, out.orig);
      after += statSync(origPath).size;
    }
    manifest.a[j.rel] = entry;
  }
  writeFileSync(join(dist, 'asset-manifest.json'), JSON.stringify(manifest));
  const indexPath = join(dist, 'index.html');
  writeFileSync(indexPath, inlineManifest(readFileSync(indexPath, 'utf8'), manifest));

  // Basis transcoder for KTX2Loader
  const basisSrc = join(clientDir, 'node_modules', 'three', 'examples', 'jsm', 'libs', 'basis');
  mkdirSync(join(dist, 'basis'), { recursive: true });
  for (const f of ['basis_transcoder.js', 'basis_transcoder.wasm']) copyFileSync(join(basisSrc, f), join(dist, 'basis', f));

  const mb = (b) => (b / 1048576).toFixed(2);
  console.log(`[assets] pictures ${mb(before)} MB → ${mb(after)} MB (all variants); excluded ${mb(excludedBytes)} MB of unused files`);
}

if (isMainThread) {
  main().catch((e) => {
    console.error('[assets] failed:', e.message ?? e);
    process.exit(1);
  });
}
