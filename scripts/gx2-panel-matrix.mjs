#!/usr/bin/env node
/**
 * GX2: open core PanelIds at 956x440 and assert close/resume stays in viewport.
 * Requires Vite at http://127.0.0.1:3847/
 */
import { chromium } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';

mkdirSync('/opt/cursor/artifacts', { recursive: true });

const PANELS = ['inventory', 'craft', 'pause', 'journal', 'skills', 'controls', 'chat', 'together'];
const VIEWPORTS = [
  { name: '956x440', width: 956, height: 440 },
  { name: '844x390', width: 844, height: 390 },
  { name: '390x844', width: 390, height: 844 },
];
const base = 'http://127.0.0.1:3847/';

const browser = await chromium.launch({ headless: true });
const results = [];

for (const vp of VIEWPORTS) {
  const page = await browser.newPage({ viewport: { width: vp.width, height: vp.height } });
  await page.goto(base, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(3000);
  await page.evaluate(() => {
    const skip = [...document.querySelectorAll('button')].find((b) => /skip/i.test(b.textContent || ''));
    skip?.click();
  });
  await page.waitForTimeout(400);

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
      const cr = close?.getBoundingClientRect();
      const pr = host?.getBoundingClientRect();
      const inView = (r) =>
        !!r &&
        r.width > 0 &&
        r.height > 0 &&
        r.top >= -1 &&
        r.bottom <= innerHeight + 1 &&
        r.left >= -1 &&
        r.right <= innerWidth + 1;
      return {
        panelOpen: isMenu ? !menu?.hidden : hud?.classList.contains('panel-open') ?? false,
        hasHost: !!host && !host.hidden && (isMenu ? host.childElementCount > 0 : panelEl?.childElementCount > 0),
        closeInView: inView(cr),
        hostInView: !!pr && pr.width > 0 && pr.top < innerHeight && pr.bottom > 0,
        closeBox: cr
          ? { t: Math.round(cr.top), b: Math.round(cr.bottom), l: Math.round(cr.left), r: Math.round(cr.right) }
          : null,
      };
    }, panel);
    await page.screenshot({ path: `/opt/cursor/artifacts/gx2-${vp.name}-${panel}.png` });
    await page.evaluate(() => window.__tf?.command({ type: 'openPanel', panel: null }));
    await page.waitForTimeout(200);
    const pass = info.panelOpen && info.hasHost && info.closeInView && info.hostInView;
    results.push({ viewport: vp.name, panel, pass, ...info });
  }
  await page.close();
}

writeFileSync('/opt/cursor/artifacts/gx2-panel-matrix.json', JSON.stringify(results, null, 2));
console.log(JSON.stringify(results, null, 2));
await browser.close();
const failed = results.filter((r) => !r.pass);
if (failed.length) {
  console.error(
    'FAIL',
    failed.map((f) => `${f.viewport}/${f.panel}`).join(', '),
  );
  process.exit(2);
}
console.log('PASS', results.length);
