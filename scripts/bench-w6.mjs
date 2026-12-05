/* T-36 W6 — v2 terrain before/after on the production build: graded mesh (default) vs the old uniform grid
 * (`?terrain=uniform`), same build, same page otherwise.
 *   npm run build && node scripts/bench-w6.mjs [--runs 3] [--out docs/bench/world2-w6-956x440.json]
 * Serves dist/ itself. SwiftShader (no GPU): memory numbers are exact GL allocations (?mem); boot times are CPU-bound
 * and only meaningful as a graded-vs-uniform difference on the same machine.
 */
import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { readFile, writeFile } from 'node:fs/promises';
import { extname, join, resolve } from 'node:path';
import { execSync } from 'node:child_process';

const arg = (k, d) => {
  const i = process.argv.indexOf('--' + k);
  return i > 0 ? process.argv[i + 1] : d;
};
const RUNS = Number(arg('runs', 3));
const OUT = arg('out', 'docs/bench/world2-w6-956x440.json');
const DIST = resolve('dist');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.wasm': 'application/wasm', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.ktx2': 'image/ktx2', '.svg': 'image/svg+xml', '.glb': 'model/gltf-binary', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.woff2': 'font/woff2' };
const server = createServer(async (req, res) => {
  const p = decodeURIComponent((req.url ?? '/').split('?')[0]);
  const file = join(DIST, p.endsWith('/') ? p + 'index.html' : p);
  try {
    const body = await readFile(file);
    res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' });
    res.end(body);
  } catch {
    res.writeHead(404);
    res.end();
  }
}).listen(0, '127.0.0.1');
await new Promise((r) => server.once('listening', r));
const base = `http://127.0.0.1:${server.address().port}/game/`;

const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader-webgl', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] });
const median = (a) => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)];
const modes = ['uniform', 'graded'];
const q = (mode) => (mode === 'uniform' ? '&terrain=uniform' : '');
// 1) boot to the first game frame, default tier, median of RUNS
const boot = {};
for (const mode of modes) {
  const ms = [];
  let terrain = null;
  for (let r = 0; r < RUNS; r++) {
    const page = await browser.newPage({ viewport: { width: 956, height: 440 } });
    const t0 = Date.now();
    await page.goto(`${base}?world=2&gpu=1&ktx=1${q(mode)}`, { waitUntil: 'domcontentloaded', timeout: 180000 });
    await page.waitForFunction(() => window.__tf && window.__tf.state, null, { timeout: 180000 });
    await page.evaluate(() => new Promise((res) => requestAnimationFrame(() => requestAnimationFrame(res))));
    ms.push(Date.now() - t0);
    terrain = await page.evaluate(() => window.__tfTerrain ?? null);
    await page.close();
  }
  boot[mode] = { bootMs: median(ms), runs: ms, terrainLoadMs: terrain?.loadMs ?? null, terrainVerts: terrain?.verts ?? 361 ** 2 };
  console.log(mode, JSON.stringify(boot[mode]));
}
// 2) the ?bench=1 flight: every tier x 5 spots, GL memory (exact allocations), triangles and draw calls
const flight = {};
for (const mode of modes) {
  const page = await browser.newPage({ viewport: { width: 956, height: 440 } });
  await page.goto(`${base}?world=2&gpu=1&bench=1&mem=1&ktx=1${q(mode)}`, { waitUntil: 'domcontentloaded', timeout: 180000 });
  await page.waitForFunction(() => window.__tfBench && window.__tfBench.done, null, { timeout: 1500000, polling: 2000 });
  const rep = await page.evaluate(() => window.__tfBench);
  flight[mode] = rep.tiers.map((t) => {
    const pts = t.points;
    const max = (f) => Math.max(...pts.map(f));
    return {
      tier: t.tier,
      maxTotalMB: +max((p) => p.mem.glTexMB + p.mem.glBufMB + p.mem.rbMB).toFixed(1),
      maxGlBufMB: +max((p) => p.mem.glBufMB).toFixed(1),
      maxGlTexMB: +max((p) => p.mem.glTexMB).toFixed(1),
      sceneGeoMB: +max((p) => p.mem.sceneGeoMB).toFixed(1),
      maxTriangles: max((p) => p.triangles),
      maxCalls: max((p) => p.calls),
      points: pts.map((p) => ({ name: p.name, calls: p.calls, triangles: p.triangles, glBufMB: p.mem.glBufMB, glTexMB: p.mem.glTexMB })),
    };
  });
  for (const t of flight[mode]) console.log(mode, t.tier, JSON.stringify({ ...t, points: undefined }));
  await page.close();
}
// 3) a 40 s run at 6 m/s (one step per rendered frame, real dt): frame-time distribution, graded vs uniform
const walk = {};
for (const mode of modes) {
  const page = await browser.newPage({ viewport: { width: 956, height: 440 } });
  await page.goto(`${base}?world=2&gpu=1&ktx=1${q(mode)}`, { waitUntil: 'domcontentloaded', timeout: 180000 });
  await page.waitForFunction(() => window.__tf && window.__tf.state, null, { timeout: 180000 });
  await page.evaluate(() => document.getElementById('tutSkip')?.click());
  await page.waitForTimeout(6000);
  const r = await page.evaluate(
    () =>
      new Promise((res) => {
        const t = window.__tf;
        const p = t.state.player.position;
        const x0 = p.x;
        const z0 = p.z;
        const ms = [];
        let last = performance.now();
        const start = last;
        let dist = 0;
        const f = (now) => {
          const dt = now - last;
          last = now;
          ms.push(dt);
          dist += 6 * Math.min(dt, 250) / 1000;
          p.x = x0 + dist * 0.92;
          p.z = z0 + dist * 0.39;
          t.state.player.yaw = 1.17;
          if (now - start < 40000) requestAnimationFrame(f);
          else res({ ms: ms.slice(5), dist, terrain: window.__tfTerrain ?? null });
        };
        requestAnimationFrame(f);
      }),
  );
  const a = [...r.ms].sort((x, y) => x - y);
  const pct = (f) => Math.round(a[Math.min(a.length - 1, Math.floor(f * a.length))]);
  walk[mode] = { frames: a.length, metres: Math.round(r.dist), p50: pct(0.5), p95: pct(0.95), p99: pct(0.99), max: Math.round(a[a.length - 1]), terrainRebuilds: r.terrain ? r.terrain.builds - 1 : null, terrainPageMaxMs: r.terrain ? Math.round(r.terrain.maxApplyMs * 10) / 10 : null, tier: r.terrain?.tier ?? null };
  console.log('walk', mode, JSON.stringify(walk[mode]));
  await page.close();
}
const rows = { boot, flight, walk };
await browser.close();
server.close();
let build = '';
try {
  build = execSync('git rev-parse --short HEAD').toString().trim();
} catch {}
await writeFile(OUT, JSON.stringify({ build, viewport: '956x440', renderer: 'SwiftShader (headless Chromium)', ...rows }, null, 2) + '\n');
console.log('wrote', OUT);
