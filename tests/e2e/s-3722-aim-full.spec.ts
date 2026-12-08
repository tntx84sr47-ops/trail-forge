/* S-37225f5 — real client 956x440, touch, Family: holding Fire spins the sling; once the spin is full (or in its perfect
   window) the dashed aim arc turns solid warm white and thicker (#aimPath.b1-full). No shot: the arc is thin and the shoulder camera often sits in foliage; checked by computed stroke. */
import { test, expect } from '@playwright/test';
import { centerOf, launch, touch } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
test('S-37225f5: the aim arc brightens at full spin', async () => {
  test.setTimeout(180_000);
  const { browser, page, cdp } = await launch({ width: 956, height: 440 });
  await page.evaluate(() => document.getElementById('tutSkip')?.click());
  await page.addStyleTag({ content: '#q1-scene,#tf-horse-aa,.toast-item,.thought-layer,#thoughtLayer{display:none!important}' });
  await page.evaluate(() => {
    const tf = (window as any).__tf;
    const st = tf.state;
    st.familyMode = true;
    st.timeOfDay = 0.45;
    if (st.quests?.scenes) st.quests.scenes.length = 0;
    if (!st.inventory.some((r: any) => r.id === 'sling')) st.inventory.push({ id: 'sling', qty: 1 });
    tf.command({ type: 'setHotbarItem', slot: 3, itemId: 'sling' });
    tf.command({ type: 'hotbar', slot: 3 });
    tf.command({ type: 'look', yaw: 0.6, pitch: 0.05 });
  });
  await page.waitForTimeout(500);
  (await page.$('[data-q1="skip"]'))?.click().catch(() => {});
  const fire = await centerOf(page, '[data-btn="fire"]');
  await touch(cdp, 'touchStart', [{ ...fire, id: 7 }]);
  const look = () => page.evaluate(() => {
    const el = document.getElementById('aimPath');
    const pl = el?.querySelector('polyline');
    return { full: (window as any).__tfB1.aimFull.on as boolean, cls: !!el?.classList.contains('b1-full'), stroke: pl ? getComputedStyle(pl).stroke : '', p: (window as any).__tfB1.sling.p as number, shown: !!el && el.style.display !== 'none' };
  });
  await expect.poll(async () => (await look()).cls, { timeout: 60_000, intervals: [50] }).toBe(true);
  const on = await look();
  console.log('aim full', JSON.stringify(on));
  expect(on.full).toBe(true);
  if (on.shown) expect(on.stroke).toBe('rgb(255, 242, 200)');
  await touch(cdp, 'touchEnd', []);
  await expect.poll(async () => (await look()).cls, { timeout: 20_000 }).toBe(false); // thrown: back to normal
  await browser.close();
});
