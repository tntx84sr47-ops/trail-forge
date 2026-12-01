#!/usr/bin/env node
import puppeteer from 'puppeteer-core';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BASE = process.env.WT_URL || 'http://127.0.0.1:3847';
const ART = '/opt/cursor/artifacts';
const results = [];
const pass = (n, d) => { results.push({ n, ok: true, d }); console.log('PASS', n, d || ''); };
const fail = (n, d) => { results.push({ n, ok: false, d: String(d) }); console.error('FAIL', n, d); };

fs.mkdirSync(ART, { recursive: true });
const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
for (const [needle, label] of [
  ['root.MoontrailLiving', 'module'],
  ['MoontrailLiving.build', 'build-hook'],
  ['MoontrailLiving.upd', 'upd-hook'],
  ['tryGatherAqua', 'aqua'],
  ['moontrailKeeper', 'keeper'],
  ['nativeBar', 'native-ui'],
  ['keeperBox', 'keeper-ui'],
  ['fish_run', 'event-fish'],
  ['living natives replace', 'npc-skip'],
  ['window.__WT', 'wt-bridge'],
]) {
  if (html.includes(needle)) pass('static:' + label);
  else fail('static:' + label, needle);
}

const browser = await puppeteer.launch({
  executablePath: '/usr/bin/google-chrome-stable',
  headless: 'new',
  args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'],
});
const page = await browser.newPage();
page.on('pageerror', (e) => console.log('ERR', e.message.slice(0, 200)));
await page.setViewport({ width: 1280, height: 800 });
await page.goto(BASE + '/?lv=' + Date.now(), { waitUntil: 'load', timeout: 120000 });
await page.waitForFunction(() => !!window.MoontrailLiving && !!window.__WT, { timeout: 90000 });
await new Promise((r) => setTimeout(r, 1500));

if (await page.evaluate(() => !!window.MoontrailLiving)) pass('browser:module');
else fail('browser:module');

const built = await page.evaluate(() => {
  try {
    __WT.save.map = 'moontrail';
    __WT.buildWorld(__WT.mapById('moontrail'));
    return {
      sum: MoontrailLiving.summary(),
      life: window.__moontrailLife || null,
      living: window.__moontrailLiving || null,
    };
  } catch (e) {
    return { err: String(e && e.message || e) };
  }
});
if (built.sum && built.sum.water >= 3 && built.sum.natives >= 6 && built.sum.villages?.length >= 3)
  pass('browser:world', JSON.stringify({ water: built.sum.water, natives: built.sum.natives, v: built.sum.villages.length, life: built.life }));
else fail('browser:world', JSON.stringify(built));

await page.screenshot({ path: path.join(ART, 'test-living-world.png') });

const ev = await page.evaluate(() => {
  Trailstead.ensure();
  const e = MoontrailLiving.forceEvent('fish_run', true);
  const claim = MoontrailLiving.claimEvent();
  const inv = Trailstead.ensure().inv;
  return { e, claim, inv: { fish: inv.fish | 0, bait: inv.bait | 0, shell: inv.shell | 0 } };
});
if (ev.claim?.ok && ev.inv.fish + ev.inv.bait + ev.inv.shell > 0) pass('browser:event-loot', JSON.stringify(ev));
else fail('browser:event-loot', JSON.stringify(ev));

const social = await page.evaluate(() => {
  const h = Trailstead.ensure();
  h.claimed = true;
  h.inv.scrap = 20;
  h.inv.bait = 20;
  h.inv.fish = 10;
  MoontrailLiving.debugPullNative();
  const prompt = MoontrailLiving.interactPrompt();
  const trade = MoontrailLiving.tryInteract('trade');
  MoontrailLiving.debugPullNative();
  h.inv.scrap = 20;
  h.inv.bait = 20;
  h.inv.fish = 10;
  const hire = MoontrailLiving.tryInteract('hire');
  MoontrailLiving.debugPullNative();
  const raid = MoontrailLiving.tryInteract('raid');
  return { prompt, trade, hire, raid };
});
if (social.prompt && social.trade?.ok && social.hire?.ok && social.raid?.ok)
  pass('browser:trade-hire-raid', JSON.stringify({ trade: social.trade.got, hire: social.hire.sec, raidKeys: Object.keys(social.raid.loot || {}) }));
else fail('browser:trade-hire-raid', JSON.stringify(social));

const keeper = await page.evaluate(() => {
  const k = MoontrailLiving.keeperEnsure();
  k.dropRating = 5;
  return MoontrailLiving.summary().keeper.dropRating;
});
if (keeper === 5) pass('browser:keeper');
else fail('browser:keeper', keeper);

await page.evaluate(() => __WT.showScreen('settings'));
await new Promise((r) => setTimeout(r, 600));
const kui = await page.evaluate(() => ({
  box: !!document.querySelector('#keeperBox'),
  save: !!document.querySelector('#kSave'),
  title: document.querySelector('#keeperBox h3')?.textContent,
}));
if (kui.box && kui.save) pass('browser:keeper-ui', JSON.stringify(kui));
else fail('browser:keeper-ui', JSON.stringify(kui));
await page.screenshot({ path: path.join(ART, 'test-living-keeper.png') });

if (built.life && built.life.built && built.life.landmarks >= 10) pass('browser:landmarks-kept', JSON.stringify(built.life));
else fail('browser:landmarks-kept', JSON.stringify(built.life));

await browser.close();
const bad = results.filter((r) => !r.ok);
fs.writeFileSync(path.join(ART, 'living-test-report.json'), JSON.stringify({ total: results.length, passed: results.length - bad.length, failed: bad.length, results }, null, 2));
console.log('\nSummary:', results.length - bad.length + '/' + results.length);
if (bad.length) process.exit(1);
