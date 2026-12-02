import { test, expect, chromium } from '@playwright/test';
import path from 'node:path';
import { APP, SWIFT, centerOf, launch, tap } from './helpers/touch';

type Tf = {
  command: (c: unknown) => void;
  state: Record<string, any>;
  goCamp: () => void;
  sceneInfo: () => Record<string, any>;
};
declare global {
  interface Window {
    __tf: Tf;
  }
}

const PORT = { width: 390, height: 844 };
const shot = (name: string) => path.resolve(`docs/shots/R9-${name}.png`);

test('R9.1: loading picture is shown first, then fades away; title/menu use painted backgrounds', async () => {
  test.setTimeout(180_000);
  const browser = await chromium.launch({ headless: true, args: SWIFT });
  const ctx = await browser.newContext({ viewport: PORT, hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  await page.addInitScript(() => {
    (window as unknown as { __tfHoldBoot: boolean }).__tfHoldBoot = true;
    const st = document.createElement('style');
    st.textContent = '#rotateGate{display:none !important}';
    document.addEventListener('DOMContentLoaded', () => document.head.append(st));
  });
  await page.goto(APP + '?gpu=1', { waitUntil: 'commit' });
  await page.waitForSelector('#boot', { timeout: 20_000 });
  const bg = await page.evaluate(() => getComputedStyle(document.getElementById('boot')!).backgroundImage);
  expect(bg).toMatch(/assets\/screens\/loading_(lake_sunset|camp_night|forest_dawn)\.jpg/);
  await page.waitForTimeout(300);
  await page.screenshot({ path: shot('loading-port') });
  await page.evaluate(() => ((window as unknown as { __tfHoldBoot: boolean }).__tfHoldBoot = false));
  await page.waitForFunction(() => !document.getElementById('boot'), null, { timeout: 120_000 });

  await page.waitForFunction(() => !!(window as unknown as { __tf?: { goCamp?: unknown } }).__tf?.goCamp, null, { timeout: 60_000 });
  const cdp = await ctx.newCDPSession(page);
  await page.evaluate(() => {
    document.getElementById('hud')?.classList.remove('portrait-blocked');
    window.__tf.goCamp();
  });
  const menuBtn = await centerOf(page, '[data-act="menu"]');
  await tap(cdp, menuBtn);
  await page.waitForSelector('.menu.paused', { timeout: 30_000 });
  const paused = await page.evaluate(() => getComputedStyle(document.querySelector('.menu')!).backgroundImage);
  expect(paused).toContain('menu_background.jpg');
  await page.waitForTimeout(800);
  await page.screenshot({ path: shot('menu-port') });

  await page.evaluate(() => window.__tf.command({ type: 'openPanel', panel: 'menu' }));
  await page.waitForSelector('.menu.title', { timeout: 30_000 });
  const title = await page.evaluate(() => getComputedStyle(document.querySelector('.menu')!).backgroundImage);
  expect(title).toContain('title_background.jpg');
  await page.waitForTimeout(800);
  await page.screenshot({ path: shot('title-port') });
  await page.setViewportSize({ width: 844, height: 390 });
  await page.waitForTimeout(800);
  await page.screenshot({ path: shot('title-land') });
  await page.evaluate(() => window.__tf.command({ type: 'openPanel', panel: 'pause' }));
  await page.waitForSelector('.menu.paused', { timeout: 30_000 });
  await page.waitForTimeout(800);
  await page.screenshot({ path: shot('menu-land') });
  await browser.close();
});

test('R9.2: painted sky blends by time of day and weather (GPU path, 390x844)', async () => {
  test.setTimeout(300_000);
  const { browser, page } = await launch(PORT, '?gpu=1');
  await page.evaluate(() => {
    window.__tf.command({ type: 'setQuality', q: 'high' });
    for (const id of ['hud', 'tutorial', 'tfThought']) {
      const el = document.getElementById(id);
      if (el) el.style.display = 'none';
    }
    window.__tf.goCamp();
    window.__tf.state.weather = 'clear';
  });
  const cases: [string, number, string, number][] = [
    ['sky-noon', 0.45, 'clear', -0.5],
    ['sky-sunset', 0.72, 'clear', -0.5],
    ['sky-dawn', 0.28, 'clear', -0.5],
    ['sky-night', 0.97, 'clear', -0.5],
    ['sky-storm', 0.45, 'storm', -0.5],
  ];
  for (const [name, tod, weather, pitch] of cases) {
    await page.evaluate(
      ([t, w, p]) => {
        window.__tf.command({ type: 'setQuality', q: 'high' });
        window.__tf.state.timeOfDay = t;
        window.__tf.state.weather = w;
        window.__tf.command({ type: 'look', yaw: 3.1, pitch: p });
      },
      [tod, weather, pitch] as [number, string, number],
    );
    await page.waitForTimeout(weather === 'storm' ? 9000 : 5000);
    const info = await page.evaluate(() => window.__tf.sceneInfo());
    expect(info.skyPanorama, `${name}: painted sky active`).toBe(true);
    await page.screenshot({ path: shot(name + '-port') });
  }
  await browser.close();
});
