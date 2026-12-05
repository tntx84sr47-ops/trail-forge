import { test, expect, chromium } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { APP, SWIFT, centerOf, tap } from './helpers/touch';

/**
 * G73: RU explorer garden + fireflies — «Семечко»/«Полить»/«Светлячок»/«Удержите выход».
 * Emulation 956x440 RU.
 */
test('G73: RU explorer garden and fireflies labels', async () => {
  test.setTimeout(300_000);
  mkdirSync('docs/shots/g73', { recursive: true });
  mkdirSync('docs/qa', { recursive: true });
  const rows: { check: string; status: string; note?: string }[] = [];
  const rec = (check: string, ok: boolean, note?: string) => {
    rows.push({ check, status: ok ? 'PASS' : 'FAIL', note });
    console.log(`${ok ? 'PASS' : 'FAIL'} ${check}${note ? ' :: ' + note : ''}`);
  };

  const browser = await chromium.launch({ headless: true, args: SWIFT });
  const context = await browser.newContext({ viewport: { width: 956, height: 440 }, hasTouch: true, isMobile: true });
  await context.addInitScript(() => {
    try {
      localStorage.setItem('tf.locale', 'ru');
    } catch {
      /* ignore */
    }
  });
  const page = await context.newPage();
  await page.goto(APP + '?gpu=1', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!(window as any).__tf?.goCamp, null, { timeout: 90_000 });
  await page.waitForTimeout(1200);
  await page.evaluate(() => {
    const gate = document.getElementById('rotateGate');
    if (gate) (gate as HTMLElement).hidden = true;
    document.getElementById('hud')?.classList.remove('portrait-blocked');
    const tf = (window as any).__tf;
    tf.command({ type: 'setQuality', q: 'low' });
    tf.goCamp();
    document.getElementById('tutSkip')?.click();
    const st = tf.state;
    if (st.quests?.scenes) st.quests.scenes.length = 0;
    if (st.story) st.story.card = null;
  });
  const cdp = await context.newCDPSession(page);
  await page.waitForTimeout(400);
  rec('locale RU', (await page.evaluate(() => document.documentElement.lang)) === 'ru');

  await page.evaluate(() => (window as any).__tf.command({ type: 'openPanel', panel: 'minigames' }));
  await page.waitForSelector('#g6-explorer', { timeout: 15_000 });

  // Garden
  await tap(cdp, await centerOf(page, '#g6-explorer [data-g6x="garden"]'), 80);
  await page.waitForTimeout(500);
  const garden = await page.evaluate(() => {
    const seed = !!document.querySelector('section button[aria-label="Семечко"]');
    const exit = !!document.querySelector('section button[aria-label="Удержите выход"]');
    return { seed, exit };
  });
  rec('Семечко', garden.seed);
  rec('exit on garden', garden.exit);
  await page.screenshot({ path: 'docs/shots/g73/956x440-ru-garden-seed.png' });

  await tap(cdp, await centerOf(page, 'section button[aria-label="Семечко"]'), 70);
  await page.waitForTimeout(400);
  const water = await page.evaluate(() => !!document.querySelector('section button[aria-label="Полить"]'));
  rec('Полить', water);
  if (water) {
    await tap(cdp, await centerOf(page, 'section button[aria-label="Полить"]'), 70);
    await page.waitForTimeout(400);
    const again = await page.evaluate(() => !!document.querySelector('section button[aria-label="Ещё раз"]'));
    rec('Ещё раз', again);
    await page.screenshot({ path: 'docs/shots/g73/956x440-ru-garden-grown.png' });
  }

  // Hold exit
  await tap(cdp, await centerOf(page, 'section button[aria-label="Удержите выход"]'), 1200);
  await page.waitForTimeout(400);

  // Fireflies
  await page.evaluate(() => (window as any).__tf.command({ type: 'openPanel', panel: 'minigames' }));
  await page.waitForTimeout(400);
  await tap(cdp, await centerOf(page, '#g6-explorer [data-g6x="fireflies"]'), 80);
  await page.waitForTimeout(500);
  const flies = await page.evaluate(() => {
    const n = document.querySelectorAll('section button[aria-label="Светлячок"]').length;
    const exit = !!document.querySelector('section button[aria-label="Удержите выход"]');
    return { n, exit };
  });
  rec('Светлячок x3', flies.n >= 3, String(flies.n));
  rec('exit on fireflies', flies.exit);
  await page.screenshot({ path: 'docs/shots/g73/956x440-ru-fireflies.png' });

  writeFileSync(
    'docs/qa/g73-explorer-garden-ru.json',
    JSON.stringify({ rows, pass: rows.filter((r) => r.status === 'PASS').length, fail: rows.filter((r) => r.status === 'FAIL').length }, null, 2),
  );
  expect(rows.every((r) => r.status === 'PASS')).toBeTruthy();
  await browser.close();
});
