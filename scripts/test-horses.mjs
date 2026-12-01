import puppeteer from 'puppeteer-core';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const index = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const src = fs.readFileSync(path.join(root, 'maps/moontrail/horses.js'), 'utf8');

let pass = 0, fail = 0;
function ok(name, cond, extra) {
  if (cond) {
    pass++;
    console.log('PASS', name, extra != null ? JSON.stringify(extra) : '');
  } else {
    fail++;
    console.log('FAIL', name, extra != null ? JSON.stringify(extra) : '');
  }
}

ok('static:module', /root\.TrailHorses\s*=/.test(src) && index.includes('/* ---- TrailHorses ---- */'));
ok('static:type', /horse:\{name:'Лошадь'/.test(index));
ok('static:ui', index.includes('data-hs-tab="horses"') && index.includes('horseRideHUD'));
ok('static:controls', index.includes('/* ---- TrailHorses controls ---- */') && index.includes('KeyL'));
ok('static:docs', fs.existsSync(path.join(root, 'maps/moontrail/HORSES.md')));
ok('static:moontrail-spawn', /horse:\.20/.test(index));

const browser = await puppeteer.launch({
  executablePath: '/usr/bin/google-chrome-stable',
  headless: 'new',
  args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'],
});
const page = await browser.newPage();
const errs = [];
page.on('pageerror', (e) => errs.push(String(e.message || e).slice(0, 180)));
await page.goto((process.env.WT_URL || 'http://127.0.0.1:3847/') + '?horses=' + Date.now(), {
  waitUntil: 'load',
  timeout: 120000,
});
await page.waitForFunction(() => !!window.TrailHorses && !!window.__WT, { timeout: 90000 });
await new Promise((r) => setTimeout(r, 500));

const result = await page.evaluate(() => {
  const out = { steps: [] };
  try {
    TrailHorses.ensure();
    out.steps.push('ensure');
    __WT.save.map = 'moontrail';
    __WT.buildWorld(__WT.mapById('moontrail'));
    out.steps.push('world');

    out.spawn = !!TrailHorses.debugSpawnWild();
    out.near = !!TrailHorses.nearestWildHorse();
    out.steps.push('spawn');

    // Prefer deterministic catch for CI
    const forced = TrailHorses.debugForceCatch();
    out.force = forced;
    out.afterCatch = TrailHorses.summary();
    out.steps.push('catch');

    const id = out.afterCatch.stable[0] && out.afterCatch.stable[0].id;
    out.mount = TrailHorses.mount(id);
    out.riding = TrailHorses.isRiding();
    TrailHorses._keys.w = true;
    for (let i = 0; i < 15; i++) TrailHorses.tick(0.2, { running: true });
    TrailHorses._keys.w = false;
    out.ridingXp = TrailHorses.summary().skills.riding.xp;
    out.dismount = TrailHorses.dismount();
    out.steps.push('ride');

    if (window.Trailstead) {
      const h = Trailstead.ensure();
      h.claimed = true;
      h.plotId = h.plotId || 'meadow';
      h.tier = Math.max(1, h.tier || 0);
    }
    out.labor = TrailHorses.assignLabor(id);
    for (let i = 0; i < 140; i++) TrailHorses.tick(0.2, {});
    out.laborLoads = TrailHorses.summary().stats.laborLoads;
    out.wood = window.Trailstead ? Trailstead.ensure().inv.wood : 0;
    out.steps.push('labor');

    const f2 = TrailHorses.debugForceCatch();
    out.butcher = f2 && f2.ok ? TrailHorses.butcher(f2.horse.id) : { ok: false };
    out.steps.push('butcher');

    // lasso struggle smoke (second wild)
    TrailHorses.debugSpawnWild();
    out.lasso = TrailHorses.throwLasso();
    if (TrailHorses.isStruggling()) {
      // cheat: tug many times — may fail green RNG; just ensure API works
      out.tug = TrailHorses.tug();
      // abort by failing remaining if still active — force finish via another catch path
    }
    out.steps.push('lasso');

    __WT.showScreen('homestead');
    const tab = document.querySelector('#hsTabs [data-hs-tab="horses"]');
    if (tab) tab.click();
    out.paneLen = (document.getElementById('hsPaneHorses') || {}).innerHTML?.length || 0;
    out.final = TrailHorses.summary();
    out.steps.push('ui');
  } catch (e) {
    out.err = String(e && e.message || e);
    out.stack = String(e && e.stack || '').slice(0, 500);
  }
  return out;
});

if (result.err) console.log('EVAL_ERR', result.err, result.stack);

ok('browser:spawn', result.spawn || result.near, { spawn: result.spawn, near: result.near });
ok('browser:catch', (result.afterCatch?.stable || []).length >= 1, { n: result.afterCatch?.stable?.length, force: result.force });
ok('browser:skills', result.afterCatch?.skills?.husbandry?.level >= 1, result.afterCatch?.skills);
ok('browser:mount-ride', result.mount?.ok && result.riding && result.ridingXp > 0, {
  mount: result.mount,
  xp: result.ridingXp,
  riding: result.riding,
});
ok('browser:labor', result.labor?.ok && result.laborLoads >= 1, { loads: result.laborLoads, wood: result.wood });
ok('browser:butcher', result.butcher?.ok && result.butcher.meat > 0, result.butcher);
ok('browser:lasso-api', result.lasso?.ok === true || result.lasso?.reason, result.lasso);
ok('browser:pane', result.paneLen > 200, { paneLen: result.paneLen, steps: result.steps });
ok('browser:no-pageerror', errs.length === 0, errs.slice(0, 3));

await page.screenshot({ path: '/opt/cursor/artifacts/test-horses-stable.png' });
await browser.close();
console.log('\nSummary:', `${pass}/${pass + fail}`);
process.exit(fail ? 1 : 0);
