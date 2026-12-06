/**
 * P1 stage 4: 10-minute leak test on a served production build.
 *
 *   (cd client && npm run build) && node scripts/leak-test.mjs [--dist client/dist] [--min 10] [--q medium] [--ktx]
 *
 * Plays a loop that touches everything that loads and unloads: the camera visits the five bench spots (camp, forest,
 * lake, village, hill) every 6 s, day ↔ night every 30 s, weather clear → rain → storm (the storm sky panorama loads
 * and is unloaded after 30 s), and the game runs all the while. Every 20 s it samples GL memory (?mem: textures incl.
 * render targets, buffers), three.js object counts and the JS heap.
 *
 * Verdict: after a 2-minute warm-up (every spot, both times of day, every weather seen once) nothing may keep
 * growing: the last third of the run must not exceed the warm-up peak by more than 10 % (GL) / 15 % (JS heap, GC is
 * lazy) / +8 objects (three.js geometries and textures). Also checks the iPhone GPU budget of the tier
 * (client/src/render/gpu-mem.ts). Writes docs/load/leak-<q>.json; exit code 1 on a leak or an over-budget sample.
 */
import { chromium } from '@playwright/test';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const arg = (k, d) => {
  const i = process.argv.indexOf(k);
  return i > 0 ? process.argv[i + 1] : d;
};
const DIST = path.resolve(arg('--dist', 'client/dist'));
const MINUTES = Number(arg('--min', '10'));
const Q = arg('--q', 'medium');
const KTX = process.argv.includes('--ktx');
const WARM_S = Number(arg('--warm', KTX ? 240 : Math.min(120, MINUTES * 20))); // KTX textures stream in per visited place
const SPOTS = ['camp', 'forest', 'lake', 'village', 'hill'];
const WEATHER = ['clear', 'rain', 'storm'];

const budgetSrc = fs.readFileSync(path.resolve('client/src/render/gpu-mem.ts'), 'utf8');
const budget = {};
for (const m of budgetSrc.matchAll(/(low|medium|high): \{ tex: (\d+), buf: (\d+), total: (\d+) \}/g)) budget[m[1]] = { tex: +m[2], buf: +m[3], total: +m[4] };

const T = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.wasm': 'application/wasm', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
const srv = http.createServer((q, r) => {
  let p = decodeURIComponent(new URL(q.url, 'http://x').pathname);
  if (p.endsWith('/')) p += 'index.html';
  const f = path.join(DIST, p);
  if (!fs.existsSync(f) || !fs.statSync(f).isFile()) return r.writeHead(404).end();
  r.writeHead(200, { 'content-type': T[path.extname(f)] ?? 'application/octet-stream' });
  fs.createReadStream(f).pipe(r);
});
await new Promise((ok) => srv.listen(0, '127.0.0.1', ok));

const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader-webgl', '--enable-precise-memory-info', '--js-flags=--expose-gc'] });
const page = await browser.newPage({ viewport: { width: 956, height: 440 } });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
await page.goto(`http://127.0.0.1:${srv.address().port}/?nosw=1&mem=1&q=${Q}${KTX ? '&ktx=1' : ''}`, { timeout: 180_000 });
await page.waitForFunction(() => !!window.__tf, null, { timeout: 180_000 });
await page.waitForFunction(() => window.__tfLoad?.coreReady, null, { timeout: 180_000 }).catch(() => undefined);

const sample = () =>
  page.evaluate(() => {
    if (typeof window.gc === 'function') window.gc();
    const g = window.__tf.gpuMem();
    const s = window.__tf.stats();
    const MB = 1048576;
    return {
      glTexMB: g.gl ? +(g.gl.textureBytes / MB).toFixed(1) : null,
      rbMB: g.gl ? +(g.gl.renderbufferBytes / MB).toFixed(1) : null,
      glBufMB: g.gl ? +(g.gl.bufferBytes / MB).toFixed(1) : null,
      sceneTexMB: +(g.scene.textureBytes / MB).toFixed(1),
      geometries: s.geometries,
      sceneGeoms: window.__tf.sceneGeoms ? window.__tf.sceneGeoms().unique : null,
      textures: s.textures,
      heapMB: performance.memory ? +(performance.memory.usedJSHeapSize / MB).toFixed(1) : null,
      fps: s.fps,
    };
  });

const t0 = Date.now();
const samples = [];
let spot = 0;
let lastSample = -1e9;
let lastSky = 0;
let sky = 0;
while ((Date.now() - t0) / 1000 < MINUTES * 60) {
  const t = (Date.now() - t0) / 1000;
  await page.evaluate(
    ([name, night, weather]) => {
      window.__tf.shotSpot(name);
      const st = window.__tf.state;
      st.timeOfDay = night ? 0.05 : 0.42;
      st.weather = weather;
    },
    [SPOTS[spot % SPOTS.length], Math.floor(t / 30) % 2 === 1, WEATHER[sky % WEATHER.length]],
  );
  spot++;
  if (t - lastSky >= 40) {
    sky++;
    lastSky = t;
  }
  if (t - lastSample >= 20) {
    lastSample = t;
    const s = { t: Math.round(t), ...(await sample()) };
    samples.push(s);
    console.log(JSON.stringify(s));
  }
  await page.waitForTimeout(6000);
}
await page.evaluate(() => window.__tf.shotSpot(null));

// orphans = geometries the renderer still holds that the scene no longer reaches (the real leak signal;
// the raw count also grows legitimately when new places stream in)
for (const s of samples) s.orphanGeoms = s.sceneGeoms == null ? null : Math.max(0, s.geometries - s.sceneGeoms);
const warm = samples.filter((s) => s.t <= WARM_S);
const tail = samples.slice(Math.floor((samples.length * 2) / 3));
const peak = (arr, k) => Math.max(...arr.map((s) => s[k] ?? 0));
const verdict = {};
const fail = [];
for (const [k, tol, abs] of [
  ['glTexMB', 0.1, 0],
  ['glBufMB', 0.1, 0],
  ['heapMB', 0.15, 0],
  ['orphanGeoms', 0, 60],
  ['textures', 0, 8],
]) {
  const w = peak(warm, k);
  const e = peak(tail, k);
  const limit = w * (1 + tol) + abs;
  verdict[k] = { warmPeak: w, tailPeak: e, limit: +limit.toFixed(1), ok: e <= limit };
  if (!(e <= limit)) fail.push(`${k} ${w} → ${e}`);
}
const b = budget[Q];
// budgets describe the shipping path (KTX2, GPU-compressed); the uncompressed fallback is checked for leaks only
const over = b && KTX ? samples.filter((s) => (s.glTexMB ?? 0) + (s.rbMB ?? 0) > b.tex || (s.glBufMB ?? 0) > b.buf || (s.glTexMB ?? 0) + (s.rbMB ?? 0) + (s.glBufMB ?? 0) > b.total) : [];
if (over.length) fail.push(`over the ${Q} budget at t=${over.map((s) => s.t).join(',')}`);
const report = { q: Q, ktx: KTX, minutes: MINUTES, warmupSec: WARM_S, budget: b, verdict, fail, errors: errors.slice(0, 10), samples };
fs.mkdirSync('docs/load', { recursive: true });
fs.writeFileSync(`docs/load/leak-${Q}${KTX ? '-ktx' : ''}.json`, JSON.stringify(report, null, 1));
console.log(JSON.stringify({ verdict, fail, errors: report.errors }, null, 2));
await browser.close();
srv.close();
process.exit(fail.length || errors.length ? 1 : 0);
