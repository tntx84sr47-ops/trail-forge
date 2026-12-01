import puppeteer from 'puppeteer-core';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const index = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const src = fs.readFileSync(path.join(root, 'maps/moontrail/frontier.js'), 'utf8');

let pass = 0, fail = 0;
function ok(name, cond, extra) {
  if (cond) { pass++; console.log('PASS', name, extra != null ? JSON.stringify(extra) : ''); }
  else { fail++; console.log('FAIL', name, extra != null ? JSON.stringify(extra) : ''); }
}

ok('static:module', /root\.TrailFrontier\s*=/.test(src) && index.includes('/* ---- TrailFrontier ---- */'));
ok('static:tab', index.includes('data-hs-tab="frontier"') && index.includes('hsPaneFrontier'));
ok('static:hud', index.includes('id="frontierHud"'));
ok('static:controls', index.includes('/* ---- TrailFrontier controls ---- */') && index.includes('KeyT'));
ok('static:docs', fs.existsSync(path.join(root, 'maps/moontrail/FRONTIER.md')));
ok('static:crops-packs', /fiber_row/.test(src) && /lodge_crate/.test(src) && /buildWard/.test(src));

const browser = await puppeteer.launch({
  executablePath: '/usr/bin/google-chrome-stable', headless: 'new',
  args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'],
});
const page = await browser.newPage();
const errs = [];
page.on('pageerror', (e) => errs.push(String(e.message || e).slice(0, 160)));
await page.goto((process.env.WT_URL || 'http://127.0.0.1:3847/') + '?fr=' + Date.now(), { waitUntil: 'load', timeout: 120000 });
await page.waitForFunction(() => !!window.TrailFrontier && !!window.__WT && !!window.Trailstead, { timeout: 90000 });

const result = await page.evaluate(() => {
  const out = {};
  try {
    TrailFrontier.ensure();
    const h = Trailstead.ensure();
    h.claimed = true; h.tier = 2; h.plotId = 'meadow'; h.day = 1;
    Object.assign(h.inv, { wood: 80, stone: 40, fiber: 40, scrap: 60, hide: 20, bait: 10, water: 10, meat: 10, resin: 10, fish: 10, clay: 10, bone: 10 });
    TrailFrontier.ensure().labor = 500;

    out.plant = TrailFrontier.plant('fiber_row');
    // force ready
    const bed = TrailFrontier.ensure().beds[0];
    bed.readyAt = Date.now() - 1000;
    out.harvest = TrailFrontier.harvest(bed.id);

    out.ward = TrailFrontier.buildWard();
    out.upkeep = TrailFrontier.payUpkeep(true);

    out.pack = TrailFrontier.craftPack('lodge_crate');
    out.carrying = !!TrailFrontier.carrying();
    // horse labor for caravan
    if (window.TrailHorses) {
      const c = TrailHorses.debugForceCatch();
      TrailHorses.assignLabor(c.horse.id);
    }
    out.deliver = TrailFrontier.deliver({ fromHomestead: true, caravan: true });

    out.sum = TrailFrontier.summary();
    __WT.showScreen('homestead');
    document.querySelector('#hsTabs [data-hs-tab="frontier"]')?.click();
    TrailFrontier.renderPane();
    out.paneLen = (document.getElementById('hsPaneFrontier') || {}).innerHTML?.length || 0;
  } catch (e) {
    out.err = String(e.message || e);
    out.stack = String(e.stack || '').slice(0, 400);
  }
  return out;
});

if (result.err) console.log('EVAL_ERR', result.err, result.stack);
ok('browser:plant-harvest', result.plant?.ok && result.harvest?.ok, { plant: result.plant, harvest: result.harvest });
ok('browser:ward-upkeep', result.ward?.ok && result.upkeep?.ok, { ward: result.ward, upkeep: result.upkeep });
ok('browser:pack-deliver', result.pack?.ok && result.deliver?.ok, { pack: result.pack, deliver: result.deliver, carryingWas: result.carrying });
ok('browser:stats', result.sum?.packsDelivered >= 1 && result.sum?.farmHarvests >= 1, result.sum);
ok('browser:pane', result.paneLen > 400, { paneLen: result.paneLen });
ok('browser:labor-spent', result.sum?.labor < 500, { labor: result.sum?.labor });
ok('browser:no-pageerror', errs.length === 0, errs.slice(0, 3));

await page.screenshot({ path: '/opt/cursor/artifacts/test-frontier-pane.png' });
await browser.close();
console.log('\nSummary:', `${pass}/${pass + fail}`);
process.exit(fail ? 1 : 0);
