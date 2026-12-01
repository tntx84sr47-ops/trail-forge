import puppeteer from 'puppeteer-core';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const index = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const gearSrc = fs.readFileSync(path.join(root, 'maps/moontrail/gear.js'), 'utf8');

let pass = 0;
let fail = 0;
function ok(name, cond, extra) {
  if (cond) {
    pass++;
    console.log('PASS', name, extra != null ? JSON.stringify(extra) : '');
  } else {
    fail++;
    console.log('FAIL', name, extra != null ? JSON.stringify(extra) : '');
  }
}

ok('static:module', /root\.TrailGear\s*=/.test(gearSrc) && index.includes('/* ---- TrailGear ---- */'));
ok('static:catalog', /roadsign_vest/.test(gearSrc) && /soft:\s*35/.test(gearSrc));
ok('static:slots', /head.*chest.*legs/.test(gearSrc.replace(/\s+/g, ' ')));
ok('static:hud', index.includes('id="gearHud"') && index.includes('id="gearHotbar"') && index.includes('id="gearOverlay"'));
ok('static:tab', index.includes('data-hs-tab="gear"') && index.includes('hsPaneGear'));
ok('static:charge-hook', index.includes('TrailGear.applyChargeDamage'));
ok('static:controls', index.includes('/* ---- TrailGear controls ---- */') && index.includes("e.code==='Tab'"));
ok('static:docs', fs.existsSync(path.join(root, 'maps/moontrail/GEAR_COMBAT.md')));

const browser = await puppeteer.launch({
  executablePath: '/usr/bin/google-chrome-stable',
  headless: 'new',
  args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'],
});
const page = await browser.newPage();
const errs = [];
page.on('pageerror', (e) => errs.push(String(e.message || e).slice(0, 160)));

const base = process.env.WT_URL || 'http://127.0.0.1:3847/';
await page.goto(base + '?gear=' + Date.now(), { waitUntil: 'load', timeout: 120000 });
await page.waitForFunction(() => !!window.TrailGear && !!window.__WT, { timeout: 90000 });
await new Promise((r) => setTimeout(r, 800));

const result = await page.evaluate(() => {
  const out = {};
  TrailGear.ensure();
  out.summary0 = TrailGear.summary();
  out.hasStarter = !!(out.summary0.worn && out.summary0.worn.mainhand);

  // seed resources
  if (window.Trailstead) {
    const h = Trailstead.ensure();
    h.claimed = true;
    h.tier = 2;
    Object.assign(h.inv, { fiber: 200, hide: 80, wood: 100, scrap: 200, bone: 40, bait: 20, resin: 20, cloth: 20, meat: 20 });
  } else {
    __WT.save.homestead = __WT.save.homestead || {};
    __WT.save.homestead.inv = { fiber: 200, hide: 80, wood: 100, scrap: 200, bone: 40, bait: 20, resin: 20, cloth: 20, meat: 20 };
  }

  if (window.TrailScience) {
    const s = TrailScience.ensure();
    s.workbench = Math.max(s.workbench || 0, 2);
  }
  out.craftJacket = TrailGear.craft('cloth_jacket');
  out.craftHide = TrailGear.craft('hide_vest');
  out.craftRoad = TrailGear.craft('roadsign_vest');
  out.craftJerky = TrailGear.craft('jerky');

  const bag = TrailGear.summary().bag;
  const jacket = bag.find((x) => x.def === 'cloth_jacket');
  out.equipJacket = jacket ? TrailGear.equip(jacket.uid) : { ok: false };
  const hide = TrailGear.summary().bag.find((x) => x.def === 'hide_vest');
  // hide may replace or sit in bag if chest taken
  if (hide) {
    TrailGear.unequip('chest');
    out.equipHide = TrailGear.equip(hide.uid);
  }
  out.mods = TrailGear.modifiers();

  // hotbar
  const bootsCraft = TrailGear.craft('hide_boots');
  const boots = TrailGear.summary().bag.find((x) => x.def === 'hide_boots');
  if (boots) {
    TrailGear.moveToHotbar(boots.uid, 1);
    out.hotbar = TrailGear.selectHotbar(1);
  }

  // consumable
  const jerky = TrailGear.summary().bag.find((x) => x.def === 'jerky');
  if (jerky) {
    TrailGear.ensure().vitals.hunger = 40;
    TrailGear.moveToHotbar(jerky.uid, 2);
    TrailGear.selectHotbar(2);
    out.eat = TrailGear.useHotbar(2);
    out.hungerAfter = TrailGear.ensure().vitals.hunger;
  }

  // charge mitigation
  TrailGear.ensure().vitals.hp = 100;
  const naked = { ...TrailGear.modifiers() };
  out.dmgNakedSoft = naked.soft;
  // strip armor soft test: apply with armor
  out.hit1 = TrailGear.applyChargeDamage(150);
  out.hpAfter = TrailGear.ensure().vitals.hp;

  // overlay / pane
  TrailGear.toggleInv(true);
  out.overlay = !!document.getElementById('gearOverlay')?.classList.contains('show');
  TrailGear.toggleInv(false);

  // homestead tab
  __WT.showScreen('homestead');
  const gearTab = document.querySelector('#hsTabs [data-hs-tab="gear"]');
  if (gearTab) gearTab.click();
  else if (typeof setHsTab === 'function') setHsTab('gear');
  if (window.TrailGear) TrailGear.renderPane();
  out.pane = !!document.getElementById('hsPaneGear') && !document.getElementById('hsPaneGear').hidden;
  out.paneHtml = (document.getElementById('hsPaneGear')?.innerHTML || '').length;

  out.final = TrailGear.summary();
  return out;
});

ok('browser:starter-weapon', result.hasStarter, result.summary0?.worn?.mainhand);
ok('browser:craft', result.craftJacket?.ok && result.craftHide?.ok && result.craftRoad?.ok, {
  jacket: result.craftJacket,
  hide: result.craftHide,
  road: result.craftRoad,
});
ok('browser:equip', result.equipHide?.ok || result.equipJacket?.ok, { hide: result.equipHide, jacket: result.equipJacket });
ok('browser:mods-soft', result.mods && result.mods.soft > 10, result.mods);
ok('browser:charge-mitigation', result.hit1 && result.hit1.scoreLoss < 150 && result.hpAfter < 100, result.hit1);
ok('browser:consumable', result.eat?.ok && result.hungerAfter > 40, { eat: result.eat, hunger: result.hungerAfter });
ok('browser:overlay-tab', result.overlay === true || result.pane, { overlay: result.overlay, pane: result.pane, paneHtml: result.paneHtml });
ok('browser:no-pageerror', errs.length === 0, errs.slice(0, 3));

await page.screenshot({ path: '/opt/cursor/artifacts/test-gear-pane.png' });
await browser.close();

console.log('\nSummary:', `${pass}/${pass + fail}`);
process.exit(fail ? 1 : 0);
