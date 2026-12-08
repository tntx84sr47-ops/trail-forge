import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/**
 * ITEMS I-B2d at 956x440 touch: the backpack summary line shows what the game applies — a Legendary vest's graded armor and
 * warmth, and a broken bag adds no slots (it did +4 before). Shot: docs/shots/items-ib2d-bag-summary-956x440.png.
 */
test('I-B2d: backpack summary uses graded gear totals', async () => {
  test.setTimeout(240_000);
  const { browser, page } = await launch({ width: 956, height: 440 });
  await page.evaluate(() => {
    const tf = (window as any).__tf; // eslint-disable-line @typescript-eslint/no-explicit-any
    document.getElementById('tutSkip')?.click();
    setInterval(() => document.querySelectorAll('.q1-scene,.q1-foot').forEach((e) => e.remove()), 150);
    const st = tf.state;
    if (st.quests?.scenes) st.quests.scenes.length = 0;
    if (st.story) st.story.card = null;
    st.equipment = { ...st.equipment, chest: 'hide_vest', bag: 'ranger_bag' };
    st.equipQ = { ...(st.equipQ || {}), chest: { g: 4, dur: 80 }, bag: { g: 2, dur: 0 } };
    st.inventory = [{ id: 'wood', qty: 3 }];
    tf.command({ type: 'openPanel', panel: 'inventory' });
  });
  await page.locator('[data-inv-tab="gear"]').click(); // armour / warmth line lives on the Worn tab
  const sum = page.locator('.inv-sum');
  await expect(sum).toBeVisible();
  await expect(sum).toContainText(/Armor 18\.3%/);
  await expect(sum).toContainText(/Warmth \+4\.9/);
  const slots = await sum.innerText();
  const cap = Number(/(\d+)\/(\d+)/.exec(slots)![2]);
  expect(Number.isInteger(cap)).toBe(true);
  await page.screenshot({ path: 'docs/shots/items-ib2d-bag-summary-956x440.png' });
  // repair the bag (full condition) — its slots come back
  await page.evaluate(() => {
    const tf = (window as any).__tf; // eslint-disable-line @typescript-eslint/no-explicit-any
    tf.state.equipQ.bag.dur = 60;
    tf.command({ type: 'openPanel', panel: null });
    tf.command({ type: 'openPanel', panel: 'inventory' });
  });
  await expect.poll(async () => Number(/(\d+)\/(\d+)/.exec(await page.locator('.inv-sum').innerText())![2])).toBe(cap + 4);
  await browser.close();
});
