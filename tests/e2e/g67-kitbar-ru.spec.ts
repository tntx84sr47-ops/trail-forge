import { test, expect, chromium } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { APP, SWIFT, centerOf, tap } from './helpers/touch';

/**
 * G67: RU kitbar — «Поставить» / «Повернуть» / «Цена:».
 * Emulation 956x440 RU. Arms one kit via Build panel taps.
 */
test('G67: RU landmark kitbar Place/Rotate copy', async () => {
  test.setTimeout(300_000);
  mkdirSync('docs/shots/g67', { recursive: true });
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
    setInterval(() => document.querySelectorAll('.q1-scene,.q1-foot').forEach((e) => e.remove()), 150);
  });
  const cdp = await context.newCDPSession(page);
  await page.waitForTimeout(500);
  rec('locale RU', (await page.evaluate(() => document.documentElement.lang)) === 'ru');

  await page.evaluate(() => {
    const t = (window as any).__tf;
    for (const id of ['wood', 'stone', 'plank', 'rope', 'fiber', 'scrap', 'iron', 'brick', 'clay', 'hide']) {
      t.state.inventory.push({ id, qty: 400 });
    }
    t.command({ type: 'openPanel', panel: 'build' });
  });
  await page.waitForTimeout(700);

  const kit = await page.evaluate(() => {
    const el = document.querySelector<HTMLElement>('[data-w1-kit]');
    return el?.dataset.w1Kit ?? null;
  });
  rec('build kits listed', !!kit, kit ?? '');
  if (!kit) {
    writeFileSync('docs/qa/g67-kitbar-ru.json', JSON.stringify({ rows }, null, 2));
    await browser.close();
    expect(false).toBeTruthy();
    return;
  }

  const sel = `[data-w1-kit="${kit}"]`;
  await page.evaluate((s) => document.querySelector(s)?.scrollIntoView({ block: 'center', inline: 'center' }), sel);
  await page.waitForTimeout(200);
  await tap(cdp, await centerOf(page, sel), 70);
  await page.waitForTimeout(400);
  await page.evaluate(() => (document.querySelector('.panel [data-x], .pn-x') as HTMLElement | null)?.click());
  await page.waitForTimeout(700);

  const bar = await page.evaluate(() => {
    const e = document.querySelector('#w1-kitbar') as HTMLElement | null;
    if (!e || e.hidden) return { shown: false, place: '', rot: '', cost: '', name: '' };
    return {
      shown: true,
      place: e.querySelector('[data-w1k="place"]')?.textContent ?? '',
      rot: e.querySelector('[data-w1k="rot"]')?.textContent ?? '',
      cost: e.querySelector('.w1-kitcost')?.textContent ?? '',
      name: e.querySelector('b')?.textContent ?? '',
    };
  });
  rec('kitbar shown', bar.shown);
  rec('Поставить', /Поставить/.test(bar.place), bar.place);
  rec('Повернуть', /Повернуть/.test(bar.rot), bar.rot);
  rec('Цена', /Цена:/.test(bar.cost), bar.cost);
  rec('kit name present', bar.name.trim().length > 0, bar.name);
  await page.screenshot({ path: 'docs/shots/g67/956x440-ru-kitbar.png' });

  writeFileSync(
    'docs/qa/g67-kitbar-ru.json',
    JSON.stringify({ rows, kit, pass: rows.filter((r) => r.status === 'PASS').length, fail: rows.filter((r) => r.status === 'FAIL').length }, null, 2),
  );
  expect(rows.every((r) => r.status === 'PASS')).toBeTruthy();
  await browser.close();
});
