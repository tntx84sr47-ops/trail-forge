#!/usr/bin/env node
/** Trail Science smoke tests */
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

async function staticChecks() {
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  for (const [needle, label] of [
    ['root.TrailScience', 'module'],
    ['data-hs-tab="science"', 'tab-science'],
    ['data-hs-tab="blueprints"', 'tab-bp'],
    ['data-hs-tab="discoveries"', 'tab-disc'],
    ['TrailScience.onCapture', 'capture-hook'],
    ['sci-branches', 'css-tree'],
    ['trace_shard', 'currency'],
    ['research_table', 'research-node'],
    ['hardWipeScience', 'wipe'],
    ['softWipe', 'soft-wipe'],
    ['enqueueCraft', 'craft-queue'],
    ['SCIENCE_RECIPES', 'science-recipes'],
    ['rollPoiLoot', 'poi-loot'],
    ['onZone', 'zone-hook'],
    ['onProfilePlayed', 'profile-hook'],
  ]) {
    if (html.includes(needle)) pass('static:' + label);
    else fail('static:' + label, needle);
  }
  const src = fs.readFileSync(path.join(ROOT, 'maps/moontrail/science.js'), 'utf8');
  if (src.includes('BRANCHES') && src.includes('DISCOVERIES')) pass('static:science-js');
  else fail('static:science-js', 'missing');
}

async function browser() {
  const browser = await puppeteer.launch({
    executablePath: '/usr/bin/google-chrome-stable',
    headless: 'new',
    args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'],
  });
  const page = await browser.newPage();
  page.on('pageerror', (e) => console.log('ERR', e.message.slice(0, 180)));
  await page.setViewport({ width: 1280, height: 900 });
  await page.goto(BASE + '/?sci=' + Date.now(), { waitUntil: 'load', timeout: 120000 });
  await page.waitForFunction(() => !!document.querySelector('#bHomestead') && !!window.TrailScience, { timeout: 90000 });
  await new Promise((r) => setTimeout(r, 1500));

  const mod = await page.evaluate(() => !!window.TrailScience && !!window.Trailstead);
  if (mod) pass('browser:module');
  else fail('browser:module', 'missing');

  await page.evaluate(() => document.querySelector('#bHomestead')?.click());
  await new Promise((r) => setTimeout(r, 800));

  // claim + discovery
  await page.evaluate(() => {
    document.querySelector('.plot[data-plot="meadow"]')?.click();
  });
  await new Promise((r) => setTimeout(r, 600));

  const afterClaim = await page.evaluate(() => {
    const s = TrailScience.summary();
    return {
      claimed: Trailstead.summary().claimed,
      disc: s.discoveries,
      shards: s.currencies.trace_shard,
      learned: s.learned,
    };
  });
  if (afterClaim.claimed && afterClaim.disc.includes('disc_first_claim') && afterClaim.shards >= 3)
    pass('browser:claim-discovery', JSON.stringify(afterClaim));
  else fail('browser:claim-discovery', JSON.stringify(afterClaim));

  // open science tab
  await page.evaluate(() => document.querySelector('[data-hs-tab="science"]')?.click());
  await new Promise((r) => setTimeout(r, 500));
  const sciUi = await page.evaluate(() => ({
    pane: !document.querySelector('#hsPaneScience')?.hidden,
    chips: document.querySelectorAll('#sciCur .sci-chip').length,
    branches: document.querySelectorAll('.sci-branch').length,
    nodes: document.querySelectorAll('.sci-node').length,
  }));
  if (sciUi.pane && sciUi.chips === 3 && sciUi.branches === 4 && sciUi.nodes >= 20)
    pass('browser:science-ui', JSON.stringify(sciUi));
  else fail('browser:science-ui', JSON.stringify(sciUi));
  await page.screenshot({ path: path.join(ART, 'test-science-tree.png') });

  // build WB I + unlock node
  const unlock = await page.evaluate(() => {
    const h = Trailstead.ensure();
    h.inv.wood = 200;
    h.inv.stone = 100;
    h.inv.fiber = 80;
    h.inv.scrap = 80;
    h.inv.hide = 5;
    Trailstead.craft('tent');
    const wb = TrailScience.craftWorkbench(1);
    TrailScience.ensure().currencies.trace_shard = 10;
    const u = TrailScience.unlock('primitive_dart');
    const u2 = TrailScience.unlock('crate_node');
    return { wb, u, u2, sum: TrailScience.summary(), built: Trailstead.summary().built };
  });
  if (unlock.wb?.ok && unlock.u?.ok && unlock.sum.learned.includes('primitive_dart'))
    pass('browser:unlock-tree', JSON.stringify({ wb: unlock.sum.workbench, learned: unlock.sum.learned.slice(0, 6), built: unlock.built }));
  else fail('browser:unlock-tree', JSON.stringify(unlock));

  // convert shards
  const conv = await page.evaluate(() => {
    TrailScience.ensure().currencies.trace_shard = 12;
    const r = TrailScience.convertShards();
    return { r, cur: TrailScience.summary().currencies };
  });
  if (conv.r.ok && conv.cur.trace_page >= 1 && conv.cur.trace_shard === 2)
    pass('browser:convert', JSON.stringify(conv.cur));
  else fail('browser:convert', JSON.stringify(conv));

  // research path
  const research = await page.evaluate(() => {
    const s = TrailScience.ensure();
    s.learned.push('research_table');
    s.researchUnlocked = true;
    Trailstead.ensure().inv.scrap = 500;
    s.samples.push('sample_tranq_1');
    const r = TrailScience.research('sample_tranq_1');
    return { r, learned: TrailScience.isLearned('tranq_1'), bps: TrailScience.summary().blueprints };
  });
  if (research.r?.ok && research.learned && research.bps.includes('bp_tranq_1'))
    pass('browser:research', JSON.stringify(research));
  else fail('browser:research', JSON.stringify(research));

  // discoveries + blueprints tabs
  await page.evaluate(() => document.querySelector('[data-hs-tab="discoveries"]')?.click());
  await new Promise((r) => setTimeout(r, 400));
  const discUi = await page.evaluate(() => ({
    pane: !document.querySelector('#hsPaneDiscoveries')?.hidden,
    cards: document.querySelectorAll('#discList .disc').length,
    done: document.querySelectorAll('#discList .disc.done').length,
  }));
  if (discUi.pane && discUi.cards >= 5 && discUi.done >= 1) pass('browser:discoveries-ui', JSON.stringify(discUi));
  else fail('browser:discoveries-ui', JSON.stringify(discUi));
  await page.screenshot({ path: path.join(ART, 'test-science-discoveries.png') });

  await page.evaluate(() => {
    document.querySelector('[data-hs-tab="blueprints"]')?.click();
  });
  await new Promise((r) => setTimeout(r, 400));
  await page.screenshot({ path: path.join(ART, 'test-science-blueprints.png') });
  const bpUi = await page.evaluate(() => !document.querySelector('#hsPaneBlueprints')?.hidden);
  if (bpUi) pass('browser:blueprints-ui');
  else fail('browser:blueprints-ui', 'hidden');

  // capture loot hook
  const loot = await page.evaluate(() => {
    const before = TrailScience.summary().currencies.trace_shard;
    for (let i = 0; i < 40; i++) TrailScience.onCapture('wolf', 'gorge');
    const after = TrailScience.summary();
    return {
      before,
      after: after.currencies.trace_shard,
      gorge: after.discoveries.includes('disc_gorge_echo'),
    };
  });
  if (loot.gorge && loot.after >= loot.before) pass('browser:capture-loot', JSON.stringify(loot));
  else fail('browser:capture-loot', JSON.stringify(loot));


  // craft queue + soft/hard wipe
  const queue = await page.evaluate(() => {
    TrailScience.ensure().currencies.trace_shard = 20;
    TrailScience.ensure().workbench = 1;
    if (!TrailScience.isLearned('primitive_dart')) TrailScience.unlock('primitive_dart');
    const h = Trailstead.ensure();
    h.inv.scrap = 40; h.inv.resin = 20; h.inv.fiber = 40; h.inv.bait = 20;
    const enq = TrailScience.enqueueCraft('primitive_dart');
    TrailScience.tick(10);
    const sum = TrailScience.summary();
    return { enq, queue: sum.craftQueue, items: Trailstead.ensure().items };
  });
  if (queue.enq?.ok && (queue.items.includes('primitive_dart') || queue.queue.length === 0))
    pass('browser:craft-queue', JSON.stringify(queue));
  else fail('browser:craft-queue', JSON.stringify(queue));

  const soft = await page.evaluate(() => {
    TrailScience.ensure().learned.push('tranq_1');
    TrailScience.grantDiscovery('disc_lake_herd');
    const r = TrailScience.softWipe();
    const s = TrailScience.summary();
    return { r, learned: s.learned.includes('tranq_1'), disc: s.discoveries.includes('disc_lake_herd'), wb: s.workbench };
  });
  if (soft.r?.ok && soft.learned && soft.disc && soft.wb === 0) pass('browser:soft-wipe', JSON.stringify(soft));
  else fail('browser:soft-wipe', JSON.stringify(soft));

  const hard = await page.evaluate(() => {
    TrailScience.ensure().blueprints.push('bp_tranq_1');
    const r = TrailScience.hardWipeScience({ newSeason: true });
    const s = TrailScience.summary();
    return { r, season: s.season, learned: s.learned.length, scrap: Trailstead.ensure().inv.scrap };
  });
  if (hard.r?.ok && hard.season >= 2 && hard.learned <= 2) pass('browser:hard-wipe', JSON.stringify(hard));
  else fail('browser:hard-wipe', JSON.stringify(hard));

  await browser.close();
}

fs.mkdirSync(ART, { recursive: true });
await staticChecks();
await browser();
const bad = results.filter((r) => !r.ok);
fs.writeFileSync(
  path.join(ART, 'science-test-report.json'),
  JSON.stringify({ total: results.length, passed: results.length - bad.length, failed: bad.length, results }, null, 2)
);
console.log('\nSummary:', results.length - bad.length + '/' + results.length);
if (bad.length) process.exit(1);
