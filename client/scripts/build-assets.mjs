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
import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { classify, variant, targetSize, stemCollisions, inlineManifest } from './asset-rules.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const clientDir = resolve(here, '..');
const CACHE = resolve(clientDir, '..', '.cache', 'tf-assets');
const PIPELINE_VERSION = 'p1-5';

/* ---------------- worker: one encode job ---------------- */

async function runGlb(job, src) {
  // Meshopt (EXT_meshopt_compression) + quantized normals / skin weights only. Positions and UVs stay float:
  // render/models.ts takes mesh.geometry without its node transform and re-projects UVs in world units, and
  // render/glb-forest.ts bakes matrixWorld into merged geometry — quantized positions/UVs would break both.
  // Skins are never merged: identical skins merged would make the character meshes share one THREE.Skeleton,
  // which actors/glb-hero.ts & co. were not written for.
  const { NodeIO, PropertyType } = await import('@gltf-transform/core');
  const { ALL_EXTENSIONS, EXTMeshoptCompression } = await import('@gltf-transform/extensions');
  const { dedup, prune, quantize, reorder, resample } = await import('@gltf-transform/functions');
  const { MeshoptEncoder, MeshoptDecoder } = await import('meshoptimizer');
  await MeshoptEncoder.ready;
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
  const log = console.log;
  const warn = console.warn;
  console.log = console.warn = () => {};
  try {
    const doc = await io.readBinary(new Uint8Array(src));
    // quantize() dedups skins internally; distinct names keep every skin (and its THREE.Skeleton) separate
    doc.getRoot().listSkins().forEach((sk, i) => sk.getName() || sk.setName(`skin_${i}`));
    await doc.transform(
      dedup({ propertyTypes: [PropertyType.ACCESSOR, PropertyType.MESH, PropertyType.TEXTURE, PropertyType.MATERIAL] }),
      prune(),
      resample(),
      reorder({ encoder: MeshoptEncoder, target: 'size' }),
      quantize({ pattern: /^(NORMAL|TANGENT|WEIGHTS_\d+)$/, quantizeNormal: 8, quantizeWeight: 8 }),
    );
    doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER });
    const out = Buffer.from(await io.writeBinary(doc));
    return { orig: out.length < src.length ? out : null, meta: { w: 0, h: 0, alpha: false } };
  } finally {
    console.log = log;
    console.warn = warn;
  }
}

/**
 * P1 stage 3: dist/precache.json for the service worker — every file the game may need with a content hash, in groups:
 *   shell  JS / CSS / wasm / fonts / manifest / icons: cached at install (offline start)
 *   game   KTX2, models, UI pictures, data: fetched in the background once the start scene is in (offline world)
 *   extra  music and the rest: cached when first used
 * An update copies every file whose hash did not change from the old cache, so a deploy re-downloads only what changed.
 */
function writePrecache(dist, manifest) {
  const files = {};
  const group = (rel) => {
    if (/\.(js|css|wasm|woff2|webmanifest)$/.test(rel) || /^(icon-192\.png|favicon\.svg|icons\.svg)$/.test(rel)) return 's';
    if (/\.(mp3|ogg|wav|m4a)$/.test(rel)) return 'x';
    if (/\.(ktx2|glb|json|svg)$/.test(rel)) return 'g';
    if (/\.webp$/.test(rel)) {
      // WebP twins of KTX2 textures are only for software GL / no WebAssembly: not worth a phone's background download
      const twin = Object.keys(manifest.a).find((k) => k.replace(/\.[^.]+$/, '') === rel.replace(/\.webp$/, ''));
      return twin && manifest.a[twin].k ? 'x' : 'g';
    }
    if (/\.(png|jpe?g|avif)$/.test(rel)) return 'g';
    return 'x';
  };
  for (const r of readdirSync(dist, { recursive: true })) {
    const rel = String(r).split(sep).join('/');
    const abs = join(dist, rel);
    if (!statSync(abs).isFile()) continue;
    if (/^(sw\.js|precache\.json|version\.json|index\.html|asset-manifest\.json)$/.test(rel) || rel.endsWith('.map')) continue;
    const buf = readFileSync(abs);
    files[rel] = [createHash('sha1').update(buf).digest('hex').slice(0, 12), buf.length, group(rel)];
  }
  writeFileSync(join(dist, 'precache.json'), JSON.stringify({ files }));
  const sum = (g) => Object.values(files).filter((f) => f[2] === g).reduce((a, f) => a + f[1], 0) / 1048576;
  console.log(`[assets] precache: shell ${sum('s').toFixed(2)} MB, game ${sum('g').toFixed(2)} MB, extra ${sum('x').toFixed(2)} MB`);
}

async function runJob(job) {
  const sharp = (await import('sharp')).default;
  const src = readFileSync(job.src);
  const out = {};
  if (job.op === 'glb') return runGlb(job, src);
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
    if (c.op === 'glb' ? !/\.glb$/i.test(rel) : !/\.(jpe?g|png)$/i.test(rel)) continue;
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
  let glbBefore = 0;
  let glbAfter = 0;
  for (const j of jobs) {
    const out = results[j.id];
    const origPath = join(dist, j.rel);
    const origSize = statSync(origPath).size;
    if (j.op === 'glb') {
      // models keep their name: the loader patch (src/assets/gltf.ts) brings the meshopt decoder
      if (out.orig) writeFileSync(origPath, out.orig);
      glbBefore += origSize;
      glbAfter += statSync(origPath).size;
      continue;
    }
    before += origSize;
    const entry = { s: [out.meta.w, out.meta.h] };
    if (out.ktx2) {
      writeFileSync(join(dist, variant(j.rel, 'ktx2')), out.ktx2);
      entry.k = 1;
      entry.c = out.meta.avg;
      after += out.ktx2.length;
    }
    if (j.op === 'web' && config.webInPlace && out.webp && !(out.orig && out.orig.length <= out.webp.length)) {
      // One file per UI picture: the WebP bytes go under the original name, so every reference by name — code that
      // P1 may not edit, innerHTML, CSS — keeps working; browsers decode <img>/CSS/Image() by content, not extension.
      writeFileSync(origPath, out.webp);
      entry.x = 1;
      after += out.webp.length;
      manifest.a[j.rel] = entry;
      continue;
    }
    if (j.op === 'web' && config.webInPlace) {
      // the re-compressed original is already the smallest: ship only it
      if (out.orig) writeFileSync(origPath, out.orig);
      after += statSync(origPath).size;
      manifest.a[j.rel] = entry;
      continue;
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

  // Source maps (vite `sourcemap: 'hidden'`) stay out of the deployed site: moved to client/dist-maps
  const maps = resolve(clientDir, 'dist-maps');
  rmSync(maps, { recursive: true, force: true });
  for (const rel of readdirSync(dist, { recursive: true })) {
    if (!String(rel).endsWith('.map')) continue;
    const to = join(maps, String(rel));
    mkdirSync(dirname(to), { recursive: true });
    renameSync(join(dist, String(rel)), to);
  }

  writePrecache(dist, manifest);

  const mb = (b) => (b / 1048576).toFixed(2);
  console.log(`[assets] pictures ${mb(before)} MB → ${mb(after)} MB (all variants); excluded ${mb(excludedBytes)} MB of unused files`);
  if (glbBefore) console.log(`[assets] models ${mb(glbBefore)} MB → ${mb(glbAfter)} MB (meshopt)`);
}

if (isMainThread) {
  main().catch((e) => {
    console.error('[assets] failed:', e.message ?? e);
    process.exit(1);
  });
}
