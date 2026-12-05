import { test, expect } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { launch, tap, centerOf } from './helpers/touch';

/**
 * G120: board freight quote shows suggested time (~N min) from frQuote.dur,
 * and a "Take onto cart" button when the family cart is next to the hauler (E11b).
 * World v2, 956x440 touch — browser evidence.
 */
test('G120: freight quote shows ~min and Take onto cart', async () => {
  test.setTimeout(300_000);
  mkdirSync('docs/shots/g120', { recursive: true });
  mkdirSync('docs/qa', { recursive: true });
  const rows: { check: string; status: string; note?: string }[] = [];
  const rec = (check: string, ok: boolean, note?: string) => {
    rows.push({ check, status: ok ? 'PASS' : 'FAIL', note });
    console.log(`${ok ? 'PASS' : 'FAIL'} ${check}${note ? ' :: ' + note : ''}`);
  };

  const { browser, page, cdp, context } = await launch({ width: 956, height: 440 }, '?world=2');
  await context.addInitScript(() => {
    try {
      localStorage.setItem('tf.locale', 'ru');
    } catch {
      /* ignore */
    }
  });
  await page.evaluate(() => {
    try {
      localStorage.setItem('tf.locale', 'ru');
      (window as any).__tf?.command?.({ type: 'setLocale', locale: 'ru' });
    } catch {
      /* ignore */
    }
    document.documentElement.lang = 'ru';
  });

  const prep = await page.evaluate(() => {
    const tf = (window as any).__tf;
    const st = tf.state;
    if (st.quests?.scenes) st.quests.scenes.length = 0;
    if (st.story) st.story.card = null;
    document.getElementById('tutSkip')?.click();
    const v = st.villages[0];
    st.player.position.x = v.center.x;
    st.player.position.z = v.center.z;
    st.player.position.y = tf.game.heightAt(v.center.x, v.center.z) + 1;
    st.coins = 500;
    const row = st.inventory.find((x: any) => x.id === 'wood' && x.uid === undefined);
    if (row) row.qty = 80;
    else st.inventory.push({ id: 'wood', qty: 80 });
    st.cart = {
      id: 'cart-g120',
      x: v.center.x + 1,
      y: st.player.position.y,
      z: v.center.z + 1,
      yaw: 0,
      hitchedHorseId: null,
      cargo: {},
    };
    return { worldV: st.worldV, v: v.id };
  });
  rec('world v2', prep.worldV === 2, JSON.stringify(prep));
  await page.waitForTimeout(600);

  await page.waitForSelector('#tf-board-chip', { state: 'visible', timeout: 30_000 });
  await tap(cdp, await centerOf(page, '#tf-board-chip'), 80);
  await page.waitForTimeout(400);
  await page.locator('#tf-board [data-bt="freight"]').click();
  await page.waitForTimeout(300);
  const dest = page.locator('#tf-board [data-fr="dest"]').first();
  if (await dest.count()) await dest.click();
  await page.waitForTimeout(300);

  const quote = (await page.locator('#tf-board [data-fr-quote]').textContent()) ?? '';
  rec('quote has road metres', /(?:road|дорога)\s+\d+/.test(quote), quote);
  rec('quote has ~min time', /~\d+\s*(?:min|мин)/i.test(quote), quote);

  const seeded = await page.evaluate(() => {
    const tf = (window as any).__tf;
    const st = tf.state;
    const from = st.villages[0].id;
    const destId = st.villages[1]?.id;
    if (!destId) return { ok: false };
    const mk = st.market;
    if (!mk) return { ok: false, reason: 'no market' };
    mk.fr = mk.fr || { seq: 0, jobs: [] };
    mk.fr.seq = (mk.fr.seq || 0) + 1;
    const id = `F${mk.fr.seq}`;
    mk.fr.jobs.push({
      id,
      by: 'npc-hauler',
      from,
      dest: destId,
      item: 'wood',
      qty: 10,
      pay: 5,
      col: 0,
      esc: 5,
      goods: 10,
      t: st.simTime,
      exp: st.simTime + 3600,
      dur: 1200,
    });
    return { ok: true, id, from, dest: destId };
  });
  rec('seeded offer', !!seeded.ok, JSON.stringify(seeded));

  await page.locator('#tf-board [data-fr="x"]').click();
  await page.waitForTimeout(250);
  await page.waitForSelector('#tf-board-chip', { state: 'visible', timeout: 10_000 });
  await tap(cdp, await centerOf(page, '#tf-board-chip'), 80);
  await page.waitForTimeout(400);
  await page.locator('#tf-board [data-bt="freight"]').click();
  await page.waitForTimeout(400);

  const cartBtn = page.locator('#tf-board [data-fr="takeCart"]');
  const takeBtn = page.locator('#tf-board [data-fr="take"]');
  const hasCart = (await cartBtn.count()) > 0;
  const hasTake = (await takeBtn.count()) > 0;
  rec('Take button', hasTake);
  rec('Take onto cart button', hasCart, await page.locator('#tf-board').innerText().catch(() => ''));

  if (hasCart) {
    await cartBtn.first().click();
    await page.waitForTimeout(500);
    const onCart = await page.evaluate(() => (window as any).__tf.state.cart?.cargo?.wood ?? 0);
    rec('wood on cart after take', onCart >= 10, String(onCart));
  }

  await page.screenshot({ path: 'docs/shots/g120/956x440-ru-freight-dur-cart.png' });
  writeFileSync('docs/qa/g120-freight-dur-cart.json', JSON.stringify({ rows, quote, seeded }, null, 2));
  await browser.close();
  const failed = rows.filter((r) => r.status === 'FAIL');
  expect(failed, failed.map((f) => f.check).join(', ')).toHaveLength(0);
});
