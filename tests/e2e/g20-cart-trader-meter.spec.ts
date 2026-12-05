import { test, expect } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { centerOf, launch, tap } from './helpers/touch';

/**
 * G20: cart Sell row shows traderPriceMul % near a trader; after a big sale the % drops.
 * Emulation 956x440 EN. Real CDP taps on cart Sell.
 */
test('G20: cart Sell label shows trader price % and drops after sale', async () => {
  test.setTimeout(300_000);
  mkdirSync('docs/shots/g20', { recursive: true });
  mkdirSync('docs/qa', { recursive: true });
  const rows: { check: string; status: string; note?: string }[] = [];
  const rec = (check: string, ok: boolean, note?: string) => {
    rows.push({ check, status: ok ? 'PASS' : 'FAIL', note });
    console.log(`${ok ? 'PASS' : 'FAIL'} ${check}${note ? ' :: ' + note : ''}`);
  };

  const { browser, page, cdp } = await launch({ width: 956, height: 440 });
  await page.evaluate(() => {
    document.getElementById('tutSkip')?.click();
    const st = (window as any).__tf.state;
    if (st.quests?.scenes) st.quests.scenes.length = 0;
    if (st.story) st.story.card = null;
  });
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
    st.inventory = [{ id: 'stone', qty: 80 }, { id: 'wood', qty: 5 }];
    st.coins = 20;
    tf.command({ type: 'openPanel', panel: 'cart' });
    return { tid: t.id };
  });
  rec('trader + cart near player', !!setup);
  if (!setup) {
    writeFileSync('docs/qa/g20-cart-trader-meter.json', JSON.stringify({ rows }, null, 2));
    await browser.close();
    expect(false).toBeTruthy();
    return;
  }

  await page.waitForSelector('#panel [data-st="stone"]', { timeout: 30_000 });
  const label0 = await page.locator('#panel [data-st="stone"]').innerText();
  const mul0 = await page.locator('#panel [data-st="stone"]').getAttribute('data-mul');
  rec('Sell shows price %', /\d+%/.test(label0) && Number(mul0) >= 95, JSON.stringify({ label0, mul0 }));
  await page.screenshot({ path: 'docs/shots/g20/956x440-en-cart-sell-fresh.png' });

  // Sell several batches of 10 via real taps so saturation rises
  for (let i = 0; i < 4; i++) {
    await page.evaluate((s) => document.querySelector(s)?.scrollIntoView({ block: 'center' }), '#panel [data-st="stone"]');
    await tap(cdp, await centerOf(page, '#panel [data-st="stone"]'), 70);
    await page.waitForTimeout(350);
  }
  await page.waitForTimeout(400);
  const label1 = await page.locator('#panel [data-st="stone"]').innerText();
  const mul1 = Number(await page.locator('#panel [data-st="stone"]').getAttribute('data-mul'));
  rec('Sell % drops after sales', mul1 < Number(mul0) && /\d+%/.test(label1), JSON.stringify({ label1, mul1, mul0 }));
  await page.screenshot({ path: 'docs/shots/g20/956x440-en-cart-sell-saturated.png' });

  writeFileSync(
    'docs/qa/g20-cart-trader-meter.json',
    JSON.stringify({ rows, pass: rows.filter((r) => r.status === 'PASS').length, fail: rows.filter((r) => r.status === 'FAIL').length }, null, 2),
  );
  expect(rows.every((r) => r.status === 'PASS')).toBeTruthy();
  await browser.close();
});
