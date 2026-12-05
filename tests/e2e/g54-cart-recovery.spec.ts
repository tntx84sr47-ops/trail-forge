import { test, expect } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { centerOf, launch, tap } from './helpers/touch';

/**
 * G54: cart Sell button shows recovery minutes after saturation (GROK:traderMeter).
 * Emulation 956x440 EN.
 */
test('G54: cart Sell shows recovery min after sales', async () => {
  test.setTimeout(300_000);
  mkdirSync('docs/shots/g54', { recursive: true });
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
    writeFileSync('docs/qa/g54-cart-recovery.json', JSON.stringify({ rows }, null, 2));
    await browser.close();
    expect(false).toBeTruthy();
    return;
  }

  await page.waitForSelector('#panel [data-st="stone"]', { timeout: 30_000 });
  const fresh = await page.evaluate(() => {
    const b = document.querySelector('#panel [data-st="stone"]') as HTMLElement;
    return { text: b?.innerText ?? '', mul: b?.dataset.mul ?? '', rec: b?.dataset.rec ?? '' };
  });
  rec('fresh Sell is % only', Number(fresh.mul) >= 95 && !fresh.rec && !/min/i.test(fresh.text), JSON.stringify(fresh));
  await page.screenshot({ path: 'docs/shots/g54/956x440-en-cart-fresh.png' });

  for (let i = 0; i < 4; i++) {
    await page.evaluate((s) => document.querySelector(s)?.scrollIntoView({ block: 'center' }), '#panel [data-st="stone"]');
    await tap(cdp, await centerOf(page, '#panel [data-st="stone"]'), 70);
    await page.waitForTimeout(350);
  }
  await page.waitForTimeout(400);
  const sat = await page.evaluate(() => {
    const b = document.querySelector('#panel [data-st="stone"]') as HTMLElement;
    return { text: b?.innerText ?? '', mul: b?.dataset.mul ?? '', rec: b?.dataset.rec ?? '' };
  });
  rec(
    'Sell shows recovery after saturation',
    Number(sat.mul) < Number(fresh.mul) && Number(sat.rec) >= 1 && /min/i.test(sat.text),
    JSON.stringify({ fresh, sat }),
  );
  await page.screenshot({ path: 'docs/shots/g54/956x440-en-cart-recovery.png' });

  writeFileSync(
    'docs/qa/g54-cart-recovery.json',
    JSON.stringify({ rows, pass: rows.filter((r) => r.status === 'PASS').length, fail: rows.filter((r) => r.status === 'FAIL').length }, null, 2),
  );
  expect(rows.every((r) => r.status === 'PASS')).toBeTruthy();
  await browser.close();
});
