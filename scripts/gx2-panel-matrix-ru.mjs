#!/usr/bin/env node
/**
 * GX2: RU locale panel matrix at 956x440 — close stays in viewport + RU chrome strings.
 * Requires Vite at http://127.0.0.1:3847/
 */
import { chromium } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';

mkdirSync('/opt/cursor/artifacts', { recursive: true });

const PANELS = ['inventory', 'craft', 'pause', 'journal', 'skills', 'controls', 'chat', 'together'];
const base = 'http://127.0.0.1:3847/';

const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 956, height: 440 } });
await page.addInitScript(() => {
  try {
    localStorage.setItem('tf.locale', 'ru');
  } catch {
    /* ignore */
  }
});
await page.goto(base, { waitUntil: 'domcontentloaded', timeout: 60000 });
await page.waitForTimeout(3500);

await page.evaluate(() => {
  const skip = [...document.querySelectorAll('button')].find((b) => /пропуст|skip/i.test(b.textContent || ''));
  skip?.click();
});
await page.waitForTimeout(500);

const lang = await page.evaluate(() => ({
  html: document.documentElement.lang,
  stored: localStorage.getItem('tf.locale'),
  langBtn: document.querySelector('[data-act="lang"]')?.textContent?.trim() || null,
}));

const results = [];
for (const panel of PANELS) {
  await page.evaluate((p) => {
    const tf = window.__tf;
    if (!tf?.command) throw new Error('__tf.command missing');
    tf.command({ type: 'openPanel', panel: p });
  }, panel);
  await page.waitForTimeout(700);
  const info = await page.evaluate((p) => {
    const hud = document.getElementById('hud');
    const menu = document.getElementById('menu');
    const panelEl = document.getElementById('panel');
    const isMenu = p === 'pause' || p === 'menu';
    const host = isMenu ? menu : panelEl;
    const close =
      host?.querySelector(
        '.pn-x, .dlg-x, .cm-close, [data-x], [data-m="resume"], [aria-label*="Close"], [aria-label*="закры"], [aria-label*="Resume"], [aria-label*="Продол"]',
      ) || null;
    const title =
      host?.querySelector('h1, h3, .pn-head h3, .cs-head h3')?.textContent?.trim() ||
      host?.querySelector('[aria-label]')?.getAttribute('aria-label') ||
      '';
    const cr = close?.getBoundingClientRect();
    const inView = (r) =>
      !!r &&
      r.width > 0 &&
      r.height > 0 &&
      r.top >= -1 &&
      r.bottom <= innerHeight + 1 &&
      r.left >= -1 &&
      r.right <= innerWidth + 1;
    const bodyText = (host?.innerText || '').slice(0, 400);
    const hasCyrillic = /[А-Яа-яЁё]/.test(bodyText + title);
    return {
      panelOpen: isMenu ? !menu?.hidden : hud?.classList.contains('panel-open') ?? false,
      hasHost: !!host && !host.hidden,
      closeInView: inView(cr),
      title,
      hasCyrillic,
      closeBox: cr
        ? { t: Math.round(cr.top), b: Math.round(cr.bottom), l: Math.round(cr.left), r: Math.round(cr.right) }
        : null,
    };
  }, panel);
  await page.screenshot({ path: `/opt/cursor/artifacts/gx2-ru-${panel}.png` });
  await page.evaluate(() => window.__tf?.command({ type: 'openPanel', panel: null }));
  await page.waitForTimeout(200);
  const pass = info.panelOpen && info.hasHost && info.closeInView && info.hasCyrillic;
  results.push({ panel, pass, ...info });
}

const out = { lang, results };
writeFileSync('/opt/cursor/artifacts/gx2-panel-matrix-ru.json', JSON.stringify(out, null, 2));
console.log(JSON.stringify(out, null, 2));
await browser.close();

const failed = results.filter((r) => !r.pass);
const localeOk = lang.stored === 'ru' || lang.langBtn === 'RU' || lang.html === 'ru';
if (!localeOk || failed.length) {
  console.error('FAIL locale=', localeOk, 'panels=', failed.map((f) => f.panel).join(','));
  process.exit(2);
}
console.log('PASS', results.length);
