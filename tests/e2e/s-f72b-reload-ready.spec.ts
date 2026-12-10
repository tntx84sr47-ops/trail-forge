/* S-f72b4e2 — real client 956x440, Family: aiming the blowpipe, the aim arc is bright (#aimPath.b1-full) while it is
   reloaded; right after a shot (the aim is kept, S-02d72e3) it stays dashed until the reload ends, then brightens. No shot (thin arc,
   checked by class and computed stroke, as in S-37225f5). */
import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
test('S-f72b4e2: the aim arc brightens when the blowpipe is reloaded', async () => {
  test.setTimeout(150_000);
  const { browser, page } = await launch({ width: 956, height: 440 });
  await page.evaluate(() => document.getElementById('tutSkip')?.click());
  await page.addStyleTag({ content: '#q1-scene,#tf-horse-aa,.toast-item,.thought-layer,#thoughtLayer{display:none!important}' });
  await page.evaluate(() => {
    const tf = (window as any).__tf;
    const st = tf.state;
    st.familyMode = true;
    st.timeOfDay = 0.45;
    if (st.quests?.scenes) st.quests.scenes.length = 0;
    if (!st.inventory.some((r: any) => r.id === 'dart_rifle')) st.inventory.push({ id: 'dart_rifle', qty: 1 });
    tf.command({ type: 'setHotbarItem', slot: 3, itemId: 'dart_rifle' });
    tf.command({ type: 'hotbar', slot: 3 });
    tf.command({ type: 'look', yaw: 0.6, pitch: 0.05 });
  });
  await page.waitForTimeout(500);
  const look = () => page.evaluate(() => {
    const el = document.getElementById('aimPath');
    const pl = el?.querySelector('polyline');
    const st = (window as any).__tf.state;
    return { rr: (window as any).__tfB1.aimFull.reloadReady as boolean, cls: !!el?.classList.contains('b1-full'), stroke: pl ? getComputedStyle(pl).stroke : '', aiming: st.player.aiming as boolean, shots: st.projectiles.length as number };
  });
  const cmd = (c: any) => page.evaluate((x) => (window as any).__tf.command(x), c);
  await cmd({ type: 'aim', on: true });
  await expect.poll(async () => (await look()).cls, { timeout: 20_000, intervals: [50] }).toBe(true);
  const on = await look();
  expect(on.rr).toBe(true);
  if (on.stroke) expect(on.stroke).toBe('rgb(255, 242, 200)');
  await cmd({ type: 'fire' });
  // S-02d72e3: no new Aim needed — the blowpipe keeps the aim, and the arc stays on screen through the shot
  const after = await look();
  const shown = await page.evaluate(() => (document.getElementById('aimPath') as HTMLElement | null)?.style.display);
  expect(shown).toBe('block');
  console.log('after shot', JSON.stringify(after));
  expect(after.aiming).toBe(true);
  await expect.poll(async () => (await look()).rr, { timeout: 5_000, intervals: [30] }).toBe(false);
  await expect.poll(async () => (await look()).cls, { timeout: 5_000, intervals: [30] }).toBe(false); // reloading: dashed
  await expect.poll(async () => (await look()).cls, { timeout: 60_000, intervals: [50] }).toBe(true); // reloaded: bright again
  await browser.close();
});

/* S-1536c54 — the same for the crossbow in Hardcore (2.6 s spanning the string again). */
test('S-1536c54: the aim arc brightens when the crossbow is spanned (Hardcore)', async () => {
  test.setTimeout(150_000);
  const { browser, page } = await launch({ width: 956, height: 440 });
  await page.evaluate(() => document.getElementById('tutSkip')?.click());
  await page.addStyleTag({ content: '#q1-scene,#tf-horse-aa,.toast-item,.thought-layer,#thoughtLayer{display:none!important}' });
  await page.evaluate(() => {
    const tf = (window as any).__tf;
    const st = tf.state;
    st.familyMode = false;
    st.parental.hardcoreUnlocked = true;
    st.hardcore = true;
    st.timeOfDay = 0.45;
    if (st.quests?.scenes) st.quests.scenes.length = 0;
    st.hotbar[st.hotbarIndex] = 'crossbow';
    st.inventory.push({ id: 'crossbow_bolt', qty: 10 }); // bolts once ITEMS ships crossbow_bolt (I-E9)
    tf.command({ type: 'look', yaw: 0.6, pitch: 0.05 });
  });
  await page.waitForTimeout(500);
  const look = () => page.evaluate(() => {
    const el = document.getElementById('aimPath');
    return { rr: (window as any).__tfB1.aimFull.reloadReady as boolean, cls: !!el?.classList.contains('b1-full'), shots: (window as any).__tf.state.projectiles.length as number };
  });
  const cmd = (c: any) => page.evaluate((x) => (window as any).__tf.command(x), c);
  await cmd({ type: 'aim', on: true });
  await expect.poll(async () => (await look()).cls, { timeout: 20_000, intervals: [50] }).toBe(true);
  const n = (await look()).shots;
  await cmd({ type: 'fire' });
  expect((await look()).shots).toBeGreaterThan(n);
  expect(await page.evaluate(() => (window as any).__tf.state.player.aiming)).toBe(true); // S-6944de1: the aim is kept
  await expect.poll(async () => (await look()).cls, { timeout: 5_000, intervals: [30] }).toBe(false); // spanning: dashed
  await expect.poll(async () => (await look()).cls, { timeout: 60_000, intervals: [50] }).toBe(true); // spanned: bright
  await browser.close();
});
