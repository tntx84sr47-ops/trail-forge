#!/usr/bin/env node
/** Trailstead (Rust-like homestead) smoke tests */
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
    ['Trailstead wired', 'wired'],
    ['id="homestead"', 'screen'],
    ['bHomestead', 'menu'],
    ['Trailstead.claim', 'claim'],
    ['Trailstead.craft', 'craft'],
    ['Trailstead.gatherAt', 'gather'],
    ['Trailstead.onCaptureSuccess', 'capture-hook'],
    ['homestead:null', 'save-field'],
    ["KeyG", 'gather-key'],
  ]) {
    if (html.includes(needle)) pass('static:' + label);
    else fail('static:' + label, needle);
  }
}

async function browser() {
  const browser = await puppeteer.launch({
    executablePath: '/usr/bin/google-chrome-stable',
    headless: 'new',
    args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'],
  });
  const page = await browser.newPage();
  page.on('pageerror', (e) => console.log('ERR', e.message.slice(0, 160)));
  await page.setViewport({ width: 1280, height: 800 });
  await page.goto(BASE + '/?hs=' + Date.now(), { waitUntil: 'domcontentloaded', timeout: 120000 });
  await page.waitForSelector('#bHomestead', { timeout: 90000 });
  await new Promise((r) => setTimeout(r, 3000));

  const mod = await page.evaluate(() => !!window.Trailstead);
  if (mod) pass('browser:module');
  else fail('browser:module', 'missing');

  await page.evaluate(() => { const b=document.querySelector('#bHomestead'); if(b)b.click(); });
  await new Promise((r) => setTimeout(r, 1000));
  const screen = await page.evaluate(() => ({
    visible: !document.querySelector('#homestead')?.hidden,
    plots: document.querySelectorAll('#hsClaimBlock .plot').length,
    title: document.querySelector('#hsTitle')?.textContent,
    screenHidden: document.querySelector('#homestead')?.hidden,
  }));
  if (screen.visible && screen.plots >= 6) pass('browser:claim-ui', JSON.stringify(screen));
  else fail('browser:claim-ui', JSON.stringify(screen));
  await page.screenshot({ path: path.join(ART, 'test-homestead-claim.png') });

  // claim meadow
  await page.evaluate(() => {
    const b = document.querySelector('.plot[data-plot="meadow"]');
    if (b) b.click();
  });
  await new Promise((r) => setTimeout(r, 800));

  const claimed = await page.evaluate(() => {
    const s = Trailstead.summary();
    return { claimed: s.claimed, plot: s.plot?.id, wood: s.inv.wood, skills: s.skills };
  });
  if (claimed.claimed && claimed.plot === 'meadow' && claimed.wood >= 3) pass('browser:claimed', JSON.stringify(claimed));
  else fail('browser:claimed', JSON.stringify(claimed));

  // gather
  await page.evaluate(() => document.querySelector('#hsGather')?.click());
  await new Promise((r) => setTimeout(r, 400));
  const afterGather = await page.evaluate(() => Trailstead.summary().inv);
  if ((afterGather.fiber || 0) + (afterGather.wood || 0) > claimed.wood) pass('browser:gather', JSON.stringify(afterGather));
  else fail('browser:gather', JSON.stringify(afterGather));

  // craft campfire if possible — add resources for test
  const craftRes = await page.evaluate(() => {
    const h = Trailstead.ensure();
    h.inv.wood = 80; h.inv.stone = 40; h.inv.fiber = 80; h.inv.hide = 20; h.inv.resin = 20; h.inv.scrap = 20;
    const a = Trailstead.craft('campfire');
    const b = Trailstead.craft('tent');
    return { a, b, built: Trailstead.summary().built, tier: Trailstead.summary().tier };
  });
  if (craftRes.a?.ok && craftRes.built.includes('campfire')) pass('browser:craft-campfire', craftRes.built.join(','));
  else fail('browser:craft-campfire', JSON.stringify(craftRes));
  if (craftRes.b?.ok && craftRes.tier >= 1) pass('browser:tier-tent', craftRes.tier);
  else fail('browser:tier-tent', JSON.stringify(craftRes));

  await page.screenshot({ path: path.join(ART, 'test-homestead-built.png') });

  // capture hook awards hide
  await page.evaluate(() => {
    Trailstead.onCaptureSuccess('deer');
  });
  const hide = await page.evaluate(() => Trailstead.summary().inv.hide);
  if (hide >= 1) pass('browser:capture-loot', hide);
  else fail('browser:capture-loot', hide);

  await browser.close();
}

const failed = async () => {
  fs.mkdirSync(ART, { recursive: true });
  await staticChecks();
  await browser();
  const bad = results.filter((r) => !r.ok);
  fs.writeFileSync(path.join(ART, 'homestead-test-report.json'), JSON.stringify({ total: results.length, passed: results.length - bad.length, failed: bad.length, results }, null, 2));
  console.log('\nSummary:', results.length - bad.length + '/' + results.length);
  if (bad.length) process.exit(1);
};
failed().catch((e) => { console.error(e); process.exit(1); });
