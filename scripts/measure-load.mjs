#!/usr/bin/env node
/* P1 stage 0 — load, bytes and GPU memory of the /game build, as an iPhone would get it from GitHub Pages.
 *
 *   npm run build                       # dist/game must exist
 *   node scripts/measure-load.mjs --tag before
 *   node scripts/measure-load.mjs --tag after --profiles fast4g --no-mem
 *   node scripts/measure-load.mjs --tag before --shots   # + 5 bench spots × day/night screenshots
 *
 * Options
 *   --tag <name>         report name: docs/load/<tag>.json (default: latest)
 *   --dist <dir>         served build (default: dist) — /trail-forge/<dist content>, i.e. /trail-forge/game/
 *   --profiles a,b       network profiles from scripts/lib/pages-server.mjs (default: fast4g,slow4g)
 *   --no-load / --no-mem skip a part
 *   --shots              screenshots → docs/load/shots/<tag>-<spot>-<day|night>.png (not committed)
 *   --chrome <path>      browser binary (default: Playwright's Chromium, else /usr/bin/google-chrome)
 *   --runs <n>           repeat each profile n times (fresh browser profile each) and report the median run by
 *                        playable time (all runs kept in the report as `runs`); timing here varies ±1–4 s
 *   --keep-bptc          let SwiftShader use BC7 (by default hidden: its software BC7 decode is nothing like a phone)
 *   --no-phone-cpu       do not pause frames while the start scene transcodes (see PHONE_CPU below)
 *
 * What is measured (see docs/LOAD.md for the definitions)
 *   firstFrameMs   navigation start → the first rendered game frame
 *   playableMs     → HUD interactive (boot screen gone, the action button receives a tap) AND the start scene's
 *                    assets are in: window.__tfLoad.coreReady if the build exposes it, otherwise network idle
 *                    (no request in flight for 1.5 s)
 *   idleMs         → network idle (everything the page asked for has arrived)
 *   bytes          on the wire (gzip for text, as Pages), by type, at playable and at idle; request count
 *   gpu            GL allocations (texImage/texStorage/compressed, buffers, renderbuffers) and the scene's
 *                  textures at the start spot; per bench spot and tier with the memory run.
 *
 * Emulation: 956×440 CSS px, DPR 3, touch, iPhone Safari UA. GL is SwiftShader (no GPU here): frame times are
 * slower than on a phone, byte counts and GL allocation sizes are exact.
 * Throttling is done in the server (all responses share one pipe, + latency before the first byte), so service
 * worker fetches are throttled too — DevTools throttling would not see them. */
import { chromium } from '@playwright/test';
import { existsSync, mkdirSync, writeFileSync, readdirSync, statSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join, resolve } from 'node:path';
import { startPagesServer, PROFILES } from './lib/pages-server.mjs';

const argv = process.argv.slice(2);
const opt = (name, dflt) => {
  const i = argv.indexOf(`--${name}`);
  return i >= 0 ? argv[i + 1] : dflt;
};
const flag = (name) => argv.includes(`--${name}`);

const TAG = opt('tag', 'latest');
const DIST = resolve(opt('dist', 'dist'));
const ROOT = resolve(fileURLToPath(import.meta.url), '..', '..');
const PROFILE_LIST = opt('profiles', 'fast4g,slow4g').split(',').filter(Boolean);
const OUT_DIR = resolve('docs/load');
const VIEW = { width: 956, height: 440 };
const DPR = 3;
const UA =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 26_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.1 Mobile/15E148 Safari/604.1';
const GAME_QUERY = '?gpu=1&mem=1&q=medium&ktx=1' + (process.env.TF_QUERY_EXTRA ?? '');
const IDLE_QUIET_MS = 1500;

if (!existsSync(join(DIST, 'game', 'index.html'))) {
  console.error(`${DIST}/game/index.html missing — run npm run build first`);
  process.exit(1);
}
mkdirSync(OUT_DIR, { recursive: true });

function chromePath() {
  const fromArg = opt('chrome', process.env.CHROME_PATH);
  if (fromArg) return fromArg;
  try {
    if (existsSync(chromium.executablePath())) return undefined;
  } catch {
    /* not installed */
  }
  return existsSync('/usr/bin/google-chrome') ? '/usr/bin/google-chrome' : undefined;
}

const server = await startPagesServer(DIST);
const browser = await chromium.launch({
  headless: true,
  executablePath: chromePath(),
  args: ['--use-gl=angle', '--use-angle=swiftshader-webgl', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader', ...server.chromeArgs],
});
const GAME = `${server.url}game/`;
console.log(`serving ${DIST} at ${server.url} (${server.secure ? 'HTTP/2 + TLS' : 'HTTP/1.1'})`);

/* ---------- helpers ---------- */

const KIND = [
  [/\.(m?js)$/, 'js'],
  [/\.css$/, 'css'],
  [/\.html?$|\/$/, 'html'],
  [/\.(jpe?g|png|webp|avif|gif)$/, 'image'],
  [/\.ktx2$/, 'ktx2'],
  [/\.(glb|gltf|bin)$/, 'model'],
  [/\.(woff2?|ttf|otf)$/, 'font'],
  [/\.(wav|mp3|ogg|m4a)$/, 'audio'],
  [/\.svg$/, 'svg'],
  [/\.wasm$/, 'wasm'],
];
const kindOf = (path) => KIND.find(([re]) => re.test(path))?.[1] ?? 'other';

function bytesByKind(stats) {
  const by = {};
  let total = 0;
  let requests = 0;
  for (const [path, s] of stats) {
    const k = kindOf(path.replace(/\?.*$/, ''));
    by[k] = (by[k] ?? 0) + s.bytes;
    total += s.bytes;
    requests += s.requests;
  }
  const top = [...stats]
    .sort((a, b) => b[1].bytes - a[1].bytes)
    .slice(0, 20)
    .map(([path, s]) => ({ path: path.replace(/^\/trail-forge\//, ''), kb: Math.round(s.bytes / 1024) }));
  return { total, requests, byKind: by, top };
}
const cloneStats = (m) => new Map([...m].map(([k, v]) => [k, { ...v }]));
const MB = (b) => Math.round((b / 1048576) * 100) / 100;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Until the texture loader has nothing queued (P1 builds) or the network is quiet (older builds).
 *  SwiftShader rendering starves the KTX2 transcoder worker on a small CI box, so frames are paused
 *  (window.__tfIdle) while waiting — on a phone the GPU renders and the worker has its own core. */
async function settleAssets(page, maxMs = 240_000) {
  await page.evaluate(() => (window.__tfIdle = true));
  const t0 = Date.now();
  for (;;) {
    const st = await page.evaluate(() => window.__tf?.assets?.() ?? null).catch(() => null);
    const a = server.activity();
    const quiet = a.inflight === 0 && a.quietMs > 2000;
    if ((st ? st.pending === 0 : true) && quiet) break;
    if (Date.now() - t0 > maxMs) {
      console.warn('  assets did not settle', JSON.stringify(st));
      break;
    }
    await sleep(500);
  }
  await page.evaluate(() => (window.__tfIdle = false));
}

/** Marks taken in the page: first game frame and HUD interactive. Runs before any page script. */
const MARKS = () => {
  const m = { firstFrame: null, hud: null };
  window.__tfMeasure = m;
  let seenGame = 0;
  const poll = () => {
    if (m.firstFrame === null && window.__TF) {
      // __TF is set right before the first requestAnimationFrame(frame); two rAFs later that frame has run
      if (++seenGame >= 2) m.firstFrame = performance.now();
    }
    if (m.firstFrame !== null && m.hud === null) {
      const boot = document.getElementById('boot');
      const btn = document.querySelector('[data-btn="action"]');
      if ((!boot || boot.classList.contains('done')) && btn) {
        const r = btn.getBoundingClientRect();
        const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
        if (r.width > 0 && hit && btn.contains(hit)) m.hud = performance.now();
      }
    }
    if (m.hud === null || m.firstFrame === null) requestAnimationFrame(poll);
  };
  requestAnimationFrame(poll);
};

/** SwiftShader decodes BC7 (BPTC) in software at upload — seconds per 1024² texture, nothing like a phone,
 *  where ETC1S becomes ETC2 / ASTC and uploads as is. Hiding BPTC makes KTX2Loader pick BC1/BC3, which
 *  SwiftShader decodes cheaply — the closest this machine gets to the phone path. */
const HIDE_BPTC = () => {
  for (const C of [WebGL2RenderingContext, WebGLRenderingContext]) {
    const ge = C.prototype.getExtension;
    C.prototype.getExtension = function (name) {
      return /bptc/i.test(name) ? null : ge.call(this, name);
    };
    const gs = C.prototype.getSupportedExtensions;
    C.prototype.getSupportedExtensions = function () {
      return (gs.call(this) ?? []).filter((n) => !/bptc/i.test(n));
    };
  }
};

/** Two cores here, and SwiftShader rendering takes both, so the KTX2 transcoder worker starves (a 1024²
 *  ETC1S texture then takes seconds instead of ~20 ms). A phone renders on the GPU and has 6 cores. So, from
 *  the first frame until the build reports its start scene ready (window.__tfLoad.coreReady), frames are
 *  paused (window.__tfIdle) — the worker gets a core, as on the phone. Builds without __tfLoad are not touched. */
const PHONE_CPU = () => {
  const tick = () => {
    const ld = window.__tfLoad;
    if (ld && !ld.coreReady) window.__tfIdle = true;
    else if (ld && ld.coreReady) {
      window.__tfIdle = false;
      return;
    }
    setTimeout(tick, 20);
  };
  tick();
};

async function newContext() {
  const ctx = await browser.newContext({
    viewport: VIEW,
    deviceScaleFactor: DPR,
    isMobile: true,
    hasTouch: true,
    userAgent: UA,
    serviceWorkers: 'allow',
  });
  await ctx.addInitScript(MARKS);
  if (!flag('keep-bptc')) await ctx.addInitScript(HIDE_BPTC);
  if (!flag('no-phone-cpu')) await ctx.addInitScript(PHONE_CPU);
  return ctx;
}

/** One navigation, measured until network idle (or maxMs). */
async function measureNav(page, maxMs) {
  server.resetStats();
  const t0 = Date.now();
  await page.goto(GAME + GAME_QUERY, { waitUntil: 'commit', timeout: maxMs });
  let firstFrameMs = null;
  let hudMs = null;
  let coreMs = null;
  let idleMs = null;
  let atPlayable = null;
  let usedCoreSignal = false;
  for (;;) {
    await sleep(100);
    const now = Date.now() - t0;
    const marks = await page
      .evaluate(() => ({
        ...window.__tfMeasure,
        core: window.__tfLoad?.coreReady ? (window.__tfLoad.coreAt ?? performance.now()) : null,
        hasCore: !!window.__tfLoad,
        origin: performance.timeOrigin,
      }))
      .catch(() => null);
    if (marks) {
      // page-side marks are relative to the page's timeOrigin; convert to our t0
      const shift = marks.origin - t0;
      if (marks.firstFrame !== null && firstFrameMs === null) firstFrameMs = Math.round(marks.firstFrame + shift);
      if (marks.hud !== null && hudMs === null) hudMs = Math.round(marks.hud + shift);
      if (marks.hasCore) usedCoreSignal = true;
      if (marks.core !== null && coreMs === null) coreMs = Math.round(marks.core + shift);
    }
    const act = server.activity();
    if (idleMs === null && hudMs !== null && act.inflight === 0 && act.quietMs >= IDLE_QUIET_MS) idleMs = Math.max(0, now - act.quietMs);
    const coreDone = usedCoreSignal ? coreMs !== null : idleMs !== null;
    if (hudMs !== null && coreDone && !atPlayable) atPlayable = cloneStats(server.stats());
    if (idleMs !== null && atPlayable) break;
    if (now > maxMs) break;
  }
  const playableMs = hudMs === null ? null : Math.max(hudMs, usedCoreSignal ? (coreMs ?? Infinity) : (idleMs ?? Infinity));
  return {
    firstFrameMs,
    hudMs,
    coreMs: usedCoreSignal ? coreMs : null,
    playableMs: Number.isFinite(playableMs) ? playableMs : null,
    idleMs,
    timedOut: idleMs === null,
    atPlayable: atPlayable ? bytesByKind(atPlayable) : null,
    atIdle: bytesByKind(server.stats()),
  };
}

async function gpuAtStart(page) {
  return page.evaluate(() => window.__tf?.gpuMem?.() ?? null).catch(() => null);
}

/* ---------- 0. what the build holds ---------- */

function inventory(root) {
  const byDir = {};
  const byKind = {};
  let total = 0;
  let files = 0;
  const walk = (dir) => {
    for (const name of readdirSync(dir)) {
      const p = join(dir, name);
      const st = statSync(p);
      if (st.isDirectory()) walk(p);
      else {
        const rel = p.slice(root.length + 1);
        if (rel.endsWith('.map')) continue; // source maps are never fetched by a player
        const parts = rel.split('/');
        const dirKey = parts[0] === 'assets' && parts.length > 2 ? `assets/${parts[1]}` : parts.length > 1 ? parts[0] : '(root)';
        byDir[dirKey] = (byDir[dirKey] ?? 0) + st.size;
        const k = kindOf(rel);
        byKind[k] = (byKind[k] ?? 0) + st.size;
        total += st.size;
        files++;
      }
    }
  };
  walk(root);
  return { total, files, byDir, byKind };
}

/* ---------- 1. load ---------- */

const report = {
  tag: TAG,
  date: new Date().toISOString(),
  viewport: `${VIEW.width}x${VIEW.height}@${DPR}`,
  build: inventory(join(DIST, 'game')),
  load: {},
  gpuStart: null,
  bench: null,
};
console.log(`build: ${MB(report.build.total)} MB in ${report.build.files} files (without .map)`);

if (!flag('no-load')) {
  const RUNS = Math.max(1, Number(opt('runs', '1')) || 1);
  for (const name of PROFILE_LIST) {
    if (!PROFILES[name]) throw new Error(`unknown profile ${name}`);
    const maxMs = name === 'slow4g' ? 480_000 : 180_000;
    const runs = [];
    for (let run = 0; run < RUNS; run++) {
      const ctx = await newContext();
      const page = await ctx.newPage();
      server.setProfile(name);
      console.log(`\n[${name}] cold${RUNS > 1 ? ` (run ${run + 1}/${RUNS})` : ''}…`);
      const cold = await measureNav(page, maxMs);
      if (!report.gpuStart) {
        await settleAssets(page);
        await sleep(1500);
        report.gpuStart = await gpuAtStart(page);
        report.assets = await page.evaluate(() => window.__tf?.assets?.() ?? null).catch(() => null);
      }
      // let the service worker finish installing / filling before the repeat visit
      await page
        .waitForFunction(async () => !!(await navigator.serviceWorker?.getRegistration())?.active, null, { timeout: 30_000 })
        .catch(() => undefined);
      await sleep(2000);
      console.log(`[${name}] warm (repeat visit, same browser)…`);
      const warm = await measureNav(page, maxMs);
      await ctx.close();
      for (const [k, r] of [
        ['cold', cold],
        ['warm', warm],
      ]) {
        console.log(
          `  ${k}: first frame ${r.firstFrameMs} ms · HUD ${r.hudMs} ms · playable ${r.playableMs} ms · idle ${r.idleMs} ms · ` +
            `${MB(r.atPlayable?.total ?? 0)} MB / ${r.atPlayable?.requests ?? 0} req at playable · ${MB(r.atIdle.total)} MB / ${r.atIdle.requests} req total`,
        );
      }
      runs.push({ cold, warm });
    }
    const med = (key) => {
      const sorted = [...runs].sort((a, b) => (a[key].playableMs ?? 1e12) - (b[key].playableMs ?? 1e12));
      return sorted[Math.floor((sorted.length - 1) / 2)][key];
    };
    report.load[name] = { cold: med('cold'), warm: med('warm'), ...(RUNS > 1 ? { runs } : {}) };
    if (RUNS > 1)
      console.log(
        `  median of ${RUNS}: cold playable ${report.load[name].cold.playableMs} ms (${runs.map((r) => r.cold.playableMs).join(' / ')}), ` +
          `warm ${report.load[name].warm.playableMs} ms (${runs.map((r) => r.warm.playableMs).join(' / ')})`,
      );
  }
  server.setProfile('none');
}

/* ---------- 2. GPU memory on the bench route ---------- */

if (!flag('no-mem')) {
  console.log('\n[mem] ?bench=1 flight (low / medium / high × 5 spots)…');
  const ctx = await newContext();
  await ctx.addInitScript(() => (window.__tfBenchHold = true));
  const page = await ctx.newPage();
  await page.goto(GAME + '?gpu=1&bench=1&mem=1&ktx=1', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!window.__tfBench, null, { timeout: 120_000 });
  await settleAssets(page);
  await page.evaluate(() => (window.__tfBenchHold = false));
  await page.waitForFunction(() => window.__tfBench?.done === true, null, { timeout: 900_000, polling: 1000 });
  const bench = await page.evaluate(() => window.__tfBench);
  report.bench = bench;
  // P1 stage 4: iPhone GPU budgets (client/src/render/gpu-mem.ts GPU_BUDGET_MB) — same table, read from the source
  const budgetSrc = readFileSync(resolve(ROOT, 'client/src/render/gpu-mem.ts'), 'utf8');
  const budget = {};
  for (const m of budgetSrc.matchAll(/(low|medium|high): \{ tex: (\d+), buf: (\d+), total: (\d+) \}/g)) budget[m[1]] = { tex: +m[2], buf: +m[3], total: +m[4] };
  report.budget = { table: budget, over: [] };
  for (const t of bench.tiers) {
    console.log(`  ${t.tier}: ` + t.points.map((p) => `${p.name} tex ${p.mem?.glTexMB}/${p.mem?.sceneTexMB} MB geo ${p.mem?.glBufMB} MB`).join(' · '));
    const b = budget[t.tier];
    for (const p of t.points) {
      const tex = (p.mem?.glTexMB ?? 0) + (p.mem?.rbMB ?? 0);
      const buf = p.mem?.glBufMB ?? 0;
      if (b && (tex > b.tex || buf > b.buf || tex + buf > b.total)) report.budget.over.push(`${t.tier}/${p.name}: tex ${tex.toFixed(1)}/${b.tex} buf ${buf.toFixed(1)}/${b.buf} MB`);
    }
  }
  console.log(report.budget.over.length ? `  BUDGET OVER: ${report.budget.over.join('; ')}` : '  budget: all tiers within the iPhone GPU budget');
  if (report.budget.over.length) process.exitCode = 1;
  if (!report.gpuStart) report.gpuStart = await gpuAtStart(page);
  await ctx.close();
}

/* ---------- 3. screenshots ---------- */

if (flag('shots')) {
  const dir = join(OUT_DIR, 'shots');
  mkdirSync(dir, { recursive: true });
  const ctx = await newContext();
  const page = await ctx.newPage();
  await page.goto(GAME + '?gpu=1&q=medium&ktx=1', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!window.__tf?.goCamp, null, { timeout: 120_000 });
  await page.evaluate(() => {
    const gate = document.getElementById('rotateGate');
    if (gate) gate.hidden = true;
    window.__tf.command({ type: 'setQuality', q: 'medium' });
    window.__tfIdle = false;
  });
  // all assets in
  await settleAssets(page);
  await page.addStyleTag({ content: '#hud,#benchOut,#pwaHint,#tutorial{visibility:hidden!important}' });
  for (const spot of ['camp', 'forest', 'lake', 'village', 'hill']) {
    await page.evaluate((s) => window.__tf.shotSpot(s), spot);
    for (const [label, tod] of [
      ['day', 0.38],
      ['night', 0.02],
    ]) {
      await page.evaluate((t) => {
        const st = window.__tf.state;
        st.timeOfDay = t;
        st.weather = 'clear';
      }, tod);
      await sleep(2500);
      const file = join(dir, `${TAG}-${spot}-${label}.png`);
      await page.screenshot({ path: file, scale: 'css' });
      console.log('  ' + file);
    }
  }
  await ctx.close();
}

await browser.close();
await server.close();

const out = join(OUT_DIR, `${TAG}.json`);
writeFileSync(out, JSON.stringify(report, null, 2) + '\n');
console.log(`\n→ ${out}`);
process.exit(0);
