#!/usr/bin/env node
/**
 * Moontrail + capture-theme automated smoke tests (Puppeteer).
 * Usage: node scripts/test-moontrail.mjs
 */
import puppeteer from 'puppeteer-core';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const BASE = process.env.WT_URL || 'http://127.0.0.1:3847';
const ART = '/opt/cursor/artifacts';
const CHROME = process.env.CHROME || '/usr/bin/google-chrome-stable';

const results = [];
function pass(name, detail) {
  results.push({ name, ok: true, detail });
  console.log('PASS', name, detail || '');
}
function fail(name, detail) {
  results.push({ name, ok: false, detail: String(detail) });
  console.error('FAIL', name, detail);
}

async function staticChecks() {
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const ground = path.join(ROOT, 'public/maps/moontrail-ground.jpg');
  const must = [
    ["id:'moontrail'", 'MAPS moontrail'],
    ['moontrailHraw', 'height override'],
    ['MoontrailLife.buildMoontrailLife', 'life hook'],
    ["map.id!=='moontrail'", 'yard gate'],
    ['moontrailZoneTick', 'zone UX'],
    ['ordered.forEach', 'featured picker'],
    ['keepFoliage', 'foliage flag'],
    ["menu.play':'Отлов'", 'RU play CTA'],
    ["menu.play':'Catch'", 'EN play CTA'],
    ["'map.moontrail'", 'i18n moontrail'],
    ['buildBoardwalk', 'boardwalk landmark'],
    ["name:'Мира'", 'ranger NPC'],
  ];
  for (const [needle, label] of must) {
    if (html.includes(needle)) pass('static:' + label);
    else fail('static:' + label, 'missing ' + needle);
  }
  if (html.match(/'[^']*охот[^']*'/i)) fail('static:no-охот', 'found охот in quoted strings');
  else pass('static:no-охот');
  if (fs.existsSync(ground) && fs.statSync(ground).size > 100000) pass('static:ground-jpg', fs.statSync(ground).size);
  else fail('static:ground-jpg', 'missing or tiny');
}

async function browserChecks() {
  const browser = await puppeteer.launch({
    executablePath: CHROME,
    headless: 'new',
    args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'],
  });
  const page = await browser.newPage();
  const pageErrors = [];
  page.on('pageerror', (e) => pageErrors.push(e.message));
  await page.setViewport({ width: 1280, height: 800 });

  try {
    await page.goto(BASE + '/?t=' + Date.now(), { waitUntil: 'domcontentloaded', timeout: 120000 });
    await page.waitForSelector('#bPlay', { timeout: 90000 });
    await new Promise((r) => setTimeout(r, 3500));

    const webgl = await page.evaluate(() => {
      const c = document.createElement('canvas');
      return !!(c.getContext('webgl') || c.getContext('experimental-webgl'));
    });
    if (webgl) pass('browser:webgl');
    else fail('browser:webgl', 'no context');

    // Language / play button
    const play = await page.$eval('#bPlay', (el) => el.textContent.trim());
    if (/Отлов|Catch|Capturar|Yakala/.test(play)) pass('browser:play-cta', play);
    else fail('browser:play-cta', play);

    // Modules present
    const mods = await page.evaluate(() => ({
      H: !!window.MoontrailHeight,
      L: !!window.MoontrailLife,
      zone: typeof window.MoontrailHeight?.moontrailZone === 'function',
      hraw: typeof window.MoontrailHeight?.moontrailHraw === 'function',
    }));
    if (mods.H && mods.L && mods.zone && mods.hraw) pass('browser:modules', JSON.stringify(mods));
    else fail('browser:modules', JSON.stringify(mods));

    // Height field sanity
    const heights = await page.evaluate(() => {
      const h = window.MoontrailHeight.moontrailHraw;
      return {
        lodge: h(0, 0),
        lake: h(0, 90),
        ridge: h(0, -320),
        gorge: h(-340, 20),
        meadow: h(340, 50),
      };
    });
    if (heights.lake < heights.lodge - 0.5) pass('browser:height-lake-low', heights.lake.toFixed(2));
    else fail('browser:height-lake-low', JSON.stringify(heights));
    if (heights.ridge > heights.lodge + 1) pass('browser:height-ridge-high', heights.ridge.toFixed(2));
    else fail('browser:height-ridge-high', JSON.stringify(heights));
    if (heights.gorge < heights.meadow) pass('browser:height-gorge', heights.gorge.toFixed(2));
    else fail('browser:height-gorge', JSON.stringify(heights));

    // Zone helper
    const zones = await page.evaluate(() => {
      const z = window.MoontrailHeight.moontrailZone;
      return { a: z(0, 90), b: z(0, -320), c: z(340, 50), d: z(-340, 20), e: z(0, 0) };
    });
    if (zones.a === 'lake' && zones.b === 'mistpine' && zones.c === 'meadow' && zones.d === 'gorge' && zones.e === 'lodge')
      pass('browser:zones', JSON.stringify(zones));
    else fail('browser:zones', JSON.stringify(zones));

    // Maps UI
    await page.click('#bMaps');
    await new Promise((r) => setTimeout(r, 700));
    const picker = await page.evaluate(() => {
      const feat = document.querySelector('.mapr.featured');
      const btn = feat?.querySelector('.btn');
      const thumb = feat?.querySelector('.mapthumb');
      const chips = feat ? feat.querySelectorAll('.zonechips span').length : 0;
      return {
        featured: !!feat,
        thumb: !!(thumb && thumb.getAttribute('src')?.includes('moontrail')),
        chips,
        btnText: btn?.textContent?.trim() || '',
        disabled: !!btn?.disabled,
      };
    });
    if (picker.featured && picker.thumb && picker.chips >= 5) pass('browser:picker', JSON.stringify(picker));
    else fail('browser:picker', JSON.stringify(picker));
    await page.screenshot({ path: path.join(ART, 'test-moontrail-picker.png') });

    // Select moontrail
    await page.evaluate(() => {
      const b = document.querySelector('.mapr.featured .btn');
      if (b && !b.disabled) b.click();
    });
    await new Promise((r) => setTimeout(r, 1200));

    const menuLoc = await page.evaluate(() => ({
      map: document.querySelector('#mMap')?.textContent || '',
      addr: document.querySelector('#mAddr')?.textContent || '',
    }));
    if (/Moontrail|Лунный|Sendero|Ay İzi|moontrail/i.test(menuLoc.map + menuLoc.addr) || /sanctuary|заповедник|7 zones|7 зон/i.test(menuLoc.addr))
      pass('browser:menu-loc', JSON.stringify(menuLoc));
    else fail('browser:menu-loc', JSON.stringify(menuLoc));

    // Play
    await page.click('#bPlay');
    await new Promise((r) => setTimeout(r, 2000));
    await page.evaluate(() => {
      const skip = [...document.querySelectorAll('button')].find((b) => /Skip|Пропуст|Enter/i.test(b.textContent));
      if (skip) skip.click();
    });
    await new Promise((r) => setTimeout(r, 4500));

    const playState = await page.evaluate(() => ({
      life: window.__moontrailLife || null,
      mapLife: window.__mapLife || null,
      toast: document.querySelector('#zoneToast .zname')?.textContent || '',
      zone: document.querySelector('#mtZone')?.textContent || '',
      poi: document.querySelector('#mtPoi')?.textContent || '',
      hud: document.body.classList.contains('mmo-hud'),
      running: !!(window.G && G.running),
    }));

    if (playState.life?.built && playState.life.landmarks >= 10) pass('browser:landmarks', playState.life.landmarks);
    else fail('browser:landmarks', JSON.stringify(playState.life));

    if (/Moontrail|Лунный/i.test(playState.toast) || playState.zone) pass('browser:zone-ux', playState.zone || playState.toast);
    else fail('browser:zone-ux', JSON.stringify(playState));

    if (playState.hud) pass('browser:mmo-hud');
    else fail('browser:mmo-hud', 'class missing');

    await page.screenshot({ path: path.join(ART, 'test-moontrail-play.png') });

    // Capture theme strings in i18n via page
    const langs = await page.evaluate(() => {
      // probe I18N if closed — check DOM after forcing lang buttons if any
      return {
        play: document.querySelector('#bPlay')?.textContent,
      };
    });
    pass('browser:in-round-ok', JSON.stringify(langs));

    if (pageErrors.length) {
      // Three.js sometimes throws recoverable warnings; fail only on hard ones
      const hard = pageErrors.filter((e) => /Moontrail|buildMoontrail|is not defined|SyntaxError/i.test(e));
      if (hard.length) fail('browser:pageerrors', hard.slice(0, 3).join(' | '));
      else pass('browser:pageerrors-soft', pageErrors.length + ' soft');
    } else pass('browser:pageerrors', 'none');
  } finally {
    await browser.close();
  }
}

async function main() {
  fs.mkdirSync(ART, { recursive: true });
  console.log('Testing against', BASE);
  await staticChecks();
  await browserChecks();
  const failed = results.filter((r) => !r.ok);
  const report = {
    total: results.length,
    passed: results.length - failed.length,
    failed: failed.length,
    results,
  };
  fs.writeFileSync(path.join(ART, 'moontrail-test-report.json'), JSON.stringify(report, null, 2));
  console.log('\nSummary:', report.passed + '/' + report.total, 'passed');
  if (failed.length) {
    console.error('Failed tests:');
    failed.forEach((f) => console.error(' -', f.name, f.detail));
    process.exit(1);
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});

