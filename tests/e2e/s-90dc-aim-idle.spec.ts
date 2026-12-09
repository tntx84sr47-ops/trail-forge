/* S-90dc1cf — real client 956x440, Family: the blowpipe aim, kept and untouched, is let go after 20 s (battery);
   a look before that keeps it. */
import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
test('S-90dc1cf: an idle kept aim is let go after 20 s', async () => {
  test.setTimeout(150_000);
  const { browser, page } = await launch({ width: 956, height: 440 });
  await page.evaluate(() => document.getElementById('tutSkip')?.click());
  await page.addStyleTag({ content: '#q1-scene,#tf-horse-aa,.toast-item,.thought-layer,#thoughtLayer{display:none!important}' });
  await page.evaluate(() => {
    const tf = (window as any).__tf;
    const st = tf.state;
    st.familyMode = true;
    if (st.quests?.scenes) st.quests.scenes.length = 0;
    if (!st.inventory.some((r: any) => r.id === 'dart_rifle')) st.inventory.push({ id: 'dart_rifle', qty: 1 });
    tf.command({ type: 'setHotbarItem', slot: 3, itemId: 'dart_rifle' });
    tf.command({ type: 'hotbar', slot: 3 });
    tf.command({ type: 'look', yaw: 0.6, pitch: 0.05 });
    tf.command({ type: 'aim', on: true });
  });
  const aiming = () => page.evaluate(() => (window as any).__tf.state.player.aiming as boolean);
  expect(await aiming()).toBe(true);
  await page.waitForTimeout(12_000);
  await page.evaluate(() => (window as any).__tf.command({ type: 'look', yaw: 0.9, pitch: 0.05 })); // a look: the clock restarts
  await page.waitForTimeout(12_000);
  expect(await aiming()).toBe(true); // 24 s in, but only 12 s idle
  const t0 = Date.now();
  await expect.poll(aiming, { timeout: 40_000, intervals: [250] }).toBe(false);
  const idle = (Date.now() - t0 + 12_000) / 1000;
  console.log('let go after', idle, 's idle');
  expect(idle).toBeGreaterThan(18);
  expect(idle).toBeLessThan(25); // wall clock, not the slower game clock
  expect(await page.evaluate(() => (window as any).__tfB1.aimIdle.released)).toBe(1);
  await browser.close();
});
