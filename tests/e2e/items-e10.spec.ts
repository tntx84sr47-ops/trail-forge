import { test, expect } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { launch } from './helpers/touch';

/**
 * ITEMS E10: a work order in the real game (single client): posting escrows the pay, cancelling returns it.
 * Deliveries between members are covered by tests/items-e10 (RoomSim). Chromium 956x440 with touch, not a physical iPhone.
 * No board panel yet (Grok G14): commands go through __tf.
 */
test('E10: post a work order (pay held), cancel (pay back)', async () => {
  test.setTimeout(300_000);
  mkdirSync('docs/shots', { recursive: true });
  const { browser, page } = await launch({ width: 956, height: 440 });
  const a = await page.evaluate(() => {
    const tf = (window as any).__tf;
    const st = tf.state;
    if (st.quests?.scenes) st.quests.scenes.length = 0;
    if (st.story) st.story.card = null;
    document.getElementById('tutSkip')?.click();
    const v = st.villages[0];
    st.player.position.x = v.center.x;
    st.player.position.z = v.center.z;
    st.coins = 200;
    tf.command({ type: 'woPost', villageId: v.id, item: 'plank', qty: 20, pay: 4, txId: 'e2e-wo' });
    return { coins: st.coins, orders: st.market?.wo?.orders?.length ?? 0, esc: st.market?.wo?.orders?.[0]?.esc ?? null, id: st.market?.wo?.orders?.[0]?.id };
  });
  console.log('E10 post', JSON.stringify(a));
  expect(a).toMatchObject({ coins: 120, orders: 1, esc: 80 });
  await page.waitForTimeout(600);
  await page.screenshot({ path: 'docs/shots/items-e10-workorder-posted-956x440.png' });
  const b = await page.evaluate((id) => {
    const tf = (window as any).__tf;
    tf.command({ type: 'woCancel', id, txId: 'e2e-wo-x' });
    tf.command({ type: 'woCancel', id, txId: 'e2e-wo-x' });
    return { coins: tf.state.coins, orders: tf.state.market.wo.orders.length };
  }, a.id);
  console.log('E10 cancel', JSON.stringify(b));
  expect(b).toEqual({ coins: 200, orders: 0 });
  await browser.close();
});
