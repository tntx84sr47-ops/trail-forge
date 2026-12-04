/**
 * P1 stage 3 check: service worker offline play and updates, against a served production build.
 *
 *   (cd client && npm run build)   # client/dist
 *   node scripts/check-offline.mjs [--dist client/dist]
 *
 * 1. First visit: the worker installs (shell), the page asks it to warm → the whole `g` group is cached.
 * 2. Offline: reload, the game starts; files the page never asked for (far textures, models) come from the cache.
 * 3. A new deploy (same build with another sha and one changed file): the old page sees version.json, shows the
 *    plaque; "Update" reloads into the new build, the new worker copies unchanged files and downloads only the rest.
 * Prints a JSON report; exit code 1 if a step fails.
 */
import { chromium } from '@playwright/test';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';

const arg = (k, d) => {
  const i = process.argv.indexOf(k);
  return i > 0 ? process.argv[i + 1] : d;
};
const DIST = path.resolve(arg('--dist', 'client/dist'));
const PREFIX = '/trail-forge/game/';
const T = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.wasm': 'application/wasm', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.woff2': 'font/woff2', '.ktx2': 'image/ktx2', '.glb': 'model/gltf-binary', '.mp3': 'audio/mpeg' };

// deploy 2: the same build, another sha, one changed file
const sha1 = JSON.parse(fs.readFileSync(path.join(DIST, 'version.json'), 'utf8')).sha;
const sha2 = 'z' + sha1.slice(1);
const DIST2 = fs.mkdtempSync(path.join(os.tmpdir(), 'tf-deploy2-'));
fs.cpSync(DIST, DIST2, { recursive: true });
// like Vite: the chunk whose content changes (it carries the sha) gets a new hashed name, referenced everywhere
// A chunk is renamed when it carries the sha OR (transitively) imports a renamed chunk, as Vite's content hashes cascade.
const jsFiles = fs.readdirSync(path.join(DIST2, 'assets')).filter((f) => f.endsWith('.js'));
const body = new Map(jsFiles.map((f) => [f, fs.readFileSync(path.join(DIST2, 'assets', f), 'utf8')]));
const shaRe = new RegExp(`(["'\`])${sha1}\\1`, 'g');
const renamed = new Set(jsFiles.filter((f) => new RegExp(`(["'\`])${sha1}\\1`).test(body.get(f))));
for (let grew = true; grew; ) {
  grew = false;
  for (const f of jsFiles) if (!renamed.has(f) && [...renamed].some((r) => body.get(f).includes(r))) (renamed.add(f), (grew = true));
}
const renames = [...renamed].map((f) => [f, f.replace(/\.js$/, 'z.js')]);
for (const [f, g] of renames) {
  let s = body.get(f).replace(shaRe, (_m, q) => `${q}${sha2}${q}`);
  for (const [a, b] of renames) s = s.split(a).join(b);
  fs.writeFileSync(path.join(DIST2, 'assets', g), s);
  fs.rmSync(path.join(DIST2, 'assets', f));
}
for (const r of fs.readdirSync(DIST2, { recursive: true })) {
  const p = path.join(DIST2, String(r));
  if (!/\.html$/.test(p) || !fs.statSync(p).isFile()) continue;
  let s = fs.readFileSync(p, 'utf8');
  let hit = false;
  for (const [a, b] of renames) if (s.includes(a)) ((s = s.split(a).join(b)), (hit = true));
  if (hit) fs.writeFileSync(p, s);
}
fs.writeFileSync(path.join(DIST2, 'version.json'), JSON.stringify({ sha: sha2 }));
const pre = JSON.parse(fs.readFileSync(path.join(DIST2, 'precache.json'), 'utf8'));
const changed = Object.keys(pre.files).find((k) => k.endsWith('.svg') && pre.files[k][2] === 'g');
fs.appendFileSync(path.join(DIST2, changed), '\n<!-- deploy 2 -->\n');
const { createHash } = await import('node:crypto');
for (const [a, b] of renames) {
  pre.files['assets/' + b] = pre.files['assets/' + a];
  delete pre.files['assets/' + a];
}
for (const rel of Object.keys(pre.files)) {
  const buf = fs.readFileSync(path.join(DIST2, rel));
  pre.files[rel] = [createHash('sha1').update(buf).digest('hex').slice(0, 12), buf.length, pre.files[rel][2]];
}
fs.writeFileSync(path.join(DIST2, 'precache.json'), JSON.stringify(pre));

let root = DIST;
let served = new Map();
const srv = http.createServer((q, r) => {
  let p = decodeURIComponent(new URL(q.url, 'http://x').pathname);
  if (!p.startsWith(PREFIX)) return r.writeHead(404).end();
  p = p.slice(PREFIX.length) || 'index.html';
  if (p.endsWith('/')) p += 'index.html';
  const f = path.join(root, p);
  if (!fs.existsSync(f) || !fs.statSync(f).isFile()) return r.writeHead(404).end();
  const buf = fs.readFileSync(f);
  served.set(p, (served.get(p) ?? 0) + buf.length);
  r.writeHead(200, { 'content-type': T[path.extname(f)] ?? 'application/octet-stream', 'cache-control': 'max-age=600' });
  r.end(buf);
});
await new Promise((ok) => srv.listen(0, '127.0.0.1', ok));
const URLG = `http://127.0.0.1:${srv.address().port}${PREFIX}`;

const report = { sha1, sha2, changed };
const fail = (m) => {
  report.error = m;
  console.log(JSON.stringify(report, null, 2));
  process.exit(1);
};
const CHROME = arg('--chrome', process.env.TF_CHROME); // a system Chrome when Playwright's own cannot be downloaded
const browser = await chromium.launch({ headless: true, executablePath: CHROME, args: ['--use-gl=angle', '--use-angle=swiftshader-webgl'] });
const ctx = await browser.newContext({ viewport: { width: 956, height: 440 }, hasTouch: true, isMobile: true });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
const ready = () => page.waitForFunction(() => !!window.__tf, null, { timeout: 120_000 });
// P2.4: the first install must not reload the game under the player (controllerchange on the first claim)
let navs = 0;
page.on('framenavigated', (f) => f === page.mainFrame() && navs++);

// 1. first visit
const t0 = Date.now();
await page.goto(URLG, { waitUntil: 'load' });
await ready();
await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 60_000 }).catch(() => fail('no controller'));
// player data must survive a deploy: seed markers next to the real autosave (IndexedDB store + localStorage mirror)
const readData = () =>
  page.evaluate(
    () =>
      new Promise((resolve) => {
        const out = { marker: localStorage.getItem('tf.check.marker') };
        const req = indexedDB.open('trail-frontier', 2);
        req.onsuccess = () => {
          const db = req.result;
          const tx = db.transaction('saves', 'readonly');
          const a = tx.objectStore('saves').get('check-marker');
          const b = tx.objectStore('saves').get('autosave');
          tx.oncomplete = () => {
            out.idbMarker = a.result ?? null;
            out.autosave = !!b.result;
            db.close();
            resolve(out);
          };
        };
        req.onerror = () => resolve({ error: String(req.error) });
      }),
  );
await page.evaluate(
  () =>
    new Promise((resolve) => {
      localStorage.setItem('tf.check.marker', 'family-world-v1');
      const req = indexedDB.open('trail-frontier', 2);
      req.onsuccess = () => {
        const db = req.result;
        const tx = db.transaction('saves', 'readwrite');
        tx.objectStore('saves').put('family-world-v1', 'check-marker');
        tx.oncomplete = () => (db.close(), resolve(true));
      };
    }),
);
report.saveBefore = await readData();
if (process.argv.includes('--debug')) for (let i = 0; i < 8; i++) { await page.waitForTimeout(15000); console.log(await page.evaluate(async () => ({ core: window.__tfLoad?.coreReady, warmed: window.__tfWarmed, ctl: !!navigator.serviceWorker.controller, keys: await caches.keys(), n: (await (await caches.open((await caches.keys())[0])).keys()).length }))); }
await page.waitForFunction(() => typeof window.__tfWarmed === 'number', null, { timeout: 240_000 }).catch(() => fail('warm did not finish'));
report.warmSec = Math.round((Date.now() - t0) / 1000);
report.firstVisitNavigations = navs;
if (navs !== 1) fail(`first visit reloaded the game (${navs} navigations)`);
const inCache = (want) =>
  page.evaluate(async (want) => {
    const keys = await caches.keys();
    // the cache of the version that controls the page (P2.4 keeps the previous one too, for stale tabs)
    const v = new URL(navigator.serviceWorker.controller.scriptURL).searchParams.get('v');
    const c = await caches.open(`tf-${v}`);
    const base = new URL('./', location.href).href;
    let have = 0;
    const missing = [];
    for (const rel of want) (await c.match(base + rel)) ? have++ : missing.push(rel);
    return { caches: keys, have, missing: missing.slice(0, 5), total: want.length };
  }, want);
const sg = Object.entries(JSON.parse(fs.readFileSync(path.join(DIST, 'precache.json'), 'utf8')).files).filter(([, f]) => f[2] !== 'x').map(([k]) => k);
report.firstVisit = await inCache(sg);
if (report.firstVisit.have !== sg.length) fail('shell+game not fully cached');

// 2. offline
await ctx.setOffline(true);
await page.reload({ waitUntil: 'load' });
await ready().catch(() => fail('offline start failed'));
const far = sg.filter((k) => /\.(ktx2|glb)$/.test(k)).slice(-6);
report.offline = await page.evaluate(async (far) => Promise.all(far.map((f) => fetch(f).then((r) => r.status, () => 0))), far);
if (report.offline.some((s) => s !== 200)) fail('far files not served offline');
await ctx.setOffline(false);

// 3. deploy 2
root = DIST2;
served = new Map();
await page.evaluate(() => window.__tfCheckVersion());
await page.waitForSelector('#pwaUpdate', { timeout: 20_000 }).catch(() => fail('no update plaque'));
await page.screenshot({ path: 'docs/load/shots-p1-update-plaque.png' });
await Promise.all([page.waitForEvent('load', { timeout: 60_000 }), page.click('#pwaUpdate .pwa-update-go')]);
await ready();
await page.waitForFunction((s) => navigator.serviceWorker.controller?.scriptURL.includes(`v=${s}`), sha2, { timeout: 40_000 }).catch(async () => {
  report.regState = await page.evaluate(async () => {
    const r = await navigator.serviceWorker.getRegistration();
    return { ctl: navigator.serviceWorker.controller?.scriptURL, active: r?.active?.scriptURL, waiting: r?.waiting?.scriptURL, installing: r?.installing?.scriptURL, keys: await caches.keys(), scripts: [...document.scripts].map((x) => x.src.split('/').pop()) };
  });
  report.served = [...served.keys()];
  fail('new worker did not take over');
});
// deploy 2's own list: its renamed chunks replace deploy 1's names
const sg2 = Object.entries(JSON.parse(fs.readFileSync(path.join(DIST2, 'precache.json'), 'utf8')).files).filter(([, f]) => f[2] !== 'x').map(([k]) => k);
report.afterUpdate = await inCache(sg2);
report.saveAfter = await readData();
if (report.saveAfter.marker !== 'family-world-v1' || report.saveAfter.idbMarker !== 'family-world-v1') fail('save data lost across the update');
if (report.saveBefore.autosave && !report.saveAfter.autosave) fail('autosave lost across the update');
const bytes = [...served.values()].reduce((a, b) => a + b, 0);
report.updateDownloaded = { files: served.size, mb: +(bytes / 1048576).toFixed(2), changedFetched: served.has(changed), list: [...served.keys()].slice(0, 12) };
report.errors = errors.slice(0, 5);
console.log(JSON.stringify(report, null, 2));
await browser.close();
srv.close();
fs.rmSync(DIST2, { recursive: true, force: true });
if (report.afterUpdate.have !== sg2.length) process.exit(1);
