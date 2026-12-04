/**
 * P1 stage 4: WebGL context loss / restore on a served production build (iPhone Safari drops the context when the
 * app is backgrounded under memory pressure). Loses the context with WEBGL_lose_context, restores it, and compares
 * the frame before and after; also checks that the game loop keeps running and no page errors appear.
 *
 *   (cd client && npm run build) && node scripts/check-context-loss.mjs [--dist client/dist] [--q medium]
 */
import { chromium } from '@playwright/test';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
// sharp is a client devDependency (build-assets): decode screenshots with it
const sharp = createRequire(path.resolve('client/package.json'))('sharp');

const arg = (k, d) => {
  const i = process.argv.indexOf(k);
  return i > 0 ? process.argv[i + 1] : d;
};
const DIST = path.resolve(arg('--dist', 'client/dist'));
const Q = arg('--q', 'medium');
const OUT = path.resolve(arg('--out', 'docs/load'));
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
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader-webgl'] });
const page = await browser.newPage({ viewport: { width: 956, height: 440 } });
const errors = [];
const logs = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => (m.type() === 'error' ? errors.push(m.text()) : /context/i.test(m.text()) && logs.push(m.text())));
await page.goto(`http://127.0.0.1:${srv.address().port}/?nosw=1&q=${Q}`, { timeout: 120000 });
await page.waitForFunction(() => !!window.__tf, null, { timeout: 120000 });
await page.waitForFunction(() => window.__tfLoad?.coreReady, null, { timeout: 120000 }).catch(() => undefined);
await page.evaluate(() => {
  const s = window.__tf.state;
  s.timeOfDay = 0.42;
  s.weather = 'clear';
  window.__tfIdleFreeze = true;
});
await page.waitForTimeout(4000);
const canvasShot = async (name) => {
  const buf = await page.locator('canvas').first().screenshot({ timeout: 120_000 });
  fs.writeFileSync(path.join(OUT, name), buf);
  const { data } = await sharp(buf).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return { data };
};
const frames = () => page.evaluate(() => window.__tf.state.tick ?? window.__tf.state.simTime);
const before = await canvasShot('p1-ctx-before.png');
const f0 = await frames();
const lost = await page.evaluate(() => {
  const c = document.querySelector('canvas');
  const gl = c.getContext('webgl2') || c.getContext('webgl');
  const ext = gl.getExtension('WEBGL_lose_context');
  window.__ctxExt = ext;
  ext.loseContext();
  return gl.isContextLost();
});
await page.waitForTimeout(2000);
const fLost = await frames();
await page.evaluate(() => window.__ctxExt.restoreContext());
await page.waitForTimeout(process.argv.includes('--slow') ? 30000 : 8000);
const after = await canvasShot('p1-ctx-after.png');
const f1 = await frames();
const stats = (png) => {
  let sum = 0;
  let n = 0;
  for (let i = 0; i < png.data.length; i += 16) {
    sum += (png.data[i] + png.data[i + 1] + png.data[i + 2]) / 3;
    n++;
  }
  return sum / n;
};
let diff = 0;
let cnt = 0;
for (let i = 0; i < before.data.length; i += 16) {
  diff += Math.abs(before.data[i] - after.data[i]) + Math.abs(before.data[i + 1] - after.data[i + 1]) + Math.abs(before.data[i + 2] - after.data[i + 2]);
  cnt += 3;
}
const report = {
  q: Q,
  contextLost: lost,
  simAdvancedWhileLost: fLost > f0,
  simAdvancedAfterRestore: f1 > fLost,
  brightnessBefore: +stats(before).toFixed(1),
  brightnessAfter: +stats(after).toFixed(1),
  meanAbsDiff: +(diff / cnt).toFixed(1),
  contextLogs: logs.slice(0, 6),
  errors: errors.slice(0, 8),
};
console.log(JSON.stringify(report, null, 2));
await browser.close();
srv.close();
