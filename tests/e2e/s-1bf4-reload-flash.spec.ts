/* S-1bf426b — real client 956x440, Family: the throwing net reloads (2.4 s) with the amber fill on the Fire ring and ends
   with the crossbow's warm-white «ready» flash, then the ring goes. (The 5 px ring is too thin to judge in a still: asserted by colour.) */
import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
test('S-1bf426b: the net reload ends with a ready flash on the Fire ring', async () => {
  test.setTimeout(120_000);
  const { browser, page } = await launch({ width: 956, height: 440 });
  await page.addStyleTag({ content: '#q1-scene,#tf-horse-aa,.toast-item,.thought-layer,#thoughtLayer{display:none!important}' });
  await page.evaluate(() => {
    const tf = (window as any).__tf;
    document.getElementById('tutSkip')?.click();
    setInterval(() => document.querySelectorAll('.q1-scene,.q1-foot').forEach((e) => e.remove()), 150);
    const st = tf.state;
    if (st.story) st.story.card = null;
    if (st.quests?.scenes) st.quests.scenes.length = 0;
    st.familyMode = true;
    st.timeOfDay = 0.45;
    st.hotbar[st.hotbarIndex] = 'net_gun';
    tf.command({ type: 'look', yaw: 0.6, pitch: 0.05 });
  });
  await page.waitForTimeout(500);
  const ring = () => page.evaluate(() => {
    const el = document.querySelector('[data-btn="fire"] .tf-fire-ring') as HTMLElement | null;
    const s = (window as any).__tfB1.readyFlash;
    return { f: s.f as number, flashes: s.flashes as number, shown: !!el && el.style.display !== 'none', bg: el?.style.background ?? '', w: el?.dataset.w ?? '', shots: (window as any).__tf.state.projectiles.length as number };
  });
  const cmd = (c: any) => page.evaluate((x) => (window as any).__tf.command(x), c);
  expect((await ring()).f).toBe(-1);
  const f0 = (await ring()).flashes;
  const n = (await ring()).shots;
  await cmd({ type: 'aim', on: true });
  await cmd({ type: 'fire' });
  await cmd({ type: 'aim', on: false });
  expect((await ring()).shots).toBeGreaterThan(n);
  await expect.poll(async () => (await ring()).f, { timeout: 10_000, intervals: [30] }).toBeGreaterThan(0.2);
  const mid = await ring();
  expect(mid.shown).toBe(true);
  expect(mid.bg).toContain('rgb(255, 179, 71)'); // the generic amber fill stays
  expect(mid.w).toBe('5');
  await expect.poll(async () => (await ring()).flashes, { timeout: 20_000, intervals: [20] }).toBe(f0 + 1);
  const flash = await ring();
  console.log('flash', JSON.stringify(flash));
  expect(flash.bg).toContain('rgb(255, 248, 236)'); // warm white
  expect(flash.w).toBe('7'); // S-5e530df: 2 px thicker than the 5 px fill
  await expect.poll(async () => (await ring()).f, { timeout: 10_000, intervals: [30] }).toBe(-1);
  await browser.close();
});
