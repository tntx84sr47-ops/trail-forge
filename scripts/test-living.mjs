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
  ['migrantsEnabled', 'migrant-keeper'],
  ['fertilityEnabled', 'fertility-keeper'],
  ['spawnMigrants', 'spawn-migrants'],
  ['careChild', 'care-api'],
  ['encourageBond', 'bond-api'],
  ['PERSONAS', 'personas'],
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
await page.goto(BASE + '/?lv2=' + Date.now(), { waitUntil: 'load', timeout: 120000 });
await page.waitForFunction(() => !!window.MoontrailLiving && !!window.__WT, { timeout: 90000 });
await new Promise((r) => setTimeout(r, 1200));

const built = await page.evaluate(() => {
  __WT.save.map = 'moontrail';
  __WT.buildWorld(__WT.mapById('moontrail'));
  return MoontrailLiving.summary();
});
if (built.water >= 3 && built.natives >= 6) pass('browser:world', JSON.stringify({ n: built.natives, adults: built.adults, loners: built.loners }));
else fail('browser:world', JSON.stringify(built));

const traits = await page.evaluate(() => {
  const r = MoontrailLiving.summary().roster || [];
  const ok = r.filter((x) => x.gender && x.persona && x.strengths?.length >= 2 && x.weaknesses?.length >= 2 && x.manner);
  return { total: r.length, ok: ok.length, sample: ok[0] };
});
if (traits.ok >= 5) pass('browser:traits', JSON.stringify(traits.sample));
else fail('browser:traits', JSON.stringify(traits));

const mig = await page.evaluate(() => {
  const before = MoontrailLiving.summary().natives;
  MoontrailLiving.keeperEnsure().migrantsEnabled = true;
  MoontrailLiving.spawnMigrants();
  const after = MoontrailLiving.summary();
  return { before, after: after.natives, migrants: after.migrants };
});
if (mig.after > mig.before && mig.migrants >= 1) pass('browser:migrants', JSON.stringify(mig));
else fail('browser:migrants', JSON.stringify(mig));

const family = await page.evaluate(() => {
  const k = MoontrailLiving.keeperEnsure();
  k.fertilityEnabled = true;
  k.bondNeed = 15;
  k.childGrowSec = 30;
  const h = Trailstead.ensure();
  h.inv.fish = 40;
  h.inv.fiber = 40;
  h.inv.bait = 40;
  MoontrailLiving.debugPullPair();
  let r = null;
  for (let i = 0; i < 8; i++) {
    MoontrailLiving.debugPullPair();
    r = MoontrailLiving.tryInteract('bond');
    if (r && r.ok) break;
  }
  if (!r || !r.ok) return { err: 'no birth', r };
  // care the child: find via summary roster infant
  const childName = r.child.name;
  // Pull all infants near by mutating through repeated careChild on exported — need object
  // Use care via tryInteract after moving child: hack through force careChild on first non-adult in internal by debug
  // Expose: call MoontrailLiving.summary and careChild won't work without ref.
  // Add temporary: use encourageBond child reference still in r.child
  let stages = [r.child.stage];
  for (let i = 0; i < 12; i++) {
    const cr = MoontrailLiving.careChild(r.child);
    stages.push(cr.ok ? cr.stage : 'fail:' + (cr.reason || ''));
    if (cr.stage === 'adult') break;
  }
  const sum = MoontrailLiving.summary();
  return { childName, stages, children: sum.children, adults: sum.adults, final: stages[stages.length - 1] };
});
if (family.childName && family.stages.includes('child') || family.stages.includes('teen') || family.stages.includes('adult') || family.stages.includes('infant'))
  pass('browser:family', JSON.stringify(family));
else fail('browser:family', JSON.stringify(family));

// trade still works
const social = await page.evaluate(() => {
  const h = Trailstead.ensure();
  h.inv.scrap = 20; h.inv.bait = 20; h.inv.fish = 10;
  MoontrailLiving.debugPullNative();
  return {
    trade: MoontrailLiving.tryInteract('trade'),
    prompt: MoontrailLiving.interactPrompt(),
  };
});
if (social.trade?.ok && social.prompt?.strengths) pass('browser:trade-traits', JSON.stringify({ got: social.trade.got, persona: social.prompt.persona }));
else fail('browser:trade-traits', JSON.stringify(social));

await page.evaluate(() => __WT.showScreen('settings'));
await new Promise((r) => setTimeout(r, 500));
const kui = await page.evaluate(() => ({
  mig: !!document.querySelector('#kMig'),
  fert: !!document.querySelector('#kFert'),
  forceMig: !!document.querySelector('#kForceMig'),
}));
if (kui.mig && kui.fert && kui.forceMig) pass('browser:keeper-ui', JSON.stringify(kui));
else fail('browser:keeper-ui', JSON.stringify(kui));
await page.screenshot({ path: path.join(ART, 'test-living-society.png') });

await browser.close();
const bad = results.filter((r) => !r.ok);
fs.writeFileSync(path.join(ART, 'living-society-report.json'), JSON.stringify({ total: results.length, passed: results.length - bad.length, failed: bad.length, results }, null, 2));
console.log('\nSummary:', results.length - bad.length + '/' + results.length);
if (bad.length) process.exit(1);
