import { test, expect, chromium } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { APP, SWIFT, centerOf, tap } from './helpers/touch';

/**
 * G26: cart Sell · % in RU locale near a trader (same GROK:traderMeter as G20).
 * Emulation 956x440 RU. Real CDP taps.
 */
test('G26: RU cart Sell shows trader price %', async () => {
  test.setTimeout(300_000);
  mkdirSync('docs/shots/g26', { recursive: true });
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

  const setup = await page.evaluate(() => {
    const tf = (window as any).__tf;
    const st = tf.state;
    const t = st.npcs.find((x: any) => x.role === 'trader');
    if (!t) return null;
    st.player.position.x = t.x + 1;
    st.player.position.z = t.z;
    st.player.position.y = tf.game.heightAt(t.x + 1, t.z) + 1;
    const p = st.player.position;
    st.cart = { id: 'c1', x: p.x + 2, y: tf.game.heightAt(p.x + 2, p.z), z: p.z, yaw: 0, hitchedHorseId: null };
    st.inventory = [{ id: 'stone', qty: 40 }, { id: 'wood', qty: 5 }];
    st.coins = 20;
    tf.command({ type: 'openPanel', panel: 'cart' });
    return { tid: t.id, lang: document.documentElement.lang, ls: localStorage.getItem('tf.locale') };
  });
  rec('trader + cart near player (RU)', !!setup && (setup.lang === 'ru' || setup.ls === 'ru'), JSON.stringify(setup));
  if (!setup) {
    writeFileSync('docs/qa/g26-cart-trader-meter-ru.json', JSON.stringify({ rows }, null, 2));
    await browser.close();
    expect(false).toBeTruthy();
    return;
  }

  await page.waitForSelector('#panel [data-st="stone"]', { timeout: 30_000 });
  const label0 = await page.locator('#panel [data-st="stone"]').innerText();
  const mul0 = Number(await page.locator('#panel [data-st="stone"]').getAttribute('data-mul'));
  // RU cart.sell from i18n (Cyrillic) + · N%
  rec('RU Sell label has Cyrillic + %', /[А-Яа-яЁё]/.test(label0) && /\d+%/.test(label0) && mul0 >= 95, JSON.stringify({ label0, mul0 }));
  await page.screenshot({ path: 'docs/shots/g26/956x440-ru-cart-sell-fresh.png' });

  for (let i = 0; i < 3; i++) {
    await page.evaluate((s) => document.querySelector(s)?.scrollIntoView({ block: 'center' }), '#panel [data-st="stone"]');
    await tap(cdp, await centerOf(page, '#panel [data-st="stone"]'), 70);
    await page.waitForTimeout(350);
  }
  const label1 = await page.locator('#panel [data-st="stone"]').innerText();
  const mul1 = Number(await page.locator('#panel [data-st="stone"]').getAttribute('data-mul'));
  rec('RU Sell % drops after sales', mul1 < mul0 && /\d+%/.test(label1), JSON.stringify({ label1, mul1, mul0 }));
  await page.screenshot({ path: 'docs/shots/g26/956x440-ru-cart-sell-saturated.png' });

  writeFileSync(
    'docs/qa/g26-cart-trader-meter-ru.json',
    JSON.stringify({ rows, pass: rows.filter((r) => r.status === 'PASS').length, fail: rows.filter((r) => r.status === 'FAIL').length }, null, 2),
  );
  expect(rows.every((r) => r.status === 'PASS')).toBeTruthy();
  await browser.close();
});
