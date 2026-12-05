import { test, expect } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { centerOf, launch, tap } from './helpers/touch';

/**
 * G14 deliver path: poster is not the active player (order.by rewritten to a second member id),
 * so the board shows Deliver; real CDP tap delivers wood, pays coins, fills the poster's box.
 * Rules for two real members are covered by items-e10 RoomSim; this proves the panel wiring.
 * Emulation 956x440 EN.
 */
test('G14: deliver open work order via real taps', async () => {
  test.setTimeout(300_000);
  mkdirSync('docs/shots/g14', { recursive: true });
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
    const v = st.villages[0];
    st.player.position.x = v.center.x;
    st.player.position.z = v.center.z;
    st.player.position.y = tf.game.heightAt(v.center.x, v.center.z) + 1;
    st.coins = 200;
    st.inventory = [{ id: 'wood', qty: 30 }, { id: 'plank', qty: 5 }];
    // Escrow post as self, then reattribute to another member so we can deliver.
    tf.command({ type: 'woPost', villageId: v.id, item: 'wood', qty: 10, pay: 4, txId: 'g14d-post' });
    const o = st.market?.wo?.orders?.[0];
    if (o) o.by = 'poster-adult';
    const wood = st.inventory.filter((r: any) => r.id === 'wood' && !r.uid).reduce((a: number, r: any) => a + r.qty, 0);
    return { coins: st.coins, wood, orders: st.market?.wo?.orders?.length ?? 0, id: o?.id, by: o?.by, esc: o?.esc };
  });
  rec('posted then reattributed to other member', setup.orders === 1 && setup.by === 'poster-adult' && setup.coins === 160, JSON.stringify(setup));

  const chipVisible = await page
    .waitForSelector('#tf-board-chip', { state: 'visible', timeout: 30_000 })
    .then(() => true)
    .catch(() => false);
  rec('board chip visible', chipVisible);
  if (!chipVisible) {
    writeFileSync('docs/qa/g14-deliver.json', JSON.stringify({ rows }, null, 2));
    await browser.close();
    expect(rows.every((r) => r.status === 'PASS')).toBeTruthy();
    return;
  }
  await tap(cdp, await centerOf(page, '#tf-board-chip'), 80);
  await page.waitForTimeout(400);

  const hasDeliver = await page.evaluate(() => !!document.querySelector('[data-wo="deliver"]'));
  rec('Deliver control shown for open order', hasDeliver);
  await page.screenshot({ path: 'docs/shots/g14/956x440-en-board-deliver.png' });

  if (hasDeliver) {
    await page.evaluate((s) => document.querySelector(s)?.scrollIntoView({ block: 'center' }), '[data-wo="deliver"]');
    await tap(cdp, await centerOf(page, '[data-wo="deliver"]'), 80);
    await page.waitForTimeout(500);
  }

  const after = await page.evaluate(() => {
    const st = (window as any).__tf.state;
    const o = st.market?.wo?.orders?.[0];
    const wood = st.inventory.filter((r: any) => r.id === 'wood' && !r.uid).reduce((a: number, r: any) => a + r.qty, 0);
    const box = st.market?.wo?.box?.['poster-adult']?.[st.villages[0].id] ?? {};
    return {
      coins: st.coins,
      wood,
      filled: o?.filled ?? 0,
      left: o ? o.qty - o.filled : null,
      boxWood: box.wood ?? 0,
      orders: st.market?.wo?.orders?.length ?? 0,
    };
  });
  // Deliver ×5 (panel caps at min(canDeliver,5)); pay 4 → +20 coins; wood −5; box gets 5 for poster
  rec(
    'Deliver moves wood, pays deliverer, fills poster box',
    after.wood === setup.wood - 5 && after.coins === setup.coins + 20 && after.filled === 5 && after.boxWood === 5,
    JSON.stringify({ setup, after }),
  );

  writeFileSync(
    'docs/qa/g14-deliver.json',
    JSON.stringify({ rows, pass: rows.filter((r) => r.status === 'PASS').length, fail: rows.filter((r) => r.status === 'FAIL').length }, null, 2),
  );
  expect(rows.every((r) => r.status === 'PASS')).toBeTruthy();
  await browser.close();
});
